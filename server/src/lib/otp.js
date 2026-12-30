import crypto from 'node:crypto';
import { config } from '../config.js';
import { sendOtpSms } from './sms.js';
import { AppError, badRequest } from './errors.js';
import { Otp } from '../models/Otp.js';

const OTP_LIFE = 5 * 60 * 1000;
const RESEND_WAIT = 30 * 1000;
const HOUR = 60 * 60 * 1000;
const MAX_PER_HOUR = 5;
const MAX_TRIES = 5;

const hash = (number, code) => crypto.createHmac('sha256', config.jwtSecret).update(`${number}:${code}`).digest('hex');
const tooMany = (message) => new AppError(429, 'TOO_MANY_TRIES', message);

export async function sendOtp(phone) {
  const now = new Date();
  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');

  const old = await Otp.findOne({ phone });
  const sameWindow = Boolean(old && now - old.windowStart < HOUR);
  if (old && now - old.sentAt < RESEND_WAIT) throw tooMany('Please wait 30 seconds before asking for a new code');
  if (sameWindow && old.sentInWindow >= MAX_PER_HOUR) throw tooMany('Too many codes sent. Please try again in an hour.');

  const next = {
    codeHash: hash(phone, code),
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
      await Otp.create({ phone, ...next });
    }
  } catch (err) {
    if (err.code === 11000) throw tooMany('Please wait 30 seconds before asking for a new code');
    throw err;
  }

  await sendOtpSms(phone, code);
  return { sent: true, resendAfterSeconds: RESEND_WAIT / 1000, ...(config.otpMode === 'test' && { testCode: code }) };
}

export async function consumeOtp(phone, code) {
  // Count the try first, so many guesses at the same time cannot slip through.
  const otp = await Otp.findOneAndUpdate(
    { phone, codeHash: { $ne: null }, expiresAt: { $gt: new Date() }, attempts: { $lt: MAX_TRIES } },
    { $inc: { attempts: 1 } },
    { returnDocument: 'after' },
  );
  if (!otp) throw badRequest('CODE_EXPIRED', 'This code no longer works. Please ask for a new one.');

  const right = Buffer.from(otp.codeHash, 'hex');
  const given = Buffer.from(hash(phone, code), 'hex');
  if (!crypto.timingSafeEqual(right, given)) throw badRequest('WRONG_CODE', 'That code is not right. Please check and try again.');

  // A code can be used once.
  const used = await Otp.updateOne({ _id: otp._id, codeHash: otp.codeHash }, { $set: { codeHash: null } });
  if (used.modifiedCount === 0) throw badRequest('CODE_EXPIRED', 'This code no longer works. Please ask for a new one.');
}
