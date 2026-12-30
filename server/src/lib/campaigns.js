import { Ledger } from '../models/Ledger.js';
import { OwnerTask } from '../models/OwnerTask.js';
import { Task } from '../models/Task.js';
import { User } from '../models/User.js';
import { Work } from '../models/Work.js';

export const STEPS = {
  post_video: ['Save the video', 'Copy the caption', 'Post it as a reel with the paid partnership label', 'Paste your reel link here'],
  story_24h: ['Save the photo or video', 'Add it to your story with the paid partnership label', 'Keep it up for the full 24 hours', 'Send a screenshot of your story'],
  make_reel: ['Film your own video', 'Show the brand clearly', 'Post it with the paid partnership label', 'Paste your reel link here'],
  facebook_post: ['Save the photo', 'Copy the caption', 'Post it on Facebook with the paid partnership label', 'Paste the post link here'],
  whatsapp_clip: ['Save the clip', 'Put it on your WhatsApp status', 'Keep it up for 24 hours', 'Send a screenshot'],
  snapchat_story: ['Save the photo', 'Add it to your Snapchat story', 'Keep it up for 24 hours', 'Send a screenshot'],
  comment: ['Look at the ad in the app', 'Write what you honestly think'],
  youtube_feedback: ['Watch the full video', 'Write private feedback', 'Send your notes here'],
};

export const PLATFORM_FOR = {
  post_video: 'instagram', story_24h: 'instagram', make_reel: 'instagram', comment: 'instagram',
  facebook_post: 'facebook', whatsapp_clip: 'whatsapp', snapchat_story: 'snapchat', youtube_feedback: 'youtube',
};

export function typeForLabel(label) {
  if (/feedback|comment/i.test(label)) return 'comment';
  if (/story/i.test(label)) return 'story_24h';
  if (/make a reel/i.test(label)) return 'make_reel';
  return 'post_video';
}

// Puts an approved owner task in front of creators.
export async function publish(ownerTask, adminId) {
  const type = typeForLabel(ownerTask.platformLabel);
  const endsAt = new Date(Date.now() + 10 * 86400000);
  const task = await Task.create({
    title: ownerTask.title,
    brand: ownerTask.ownerName,
    type,
    platform: PLATFORM_FOR[type],
    steps: type === 'post_video' && !/\.(mp4|mov|webm|3gp)$/.test(ownerTask.mediaUrl || '') && ownerTask.mediaUrl
      ? ['Save the photo', 'Copy the caption', 'Post it on Instagram with the paid partnership label', 'Paste your post link here']
      : STEPS[type],
    caption: ownerTask.instruction,
    mediaUrl: ownerTask.mediaUrl || '',
    rewardPaise: ownerTask.rewardPaise,
    slots: ownerTask.slots,
    endsAt,
    createdBy: adminId,
    ownerTask: ownerTask._id,
  });
  ownerTask.set({ task: task._id, endsAt });
  await ownerTask.save();
  return task;
}

async function giveBack(ownerTask, amountPaise, note) {
  if (!ownerTask.owner || amountPaise <= 0) return;
  await User.updateOne({ _id: ownerTask.owner }, { $inc: { businessBalancePaise: amountPaise } });
  await Ledger.create({ user: ownerTask.owner, title: ownerTask.title, note, amountPaise, kind: 'business_refund' });
}

export const refundAll = (ownerTask) => giveBack(ownerTask, ownerTask.totalPaise, 'Task sent back, money returned');

// Closes a live task and returns the rewards for places nobody took.
// Places already taken stay set aside until their proof is checked.
export async function endCampaign(ownerTask) {
  const task = await Task.findOneAndUpdate({ _id: ownerTask.task }, { status: 'paused' }, { returnDocument: 'after' });
  if (!task) return null;
  const refundPaise = Math.max(0, task.slots - task.slotsTaken) * ownerTask.rewardPaise;
  const ended = await OwnerTask.findOneAndUpdate(
    { _id: ownerTask._id, status: 'approved' },
    { status: 'ended', refundedPaise: refundPaise },
    { returnDocument: 'after' },
  );
  if (ended) await giveBack(ended, refundPaise, 'Unused places, money returned');
  return ended;
}

export async function endExpired(ownerId) {
  const due = await OwnerTask.find({ owner: ownerId, status: 'approved', task: { $ne: null }, endsAt: { $lte: new Date() } });
  for (const t of due) await endCampaign(t);
}

export async function countApproval(taskId) {
  const task = await Task.findById(taskId).select('ownerTask');
  if (task?.ownerTask) await OwnerTask.updateOne({ _id: task.ownerTask }, { $inc: { approvedCount: 1 } });
}

export const campaignWork = (t) => (t.task ? { task: t.task } : { title: t.title, brand: t.ownerName });

export async function campaignViews(t) {
  const rows = await Work.find({ ...campaignWork(t), views: { $gt: 0 } }).select('views');
  return rows.reduce((n, w) => n + w.views, 0) || t.views || 0;
}
