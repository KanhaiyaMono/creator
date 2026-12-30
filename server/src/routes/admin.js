import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { requireAdmin, requireUser } from '../lib/auth.js';
import { PLATFORM_FOR, STEPS, countApproval, publish, refundAll } from '../lib/campaigns.js';
import { notify, notifyNewTask } from '../lib/notify.js';
import { endOfDayIST, isRealDate, todayIST } from '../lib/dates.js';
import { notFound, parse } from '../lib/errors.js';
import { Criteria, defaultCriteria } from '../models/Criteria.js';
import { HelpRequest, publicHelp } from '../models/HelpRequest.js';
import { OwnerTask, publicOwnerTask } from '../models/OwnerTask.js';
import { Payout, publicPayout } from '../models/Payout.js';
import { Ledger } from '../models/Ledger.js';
import { Proof, publicProof } from '../models/Proof.js';
import { TASK_TYPES, Task, publicTask } from '../models/Task.js';
import { User, levelFor } from '../models/User.js';
import { Work } from '../models/Work.js';


const newTask = z
  .object({
    title: z.string('Enter a task name').trim().min(3, 'Enter a task name').max(60, 'Keep the task name under 60 letters'),
    brand: z.string('Enter the brand name').trim().min(2, 'Enter the brand name').max(60, 'That brand name is too long'),
    type: z.enum(TASK_TYPES, 'Choose what users should do'),
    caption: z.string().trim().max(2000, 'That caption is too long').default(''),
    mediaUrl: z.union([z.literal(''), z.url({ protocol: /^https$/, error: 'The file link must start with https://' })]).default(''),
    rewardRupees: z.number('Enter the reward').int('Use whole rupees').min(1, 'The reward must be at least ₹1').max(100000, 'That reward is too high'),
    slots: z.number('Enter the number of users').int('Use a whole number').min(1, 'At least 1 user is needed').max(10000, 'That is too many users'),
    lastDay: z.string('Choose the last day').refine(isRealDate, 'Choose the last day').refine((d) => d >= todayIST(), 'The last day cannot be in the past'),
    brandPaid: z.literal(true, 'Confirm that the brand has paid first'),
  })
  .refine((t) => t.type === 'make_reel' || t.mediaUrl, { path: ['mediaUrl'], message: 'Add the link to the video or photo' });

const adminTask = (t) => ({ ...publicTask(t), slotsTaken: t.slotsTaken, status: t.status });
const adminUser = (u) => ({
  id: u.id,
  phone: u.phone,
  name: u.name || u.phone,
  level: u.level || 'Starter',
  connectedApps: u.connectedApps || [],
  approvedCount: u.approvedCount || 0,
  rejectedCount: u.rejectedCount || 0,
  status: u.status,
  role: u.role,
});

const oid = (id) => mongoose.isObjectIdOrHexString(id);

async function getCriteria() {
  let doc = await Criteria.findOne({ key: 'default' });
  if (!doc) doc = await Criteria.create(defaultCriteria());
  return doc;
}

export const adminRouter = Router();
adminRouter.use(requireUser, requireAdmin);

adminRouter.get('/overview', async (req, res) => {
  const [tasks, proofs, ownerTasks, payouts, help] = await Promise.all([
    Task.find(),
    Proof.find({ status: 'waiting' }).sort({ sentAt: 1 }),
    OwnerTask.find({ status: 'pending' }),
    Payout.find(),
    HelpRequest.find({ status: 'waiting' }),
  ]);
  const live = tasks.filter((t) => t.status === 'live' && t.endsAt >= new Date());
  const placesTaken = live.reduce((n, t) => n + t.slotsTaken, 0);
  const placesTotal = live.reduce((n, t) => n + t.slots, 0);
  const rewardsTaken = live.reduce((n, t) => n + t.slotsTaken * t.rewardPaise, 0);
  const rewardsOpen = live.reduce((n, t) => n + Math.max(0, t.slots - t.slotsTaken) * t.rewardPaise, 0);
  const readyPay = payouts.filter((p) => p.status === 'ready').reduce((n, p) => n + p.amountPaise, 0);
  const heldPay = payouts.filter((p) => p.status === 'held' || p.status === 'asked').reduce((n, p) => n + p.amountPaise, 0);
  const next = [...live].sort((a, b) => a.endsAt - b.endsAt)[0];
  const mostFilled = [...live].sort((a, b) => b.slotsTaken / b.slots - a.slotsTaken / a.slots)[0];
  res.json({
    postsToCheck: proofs.length,
    oldestProofAt: proofs[0]?.sentAt || null,
    ownerTasksToApprove: ownerTasks.length,
    ownerTasksSetAsidePaise: ownerTasks.reduce((n, t) => n + t.totalPaise, 0),
    helpWaiting: help.length,
    payoutsOnHold: payouts.filter((p) => p.status === 'held' || p.status === 'asked').length,
    payoutsOnHoldPaise: heldPay,
    rewardsTakenPaise: rewardsTaken,
    rewardsOpenPaise: rewardsOpen,
    readyToPayPaise: readyPay,
    serviceFeePaise: Math.round(rewardsTaken * 0.1),
    liveTasks: live.length,
    placesTaken,
    placesTotal,
    nextToEnd: next ? { title: next.title, endsAt: next.endsAt } : null,
    mostFilled: mostFilled ? { title: mostFilled.title, slotsTaken: mostFilled.slotsTaken, slots: mostFilled.slots } : null,
  });
});

