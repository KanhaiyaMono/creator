import crypto from 'node:crypto';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { config } from '../config.js';
import { createToken } from '../lib/auth.js';
import { AppError, badRequest, parse } from '../lib/errors.js';
import { sendOtpSms } from '../lib/sms.js';
import { Otp } from '../models/Otp.js';
import { User, publicUser } from '../models/User.js';

const OTP_LIFE = 5 * 60 * 1000;
const RESEND_WAIT = 30 * 1000;
const HOUR = 60 * 60 * 1000;
const MAX_PER_HOUR = 5;
const MAX_TRIES = 5;

const phone = z.string('Enter your mobile number').trim().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number');
const hash = (number, code) => crypto.createHmac('sha256', config.jwtSecret).update(`${number}:${code}`).digest('hex');
const tooMany = (message) => new AppError(429, 'TOO_MANY_TRIES', message);

export const authRouter = Router();

authRouter.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: config.isProduction ? 30 : 1000,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: { code: 'TOO_MANY_TRIES', message: 'Too many tries. Please wait 15 minutes.' } },
  }),
);

authRouter.post('/otp', async (req, res) => {
  const body = parse(z.object({ phone }), req.body);
  const now = new Date();
  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');

  const old = await Otp.findOne({ phone: body.phone });
  const sameWindow = Boolean(old && now - old.windowStart < HOUR);
  if (old && now - old.sentAt < RESEND_WAIT) throw tooMany('Please wait 30 seconds before asking for a new code');
  if (sameWindow && old.sentInWindow >= MAX_PER_HOUR) throw tooMany('Too many codes sent. Please try again in an hour.');

  const next = {
    codeHash: hash(body.phone, code),
    expiresAt: new Date(now.getTime() + OTP_LIFE),
    attempts: 0,
    sentAt: now,
    windowStart: sameWindow ? old.windowStart : now,
    sentInWindow: sameWindow ? old.sentInWindow + 1 : 1,
    purgeAt: new Date(now.getTime() + HOUR),
  };
  try {
    // Matching on the old "sentAt" stops two quick taps from both sending an SMS.
    if (old) {
      const saved = await Otp.updateOne({ _id: old._id, sentAt: old.sentAt }, { $set: next });
      if (saved.matchedCount === 0) throw tooMany('Please wait 30 seconds before asking for a new code');
    } else {
      await Otp.create({ phone: body.phone, ...next });
    }
  } catch (err) {
    if (err.code === 11000) throw tooMany('Please wait 30 seconds before asking for a new code');
    throw err;
  }

  await sendOtpSms(body.phone, code);
  res.json({ sent: true, resendAfterSeconds: RESEND_WAIT / 1000, ...(config.otpMode === 'test' && { testCode: code }) });
});

authRouter.post('/verify', async (req, res) => {
  const body = parse(z.object({ phone, code: z.string('Enter the code').regex(/^\d{6}$/, 'Enter the 6-digit code') }), req.body);

  // Count the try first, so many guesses at the same time cannot slip through.
  const otp = await Otp.findOneAndUpdate(
    { phone: body.phone, codeHash: { $ne: null }, expiresAt: { $gt: new Date() }, attempts: { $lt: MAX_TRIES } },
    { $inc: { attempts: 1 } },
    { returnDocument: 'after' },
  );
  if (!otp) throw badRequest('CODE_EXPIRED', 'This code no longer works. Please ask for a new one.');

  const right = Buffer.from(otp.codeHash, 'hex');
  const given = Buffer.from(hash(body.phone, body.code), 'hex');
  if (!crypto.timingSafeEqual(right, given)) throw badRequest('WRONG_CODE', 'That code is not right. Please check and try again.');

  // A code can be used once.
  const used = await Otp.updateOne({ _id: otp._id, codeHash: otp.codeHash }, { $set: { codeHash: null } });
  if (used.modifiedCount === 0) throw badRequest('CODE_EXPIRED', 'This code no longer works. Please ask for a new one.');

  const user = await User.findOneAndUpdate(
    { phone: body.phone },
    { $setOnInsert: { phone: body.phone } },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
  );
  if (user.status !== 'active') throw new AppError(403, 'ACCOUNT_PAUSED', 'Your account is paused. Please contact help.');
  res.json({ token: createToken(user), user: publicUser(user) });
});
