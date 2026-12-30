import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { config } from '../config.js';
import { requireUser } from '../lib/auth.js';
import { campaignViews, campaignWork, endCampaign, endExpired } from '../lib/campaigns.js';
import { ownMedia } from './media.js';
import { AppError, notFound, parse } from '../lib/errors.js';
import { Ledger, publicLedger } from '../models/Ledger.js';
import { OwnerTask, publicOwnerTask } from '../models/OwnerTask.js';
import { User, publicUser } from '../models/User.js';
import { Work } from '../models/Work.js';

export const businessRouter = Router();
businessRouter.use(requireUser, (req, res, next) => {
  if (req.method === 'POST' && req.path === '/signup') return next();
  if (publicUser(req.user).accountType !== 'business') throw new AppError(403, 'BUSINESS_ONLY', 'Switch to a business account first');
  next();
});

businessRouter.get('/', async (req, res) => {
  await endExpired(req.user._id);
  req.user = await User.findById(req.user._id);
  const tasks = await OwnerTask.find({ owner: req.user._id }).sort({ createdAt: -1 });
  const ledger = await Ledger.find({ user: req.user._id, kind: { $in: ['business_add', 'business_spend', 'business_refund'] } }).sort({ createdAt: -1 }).limit(200);
  res.json({ user: publicUser(req.user), tasks: tasks.map(publicOwnerTask), ledger: ledger.map(publicLedger), testPayments: config.paymentMode === 'test' });
});

businessRouter.post('/signup', async (req, res) => {
  const { businessName, name, businessType, gst, businessLink } = parse(
    z.object({
      businessName: z.string('Enter the business name').trim().min(2, 'Enter the business name').max(80),
      name: z.string('Enter your name').trim().min(2, 'Enter your name').max(80),
      businessType: z.string('Choose the type of business').trim().min(2, 'Choose the type of business').max(60),
      gst: z.string().trim().toUpperCase().refine((g) => !g || /^[0-9A-Z]{15}$/.test(g), 'The GST number must have 15 letters and numbers').optional().default(''),
      businessLink: z.string().trim().max(80).optional().default(''),
    }),
    req.body,
  );
  req.user.set({ accountType: 'business', businessName, name, businessType, gst, businessLink, qualified: true });
  await req.user.save();
  res.json({ user: publicUser(req.user) });
});

businessRouter.post('/money', async (req, res) => {
  const { amountRupees, payWith } = parse(
    z.object({
      amountRupees: z.number('Enter the amount').int('Use whole coins').min(100, 'Add at least 100 coins').max(500000, 'That amount is too high'),
      payWith: z.string().trim().max(60).optional().default('UPI'),
    }),
    req.body,
  );
  if (config.paymentMode !== 'test') throw new AppError(503, 'PAYMENTS_OFF', 'Payments are not available yet');
  req.user = await User.findByIdAndUpdate(req.user._id, { $inc: { businessBalancePaise: amountRupees * 100 } }, { returnDocument: 'after' });
  await Ledger.create({ user: req.user._id, title: 'Money added', note: payWith, amountPaise: amountRupees * 100, kind: 'business_add' });
  res.json({ user: publicUser(req.user) });
});

