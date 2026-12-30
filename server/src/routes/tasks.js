import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { requireUser } from '../lib/auth.js';
import { AppError, notFound, parse } from '../lib/errors.js';
import { APP_FOR_PLATFORM, TYPE_LABELS } from '../lib/labels.js';
import { Ledger } from '../models/Ledger.js';
import { notify } from '../lib/notify.js';
import { ownMedia } from './media.js';
import { Proof } from '../models/Proof.js';
import { TASK_TYPES, Task, publicTask } from '../models/Task.js';
import { publicUser } from '../models/User.js';
import { Work, publicWork } from '../models/Work.js';

export const tasksRouter = Router();
tasksRouter.use(requireUser, (req, res, next) => {
  const user = publicUser(req.user);
  if (!user.onboarded) throw new AppError(403, 'DETAILS_NEEDED', 'Please fill in your details first');
  if (!user.qualified) throw new AppError(403, 'QUALIFY_NEEDED', 'Please connect your apps and check that you qualify');
  next();
});

const open = () => ({ status: 'live', endsAt: { $gt: new Date() }, $expr: { $lt: ['$slotsTaken', '$slots'] } });
const oid = (id) => mongoose.isObjectIdOrHexString(id);

tasksRouter.get('/', async (req, res) => {
  const { type, platform } = parse(z.object({ type: z.enum(TASK_TYPES).optional(), platform: z.string().optional() }), req.query);
  const tasks = await Task.find({ ...open(), ...(type && { type }), ...(platform && { platform }) }).sort({ createdAt: -1 }).limit(50);
  const taken = await Work.find({ user: req.user._id }).select('task status');
  const mine = Object.fromEntries(taken.map((w) => [String(w.task), w.status]));
  res.json({ tasks: tasks.map((t) => ({ ...publicTask(t), myStatus: mine[t.id] || null })) });
});

tasksRouter.get('/:id', async (req, res) => {
  if (!oid(req.params.id)) throw notFound('This task is full or has ended');
  const work = await Work.findOne({ user: req.user._id, task: req.params.id });
  const task = await Task.findOne(work ? { _id: req.params.id } : { _id: req.params.id, ...open() });
  if (!task) throw notFound('This task is full or has ended');
  res.json({ task: { ...publicTask(task), myStatus: work?.status || null, workId: work?.id || null, work: work ? publicWork(work) : null } });
});

tasksRouter.post('/:id/take', async (req, res) => {
  if (!oid(req.params.id)) throw notFound('This task is full or has ended');
  const existing = await Work.findOne({ user: req.user._id, task: req.params.id });
  if (existing) return res.json({ work: publicWork(existing) });

  const task = await Task.findOneAndUpdate(
    { _id: req.params.id, ...open() },
    { $inc: { slotsTaken: 1 } },
    { returnDocument: 'after' },
  );
  if (!task) throw notFound('This task is full or has ended');

  const need = APP_FOR_PLATFORM[task.platform];
  if (need && !(req.user.connectedApps || []).includes(need) && task.platform !== 'youtube' && task.type !== 'comment') {
    await Task.updateOne({ _id: task._id }, { $inc: { slotsTaken: -1 } });
    throw new AppError(400, 'APP_NEEDED', `Connect ${need} before taking this task`);
  }

  const work = await Work.create({
    user: req.user._id,
    task: task._id,
    title: task.title,
    brand: task.brand,
    type: task.type,
    platform: task.platform,
    typeLabel: TYPE_LABELS[task.type] || task.type,
    rewardPaise: task.rewardPaise,
  });
  await Ledger.create({ user: req.user._id, title: task.title, note: 'In progress', amountPaise: task.rewardPaise, kind: 'pending' });
  res.status(201).json({ work: publicWork(work), task: publicTask(task) });
});

tasksRouter.post('/:id/story-start', async (req, res) => {
  const work = oid(req.params.id) && (await Work.findOne({ user: req.user._id, task: req.params.id }));
  if (!work) throw notFound('Take this task first');
  if (!work.storyStartedAt) {
    work.storyStartedAt = new Date();
    await work.save();
  }
  res.json({ work: publicWork(work) });
});

tasksRouter.post('/:id/proof', async (req, res) => {
  const { postUrl, screenshotNote, mediaUrl } = parse(
    z.object({
      postUrl: z.string().trim().max(300).default(''),
      screenshotNote: z.string().trim().max(1000).default(''),
      mediaUrl: z.string().max(200).default(''),
    }),
    req.body,
  );
  if (!postUrl && !screenshotNote && !mediaUrl) throw new AppError(400, 'PROOF_NEEDED', 'Paste the post link or add a screenshot note');

  const work = oid(req.params.id) && (await Work.findOne({ user: req.user._id, task: req.params.id }));
  if (!work) throw notFound('Take this task first');
  if (work.status === 'waiting' || work.status === 'approved') throw new AppError(400, 'ALREADY_SENT', 'This proof is already with us');

  await ownMedia(req.user, mediaUrl);

  const proof = await Proof.create({
    mediaUrl,
    user: req.user._id,
    task: work.task,
    userName: req.user.name,
    taskTitle: work.title,
    brand: work.brand,
    typeLabel: work.typeLabel,
    rewardPaise: work.rewardPaise,
    postUrl,
    screenshotNote,
  });
  work.set({ proof: proof._id, mediaUrl, postUrl, screenshotNote, sentAt: new Date(), status: 'waiting', sendBackReason: '' });
  await work.save();
  await notify(req.user._id, 'Proof sent', `${work.title} is in review.`, 'proof', `work:${work.id}`);
  res.json({ work: publicWork(work) });
});

// Creators report how many people saw an approved post, with a screenshot as proof.
tasksRouter.post('/:id/views', async (req, res) => {
  const { views, mediaUrl } = parse(
    z.object({
      views: z.number('Enter the number of views').int('Enter a whole number').min(1, 'Enter the number of views').max(100000000, 'That number is too high'),
      mediaUrl: z.string('Add a screenshot of your views').min(1, 'Add a screenshot of your views').max(200),
    }),
    req.body,
  );
  const work = oid(req.params.id) && (await Work.findOne({ user: req.user._id, task: req.params.id }));
  if (!work) throw notFound('Take this task first');
  if (work.status !== 'approved') throw new AppError(400, 'NOT_APPROVED', 'You can add views after the post is approved');
  await ownMedia(req.user, mediaUrl, ['image']);
  work.set({ views, viewsMediaUrl: mediaUrl });
  await work.save();
  res.json({ work: publicWork(work) });
});
