import { Router, json } from 'express';
import { z } from 'zod';
import { findPlayerIdByEmail, findPlayerIdByPhone,getPublicDisplayNames, getPublicMatchProfile } from '../domain/profile.js';
import { h } from '@khoaluantn/server-kit';
import type { ObjectStorageClient } from '@khoaluantn/object-storage';

export function createInternalRouter(resolveStorage: () => ObjectStorageClient) {
const internalRouter = Router();

internalRouter.get('/players/:userId/public-match-profile', h(async (req, res) => {
  const userId = z.string().uuid().parse(req.params.userId);
  res.status(200).json(await getPublicMatchProfile(userId, resolveStorage));
}));

internalRouter.get('/players/by-email', h(async (req, res) => {
  const { email } = z.object({ email: z.string().email() }).parse(req.query);
  res.status(200).json(await findPlayerIdByEmail(email));
}));

internalRouter.get('/players/by-phone', h(async (req, res) => {
  const { phone } = z.object({ phone: z.string().trim().min(8).max(20) }).parse(req.query);
  res.status(200).json(await findPlayerIdByPhone(phone));
}));

const batchSchema = z.object({ userIds: z.array(z.string().uuid()).max(200) }).strict();
internalRouter.post('/players/public-display-names', json(), h(async (req, res) => {
  const { userIds } = batchSchema.parse(req.body);
  res.status(200).json({ profiles: await getPublicDisplayNames(userIds, resolveStorage) });
}));

// Hồ sơ công khai cho cả một trang danh sách kèo trong một lần gọi (bỏ N+1 từ matchmaking).
internalRouter.post('/players/public-match-profiles', json(), h(async (req, res) => {
  const { userIds } = batchSchema.parse(req.body);
  const unique = [...new Set(userIds)];
  const profiles = await Promise.all(unique.map((userId) => getPublicMatchProfile(userId, resolveStorage).catch(() => null)));
  res.status(200).json({ profiles: profiles.filter((profile) => profile !== null) });
}));

return internalRouter;
}
