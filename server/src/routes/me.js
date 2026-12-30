import { Router } from 'express';
import { z } from 'zod';
import { requireUser } from '../lib/auth.js';
import { ageOn, isRealDate, todayIST } from '../lib/dates.js';
import { AppError, parse } from '../lib/errors.js';
import { Criteria, defaultCriteria } from '../models/Criteria.js';
import { Notice, publicNotice } from '../models/Notice.js';
import { notify } from '../lib/notify.js';
import { HelpRequest, publicHelp } from '../models/HelpRequest.js';
import { Ledger, publicLedger } from '../models/Ledger.js';
import { OwnerTask, publicOwnerTask } from '../models/OwnerTask.js';
import { Payout, publicPayout } from '../models/Payout.js';
import { Work, publicWork } from '../models/Work.js';
import { User, publicUser } from '../models/User.js';

export const TOPICS = ['Food', 'Fashion', 'Travel', 'Fitness', 'Tech', 'Comedy', 'Study'];
export const APPS = ['Instagram', 'Facebook', 'WhatsApp', 'Snapchat', 'YouTube'];

const details = z.object({
  name: z.string('Enter your name').trim().min(2, 'Enter your full name').max(80, 'That name is too long'),
  dob: z
    .string('Enter your date of birth')
    .refine(isRealDate, 'Enter a real date of birth')
    .refine((d) => d <= todayIST() && ageOn(d) < 110, 'Enter a real date of birth')
    .refine((d) => ageOn(d) >= 18, 'You must be 18 or older to join'),
  city: z.string('Enter your city').trim().min(2, 'Enter your city').max(60, 'That city name is too long'),
  topics: z.array(z.enum(TOPICS)).max(TOPICS.length).default([]),
});

const inviteFrom = (user) => {
  const base = (user.name || 'USER').replace(/[^A-Za-z]/g, '').slice(0, 4).toUpperCase() || 'USER';
  return `${base}${user.phone.slice(-2)}`;
};

async function ensureInvite(user) {
  if (user.inviteCode) return user;
  user.inviteCode = inviteFrom(user);
  await user.save();
  return user;
}

export const meRouter = Router();
meRouter.use(requireUser);

meRouter.get('/', async (req, res) => {
  await ensureInvite(req.user);
  res.json({ user: publicUser(req.user) });
});

meRouter.put('/', async (req, res) => {
  const body = parse(details, req.body);
  req.user.set({ ...body, topics: [...new Set(body.topics)] });
  if (!req.user.accountType) req.user.accountType = 'creator';
  await req.user.save();
  await ensureInvite(req.user);
  res.json({ user: publicUser(req.user) });
});

meRouter.post('/role', async (req, res) => {
  const { accountType } = parse(z.object({ accountType: z.enum(['creator', 'business'], 'Choose earn or own a business') }), req.body);
  req.user.accountType = accountType;
  await req.user.save();
  res.json({ user: publicUser(req.user) });
});

meRouter.put('/apps', async (req, res) => {
  const { apps, handles } = parse(
    z.object({
      apps: z.array(z.enum(APPS)).min(1, 'Connect at least one app'),
      handles: z.record(z.string(), z.string().trim().max(80)).default({}),
    }),
    req.body,
  );
  req.user.connectedApps = [...new Set(apps)];
  req.user.appHandles = handles;
  await req.user.save();
  res.json({ user: publicUser(req.user) });
});

meRouter.get('/qualify', async (req, res) => {
  let criteria = await Criteria.findOne({ key: 'default' });
  if (!criteria) criteria = await Criteria.create(defaultCriteria());
  res.json({ criteria, user: publicUser(req.user) });
});

meRouter.post('/qualify', async (req, res) => {
  if (!req.user.connectedApps?.length) throw new AppError(400, 'APPS_NEEDED', 'Connect at least one app first');
  req.user.qualified = true;
  await req.user.save();
  res.json({ user: publicUser(req.user) });
});

meRouter.put('/pay', async (req, res) => {
  const { pan, upiId } = parse(
    z.object({
      pan: z.string('Enter your PAN').trim().toUpperCase().regex(/^[A-Z]{5}[0-9]{4}[A-Z]$/, 'Enter a valid PAN'),
      upiId: z.string('Enter your UPI ID').trim().min(5, 'Enter your UPI ID').max(80, 'That UPI ID is too long').regex(/^[^\s@]+@[^\s@]+$/, 'Enter a valid UPI ID, like name@bank'),
    }),
    req.body,
  );
  req.user.set({ pan, upiId, payVerified: true });
  await req.user.save();
  res.json({ user: publicUser(req.user) });
});

meRouter.put('/settings', async (req, res) => {
  const body = parse(
    z.object({
      language: z.enum(['English', 'Hindi']).optional(),
      notifyNewTasks: z.boolean().optional(),
      notifyApprovals: z.boolean().optional(),
      notifyHeart: z.boolean().optional(),
    }),
    req.body,
  );
  req.user.set(body);
  await req.user.save();
  res.json({ user: publicUser(req.user) });
});

