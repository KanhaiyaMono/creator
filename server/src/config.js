import path from 'node:path';
import { fileURLToPath } from 'node:url';

const env = process.env;
const isProduction = env.NODE_ENV === 'production';

export const config = {
  isProduction,
  port: Number(env.PORT || 4000),
  mongoUrl: env.MONGO_URL || 'mongodb://127.0.0.1:27017/creatorapp',
  jwtSecret: env.JWT_SECRET || '',
  otpMode: env.OTP_MODE || 'sms',
  adminPhone: env.ADMIN_PHONE || '',
  uploadDir: path.resolve(env.UPLOAD_DIR || fileURLToPath(new URL('../uploads', import.meta.url))),
  // No payment gateway yet. Test payments add coins without charging anyone.
  paymentMode: env.PAYMENT_MODE || (isProduction ? 'live' : 'test'),
  corsOrigins: (env.CORS_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean),
};

export function checkConfig(c = config) {
  if (c.jwtSecret.length < 32) throw new Error('JWT_SECRET must be at least 32 characters. See .env.example');
  if (c.isProduction && c.jwtSecret.startsWith('change-me')) throw new Error('Set your own JWT_SECRET before going live');
  if (c.isProduction && c.paymentMode === 'test') throw new Error('PAYMENT_MODE=test is not allowed in production');
  if (c.isProduction && c.otpMode === 'test') throw new Error('OTP_MODE=test is not allowed in production');
}
