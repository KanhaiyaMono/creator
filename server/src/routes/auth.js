import { Router } from 'express';
import { z } from 'zod';
import { createToken } from '../lib/auth.js';
import { AppError, parse } from '../lib/errors.js';
import { consumeOtp, sendOtp } from '../lib/otp.js';
import { User, publicUser } from '../models/User.js';
import { authLimit, otpCode, phone } from './authShared.js';

export const authRouter = Router();
authRouter.use(authLimit);

authRouter.post('/otp', async (req, res) => {
  const body = parse(z.object({ phone }), req.body);
  res.json(await sendOtp(body.phone));
});

authRouter.post('/verify', async (req, res) => {
  const body = parse(z.object({ phone, code: otpCode }), req.body);
  await consumeOtp(body.phone, body.code);

  const user = await User.findOneAndUpdate(
    { phone: body.phone },
    { $setOnInsert: { phone: body.phone } },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
  );
  if (user.status !== 'active') throw new AppError(403, 'ACCOUNT_PAUSED', 'Your account is paused. Please contact help.');
  res.json({ token: createToken(user), user: publicUser(user) });
});
