import { Router } from 'express';
import { z } from 'zod';
import { requireUser } from '../lib/auth.js';
import { AppError, parse } from '../lib/errors.js';
import { Ledger, publicLedger } from '../models/Ledger.js';
import { Payout } from '../models/Payout.js';
import { User } from '../models/User.js';
import { Work } from '../models/Work.js';

export const walletRouter = Router();
walletRouter.use(requireUser);

async function totals(userId) {
  const [works, payouts, owner] = await Promise.all([
    Work.find({ user: userId }),
    Payout.find({ user: userId }),
    User.findById(userId).select('inviteEarnedPaise'),
  ]);
  const readyPaise = works.filter((w) => w.status === 'approved').reduce((n, w) => n + w.rewardPaise, owner?.inviteEarnedPaise || 0);
  const pendingItems = works.filter((w) => w.status === 'waiting' || w.status === 'taken');
  const pendingPaise = pendingItems.reduce((n, w) => n + w.rewardPaise, 0);
  const withdrawnPaise = payouts.filter((p) => p.status !== 'held').reduce((n, p) => n + p.amountPaise, 0);
  return {
    readyPaise: Math.max(0, readyPaise - withdrawnPaise),
    pendingPaise,
    pendingCount: pendingItems.length,
    withdrawnPaise,
  };
}

walletRouter.get('/', async (req, res) => {
  const money = await totals(req.user._id);
  const ledger = await Ledger.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(40);
  res.json({
    ...money,
    upiId: req.user.upiId || '',
    minWithdrawPaise: 10000,
    ledger: ledger.map(publicLedger),
  });
});

walletRouter.post('/withdraw', async (req, res) => {
  const { amountPaise, upiId } = parse(
    z.object({
      amountPaise: z.number('Enter the amount').int('Use whole coins').min(10000, 'Minimum withdrawal is 100 coins'),
      upiId: z.string('Enter your UPI ID').trim().min(5, 'Enter your UPI ID').max(80).regex(/^[^\s@]+@[^\s@]+$/, 'Enter a valid UPI ID, like name@bank'),
    }),
    req.body,
  );
  if (!req.user.payVerified) throw new AppError(400, 'PAY_VERIFY', 'Verify PAN and UPI before you withdraw');
  const money = await totals(req.user._id);
  if (amountPaise > money.readyPaise) throw new AppError(400, 'NOT_ENOUGH', 'That is more than you can withdraw');

  req.user.upiId = upiId;
  await req.user.save();
  const payout = await Payout.create({
    user: req.user._id,
    userName: req.user.name,
    upiId,
    tasksApproved: req.user.approvedCount || 0,
    amountPaise,
    status: 'ready',
  });
  await Ledger.create({ user: req.user._id, title: 'Withdrawn to UPI', note: upiId, amountPaise: -amountPaise, kind: 'withdraw' });
  res.json({ payout: { id: payout.id, amountPaise, upiId, status: payout.status }, wallet: await totals(req.user._id) });
});