adminRouter.get('/tasks', async (req, res) => {
  const tasks = await Task.find().sort({ createdAt: -1 }).limit(200);
  res.json({ tasks: tasks.map(adminTask) });
});

adminRouter.post('/tasks', async (req, res) => {
  const { rewardRupees, lastDay, brandPaid, ...rest } = parse(newTask, req.body);
  const task = await Task.create({
    ...rest,
    steps: STEPS[rest.type],
    platform: PLATFORM_FOR[rest.type] || 'instagram',
    rewardPaise: rewardRupees * 100,
    endsAt: endOfDayIST(lastDay),
    createdBy: req.user._id,
  });
  await notifyNewTask(task);
  res.status(201).json({ task: adminTask(task) });
});

adminRouter.patch('/tasks/:id', async (req, res) => {
  const { status } = parse(z.object({ status: z.enum(['live', 'paused'], 'Choose live or paused') }), req.body);
  const task = oid(req.params.id) && (await Task.findByIdAndUpdate(req.params.id, { status }, { returnDocument: 'after' }));
  if (!task) throw notFound('Task not found');
  res.json({ task: adminTask(task) });
});

adminRouter.get('/proofs', async (req, res) => {
  const proofs = await Proof.find({ status: 'waiting' }).sort({ sentAt: -1 });
  res.json({ proofs: proofs.map(publicProof) });
});

adminRouter.post('/proofs/:id/approve', async (req, res) => {
  const proof = oid(req.params.id) && (await Proof.findById(req.params.id));
  if (!proof || proof.status !== 'waiting') throw notFound('Proof not found');
  proof.status = 'approved';
  await proof.save();
  const work = await Work.findOne({ proof: proof._id });
  if (work && work.status !== 'approved') {
    work.status = 'approved';
    await work.save();
    await countApproval(work.task);
    const stale = await Ledger.findOne({ user: work.user, kind: 'pending', title: work.title, amountPaise: work.rewardPaise });
    if (stale) await stale.deleteOne();
  }
  if (proof.user) {
    const user = await User.findById(proof.user);
    if (user) {
      user.approvedCount = (user.approvedCount || 0) + 1;
      user.level = levelFor(user.approvedCount);
      await user.save();
      await Ledger.create({ user: user._id, title: proof.taskTitle, note: 'Paid in wallet', amountPaise: proof.rewardPaise, kind: 'earn' });
      await notify(user._id, 'Post approved', `${proof.taskTitle} is approved. The reward is in your wallet.`, 'pay', 'wallet');
      if (user.invitedBy && user.approvedCount === 1) {
        const host = await User.findById(user.invitedBy);
        if (host) {
          host.inviteFinished = (host.inviteFinished || 0) + 1;
          host.inviteEarnedPaise = (host.inviteEarnedPaise || 0) + 5000;
          await host.save();
          await Ledger.create({ user: host._id, title: 'Invite reward', note: user.name, amountPaise: 5000, kind: 'invite' });
          await notify(host._id, 'Invite reward', `${user.name} finished a first task. 50 coins are in your wallet.`, 'pay', 'wallet');
        }
      }
    }
  }
  res.json({ proof: publicProof(proof) });
});

adminRouter.post('/proofs/:id/send-back', async (req, res) => {
  const { reason } = parse(z.object({ reason: z.string().trim().min(2, 'Pick a reason') }), req.body);
  const proof = oid(req.params.id) && (await Proof.findById(req.params.id));
  if (!proof || proof.status !== 'waiting') throw notFound('Proof not found');
  proof.status = 'sent_back';
  proof.sendBackReason = reason;
  await proof.save();
  const work = await Work.findOne({ proof: proof._id });
  if (work) {
    work.status = 'sent_back';
    work.sendBackReason = reason;
    await work.save();
  }
  if (proof.user) {
    await User.updateOne({ _id: proof.user }, { $inc: { rejectedCount: 1 } });
    await notify(proof.user, 'Post sent back', reason, 'proof', work ? `work:${work.id}` : '');
  }
  res.json({ proof: publicProof(proof) });
});

