import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    phone: { type: String, required: true, unique: true }, // 10 digits, India
    role: { type: String, enum: ['creator', 'admin'], default: 'creator' },
    status: { type: String, enum: ['active', 'paused'], default: 'active' },
    accountType: { type: String, enum: ['creator', 'business'] },
    name: String,
    dob: String, // "YYYY-MM-DD"
    city: String,
    topics: [String],
    level: { type: String, enum: ['Starter', 'Silver', 'Gold', 'Star'], default: 'Starter' },
    connectedApps: { type: [String], default: [] },
    appHandles: { type: mongoose.Schema.Types.Mixed, default: {} },
    qualified: { type: Boolean, default: false },
    upiId: { type: String, default: '' },
    pan: { type: String, default: '' },
    payVerified: { type: Boolean, default: false },
    approvedCount: { type: Number, default: 0 },
    rejectedCount: { type: Number, default: 0 },
    inviteCode: { type: String, default: '' },
    invitedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    inviteJoined: { type: Number, default: 0 },
    inviteFinished: { type: Number, default: 0 },
    inviteEarnedPaise: { type: Number, default: 0 },
    language: { type: String, default: 'English' },
    notifyNewTasks: { type: Boolean, default: true },
    notifyApprovals: { type: Boolean, default: true },
    notifyHeart: { type: Boolean, default: true },
    heartReadyAt: Date,
    heartStartedAt: Date,
    heartFull: { type: Boolean, default: false },
    heartCount: { type: Number, default: 0 },
    heartFullUntil: Date,
    businessName: { type: String, default: '' },
    businessType: { type: String, default: '' },
    gst: { type: String, default: '' },
    businessLink: { type: String, default: '' },
    businessBalancePaise: { type: Number, default: 0 },
  },
  { timestamps: true },
);

export const User = mongoose.model('User', userSchema);

export const levelFor = (approved) => (approved >= 50 ? 'Star' : approved >= 25 ? 'Gold' : approved >= 10 ? 'Silver' : 'Starter');

export const publicUser = (u) => {
  const detailsDone = Boolean(u.name && u.dob && u.city);
  const accountType = u.accountType || (detailsDone ? 'creator' : null);
  const creatorReady = accountType === 'creator' && detailsDone && Boolean(u.qualified);
  const businessReady = accountType === 'business' && Boolean(u.businessName);
  return {
    id: u.id,
    phone: u.phone,
    role: u.role,
    accountType,
    name: u.name ?? null,
    dob: u.dob ?? null,
    city: u.city ?? null,
    topics: u.topics,
    level: levelFor(u.approvedCount || 0),
    connectedApps: u.connectedApps || [],
    appHandles: u.appHandles || {},
    qualified: Boolean(u.qualified),
    upiId: u.upiId || '',
    pan: u.pan || '',
    payVerified: Boolean(u.payVerified),
    approvedCount: u.approvedCount || 0,
    rejectedCount: u.rejectedCount || 0,
    inviteCode: u.inviteCode || '',
    invitedBy: Boolean(u.invitedBy),
    inviteJoined: u.inviteJoined || 0,
    inviteFinished: u.inviteFinished || 0,
    inviteEarnedPaise: u.inviteEarnedPaise || 0,
    language: u.language || 'English',
    notifyNewTasks: u.notifyNewTasks !== false,
    notifyApprovals: u.notifyApprovals !== false,
    notifyHeart: u.notifyHeart !== false,
    heartReadyAt: u.heartReadyAt || null,
    heartFull: Boolean(u.heartFull) || (u.heartCount || 0) >= 100,
    heartCount: Math.max(0, Math.min(100, u.heartCount || (u.heartFull ? 100 : 0))),
    heartFullUntil: u.heartFullUntil || null,
    businessName: u.businessName || '',
    businessType: u.businessType || '',
    gst: u.gst || '',
    businessLink: u.businessLink || '',
    businessBalancePaise: u.businessBalancePaise || 0,
    onboarded: detailsDone,
    ready: creatorReady || businessReady,
  };
};
