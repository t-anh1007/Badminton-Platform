import { withBookingReferences } from '../domain/bookingReferences.js';
import { Router } from 'express';
import { FLOW_TABS, listAdminFinancialFlows, listLedgerForRefs } from '../domain/adminFinancialFlows.js';
import { PROVIDER_FLOW_TABS, listProviderFinancialFlows, listProviderLedgerForRefs } from '../domain/providerFinancialFlows.js';
import { z } from 'zod';
import {
  MAX_IMAGE_BYTES, createObjectStorageClientFromEnv,
  type ImageMimeType, type ObjectStorageClient,
} from '@khoaluantn/object-storage';
import { h } from '@khoaluantn/server-kit';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../middleware/auth.js';
import { listBusinessRevenue } from '../domain/revenueRelease.js';
import { cancelWithdrawal, confirmManualWithdrawalPayout, createWithdrawal, rejectWithdrawal, SELF_CANCEL_REASON } from '../domain/withdrawal.js';
import {
  assignIncomingEvent, assignOutgoingEvent, finalizePartialWithdrawal,
  listUnmatchedEvents, markEventOutOfScope,
} from '../domain/reconciliation.js';
import { prisma } from '../lib/prisma.js';
import {
  getAdminFinancialTransparency, listProviderFinancialTransparency, listProviderWithdrawalTransparency,
} from '../domain/financialTransparency.js';
import {
  createDispute, listAdminDisputes, listEligibleDisputeBookings,
  listMyDisputes, resolveDispute,
} from '../domain/dispute.js';

const positiveAmount = z.string().regex(/^[1-9]\d*$/);
const withdrawalSchema = z.object({
  amount: positiveAmount,
  bankCode: z.string().trim().min(1),
  bankAccountNumber: z.string().trim().min(1),
  bankAccountName: z.string().trim().min(1),
});
const reasonSchema = z.object({ reason: z.string().trim().min(1) });
const transparencyPagination = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
const createDisputeSchema = reasonSchema.extend({
  bookingId: z.string().uuid(), contactPhone: z.string().trim().min(1),
  evidence: z.array(z.string().trim().min(1)).max(5).default([]),
});
const resolveDisputeSchema = z.discriminatedUnion('decision', [
  reasonSchema.extend({ decision: z.literal('full_refund') }),
  reasonSchema.extend({ decision: z.literal('partial_refund'), amount: positiveAmount.transform(BigInt) }),
  reasonSchema.extend({ decision: z.literal('rejected') }),
]);

