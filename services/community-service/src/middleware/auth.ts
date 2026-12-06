import { requireRole } from '@khoaluantn/server-kit';

export { type AuthenticatedRequest, requireAuth } from '@khoaluantn/server-kit';

export const requirePlayer = requireRole('player', 'Chỉ người chơi được thao tác cộng đồng.');
export const requireAdmin = requireRole('admin', 'Chỉ Admin được kiểm duyệt.');