adminRouter.get('/owner-tasks', async (req, res) => {
  const tasks = await OwnerTask.find({ status: 'pending' }).sort({ createdAt: 1 });
  res.json({ tasks: tasks.map(publicOwnerTask) });
});

adminRouter.post('/owner-tasks/:id/approve', async (req, res) => {
  const task = oid(req.params.id) && (await OwnerTask.findById(req.params.id));
  if (!task || task.status !== 'pending') throw notFound('Task not found');
  if (!task.allowed) throw notFound('This task must be sent back');
  const approved = await OwnerTask.findOneAndUpdate({ _id: task._id, status: 'pending' }, { status: 'approved' }, { returnDocument: 'after' });
  if (!approved) throw notFound('Task not found');
  if (approved.owner) await notifyNewTask(await publish(approved, req.user._id));
  res.json({ task: publicOwnerTask(approved) });
});

adminRouter.post('/owner-tasks/:id/send-back', async (req, res) => {
  const task = oid(req.params.id) && (await OwnerTask.findById(req.params.id));
  if (!task || task.status !== 'pending') throw notFound('Task not found');
  const back = await OwnerTask.findOneAndUpdate({ _id: task._id, status: 'pending' }, { status: 'sent_back', refundedPaise: task.owner ? task.totalPaise : 0 }, { returnDocument: 'after' });
  if (!back) throw notFound('Task not found');
  await refundAll(back);
  res.json({ task: publicOwnerTask(back) });
});

adminRouter.get('/payouts', async (req, res) => {
  const payouts = await Payout.find({ status: { $ne: 'paid' } }).sort({ createdAt: 1 });
  res.json({ payouts: payouts.map(publicPayout) });
});

adminRouter.post('/payouts/pay-ready', async (req, res) => {
  const due = await Payout.find({ status: 'ready' });
  const result = await Payout.updateMany({ _id: { $in: due.map((p) => p._id) }, status: 'ready' }, { $set: { status: 'paid' } });
  for (const p of due) if (p.user) await notify(p.user, 'Withdrawal paid', `${p.amountPaise / 100} coins were sent to ${p.upiId}.`, 'pay', 'wallet');
  res.json({ paid: result.modifiedCount });
});

adminRouter.post('/payouts/:id/ask', async (req, res) => {
  const payout = oid(req.params.id) && (await Payout.findById(req.params.id));
  if (!payout || !['held', 'asked'].includes(payout.status)) throw notFound('Payout not found');
  payout.status = 'asked';
  await payout.save();
  res.json({ payout: publicPayout(payout) });
});

adminRouter.get('/users', async (req, res) => {
  const users = await User.find({ role: 'creator' }).sort({ createdAt: -1 }).limit(200);
  res.json({ users: users.map(adminUser) });
});

adminRouter.patch('/users/:id', async (req, res) => {
  const { status } = parse(z.object({ status: z.enum(['active', 'paused'], 'Choose active or paused') }), req.body);
  const user = oid(req.params.id) && (await User.findOneAndUpdate({ _id: req.params.id, role: 'creator' }, { status }, { returnDocument: 'after' }));
  if (!user) throw notFound('User not found');
  res.json({ user: adminUser(user) });
});

adminRouter.get('/criteria', async (req, res) => {
  const criteria = await getCriteria();
  res.json({ criteria });
});

adminRouter.put('/criteria', async (req, res) => {
  const body = parse(
    z.object({
      apps: z.record(z.string(), z.object({
        minFollowers: z.number().int().min(0),
        minPosts: z.number().int().min(0),
        minAgeMonths: z.number().int().min(0),
        alsoNeeded: z.string(),
        noMinimum: z.boolean(),
      })),
      holdSuddenJump: z.boolean(),
      recheckMonthly: z.boolean(),
      oneAccountPerPhone: z.boolean(),
    }),
    req.body,
  );
  const criteria = await Criteria.findOneAndUpdate({ key: 'default' }, { $set: body }, { upsert: true, returnDocument: 'after' });
  res.json({ criteria });
});

adminRouter.get('/help', async (req, res) => {
  const requests = await HelpRequest.find().sort({ sentAt: -1 });
  res.json({ requests: requests.map(publicHelp) });
});

adminRouter.post('/help/:id/reply', async (req, res) => {
  const { reply } = parse(z.object({ reply: z.string().trim().min(2, 'Write a reply') }), req.body);
  const item = oid(req.params.id) && (await HelpRequest.findById(req.params.id));
  if (!item) throw notFound('Help request not found');
  item.reply = reply;
  item.status = 'replied';
  await item.save();
  if (item.user) await notify(item.user, 'Help replied', reply, 'help', 'help');
  res.json({ request: publicHelp(item) });
});
