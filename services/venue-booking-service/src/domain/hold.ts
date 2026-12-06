import { prisma } from '../lib/prisma.js';
import { AppError } from '../lib/errors.js';
import { lockCourtSchedule } from '../lib/courtScheduleLock.js';
import { assertCourtAcceptsCommitment } from './operationalShutdown.js';
import { isRangeClosed } from './slotAvailability.js';
import { vietnamMinuteOfDay, vietnamWeekday } from '../lib/vietnamTime.js';

const HOLD_DURATION_MS = 10 * 60_000; // BR-BOK-02

/** Postgres báo exclusion_violation (mã 23P01) khi INSERT vi phạm EXCLUDE
 * constraint (holds_no_overlap) — đây CHÍNH LÀ cơ chế chống đua thật ở tầng
 * CSDL mà BR-BOK-03 yêu cầu, không phải suy luận ở tầng ứng dụng. */
function isExclusionViolation(err: unknown): boolean {
  // Prisma bọc lỗi Postgres 23P01 (exclusion_violation) trong
  // PrismaClientUnknownRequestError — KHÔNG có field .code như P2002 (unique),
  // nên không được dùng "'code' in err" làm điều kiện bắt buộc (đã tự bắt lỗi
  // này khi test đồng thời AC-BOK-06-2: mọi rejection rơi vào nhánh `throw err`
  // thay vì SLOT_ON_HOLD). Chỉ cần kiểm message chứa mã lỗi hoặc tên ràng buộc.
  if (typeof err !== 'object' || err === null) return false;
  const message = String((err as { message?: string }).message ?? '');
  return (
    message.includes('23P01') ||
    message.toLowerCase().includes('exclusion constraint') ||
    message.includes('holds_no_overlap')
  );
}

export interface CreateHoldInput {
  courtId: string;
  startAt: Date;
  endAt: Date;
}

/** BOK-06 — Giữ slot trong 10 phút (AC-BOK-06-1..5). Chống đua THẬT bằng
 * EXCLUDE constraint ở CSDL (migration g3_hold_exclude_constraint) — không
 * chỉ kiểm tra ở tầng ứng dụng (đúng yêu cầu BR-BOK-03 + Stop/pause của G3). */
export async function createHold(userId: string, input: CreateHoldInput) {
  if (input.startAt.getTime() < Date.now()) {
    throw new AppError('SLOT_IN_PAST', 'Không thể giữ chỗ cho khung giờ đã qua.', 400); // BR-BOK-11
  }
  if (input.startAt.getTime() >= input.endAt.getTime()) {
    throw new AppError('INVALID_RANGE', 'Giờ kết thúc phải sau giờ bắt đầu.', 400);
  }

  // BR-BOK-01: "Chỉ cơ sở thỏa BR-VEN-03 mới xuất hiện trong tìm kiếm VÀ MỚI
  // ĐẶT ĐƯỢC." Hoàn thành AC-ACC-08-4 (blocked từ G1): NCC bị khóa ->
  // provider.status=suspended (consumer AccountLocked, G2) -> chặn ngay tại
  // bước sớm nhất của luồng đặt sân (giữ chỗ), không chỉ ẩn khỏi tìm kiếm.
  const court = await prisma.court.findUniqueOrThrow({
    where: { id: input.courtId },
    include: { venue: { include: { provider: true } }, operatingHours: true },
  });
  if (court.venue.provider.status !== 'approved') {
    throw new AppError('VENUE_NOT_AVAILABLE', 'Cơ sở hiện không khả dụng để đặt sân.', 403);
  }

  // Khung ngoài giờ mở cửa không có biểu giá -> booking giá 0 -> kèo kẹt ở
  // finance. Chặn ngay ở bước giữ chỗ (quyết định QA 03/10: cấm giá sân <= 0).
  const startMinute = vietnamMinuteOfDay(input.startAt);
  const endMinute = startMinute + Math.round((input.endAt.getTime() - input.startAt.getTime()) / 60_000);
  const hours = court.operatingHours.find((h) => h.weekday === vietnamWeekday(input.startAt));
  if (!hours || startMinute < hours.openMinute || endMinute > hours.closeMinute) {
    throw new AppError('OUTSIDE_OPERATING_HOURS', 'Khung giờ nằm ngoài giờ mở cửa của sân.', 409);
  }

  try {
    return await prisma.$transaction(async (tx) => {
      const now = new Date();
      // Hai tab cùng một tài khoản có thể đang chọn hai sân khác nhau, nên
      // court lock không đủ để bảo vệ quy tắc một checkout đang diễn ra. Khóa
      // theo user ngăn tab sau xóa hold đang là nền của booking tab trước.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`checkout:${userId}`}, 0))`;
      await lockCourtSchedule(tx, input.courtId);
      await assertCourtAcceptsCommitment(tx, input.courtId, input.endAt);
      if (!(await tx.court.findUniqueOrThrow({ where: { id: input.courtId } })).active) {
        throw new AppError('COURT_INACTIVE', 'Sân đã ngừng hoạt động.', 409);
      }
      if (await isRangeClosed(input.courtId, input.startAt, input.endAt, tx)) {
        throw new AppError('COURT_CLOSED', 'Sân đã khóa lịch trong khung giờ này.', 409);
      }

      // Reap hold hết hạn của CHÍNH sân này — giữ đúng nghĩa cho EXCLUDE
      // constraint vô điều kiện (xem migration): mọi dòng còn lại trong bảng
      // đều là hold hiệu lực.
      await tx.hold.deleteMany({ where: { courtId: input.courtId, expiresAt: { lte: now } } });

      // A-BOK-01: một người chơi tối đa MỘT hold checkout đang hoạt động. Tuy
      // nhiên hold đã được đổi thành booking `held` đang chờ thanh toán không
      // được coi là hold nháp để thay thế: xóa nó sẽ nhả slot của tab thứ nhất,
      // rồi mở đường cho một checkout khác trên cùng lịch.
      const checkoutHolds = await tx.hold.findMany({
        where: { userId, purpose: 'checkout', expiresAt: { gt: now } },
        select: { id: true, expiresAt: true },
      });
      const activeCheckoutBooking = checkoutHolds.length === 0
        ? null
        : await tx.booking.findFirst({
          where: {
            userId,
            status: 'held',
            holdId: { in: checkoutHolds.map((hold) => hold.id) },
            holdExpiresAt: { gt: now },
          },
          select: { holdExpiresAt: true },
        });
      if (activeCheckoutBooking) {
        throw new AppError(
          'CHECKOUT_IN_PROGRESS',
          'Bạn đang có một lượt đặt sân chờ thanh toán. Hãy hoàn tất hoặc đợi hết hạn trước khi chọn lịch khác.',
          409,
          { holdExpiresAt: activeCheckoutBooking.holdExpiresAt },
        );
      }

      // Hold nháp cũ (chưa có booking) mới được nhả để người chơi đổi slot.
      // PLAN_MATCH-DEPOSIT: match-hold KHÔNG bị dọn ở đây (chủ kèo được giữ nhiều
      // slot-kèo; trần ≤3 enforce ở matchmaking).
      await tx.hold.deleteMany({ where: { userId, purpose: 'checkout' } });

      // AC-BOK-06-5: đã có booking confirmed trùng slot -> từ chối. EXCLUDE
      // constraint của bảng booking không chặn được Hold (khác bảng), nên
      // kiểm tra + khóa tường minh ở đây (đúng "ràng buộc CSDL CỘNG khóa" của
      // BR-BOK-03).
      const overlappingBooking = await tx.booking.findFirst({
        where: {
          courtId: input.courtId,
          status: 'confirmed',
          startAt: { lt: input.endAt },
          endAt: { gt: input.startAt },
        },
      });
      if (overlappingBooking) {
        throw new AppError('SLOT_ALREADY_BOOKED', 'Khung giờ đã có lượt đặt sân xác nhận.', 409);
      }

      const expiresAt = new Date(now.getTime() + HOLD_DURATION_MS);
      // INSERT này chính là điểm Postgres kiểm tra EXCLUDE constraint —
      // nếu một giao dịch khác đã commit một hold chồng lấn, câu lệnh này
      // ném exclusion_violation, bắt ở catch bên dưới.
      return await tx.hold.create({
        data: { courtId: input.courtId, startAt: input.startAt, endAt: input.endAt, userId, expiresAt },
      });
    });
  } catch (err) {
    if (err instanceof AppError) throw err;
    if (isExclusionViolation(err)) {
      throw new AppError('SLOT_ON_HOLD', 'Khung giờ vừa có người khác giữ chỗ.', 409);
    }
    throw err;
  }
}

