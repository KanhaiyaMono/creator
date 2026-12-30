import mongoose from 'mongoose';

const workSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    task: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', required: true },
    proof: { type: mongoose.Schema.Types.ObjectId, ref: 'Proof' },
    title: { type: String, required: true },
    brand: { type: String, required: true },
    type: { type: String, required: true },
    platform: { type: String, required: true },
    typeLabel: { type: String, required: true },
    rewardPaise: { type: Number, required: true },
    postUrl: { type: String, default: '' },
    screenshotNote: { type: String, default: '' },
    takenAt: { type: Date, default: Date.now },
    sentAt: Date,
    storyStartedAt: Date,
    status: { type: String, enum: ['taken', 'waiting', 'approved', 'sent_back'], default: 'taken' },
    sendBackReason: { type: String, default: '' },
    views: { type: Number, default: 0 },
    viewsMediaUrl: { type: String, default: '' },
    mediaUrl: { type: String, default: '' },
  },
  { timestamps: true },
);
workSchema.index({ user: 1, task: 1 }, { unique: true });

export const Work = mongoose.model('Work', workSchema);

const taskRef = (task) => (task && typeof task === 'object' && task._id ? task._id : task);

export const publicWork = (w) => ({
  id: w.id,
  mediaUrl: w.mediaUrl || '',
  views: w.views || 0,
  viewsMediaUrl: w.viewsMediaUrl || '',
  taskId: taskRef(w.task),
  proofId: w.proof || null,
  title: w.title,
  brand: w.brand,
  type: w.type,
  platform: w.platform,
  typeLabel: w.typeLabel,
  rewardPaise: w.rewardPaise,
  postUrl: w.postUrl,
  screenshotNote: w.screenshotNote,
  takenAt: w.takenAt,
  sentAt: w.sentAt,
  storyStartedAt: w.storyStartedAt,
  status: w.status,
  sendBackReason: w.sendBackReason,
  endsAt: w.task && typeof w.task === 'object' ? w.task.endsAt || null : null,
  updatedAt: w.updatedAt,
});
