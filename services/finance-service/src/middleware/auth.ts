import { requireRole as requireRoleWith } from '@khoaluantn/server-kit';

export { type AuthenticatedRequest, requireAuth } from '@khoaluantn/server-kit';

export const requireRole = (role: string) => requireRoleWith(role, 'Không có quyền thực hiện thao tác này.');
