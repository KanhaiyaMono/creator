import { Router } from 'express';
import { z } from 'zod';
import { requireUser } from '../lib/auth.js';
import { parse } from '../lib/errors.js';
import { HelpRequest, publicHelp } from '../models/HelpRequest.js';
import { OwnerTask } from '../models/OwnerTask.js';
import { Work } from '../models/Work.js';
import { ownMedia } from './media.js';

const ANSWERS = {
  'My post was rejected': 'Open My work to see the reason. Most posts can be fixed and sent again before the deadline.',
  'Reward not received': 'Approved rewards sit in your wallet. Withdraw when you have at least 100 coins.',
  'Withdrawal problem': 'The name on the UPI account must match your profile. We never ask for your UPI PIN.',
  'Report a bad task': 'Tell us which task felt wrong. We pause tasks that break app rules.',
};

const OWNER_ANSWERS = {
  'My task was sent back': 'Open the task to see the reason. The money for a task we send back returns to your balance.',
  'Payment problem': 'Open Payments and bills to see every payment. Tell us the date and amount if one is missing.',
  'Problem with a post': 'Tell us which task and what is wrong with the post. Our team checks it.',
};
const answersFor = (user) => (user.accountType === 'business' ? OWNER_ANSWERS : ANSWERS);

export const helpRouter = Router();
helpRouter.use(requireUser);

helpRouter.get('/', async (req, res) => {
  const [requests, work] = await Promise.all([
    HelpRequest.find({ user: req.user._id }).sort({ sentAt: -1 }).limit(20),
    req.user.accountType === 'business'
      ? OwnerTask.find({ owner: req.user._id }).sort({ updatedAt: -1 }).limit(30)
      : Work.find({ user: req.user._id }).sort({ updatedAt: -1 }).limit(30),
  ]);
  res.json({
    answers: answersFor(req.user),
    tasks: work.map((w) => ({ id: w.id, title: w.title })),
    requests: requests.map(publicHelp),
  });
});

helpRouter.post('/', async (req, res) => {
  const body = parse(
    z.object({
      subject: z.enum(Object.keys(answersFor(req.user)), 'Choose the problem'),
      mediaUrl: z.string().max(200).default(''),
      taskTitle: z.string().trim().max(80).default(''),
      message: z.string('Write what happened').trim().min(4, 'Write what happened').max(1000, 'That message is too long'),
    }),
    req.body,
  );
  await ownMedia(req.user, body.mediaUrl);
  const item = await HelpRequest.create({
    mediaUrl: body.mediaUrl,
    user: req.user._id,
    userName: req.user.name || req.user.phone,
    subject: body.subject,
    detail: [body.subject, body.taskTitle].filter(Boolean).join(' · '),
    message: body.message,
    recordsNote: answersFor(req.user)[body.subject],
  });
  res.status(201).json({ request: publicHelp(item) });
});