businessRouter.post('/tasks', async (req, res) => {
  const body = parse(
    z.object({
      title: z.string('Enter a task name').trim().min(3, 'Enter a task name').max(60),
      platformLabel: z.string('Choose the app').trim().min(3).max(40),
      instruction: z.string('Write what creators should do').trim().min(8, 'Write what creators should do').max(400),
      slots: z.number('Enter the number of users').int('Use a whole number of users').min(1, 'At least 1 user is needed').max(1000, 'Choose up to 1,000 users'),
      rewardRupees: z.number('Enter the reward').int('Use whole coins').min(10, 'The reward must be at least 10 coins').max(5000, 'The reward can be up to 5,000 coins'),
      mediaUrl: z.string().max(200).default(''),
    }),
    req.body,
  );
  const rewardsPaise = body.slots * body.rewardRupees * 100;
  const totalPaise = rewardsPaise + Math.round(rewardsPaise * 0.1);
  await ownMedia(req.user, body.mediaUrl);
  const paid = await User.findOneAndUpdate(
    { _id: req.user._id, businessBalancePaise: { $gte: totalPaise } },
    { $inc: { businessBalancePaise: -totalPaise } },
    { returnDocument: 'after' },
  );
  if (!paid) throw new AppError(400, 'ADD_MONEY', 'Add money before you start this task');
  req.user = paid;
  const blocked = /subscribe|like \d|follow/i.test(body.instruction);
  const task = await OwnerTask.create({
    owner: req.user._id,
    title: body.title,
    ownerName: req.user.businessName || req.user.name,
    platformLabel: body.platformLabel,
    instruction: body.instruction,
    mediaUrl: body.mediaUrl,
    warning: blocked ? 'Paid likes, follows and subscribes break app rules.' : '',
    totalPaise,
    slots: body.slots,
    rewardPaise: body.rewardRupees * 100,
    allowed: !blocked,
  });
  await Ledger.create({ user: req.user._id, title: body.title, note: `${body.slots} users, set aside`, amountPaise: -totalPaise, kind: 'business_spend' });
  res.status(201).json({ task: publicOwnerTask(task), user: publicUser(req.user) });
});

businessRouter.post('/tasks/:id/end', async (req, res) => {
  const task = mongoose.isObjectIdOrHexString(req.params.id) && (await OwnerTask.findOne({ _id: req.params.id, owner: req.user._id }));
  if (!task) throw notFound('Task not found');
  const ended = task.status === 'approved' && task.task && (await endCampaign(task));
  if (!ended) throw new AppError(400, 'NOT_LIVE', 'Only a live task can be ended');
  res.json({ task: publicOwnerTask(ended), user: publicUser(await User.findById(req.user._id)) });
});

businessRouter.get('/tasks/:id', async (req, res) => {
  await endExpired(req.user._id);
  const task = mongoose.isObjectIdOrHexString(req.params.id) && (await OwnerTask.findOne({ _id: req.params.id, owner: req.user._id }));
  if (!task) throw notFound('Task not found');
  const approved = task.approvedCount || 0;
  const views = await campaignViews(task);
  const spentPaise = approved * task.rewardPaise;
  const works = await Work.find({ ...campaignWork(task), status: { $in: ['waiting', 'approved', 'sent_back'] } }).sort({ sentAt: -1, updatedAt: -1 }).limit(100);
  const people = await User.find({ _id: { $in: works.map((work) => work.user) } });
  const names = Object.fromEntries(people.map((person) => [String(person._id), person.name || 'Creator']));
  const posts = works.map((work) => ({
    id: work.id,
    name: shortName(names[String(work.user)]),
    when: postedWhen(work.sentAt || work.updatedAt),
    status: work.status === 'approved' ? 'Approved' : work.status === 'sent_back' ? 'Sent back' : 'Checking',
    views: work.views || 0,
    viewsMediaUrl: work.viewsMediaUrl || '',
    postUrl: work.postUrl || '',
    mediaUrl: work.mediaUrl || '',
    feedback: work.type === 'comment' || work.type === 'youtube_feedback' ? work.screenshotNote : '',
  }));
  res.json({
    task: publicOwnerTask(task),
    posts,
    results: {
      approved,
      views,
      spentPaise,
      costPerThousandPaise: views ? Math.round((spentPaise / views) * 1000) : 0,
    },
  });
});

function shortName(name) {
  const parts = String(name || 'Creator').trim().split(/\s+/);
  return parts.length > 1 ? `${parts[0]} ${parts[1][0]}.` : parts[0];
}

function postedWhen(iso) {
  if (!iso) return 'Posted recently';
  const days = Math.round((Date.now() - new Date(iso).getTime()) / 86400000);
  if (days <= 0) return 'Posted today';
  if (days === 1) return 'Posted yesterday';
  return `Posted ${new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short' })}`;
}
