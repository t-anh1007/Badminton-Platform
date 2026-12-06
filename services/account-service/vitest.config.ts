import { defineConfig } from 'vitest/config';

// Test không bao giờ gửi email thật: để trống SMTP/Gmail thì email.ts dùng bản stub ghi log.
export default defineConfig({
  test: { env: { SMTP_HOST: '', GMAIL_REFRESH_TOKEN: '' } },
});
