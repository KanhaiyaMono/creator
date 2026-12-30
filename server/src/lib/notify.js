import { Notice } from '../models/Notice.js';
import { User } from '../models/User.js';

const SETTING = { task: 'notifyNewTasks', pay: 'notifyApprovals', proof: 'notifyApprovals', heart: 'notifyHeart' };

// Saves a notice unless the person turned that kind off in Settings.
export async function notify(user, title, body, kind = 'info', target = '') {
  const setting = SETTING[kind];
  if (setting && (await User.exists({ _id: user, [setting]: false }))) return;
  await Notice.create({ user, title, body, kind, target });
}

export async function notifyNewTask(task) {
  const people = await User.find({
    role: 'creator', status: 'active', qualified: true, accountType: { $ne: 'business' }, notifyNewTasks: { $ne: false },
  }).select('_id').limit(5000);
  if (!people.length) return;
  await Notice.insertMany(people.map((p) => ({
    user: p._id, title: 'New task', body: `${task.title} for ${task.brand}`, kind: 'task', target: `task:${task.id}`,
  })));
}
