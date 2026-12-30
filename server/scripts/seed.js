// Makes the admin user and sample data. Safe to run again.
import mongoose from 'mongoose';
import { checkConfig, config } from '../src/config.js';
import { endOfDayIST, todayIST } from '../src/lib/dates.js';
import { Criteria, defaultCriteria } from '../src/models/Criteria.js';
import { HelpRequest } from '../src/models/HelpRequest.js';
import { OwnerTask } from '../src/models/OwnerTask.js';
import { Payout } from '../src/models/Payout.js';
import { Proof } from '../src/models/Proof.js';
import { Task } from '../src/models/Task.js';
import { User } from '../src/models/User.js';

checkConfig();
const phone = process.env.ADMIN_PHONE || '';
if (!/^[6-9]\d{9}$/.test(phone)) throw new Error('Set ADMIN_PHONE in .env to a 10-digit mobile number');

await mongoose.connect(config.mongoUrl, { serverSelectionTimeoutMS: 5000 });
const admin = await User.findOneAndUpdate({ phone }, { $set: { role: 'admin' } }, { upsert: true, returnDocument: 'after' });
console.log(`Admin ready: ${phone}`);

if (config.isProduction) {
  console.log('Sample data is skipped in production');
} else {
  const day = (n) => endOfDayIST(todayIST(new Date(Date.now() + n * 86400000)));
  const label = 'with the paid partnership label';
  const base = { createdBy: admin._id };

  if ((await Task.countDocuments()) === 0) {
    await Task.create([
      { ...base, title: 'Post our launch video', brand: 'Zipwheel', type: 'post_video', caption: 'Meet the new Zipwheel bicycle. #ad', mediaUrl: '/api/v1/media/samples/launch.mp4', rewardPaise: 30000, slots: 60, endsAt: day(10), steps: ['Save the video', 'Copy the caption', `Post it as a reel ${label}`, 'Paste your reel link here'] },
      { ...base, title: 'Festive sale photo', brand: 'Loomlane', type: 'story_24h', mediaUrl: '/api/v1/media/samples/sale.jpg', rewardPaise: 8000, slots: 100, endsAt: day(7), steps: ['Save the photo', `Add it to your story ${label}`, 'Keep it up for the full 24 hours', 'Send a screenshot at the start and at the end'] },
      { ...base, title: 'My evening chai', brand: 'Kettle Street Chai', type: 'make_reel', caption: 'Chai time with Kettle Street. #ad', rewardPaise: 45000, slots: 40, endsAt: day(5), steps: ['Film 15 to 30 seconds of your own chai break', 'Show the pack clearly at least once', `Post it ${label}`, 'Paste your reel link here'] },
      { ...base, title: 'Share the festive post', brand: 'Loomlane', type: 'facebook_post', platform: 'facebook', caption: 'Festive looks from Loomlane. #ad', mediaUrl: '/api/v1/media/samples/festive.jpg', rewardPaise: 12000, slots: 40, endsAt: day(8), steps: ['Save the photo', 'Copy the caption', `Post it on your Facebook page ${label}`, 'Paste the post link here'] },
      { ...base, title: 'WhatsApp status clip', brand: 'Tiffin Trail', type: 'whatsapp_clip', platform: 'whatsapp', mediaUrl: '/api/v1/media/samples/clip.mp4', rewardPaise: 6000, slots: 80, endsAt: day(6), steps: ['Save the clip', 'Put it on your WhatsApp status', 'Keep it up for 24 hours', 'Send a screenshot'] },
      { ...base, title: 'Snap the new pack', brand: 'Zipwheel', type: 'snapchat_story', platform: 'snapchat', mediaUrl: '/api/v1/media/samples/pack.jpg', rewardPaise: 7000, slots: 50, endsAt: day(4), steps: ['Save the photo', 'Add it to your Snapchat story', 'Keep it up for 24 hours', 'Send a screenshot'] },
      { ...base, title: 'Tell us what you think', brand: 'Kettle Street Chai', type: 'comment', platform: 'instagram', rewardPaise: 4000, slots: 70, endsAt: day(9), steps: ['Open the brand post in the app', 'Write a real comment about the product', 'Send a screenshot of your comment'] },
      { ...base, title: 'Watch and give feedback', brand: 'Bright Coaching', type: 'youtube_feedback', platform: 'youtube', mediaUrl: '/api/v1/media/samples/class.mp4', rewardPaise: 9000, slots: 30, endsAt: day(11), steps: ['Watch the full video', 'Write private feedback for the creator', 'Send your notes here'] },
    ]);
    console.log('Added sample tasks');
  }

  const extra = [
    { ...base, title: 'Share the festive post', brand: 'Loomlane', type: 'facebook_post', platform: 'facebook', caption: 'Festive looks from Loomlane. #ad', mediaUrl: '/api/v1/media/samples/festive.jpg', rewardPaise: 12000, slots: 40, endsAt: day(8), steps: ['Save the photo', 'Copy the caption', `Post it on your Facebook page ${label}`, 'Paste the post link here'] },
    { ...base, title: 'WhatsApp status clip', brand: 'Tiffin Trail', type: 'whatsapp_clip', platform: 'whatsapp', mediaUrl: '/api/v1/media/samples/clip.mp4', rewardPaise: 6000, slots: 80, endsAt: day(6), steps: ['Save the clip', 'Put it on your WhatsApp status', 'Keep it up for 24 hours', 'Send a screenshot'] },
    { ...base, title: 'Snap the new pack', brand: 'Zipwheel', type: 'snapchat_story', platform: 'snapchat', mediaUrl: '/api/v1/media/samples/pack.jpg', rewardPaise: 7000, slots: 50, endsAt: day(4), steps: ['Save the photo', 'Add it to your Snapchat story', 'Keep it up for 24 hours', 'Send a screenshot'] },
    { ...base, title: 'Tell us what you think', brand: 'Kettle Street Chai', type: 'comment', platform: 'instagram', rewardPaise: 4000, slots: 70, endsAt: day(9), steps: ['Open the brand post in the app', 'Write a real comment about the product', 'Send a screenshot of your comment'] },
    { ...base, title: 'Watch and give feedback', brand: 'Bright Coaching', type: 'youtube_feedback', platform: 'youtube', mediaUrl: '/api/v1/media/samples/class.mp4', rewardPaise: 9000, slots: 30, endsAt: day(11), steps: ['Watch the full video', 'Write private feedback for the creator', 'Send your notes here'] },
  ];
  for (const task of extra) {
    if (!(await Task.findOne({ title: task.title }))) await Task.create(task);
  }

  // Older sample tasks pointed at links that do not exist.
  for (const old of await Task.find({ mediaUrl: /^https:\/\/example\.com\// })) {
    const name = old.mediaUrl.split('/').pop();
    const known = ['launch.mp4', 'ride.mp4', 'sale.jpg', 'festive.jpg', 'clip.mp4', 'pack.jpg', 'class.mp4'].includes(name);
    old.mediaUrl = `/api/v1/media/samples/${known ? name : name.endsWith('.mp4') ? 'launch.mp4' : 'sale.jpg'}`;
    await old.save();
  }
  await Task.updateOne({ title: 'Tell us what you think', mediaUrl: '' }, { $set: { mediaUrl: '/api/v1/media/samples/chai.jpg' } });

  await Task.updateOne({ title: 'Post our launch video', slotsTaken: 0 }, { $set: { slotsTaken: 35 } });
  await Task.updateOne({ title: 'Festive sale photo', slotsTaken: 0 }, { $set: { slotsTaken: 60 } });
  await Task.updateOne({ title: 'My evening chai', slotsTaken: 0 }, { $set: { slotsTaken: 28 } });

  const sampleUsers = [
    { phone: '9000000101', name: 'Asha M.', dob: '2001-06-14', city: 'Lucknow', topics: ['Food'], accountType: 'creator', qualified: true, payVerified: true, pan: 'ABCDE1234F', level: 'Silver', connectedApps: ['Instagram', 'Facebook', 'WhatsApp'], approvedCount: 14, rejectedCount: 1, upiId: 'asha@upi', inviteCode: 'ASHA50', inviteJoined: 5, inviteFinished: 3, inviteEarnedPaise: 15000 },
    { phone: '9000000102', name: 'Meera S.', level: 'Starter', connectedApps: ['Instagram'], approvedCount: 9, rejectedCount: 0, upiId: 'meera@upi' },
    { phone: '9000000103', name: 'Kavya R.', level: 'Starter', connectedApps: ['Instagram', 'WhatsApp'], approvedCount: 6, rejectedCount: 1, upiId: 'kavya@upi' },
    { phone: '9000000104', name: 'Rohan K.', level: 'Starter', connectedApps: ['Instagram', 'Facebook'], approvedCount: 4, rejectedCount: 0, upiId: 'rohan@upi' },
    { phone: '9000000105', name: 'Imran A.', level: 'Starter', connectedApps: ['Snapchat', 'WhatsApp'], approvedCount: 3, rejectedCount: 0, upiId: 'imran@upi' },
    { phone: '9000000106', name: 'Vikram P.', level: 'Starter', connectedApps: ['Instagram'], approvedCount: 8, rejectedCount: 5, upiId: 'vp99@upi', status: 'paused' },
    { phone: '9000000107', name: 'Sunil D.', level: 'Starter', connectedApps: ['Facebook'], approvedCount: 2, rejectedCount: 1, upiId: 'sunil@upi' },
  ];
  for (const u of sampleUsers) {
    await User.findOneAndUpdate({ phone: u.phone }, { $set: { ...u, role: 'creator', accountType: u.accountType || 'creator', qualified: u.qualified ?? true } }, { upsert: true });
  }

  const users = Object.fromEntries((await User.find({ role: 'creator' })).map((u) => [u.name, u]));
  const tasks = Object.fromEntries((await Task.find()).map((t) => [t.title, t]));

  if ((await Proof.countDocuments()) === 0 && tasks['My evening chai'] && tasks['Post our launch video'] && tasks['Festive sale photo']) {
    const hoursAgo = (h) => new Date(Date.now() - h * 3600000);
    await Proof.create([
      { user: users['Asha M.']?._id, task: tasks['My evening chai']._id, userName: 'Asha M.', taskTitle: 'My evening chai', brand: 'Kettle Street Chai', typeLabel: 'Instagram reel', rewardPaise: 45000, postUrl: 'instagram.com/reel/sample-1', screenshotNote: 'Screenshot sent by Asha M.', sentAt: hoursAgo(3) },
      { user: users['Rohan K.']?._id, task: tasks['Post our launch video']._id, userName: 'Rohan K.', taskTitle: 'Launch video', brand: 'Zipwheel', typeLabel: 'Instagram reel', rewardPaise: 30000, postUrl: 'instagram.com/reel/sample-2', screenshotNote: 'Screenshot sent by Rohan K.', sentAt: hoursAgo(5) },
      { user: users['Meera S.']?._id, task: tasks['Festive sale photo']._id, userName: 'Meera S.', taskTitle: 'Festive sale photo', brand: 'Loomlane', typeLabel: 'Instagram story', rewardPaise: 8000, postUrl: 'instagram.com/stories/sample-3', screenshotNote: 'Screenshot sent by Meera S.', sentAt: hoursAgo(7) },
      { user: users['Imran A.']?._id, task: tasks['My evening chai']._id, userName: 'Imran A.', taskTitle: 'Street food walk', brand: 'Tiffin Trail', typeLabel: 'Instagram reel', rewardPaise: 10000, postUrl: 'instagram.com/reel/sample-4', screenshotNote: 'Screenshot sent by Imran A.', sentAt: hoursAgo(20) },
    ]);
    console.log('Added sample proofs');
  }

  if ((await OwnerTask.countDocuments()) === 0) {
    await OwnerTask.create([
      { title: 'Post our new kaju katli video', ownerName: 'Ganga Sweets', platformLabel: 'Instagram reel', instruction: 'Post the given video with the caption and paid partnership label.', totalPaise: 550000, slots: 50, rewardPaise: 10000, allowed: true },
      { title: 'Show your study desk', ownerName: 'Bright Coaching', platformLabel: '24-hour Instagram story', instruction: 'Post a photo of your study desk with the class poster.', totalPaise: 264000, slots: 40, rewardPaise: 6000, allowed: true },
      { title: 'Grow my gaming channel', ownerName: 'Pixel Bhai', platformLabel: 'YouTube', instruction: 'Subscribe to my channel and like 3 videos.', warning: 'Paid subscribes and likes break YouTube rules.', totalPaise: 220000, slots: 200, rewardPaise: 1000, allowed: false },
    ]);
    console.log('Added sample owner tasks');
  }

  if ((await Payout.countDocuments()) === 0) {
    await Payout.create([
      { userName: 'Meera S.', upiId: 'meera@upi', tasksApproved: 9, amountPaise: 215000, status: 'ready' },
      { userName: 'Asha M.', upiId: 'asha@upi', tasksApproved: 14, amountPaise: 124000, status: 'ready' },
      { userName: 'Kavya R.', upiId: 'kavya@upi', tasksApproved: 6, amountPaise: 98000, status: 'ready' },
      { userName: 'Rohan K.', upiId: 'rohan@upi', tasksApproved: 4, amountPaise: 60000, status: 'ready' },
      { userName: 'Imran A.', upiId: 'imran@upi', tasksApproved: 3, amountPaise: 35000, status: 'ready' },
      { userName: 'Vikram P.', upiId: 'vp99@upi', tasksApproved: 8, amountPaise: 180000, status: 'held', holdReason: 'Same UPI ID on 3 accounts' },
      { userName: 'Sunil D.', upiId: 'sunil@upi', tasksApproved: 2, amountPaise: 45000, status: 'held', holdReason: 'Name does not match the UPI account' },
    ]);
    console.log('Added sample payouts');
  }

  if ((await HelpRequest.countDocuments()) === 0) {
    const hoursAgo = (h) => new Date(Date.now() - h * 3600000);
    await HelpRequest.create([
      { userName: 'Asha M.', subject: 'My post was rejected', detail: 'My post was rejected · H-1042 · My balcony garden', message: 'I turned on the label now. Can I send the same post again?', recordsNote: 'What our records show: Sent back for a missing label. She can resend until 6 Jan.', sentAt: hoursAgo(3) },
      { userName: 'Meera S.', subject: 'Reward not received', detail: 'Reward not received', message: 'My approved task has not reached my UPI yet.', recordsNote: 'What our records show: The reward is in the next payout batch.', sentAt: hoursAgo(5) },
      { userName: 'Sunil D.', subject: 'Withdrawal problem', detail: 'Withdrawal problem', message: 'My UPI name does not match. How do I fix it?', recordsNote: 'What our records show: The payout is on hold until the UPI name matches.', sentAt: hoursAgo(22) },
    ]);
    console.log('Added sample help requests');
  }

  if (!(await Criteria.findOne({ key: 'default' }))) {
    await Criteria.create(defaultCriteria());
    console.log('Added default user criteria');
  }
}
await mongoose.disconnect();
