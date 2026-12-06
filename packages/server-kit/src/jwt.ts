import jwt from 'jsonwebtoken';

/** Payload access token do account-service ký; các service khác chỉ xác minh. */
export interface AccessTokenPayload {
  sub: string;
  roles: string[];
  type: 'access';
}

/** Fail-closed: thiếu JWT_SECRET thì từ chối, không rơi về secret mặc định. */
export function jwtSecret(): string {
  const secret = process.env.JWT_SECRET?.trim();
  if (!secret) throw new Error('JWT_SECRET must be configured.');
  return secret;
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  const decoded = jwt.verify(token, jwtSecret()) as AccessTokenPayload;
  if (decoded.type !== 'access' || !decoded.sub || !Array.isArray(decoded.roles)) {
    throw new Error('Not a valid access token.');
  }
  return decoded;
}