const uploadBody = z.object({ mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']) }).strict();
const mimeFromKey = (objectKey: string): ImageMimeType => objectKey.endsWith('.png') ? 'image/png' : objectKey.endsWith('.webp') ? 'image/webp' : 'image/jpeg';
const evidenceForRead = async (resolveStorage: () => ObjectStorageClient, evidence: unknown) => Promise.all(
  (Array.isArray(evidence) ? evidence : []).filter((item): item is string => typeof item === 'string')
    .map((item) => /^https?:\/\//i.test(item) ? item : resolveStorage().getReadUrl(item, { visibility: 'private' })),
);

const serializeWithdrawal = (row: { amount: bigint; paidAmount: bigint | null; fee?: bigint } & Record<string, unknown>) => ({
  ...row,
  amount: row.amount.toString(),
  paidAmount: row.paidAmount?.toString() ?? '0',
  fee: (row.fee ?? 0n).toString(),
  // UI rẽ nhánh theo cờ này, không so câu chữ rejectionReason.
  cancelledByOwner: row.status === 'rejected' && row.rejectionReason === SELF_CANCEL_REASON,
});

export function createFinanceOperationsRouter(resolveStorage: () => ObjectStorageClient = createObjectStorageClientFromEnv) {
const financeOperationsRouter = Router();

financeOperationsRouter.post('/players/me/dispute-evidence-upload', requireAuth, requireRole('player'), h(async (req, res) => {
  const userId = (req as AuthenticatedRequest).user!.id;
  const { mimeType } = uploadBody.parse(req.body);
  const upload = await resolveStorage().authorizeUpload({ namespace: 'finance/disputes', ownerUserId: userId, mimeType });
  res.status(201).json(upload);
}));

financeOperationsRouter.get('/players/me/withdrawals', requireAuth, requireRole('player'), h(async (req, res) => {
  const userId = (req as AuthenticatedRequest).user!.id;
  const rows = await prisma.withdrawalRequest.findMany({
    where: { sellerUserId: userId, walletType: 'personal' },
    orderBy: { createdAt: 'desc' },
  });
  res.json(rows.map(serializeWithdrawal));
}));

financeOperationsRouter.post('/players/me/withdrawals', requireAuth, requireRole('player'), h(async (req, res) => {
  const userId = (req as AuthenticatedRequest).user!.id;
  const body = withdrawalSchema.parse(req.body);
  const row = await createWithdrawal(userId, { ...body, amount: BigInt(body.amount) }, 'personal');
  res.status(201).json(serializeWithdrawal(row));
}));

financeOperationsRouter.post('/players/me/withdrawals/:id/cancel', requireAuth, requireRole('player'), h(async (req, res) => {
  const userId = (req as AuthenticatedRequest).user!.id;
  const row = await cancelWithdrawal(userId, req.params.id!, 'personal');
  res.json({ id: row.id, status: row.status });
}));

financeOperationsRouter.get('/providers/me/revenue', requireAuth, requireRole('provider'), h(async (req, res) => {
  const userId = (req as AuthenticatedRequest).user!.id;
  const query = z.object({ venueId: z.string().uuid().optional(), from: z.coerce.date().optional(), to: z.coerce.date().optional() }).parse(req.query);
  const rows = await listBusinessRevenue(userId, query);
  res.json(rows.map((row) => ({ ...row, gross: row.gross.toString(), net: row.net.toString(), commission: row.commission.toString() })));
}));

financeOperationsRouter.get('/providers/me/financial-transparency', requireAuth, requireRole('provider'), h(async (req, res) => {
  const userId = (req as AuthenticatedRequest).user!.id;
  const query = transparencyPagination.extend({
    venueId: z.string().uuid().optional(), from: z.coerce.date().optional(), to: z.coerce.date().optional(),
    status: z.enum(['pending', 'available', 'disputed', 'cancelled']).optional(),
  }).parse(req.query);
  res.json(await listProviderFinancialTransparency(userId, query));
}));

financeOperationsRouter.get('/providers/me/financial-flows', requireAuth, requireRole('provider'), h(async (req, res) => {
  const userId = (req as AuthenticatedRequest).user!.id;
  const query = transparencyPagination.extend({
    tab: z.enum(PROVIDER_FLOW_TABS), filter: z.string().max(40).optional(), venueId: z.string().uuid().optional(), courtId: z.string().uuid().optional(),
    from: z.coerce.date().optional(), to: z.coerce.date().optional(), q: z.string().max(80).optional(),
  }).parse(req.query);
  res.json(await listProviderFinancialFlows(userId, query));
}));

financeOperationsRouter.get('/providers/me/financial-flows/ledger', requireAuth, requireRole('provider'), h(async (req, res) => {
  const userId = (req as AuthenticatedRequest).user!.id;
  const { refIds } = z.object({ refIds: z.string().max(4000).default('') }).parse(req.query);
  res.json(await listProviderLedgerForRefs(userId, refIds.split(',').map((id) => id.trim()).filter(Boolean).slice(0, 40)));
}));

financeOperationsRouter.get('/providers/me/withdrawal-transparency', requireAuth, requireRole('provider'), h(async (req, res) => {
  const userId = (req as AuthenticatedRequest).user!.id;
  const { page, pageSize } = transparencyPagination.parse(req.query);
  res.json(await listProviderWithdrawalTransparency(userId, page, pageSize));
}));

financeOperationsRouter.get('/providers/me/withdrawals', requireAuth, requireRole('provider'), h(async (req, res) => {
  const userId = (req as AuthenticatedRequest).user!.id;
  const rows = await prisma.withdrawalRequest.findMany({ where: { sellerUserId: userId, walletType: 'business' }, orderBy: { createdAt: 'desc' } });
  res.json(rows.map(serializeWithdrawal));
}));

financeOperationsRouter.post('/providers/me/withdrawals', requireAuth, requireRole('provider'), h(async (req, res) => {
  const userId = (req as AuthenticatedRequest).user!.id;
  const body = withdrawalSchema.parse(req.body);
  const request = await createWithdrawal(userId, { ...body, amount: BigInt(body.amount) });
  res.status(201).json(serializeWithdrawal(request));
}));

financeOperationsRouter.post('/providers/me/withdrawals/:id/cancel', requireAuth, requireRole('provider'), h(async (req, res) => {
  const userId = (req as AuthenticatedRequest).user!.id;
  const request = await cancelWithdrawal(userId, req.params.id!, 'business');
  res.json({ id: request.id, status: request.status });
}));

financeOperationsRouter.get('/admin/withdrawals', requireAuth, requireRole('admin'), h(async (_req, res) => {
  const rows = await prisma.withdrawalRequest.findMany({ orderBy: { createdAt: 'asc' } });
  res.json(rows.map(serializeWithdrawal));
}));

financeOperationsRouter.post('/admin/withdrawals/:id/reject', requireAuth, requireRole('admin'), h(async (req, res) => {
  const actor = (req as AuthenticatedRequest).user!.id;
  const { reason } = reasonSchema.parse(req.body);
  const row = await rejectWithdrawal(actor, req.params.id!, reason);
  res.json({ id: row.id, status: row.status });
}));

financeOperationsRouter.post('/admin/withdrawals/:id/finalize-partial', requireAuth, requireRole('admin'), h(async (req, res) => {
  const actor = (req as AuthenticatedRequest).user!.id;
  const { reason } = reasonSchema.parse(req.body);
  await finalizePartialWithdrawal(actor, req.params.id!, reason);
  res.json({ id: req.params.id, status: 'paid' });
}));

financeOperationsRouter.get('/admin/reconciliation', requireAuth, requireRole('admin'), h(async (_req, res) => {
  const rows = await listUnmatchedEvents();
  res.json(rows.map((row) => ({ ...row, amount: row.amount.toString() })));
}));

financeOperationsRouter.get('/admin/financial-transparency', requireAuth, requireRole('admin'), h(async (req, res) => {
  const { page, pageSize, from, to } = transparencyPagination.extend({ from: z.coerce.date().optional(), to: z.coerce.date().optional() }).parse(req.query);
  res.json(await getAdminFinancialTransparency(page, pageSize, { from, to }));
}));

financeOperationsRouter.get('/admin/financial-flows', requireAuth, requireRole('admin'), h(async (req, res) => {
  const query = transparencyPagination.extend({
    tab: z.enum(FLOW_TABS), filter: z.string().max(40).optional(), ownerId: z.string().uuid().optional(),
    from: z.coerce.date().optional(), to: z.coerce.date().optional(),
    q: z.string().max(80).optional(), userIds: z.string().max(4000).optional(),
    venueId: z.string().uuid().optional(), courtId: z.string().uuid().optional(),
  }).parse(req.query);
  res.json(await listAdminFinancialFlows({ ...query, userIds: query.userIds?.split(',').filter((id) => z.string().uuid().safeParse(id).success).slice(0, 50) }));
}));

financeOperationsRouter.get('/admin/financial-flows/ledger', requireAuth, requireRole('admin'), h(async (req, res) => {
  const { refIds } = z.object({ refIds: z.string().max(4000).default('') }).parse(req.query);
  res.json(await listLedgerForRefs(refIds.split(',').map((id) => id.trim()).filter(Boolean).slice(0, 40)));
}));

financeOperationsRouter.post('/admin/reconciliation/:id/incoming', requireAuth, requireRole('admin'), h(async (req, res) => {
  const actor = (req as AuthenticatedRequest).user!.id;
  const body = reasonSchema.extend({ userId: z.string().uuid() }).parse(req.body);
  await assignIncomingEvent(actor, req.params.id!, body.userId, body.reason);
  res.json({ id: req.params.id, status: 'matched_manual' });
}));

financeOperationsRouter.post('/admin/reconciliation/:id/outgoing', requireAuth, requireRole('admin'), h(async (req, res) => {
  const actor = (req as AuthenticatedRequest).user!.id;
  const body = reasonSchema.extend({ withdrawalRequestId: z.string().uuid() }).parse(req.body);
  await assignOutgoingEvent(actor, req.params.id!, body.withdrawalRequestId, body.reason);
  res.json({ id: req.params.id, status: 'matched_manual' });
}));

financeOperationsRouter.post('/admin/reconciliation/:id/out-of-scope', requireAuth, requireRole('admin'), h(async (req, res) => {
  const actor = (req as AuthenticatedRequest).user!.id;
  const { reason } = reasonSchema.parse(req.body);
  await markEventOutOfScope(actor, req.params.id!, reason);
  res.json({ id: req.params.id, status: 'out_of_scope' });
}));

financeOperationsRouter.get('/players/me/dispute-eligible', requireAuth, requireRole('player'), h(async (req, res) => {
  const userId = (req as AuthenticatedRequest).user!.id;
  const rows = await withBookingReferences(await listEligibleDisputeBookings(userId));
  res.json(rows.map((row) => ({
    bookingId: row.bookingId, bookingCode: row.bookingCode, venueId: row.venueId, gross: row.gross.toString(),
    endAt: row.endAt, deadlineAt: row.releaseAt,
  })));
}));

financeOperationsRouter.get('/players/me/disputes', requireAuth, requireRole('player'), h(async (req, res) => {
  const userId = (req as AuthenticatedRequest).user!.id;
  const rows = await withBookingReferences(await listMyDisputes(userId));
  res.json(await Promise.all(rows.map(async (row) => ({
    ...row, evidence: await evidenceForRead(resolveStorage, row.evidence), resolutionAmount: row.resolutionAmount?.toString() ?? null,
  }))));
}));

financeOperationsRouter.post('/admin/withdrawals/:id/manual-payout', requireAuth, requireRole('admin'), h(async (req, res) => {
  const actor = (req as AuthenticatedRequest).user!.id;
  const { reason } = reasonSchema.parse(req.body);
  const payout = await confirmManualWithdrawalPayout(actor, req.params.id!, reason);
  res.json({ id: req.params.id, status: payout.status, paidAmount: payout.paidAmount.toString() });
}));

financeOperationsRouter.post('/players/me/disputes', requireAuth, requireRole('player'), h(async (req, res) => {
  const userId = (req as AuthenticatedRequest).user!.id;
  const body = createDisputeSchema.parse(req.body);
  await Promise.all(body.evidence.map((objectKey) => resolveStorage().assertOwnedObject({
    objectKey, namespace: 'finance/disputes', ownerUserId: userId,
    mimeType: mimeFromKey(objectKey), maxBytes: MAX_IMAGE_BYTES,
  })));
  const row = await createDispute(userId, body);
  res.status(201).json({ ...row, resolutionAmount: row.resolutionAmount?.toString() ?? null });
}));

financeOperationsRouter.get('/admin/disputes', requireAuth, requireRole('admin'), h(async (_req, res) => {
  const rows = await withBookingReferences(await listAdminDisputes());
  res.json(await Promise.all(rows.map(async (row) => ({
    ...row,
    evidence: await evidenceForRead(resolveStorage, row.evidence),
    resolutionAmount: row.resolutionAmount?.toString() ?? null,
    revenue: row.revenue ? {
      ...row.revenue, gross: row.revenue.gross.toString(), net: row.revenue.net.toString(), commission: row.revenue.commission.toString(),
    } : null,
    ledgerEntries: row.ledgerEntries.map((entry) => ({
      ...entry, amount: entry.amount.toString(), before: entry.before.toString(), after: entry.after.toString(),
    })),
  }))));
}));

financeOperationsRouter.post('/admin/disputes/:id/resolve', requireAuth, requireRole('admin'), h(async (req, res) => {
  const actor = (req as AuthenticatedRequest).user!.id;
  const row = await resolveDispute(actor, req.params.id!, resolveDisputeSchema.parse(req.body));
  res.json({ ...row, resolutionAmount: row.resolutionAmount?.toString() ?? null });
}));

return financeOperationsRouter;
}

export const financeOperationsRouter = createFinanceOperationsRouter();