meRouter.post('/apps/disconnect', async (req, res) => {
  const { app } = parse(z.object({ app: z.enum(APPS) }), req.body);
  req.user.connectedApps = (req.user.connectedApps || []).filter((a) => a !== app);
  const { [app]: gone, ...rest } = req.user.appHandles || {};
  req.user.appHandles = rest;
  await req.user.save();
  res.json({ user: publicUser(req.user) });
});

meRouter.get('/invite', async (req, res) => {
  await ensureInvite(req.user);
  res.json({
    code: req.user.inviteCode,
    joined: req.user.inviteJoined || 0,
    finished: req.user.inviteFinished || 0,
    earnedPaise: req.user.inviteEarnedPaise || 0,
    rewardPaise: 5000,
  });
});

meRouter.post('/invite', async (req, res) => {
  const { code } = parse(z.object({ code: z.string().trim().min(4, 'Enter an invite code') }), req.body);
  if (req.user.invitedBy) throw new AppError(400, 'ALREADY_INVITED', 'An invite is already saved on this account');
  const host = await User.findOne({ inviteCode: code.toUpperCase() });
  if (!host || host.id === req.user.id) throw new AppError(400, 'BAD_CODE', 'That invite code is not valid');
  req.user.invitedBy = host._id;
  host.inviteJoined = (host.inviteJoined || 0) + 1;
  await Promise.all([req.user.save(), host.save()]);
  res.json({ user: publicUser(req.user) });
});

meRouter.get('/notices', async (req, res) => {
  // The "heart ready" notice is made the first time the app asks after the wait ends.
  if (req.user.heartReadyAt && req.user.heartReadyAt <= new Date()) {
    const seen = await Notice.exists({ user: req.user._id, kind: 'heart', createdAt: { $gte: req.user.heartReadyAt } });
    if (!seen) await notify(req.user._id, 'Heart ready to tap', 'Your wait is over. Tap the heart again.', 'heart', 'heart');
  }
  const notices = await Notice.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(50);
  res.json({ notices: notices.map(publicNotice) });
});

meRouter.post('/notices/read', async (req, res) => {
  await Notice.updateMany({ user: req.user._id, read: false }, { $set: { read: true } });
  res.json({ ok: true });
});

export const AD_SECONDS = 30;
const heartCountOf = (user) => Math.max(0, Math.min(100, user.heartCount || (user.heartFull ? 100 : 0)));

meRouter.post('/heart/start', async (req, res) => {
  if (req.user.heartReadyAt && req.user.heartReadyAt > new Date()) {
    throw new AppError(400, 'HEART_WAIT', 'The heart is filling. Come back when the wait is over.');
  }
  if (heartCountOf(req.user) >= 100) {
    req.user.heartCount = 0;
    req.user.heartFull = false;
  }
  req.user.heartStartedAt = new Date();
  await req.user.save();
  res.json({ user: publicUser(req.user), adSeconds: AD_SECONDS });
});

meRouter.post('/heart/finish', async (req, res) => {
  if (req.user.heartReadyAt && req.user.heartReadyAt > new Date()) {
    throw new AppError(400, 'HEART_WAIT', 'The heart is filling. Come back when the wait is over.');
  }
  const watched = req.user.heartStartedAt ? (Date.now() - req.user.heartStartedAt.getTime()) / 1000 : 0;
  if (watched < AD_SECONDS - 1) throw new AppError(400, 'AD_NOT_DONE', 'Watch the full ad to get hearts');
  req.user.heartStartedAt = undefined;
  const next = Math.min(100, heartCountOf(req.user) + 10);
  req.user.heartCount = next;
  req.user.heartFull = next >= 100;
  req.user.heartReadyAt = new Date(Date.now() + 12 * 60 * 60 * 1000);
  if (next >= 100) req.user.heartFullUntil = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await req.user.save();
  await notify(
    req.user._id,
    next >= 100 ? 'Heart is full' : 'You got 10 hearts',
    next >= 100 ? 'Your profile has a gold frame for 7 days.' : 'Come back in 12 hours to fill the heart more.',
    'heart',
    'heart',
  );
  res.json({ user: publicUser(req.user) });
});

meRouter.get('/export', async (req, res) => {
  const mine = { user: req.user._id };
  const [work, ledger, payouts, notices, help, tasks] = await Promise.all([
    Work.find(mine), Ledger.find(mine), Payout.find(mine), Notice.find(mine), HelpRequest.find(mine), OwnerTask.find({ owner: req.user._id }),
  ]);
  res.json({
    exportedAt: new Date(),
    profile: { ...publicUser(req.user), appHandles: req.user.appHandles || {}, joinedAt: req.user.createdAt },
    work: work.map(publicWork),
    payments: ledger.map(publicLedger),
    withdrawals: payouts.map(publicPayout),
    notifications: notices.map(publicNotice),
    helpMessages: help.map(publicHelp),
    businessTasks: tasks.map(publicOwnerTask),
  });
});

meRouter.delete('/', async (req, res) => {
  req.user.status = 'paused';
  await req.user.save();
  res.json({ ok: true });
});
