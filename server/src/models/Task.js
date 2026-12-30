import mongoose from 'mongoose';

// Paid likes, follows and subscribes are left out on purpose:
// they break the rules of Instagram and YouTube.
export const TASK_TYPES = ['post_video', 'story_24h', 'make_reel', 'facebook_post', 'whatsapp_clip', 'snapchat_story', 'comment', 'youtube_feedback'];
export const PLATFORMS = ['instagram', 'facebook', 'whatsapp', 'snapchat', 'youtube'];

const wholeNumber = { validator: Number.isInteger, message: '{PATH} must be a whole number' };

const taskSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    brand: { type: String, required: true },
    type: { type: String, enum: TASK_TYPES, required: true },
    platform: { type: String, enum: PLATFORMS, default: 'instagram' },
    steps: { type: [String], required: true },
    caption: { type: String, default: '' },
    mediaUrl: { type: String, default: '' },
    rewardPaise: { type: Number, required: true, min: 100, validate: wholeNumber }, // 100 paise = 1 rupee
    slots: { type: Number, required: true, min: 1, validate: wholeNumber },
    slotsTaken: { type: Number, default: 0, min: 0 },
    endsAt: { type: Date, required: true },
    status: { type: String, enum: ['live', 'paused'], default: 'live' },
    ownerTask: { type: mongoose.Schema.Types.ObjectId, ref: 'OwnerTask' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);
taskSchema.index({ status: 1, endsAt: 1 });

export const Task = mongoose.model('Task', taskSchema);

export const publicTask = (t) => ({
  id: t.id,
  title: t.title,
  brand: t.brand,
  type: t.type,
  platform: t.platform,
  steps: t.steps,
  caption: t.caption,
  mediaUrl: t.mediaUrl,
  rewardPaise: t.rewardPaise,
  slots: t.slots,
  slotsLeft: Math.max(0, t.slots - t.slotsTaken),
  endsAt: t.endsAt,
});
