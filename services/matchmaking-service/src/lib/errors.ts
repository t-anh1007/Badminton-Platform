import { AppError as BaseAppError } from '@khoaluantn/server-kit';

/** Service này truyền httpStatus trước code; lớp con chỉ đổi thứ tự tham số. */
export class AppError extends BaseAppError {
  constructor(httpStatus: number, code: string, message: string, meta?: Record<string, unknown>) {
    super(code, message, httpStatus, meta);
  }
}
