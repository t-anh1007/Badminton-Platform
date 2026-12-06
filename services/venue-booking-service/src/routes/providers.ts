import { Router } from 'express';
import { z } from 'zod';
import type { ObjectStorageClient } from '@khoaluantn/object-storage';
import { h } from '@khoaluantn/server-kit';
import { getProviderSelf, listProviders, registerProvider, approveProvider, rejectProvider } from '../domain/provider.js';
import { getManagedVenueDetail, listManagedVenues } from '../domain/venue.js';
import { getManagedVenueDemand } from '../domain/demand.js';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../middleware/auth.js';

export function createProviderRouter(resolveStorage: () => ObjectStorageClient) {
  const providerRouter = Router();

const providerContactSchema = z.object({
  contact: z.string().trim().min(1).max(200).optional(),
  email: z.string().email().optional(),
  phone: z.string().trim().min(8).max(20).optional(),
}).strict().refine((value) => Boolean(value.contact || value.email || value.phone), {
  message: 'Cần ít nhất một thông tin liên hệ.',
});
const registerSchema = z.object({
  orgName: z.string().trim().min(1).max(200),
  contact: providerContactSchema.optional(),
}).strict();
const listSchema = z.object({ status: z.enum(['pending', 'approved', 'rejected', 'suspended']).optional() });

providerRouter.get('/', requireAuth, requireRole('admin'), h(async (req, res) => {
  const { status } = listSchema.parse(req.query);
  res.status(200).json(await listProviders(status));
}));

providerRouter.get('/me', requireAuth, h(async (req, res) => {
  const userId = (req as AuthenticatedRequest).user!.id;
  res.status(200).json(await getProviderSelf(userId));
}));

providerRouter.get('/me/venues', requireAuth, h(async (req, res) => {
  const userId = (req as AuthenticatedRequest).user!.id;
  res.status(200).json(await listManagedVenues(userId, resolveStorage()));
}));

// F-05 — báo cáo khung giờ ế cho chủ sân.
providerRouter.get('/me/venues/:id/demand', requireAuth, h(async (req, res) => {
  const userId = (req as AuthenticatedRequest).user!.id;
  res.status(200).json(await getManagedVenueDemand(userId, req.params.id!));
}));

providerRouter.get('/me/venues/:id', requireAuth, h(async (req, res) => {
  const userId = (req as AuthenticatedRequest).user!.id;
  res.status(200).json(await getManagedVenueDetail(userId, req.params.id!, resolveStorage()));
}));

providerRouter.post(
  '/',
  requireAuth,
  h(async (req, res) => {
    const input = registerSchema.parse(req.body);
    const userId = (req as AuthenticatedRequest).user!.id;
    const provider = await registerProvider(userId, input);
    res.status(201).json(provider);
  }),
);

const decisionSchema = z.object({ reason: z.string().optional() });

providerRouter.post(
  '/:id/approve',
  requireAuth,
  requireRole('admin'),
  h(async (req, res) => {
    await approveProvider(req.params.id!, (req as AuthenticatedRequest).user!.id);
    res.status(200).json({ message: 'Đã duyệt hồ sơ.' });
  }),
);

providerRouter.post(
  '/:id/reject',
  requireAuth,
  requireRole('admin'),
  h(async (req, res) => {
    const { reason } = decisionSchema.parse(req.body);
    await rejectProvider(req.params.id!, reason ?? '', (req as AuthenticatedRequest).user!.id);
    res.status(200).json({ message: 'Đã từ chối hồ sơ.' });
  }),
);

  return providerRouter;
}
