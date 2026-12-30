import mongoose from 'mongoose';

const helpSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    userName: { type: String, required: true },
    subject: { type: String, required: true },
    detail: { type: String, default: '' },
    message: { type: String, required: true },
    recordsNote: { type: String, default: '' },
    reply: { type: String, default: '' },
    sentAt: { type: Date, default: Date.now },
    status: { type: String, enum: ['waiting', 'replied'], default: 'waiting' },
    mediaUrl: { type: String, default: '' },
  },
  { timestamps: true },
);

export const HelpRequest = mongoose.model('HelpRequest', helpSchema);

export const publicHelp = (h) => ({
  id: h.id,
  mediaUrl: h.mediaUrl || '',
  userName: h.userName,
  subject: h.subject,
  detail: h.detail,
  message: h.message,
  recordsNote: h.recordsNote,
  reply: h.reply,
  sentAt: h.sentAt,
  status: h.status,
});
