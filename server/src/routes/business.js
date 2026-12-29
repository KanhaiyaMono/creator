import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { requireUser } from '../lib/auth.js';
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
  const tasks = await OwnerTask.find({ owner: req.user._id }).sort({ createdAt: -1 });
  const ledger = await Ledger.find({ user: req.user._id, kind: { $in: ['business_add', 'business_spend'] } }).sort({ createdAt: -1 }).limit(40);
  res.json({ user: publicUser(req.user), tasks: tasks.map(publicOwnerTask), ledger: ledger.map(publicLedger) });
});

businessRouter.post('/signup', async (req, res) => {
  const { businessName, name, businessType, gst, businessLink } = parse(
    z.object({
      businessName: z.string('Enter the business name').trim().min(2, 'Enter the business name').max(80),
      name: z.string('Enter your name').trim().min(2, 'Enter your name').max(80),
      businessType: z.string('Choose the type of business').trim().min(2, 'Choose the type of business').max(60),
      gst: z.string().trim().max(15).optional().default(''),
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
      payWith: z.string().trim().max(40).optional().default('UPI'),
    }),
    req.body,
  );
  req.user.businessBalancePaise = (req.user.businessBalancePaise || 0) + amountRupees * 100;
  await req.user.save();
  await Ledger.create({ user: req.user._id, title: 'Money added', note: payWith, amountPaise: amountRupees * 100, kind: 'business_add' });
  res.json({ user: publicUser(req.user) });
});

businessRouter.post('/tasks', async (req, res) => {
  const body = parse(
    z.object({
      title: z.string('Enter a task name').trim().min(3, 'Enter a task name').max(60),
      platformLabel: z.string('Choose the app').trim().min(3).max(40),
      instruction: z.string('Write what creators should do').trim().min(8, 'Write what creators should do').max(400),
      slots: z.number('Enter the number of creators').int().min(1).max(1000),
      rewardRupees: z.number('Enter the reward').int().min(10).max(5000),
    }),
    req.body,
  );
  const rewardsPaise = body.slots * body.rewardRupees * 100;
  const totalPaise = rewardsPaise + Math.round(rewardsPaise * 0.1);
  if ((req.user.businessBalancePaise || 0) < totalPaise) throw new AppError(400, 'ADD_MONEY', 'Add money before you start this task');
  const blocked = /subscribe|like \d|follow/i.test(body.instruction);
  const task = await OwnerTask.create({
    owner: req.user._id,
    title: body.title,
    ownerName: req.user.businessName || req.user.name,
    platformLabel: body.platformLabel,
    instruction: body.instruction,
    warning: blocked ? 'Paid likes, follows and subscribes break app rules.' : '',
    totalPaise,
    slots: body.slots,
    rewardPaise: body.rewardRupees * 100,
    allowed: !blocked,
  });
  req.user.businessBalancePaise -= totalPaise;
  await req.user.save();
  await Ledger.create({ user: req.user._id, title: body.title, note: `${body.slots} users, set aside`, amountPaise: -totalPaise, kind: 'business_spend' });
  res.status(201).json({ task: publicOwnerTask(task), user: publicUser(req.user) });
});

businessRouter.get('/tasks/:id', async (req, res) => {
  const task = mongoose.isObjectIdOrHexString(req.params.id) && (await OwnerTask.findOne({ _id: req.params.id, owner: req.user._id }));
  if (!task) throw notFound('Task not found');
  const approved = task.approvedCount || 0;
  const views = task.views || approved * 1200;
  const spentPaise = approved * task.rewardPaise;
  const works = await Work.find({ title: task.title, brand: task.ownerName, status: { $in: ['waiting', 'approved', 'sent_back'] } }).sort({ sentAt: -1, updatedAt: -1 }).limit(12);
  const people = await User.find({ _id: { $in: works.map((work) => work.user) } });
  const names = Object.fromEntries(people.map((person) => [String(person._id), person.name || 'Creator']));
  const posts = works.map((work) => ({
    id: work.id,
    name: shortName(names[String(work.user)]),
    when: postedWhen(work.sentAt || work.updatedAt),
    status: work.status === 'approved' ? 'Approved' : work.status === 'sent_back' ? 'Sent back' : 'Checking',
    views: work.status === 'approved' ? 1200 : 0,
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
