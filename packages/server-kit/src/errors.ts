/** Lỗi nghiệp vụ có mã `code` ổn định để FE rẽ nhánh và `httpStatus` để trả về. */
export class AppError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly httpStatus: number = 400,
    public readonly meta?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'AppError';
  }
}
