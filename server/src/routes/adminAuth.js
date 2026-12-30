import { Router } from 'express';
import { z } from 'zod';
import { config } from '../config.js';
import { createToken } from '../lib/auth.js';
import { AppError, parse } from '../lib/errors.js';
import { consumeOtp, sendOtp } from '../lib/otp.js';
import { User, publicUser } from '../models/User.js';
import { authLimit, intent, otpCode, phone } from './authShared.js';

const already = () => new AppError(409, 'ALREADY_EXISTS', 'This admin number is already set up. Please log in.');
const missing = () => new AppError(404, 'NO_ACCOUNT', 'No admin account found. Please sign up.');
const notAdmin = () => new AppError(403, 'ADMIN_ONLY', 'Only the admin team can do this');

async function assertAdminPhone(number, mode) {
  if (config.adminPhone && number !== config.adminPhone) throw notAdmin();
  const user = await User.findOne({ phone: number });
  const otherAdmin = await User.findOne({ role: 'admin', phone: { $ne: number } });
  if (mode === 'signup') {
    if (user?.role === 'admin') throw already();
    if (otherAdmin) throw notAdmin();
    if (user && user.role !== 'admin') throw new AppError(409, 'ALREADY_EXISTS', 'This number is already a user account');
  }
  if (mode === 'login') {
    if (!user || user.role !== 'admin') throw missing();
    if (user.status !== 'active') throw new AppError(403, 'ACCOUNT_PAUSED', 'Your account is paused. Please contact help.');
  }
  return user;
}

async function start(mode, req, res) {
  const body = parse(z.object({ phone }), req.body);
  await assertAdminPhone(body.phone, mode);
  res.json({ ...(await sendOtp(body.phone)), intent: mode });
}

export const adminAuthRouter = Router();
adminAuthRouter.use(authLimit);

adminAuthRouter.post('/signup', (req, res) => start('signup', req, res));
adminAuthRouter.post('/login', (req, res) => start('login', req, res));
adminAuthRouter.post('/otp', async (req, res) => {
  const body = parse(z.object({ phone }), req.body);
  const user = await User.findOne({ phone: body.phone, role: 'admin' });
  await start(user ? 'login' : 'signup', req, res);
});

adminAuthRouter.post('/verify', async (req, res) => {
  const body = parse(z.object({ phone, code: otpCode, intent }), req.body);
  const existing = await User.findOne({ phone: body.phone });
  const mode = body.intent || (existing?.role === 'admin' ? 'login' : 'signup');
  await assertAdminPhone(body.phone, mode);
  await consumeOtp(body.phone, body.code);

  const user =
    mode === 'signup'
      ? await User.findOneAndUpdate(
          { phone: body.phone },
          { $set: { phone: body.phone, role: 'admin', status: 'active' } },
          { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
        )
      : await User.findOne({ phone: body.phone, role: 'admin' });
  if (!user || user.role !== 'admin') throw missing();
  if (user.status !== 'active') throw new AppError(403, 'ACCOUNT_PAUSED', 'Your account is paused. Please contact help.');
  res.json({ token: createToken(user, 'admin'), user: publicUser(user) });
});
