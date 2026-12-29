import { Router } from 'express';
import mongoose from 'mongoose';
import { requireUser } from '../lib/auth.js';
import { notFound } from '../lib/errors.js';
import { Work, publicWork } from '../models/Work.js';

export const workRouter = Router();
workRouter.use(requireUser);

workRouter.get('/', async (req, res) => {
  const items = await Work.find({ user: req.user._id }).sort({ updatedAt: -1 }).limit(100).populate('task', 'endsAt');
  res.json({ work: items.map(publicWork) });
});

workRouter.get('/:id', async (req, res) => {
  const item = mongoose.isObjectIdOrHexString(req.params.id) && (await Work.findOne({ _id: req.params.id, user: req.user._id }).populate('task', 'endsAt'));
  if (!item) throw notFound('Work not found');
  res.json({ work: publicWork(item) });
});
