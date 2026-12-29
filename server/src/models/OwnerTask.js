import mongoose from 'mongoose';

const ownerTaskSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    title: { type: String, required: true },
    ownerName: { type: String, required: true },
    platformLabel: { type: String, required: true },
    instruction: { type: String, required: true },
    warning: { type: String, default: '' },
    totalPaise: { type: Number, required: true },
    slots: { type: Number, required: true },
    rewardPaise: { type: Number, required: true },
    approvedCount: { type: Number, default: 0 },
    views: { type: Number, default: 0 },
    allowed: { type: Boolean, default: true },
    status: { type: String, enum: ['pending', 'approved', 'sent_back'], default: 'pending' },
  },
  { timestamps: true },
);

export const OwnerTask = mongoose.model('OwnerTask', ownerTaskSchema);

export const publicOwnerTask = (t) => ({
  id: t.id,
  title: t.title,
  ownerName: t.ownerName,
  platformLabel: t.platformLabel,
  instruction: t.instruction,
  warning: t.warning,
  totalPaise: t.totalPaise,
  slots: t.slots,
  rewardPaise: t.rewardPaise,
  approvedCount: t.approvedCount || 0,
  views: t.views || 0,
  allowed: t.allowed,
  status: t.status,
  createdAt: t.createdAt,
});
