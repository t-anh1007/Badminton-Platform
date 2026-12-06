import { isAccountLocked } from '@khoaluantn/eventbus';
import type { NextFunction, Request, Response } from 'express';
import { timingSafeEqual } from 'node:crypto';
import { verifyAccessToken } from './jwt.js';

export interface AuthenticatedRequest extends Request {
  user?: { id: string; roles: string[] };
}

type Middleware = (req: AuthenticatedRequest, res: Response, next: NextFunction) => void;

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    res.status(401).json({ error: { code: 'UNAUTHENTICATED', message: 'Thiếu access token.' } });
    return;
  }
  let payload: ReturnType<typeof verifyAccessToken>;
  try {
    payload = verifyAccessToken(header.slice('Bearer '.length));
  } catch {
    res.status(401).json({ error: { code: 'INVALID_TOKEN', message: 'Access token không hợp lệ.' } });
    return;
  }
  // Khóa tài khoản có hiệu lực ngay, không chờ access token hết hạn (Redis lỗi thì cho qua).
  void isAccountLocked(payload.sub).then((locked) => {
    if (locked) {
      res.status(401).json({ error: { code: 'ACCOUNT_LOCKED', message: 'Tài khoản đã bị khóa. Vui lòng liên hệ hỗ trợ.' } });
      return;
    }
    req.user = { id: payload.sub, roles: payload.roles };
    next();
  });
}

/** Có header thì xác thực như requireAuth, không có thì cho qua dạng khách. */
export function optionalAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.headers.authorization) {
    next();
    return;
  }
  requireAuth(req, res, next);
}

/** Chặn 403 nếu người dùng không có `role`; `message` cho câu báo riêng từng màn. */
export function requireRole(role: string, message = 'Không đủ quyền.'): Middleware {
  return (req, res, next) => {
    if (!req.user?.roles.includes(role)) {
      res.status(403).json({ error: { code: 'FORBIDDEN', message } });
      return;
    }
    next();
  };
}

/** Lệnh `/internal` chỉ cho service nội bộ có header x-internal-service-token;
 * thiếu cấu hình thì fail-closed (D40). */
export function requireInternalService(req: Request, res: Response, next: NextFunction): void {
  const expected = process.env.INTERNAL_SERVICE_TOKEN;
  const actual = req.header('x-internal-service-token');
  if (!expected) {
    res.status(503).json({ error: { code: 'INTERNAL_SERVICE_AUTH_UNCONFIGURED', message: 'Chưa cấu hình xác thực service nội bộ.' } });
    return;
  }
  if (!actual || actual.length !== expected.length
    || !timingSafeEqual(Buffer.from(actual), Buffer.from(expected))) {
    res.status(401).json({ error: { code: 'INTERNAL_SERVICE_UNAUTHORIZED', message: 'Không được phép gọi lệnh nội bộ.' } });
    return;
  }
  next();
}
