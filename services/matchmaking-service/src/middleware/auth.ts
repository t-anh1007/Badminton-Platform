import { requireRole } from '@khoaluantn/server-kit';

export {
  type AuthenticatedRequest,
  optionalAuth,
  requireAuth,
  requireInternalService,
} from '@khoaluantn/server-kit';

export const requirePlayer = requireRole('player', 'Chỉ người chơi được thao tác hồ sơ trình độ.');
export const requireAdmin = requireRole('admin', 'Chỉ Admin được duyệt đánh giá.');
export const requireProvider = requireRole('provider', 'Chỉ chủ sân được xem hồ sơ kết quả này.');
