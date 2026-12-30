import mongoose from 'mongoose';

const ledgerSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true },
    note: { type: String, default: '' },
    amountPaise: { type: Number, required: true },
    kind: { type: String, enum: ['earn', 'pending', 'withdraw', 'business_add', 'business_spend', 'business_refund', 'invite'], required: true },
  },
  { timestamps: true },
);

export const Ledger = mongoose.model('Ledger', ledgerSchema);

export const publicLedger = (row) => ({
  id: row.id,
  title: row.title,
  note: row.note,
  amountPaise: row.amountPaise,
  kind: row.kind,
  createdAt: row.createdAt,
});
