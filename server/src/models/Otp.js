import mongoose from 'mongoose';

// One row per phone number. MongoDB removes it by itself after "purgeAt".
const otpSchema = new mongoose.Schema({
  phone: { type: String, required: true, unique: true },
  codeHash: { type: String, default: null }, // null once used
  expiresAt: { type: Date, required: true },
  attempts: { type: Number, default: 0 },
  sentAt: { type: Date, required: true },
  windowStart: { type: Date, required: true },
  sentInWindow: { type: Number, default: 1 },
  purgeAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
});

export const Otp = mongoose.model('Otp', otpSchema);
