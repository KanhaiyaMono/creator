import mongoose from 'mongoose';

const noticeSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true },
    body: { type: String, default: '' },
    kind: { type: String, default: 'info' },
    target: { type: String, default: '' },
    read: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export const Notice = mongoose.model('Notice', noticeSchema);

export const publicNotice = (n) => ({
  id: n.id,
  title: n.title,
  body: n.body,
  kind: n.kind,
  target: n.target || '',
  read: n.read,
  createdAt: n.createdAt,
});
