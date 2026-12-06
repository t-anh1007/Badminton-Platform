import type { Request, Response } from 'express';
import { AppError } from './errors.js';

type Handler = (req: Request, res: Response) => Promise<void>;

/** ZodError được nhận theo tên để không phụ thuộc bản zod mà service cài. */
function isZodError(err: unknown): err is Error & { issues: unknown[] } {
  return err instanceof Error && err.name === 'ZodError' && Array.isArray((err as { issues?: unknown }).issues);
}

/** Bọc route async, chuyển AppError/ZodError -> JSON đúng http status; lỗi khác -> 500. */
export function h(fn: Handler) {
  return async (req: Request, res: Response): Promise<void> => {
    try {
      await fn(req, res);
    } catch (err) {
      if (err instanceof AppError) {
        res.status(err.httpStatus).json({ error: { code: err.code, message: err.message, ...err.meta } });
        return;
      }
      if (isZodError(err)) {
        res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Dữ liệu gửi lên không hợp lệ.', issues: err.issues } });
        return;
      }
      console.error(err);
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Lỗi hệ thống.' } });
    }
  };
}

/** Tên cũ của `h`, giữ cho các router đang dùng. */
export const withErrorHandling = h;
