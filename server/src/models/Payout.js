import mongoose from 'mongoose';

const payoutSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    userName: { type: String, required: true },
    upiId: { type: String, required: true },
    tasksApproved: { type: Number, default: 0 },
    amountPaise: { type: Number, required: true },
    status: { type: String, enum: ['ready', 'held', 'paid', 'asked'], default: 'ready' },
    holdReason: { type: String, default: '' },
  },
  { timestamps: true },
);

export const Payout = mongoose.model('Payout', payoutSchema);

export const publicPayout = (p) => ({
  id: p.id,
  userName: p.userName,
  upiId: p.upiId,
  tasksApproved: p.tasksApproved,
  amountPaise: p.amountPaise,
  status: p.status,
  holdReason: p.holdReason,
});
