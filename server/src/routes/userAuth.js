import { Router } from 'express';
import { z } from 'zod';
import { createToken } from '../lib/auth.js';
import { AppError, parse } from '../lib/errors.js';
import { consumeOtp, sendOtp } from '../lib/otp.js';
import { User, publicUser } from '../models/User.js';
import { authLimit, intent, otpCode, phone } from './authShared.js';

const adminPhone = () => new AppError(403, 'ADMIN_ONLY', 'This number is for the admin team. Use the admin login.');
const already = () => new AppError(409, 'ALREADY_EXISTS', 'This number already has an account. Please log in.');
const missing = () => new AppError(404, 'NO_ACCOUNT', 'No account found. Please sign up.');

async function assertUserPhone(number, mode) {
  const user = await User.findOne({ phone: number });
  if (user?.role === 'admin') throw adminPhone();
  if (mode === 'signup' && user) throw already();
  if (mode === 'login' && !user) throw missing();
  if (user && user.status !== 'active') throw new AppError(403, 'ACCOUNT_PAUSED', 'Your account is paused. Please contact help.');
  return user;
}

async function start(mode, req, res) {
  const body = parse(z.object({ phone }), req.body);
  await assertUserPhone(body.phone, mode);
  res.json({ ...(await sendOtp(body.phone)), intent: mode });
}

export const userAuthRouter = Router();
userAuthRouter.use(authLimit);

userAuthRouter.post('/signup', (req, res) => start('signup', req, res));
userAuthRouter.post('/login', (req, res) => start('login', req, res));
userAuthRouter.post('/otp', async (req, res) => {
  const body = parse(z.object({ phone }), req.body);
  const user = await User.findOne({ phone: body.phone });
  await start(user ? 'login' : 'signup', req, res);
});

userAuthRouter.post('/verify', async (req, res) => {
  const body = parse(z.object({ phone, code: otpCode, intent }), req.body);
  const mode = body.intent || ((await User.findOne({ phone: body.phone })) ? 'login' : 'signup');
  await assertUserPhone(body.phone, mode);
  await consumeOtp(body.phone, body.code);

  let user;
  if (mode === 'signup') {
    try {
      user = await User.create({ phone: body.phone, role: 'creator' });
    } catch (err) {
      if (err.code === 11000) throw already();
      throw err;
    }
  } else {
    user = await User.findOne({ phone: body.phone });
  }
  if (!user) throw missing();
  if (user.role === 'admin') throw adminPhone();
  if (user.status !== 'active') throw new AppError(403, 'ACCOUNT_PAUSED', 'Your account is paused. Please contact help.');
  res.json({ token: createToken(user, 'user'), user: publicUser(user) });
});
