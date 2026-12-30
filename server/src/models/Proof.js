import mongoose from 'mongoose';

const proofSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    task: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', required: true },
    userName: { type: String, required: true },
    taskTitle: { type: String, required: true },
    brand: { type: String, required: true },
    typeLabel: { type: String, required: true },
    rewardPaise: { type: Number, required: true },
    postUrl: { type: String, default: '' },
    screenshotNote: { type: String, default: '' },
    sentAt: { type: Date, default: Date.now },
    status: { type: String, enum: ['waiting', 'approved', 'sent_back'], default: 'waiting' },
    sendBackReason: { type: String, default: '' },
    mediaUrl: { type: String, default: '' },
  },
  { timestamps: true },
);

export const Proof = mongoose.model('Proof', proofSchema);

export const publicProof = (p) => ({
  id: p.id,
  mediaUrl: p.mediaUrl || '',
  userName: p.userName,
  taskTitle: p.taskTitle,
  brand: p.brand,
  typeLabel: p.typeLabel,
  rewardPaise: p.rewardPaise,
  postUrl: p.postUrl,
  screenshotNote: p.screenshotNote,
  sentAt: p.sentAt,
  status: p.status,
  sendBackReason: p.sendBackReason,
});