/** PLAN_MATCH-DEPOSIT phase-2 — sau khi chủ kèo trả cọc, chuyển hold checkout
 * (10 phút) thành match-hold giữ slot tới deadline X. Idempotent: gọi lại với
 * cùng X trả về hold hiện tại. Giữ EXCLUDE constraint (không đổi khoảng giờ). */
export async function promoteHoldToMatch(userId: string, holdId: string, deadlineAt: Date) {
  if (deadlineAt.getTime() <= Date.now()) {
    throw new AppError('INVALID_RANGE', 'Hạn giữ kèo phải ở tương lai.', 400);
  }
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${holdId}, 0))`;
    const hold = await tx.hold.findUnique({ where: { id: holdId } });
    if (!hold || hold.userId !== userId) {
      throw new AppError('HOLD_NOT_FOUND', 'Không tìm thấy lượt giữ chỗ của bạn.', 404);
    }
    await lockCourtSchedule(tx, hold.courtId);
    await assertCourtAcceptsCommitment(tx, hold.courtId, hold.endAt, hold.createdAt);
    if (hold.purpose === 'match') return hold;
    if (await tx.operationalShutdown.count({ where: {
      endedAt: null, mode: 'winding_down', OR: [
        { scopeType: 'court', scopeId: hold.courtId },
        { scopeType: 'venue', scopeId: (await tx.court.findUniqueOrThrow({ where: { id: hold.courtId } })).venueId },
      ],
    } }) > 0) {
      throw new AppError('COURT_SHUTTING_DOWN', 'Sân không nhận thêm kèo mới.', 409);
    }
    if (hold.expiresAt.getTime() <= Date.now()) {
      throw new AppError('HOLD_EXPIRED', 'Lượt giữ chỗ đã hết hạn.', 409);
    }
    const promoted = await tx.hold.update({
      where: { id: holdId },
      data: { purpose: 'match', expiresAt: deadlineAt },
    });
    await tx.booking.updateMany({ where: { holdId }, data: { holdPurposeSnapshot: 'match' } });
    return promoted;
  });
}

/** Dọn hold hết hạn — dùng cho tác vụ nền định kỳ (AC-BOK-06-3) và cho các
 * truy vấn lịch trống muốn "nhìn thấy" trạng thái mới nhất ngay lập tức
 * (isRangeFree đã tự loại hold hết hạn qua điều kiện expiresAt>now trong
 * WHERE, nên việc dọn ở đây chỉ để giữ bảng gọn, không ảnh hưởng tính đúng). */
export async function reapExpiredHolds(): Promise<number> {
  const result = await prisma.hold.deleteMany({ where: { expiresAt: { lte: new Date() } } });
  return result.count;
}
