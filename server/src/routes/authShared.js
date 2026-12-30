import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { config } from '../config.js';

export const phone = z.string('Enter your mobile number').trim().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number');
export const otpCode = z.string('Enter the code').regex(/^\d{6}$/, 'Enter the 6-digit code');
export const intent = z.enum(['signup', 'login']).optional();

export const authLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: config.isProduction ? 30 : 1000,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: { code: 'TOO_MANY_TRIES', message: 'Too many tries. Please wait 15 minutes.' } },
});
