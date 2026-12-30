// Needs MongoDB running. Uses its own database, which is emptied each time.
process.env.JWT_SECRET ||= 'test-secret-that-is-long-enough-to-pass';
process.env.OTP_MODE = 'test';
process.env.UPLOAD_DIR = `${(await import('node:os')).tmpdir()}/creatorapp-test-uploads`;
process.env.ADMIN_PHONE ||= '9000000001';
const TEST_DB = process.env.TEST_MONGO_URL || 'mongodb://127.0.0.1:27017/creatorapp_test';

import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import mongoose from 'mongoose';

const { createApp } = await import('../src/app.js');
const { checkConfig } = await import('../src/config.js');
const { ageOn, endOfDayIST, isRealDate, todayIST } = await import('../src/lib/dates.js');
const { Otp } = await import('../src/models/Otp.js');
const { Ledger } = await import('../src/models/Ledger.js');
const { Notice } = await import('../src/models/Notice.js');
const { Payout } = await import('../src/models/Payout.js');
const { Proof } = await import('../src/models/Proof.js');
const { Task } = await import('../src/models/Task.js');
const { User } = await import('../src/models/User.js');
const { Work } = await import('../src/models/Work.js');

let server, base;
const log = console.log;
before(async () => {
  console.log = (...a) => (String(a[0]).startsWith('[test OTP]') ? null : log(...a));
  await mongoose.connect(TEST_DB, { serverSelectionTimeoutMS: 5000 });
  await mongoose.connection.dropDatabase();
  await Promise.all([User.createIndexes(), Otp.createIndexes(), Task.createIndexes()]);
  server = createApp().listen(0);
  base = `http://127.0.0.1:${server.address().port}/api`;
});
beforeEach(() => Promise.all([User.deleteMany(), Otp.deleteMany(), Task.deleteMany(), Work.deleteMany(), Proof.deleteMany(), Payout.deleteMany(), Ledger.deleteMany(), Notice.deleteMany()]));
after(async () => {
  server.close();
  await mongoose.disconnect();
});

async function call(method, path, body, token) {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}
async function login(phone) {
  const existing = await User.findOne({ phone });
  const intent = existing ? 'login' : 'signup';
  const { body } = await call('POST', `/v1/user/auth/${intent}`, { phone });
  return (await call('POST', '/v1/user/auth/verify', { phone, code: body.testCode, intent })).body;
}
const ASHA = { name: 'Asha Mehta', dob: '2001-06-14', city: 'Lucknow', topics: ['Food'] };
async function creator(phone = '9811111111') {
  const { token } = await login(phone);
  await call('POST', '/v1/user/me/role', { accountType: 'creator' }, token);
  await call('PUT', '/v1/user/me', ASHA, token);
  await call('PUT', '/v1/user/me/apps', { apps: ['Instagram', 'Facebook', 'WhatsApp', 'Snapchat'], handles: { Instagram: 'asha' } }, token);
  await call('POST', '/v1/user/me/qualify', {}, token);
  return token;
}
async function admin(phone = '9000000001') {
  await User.findOneAndUpdate({ phone }, { $set: { phone, role: 'admin', status: 'active' } }, { upsert: true });
  const { body } = await call('POST', '/v1/admin/auth/login', { phone });
  return (await call('POST', '/v1/admin/auth/verify', { phone, code: body.testCode, intent: 'login' })).body.token;
}
const inDays = (n) => todayIST(new Date(Date.now() + n * 86400000));
const TASK = () => ({ title: 'Launch video', brand: 'Zipwheel', type: 'post_video', mediaUrl: 'https://example.com/a.mp4', caption: 'Hi #ad', rewardRupees: 300, slots: 2, lastDay: inDays(3), brandPaid: true });
const wrong = (code) => (code === '000000' ? '111111' : '000000');

test('a new user signs up with an OTP and is not onboarded yet', async () => {
  const r = await login('9811111111');
  assert.equal(r.user.role, 'creator');
  assert.equal(r.user.onboarded, false);
  assert.equal((await call('GET', '/v1/user/me', null, r.token)).body.user.phone, '9811111111');
  assert.equal(await User.countDocuments(), 1);
});

test('signup is refused when the number already has an account', async () => {
  await login('9811111111');
  const again = await call('POST', '/v1/user/auth/signup', { phone: '9811111111' });
  assert.equal(again.status, 409);
  assert.equal(again.body.error.code, 'ALREADY_EXISTS');
});

test('login is refused when the number has no account', async () => {
  const r = await call('POST', '/v1/user/auth/login', { phone: '9811111111' });
  assert.equal(r.status, 404);
  assert.equal(r.body.error.code, 'NO_ACCOUNT');
});

test('bad phone numbers are refused', async () => {
  for (const phone of ['12345', '1811111111', '98111111111', '98111abc11', '', undefined, { $gt: '' }]) {
    assert.equal((await call('POST', '/v1/user/auth/signup', { phone })).status, 400, String(phone));
  }
});

test('an OTP works once, and five wrong tries lock it', async () => {
  const phone = '9811111111';
  const { testCode } = (await call('POST', '/v1/user/auth/signup', { phone })).body;
  assert.equal((await call('POST', '/v1/user/auth/verify', { phone, code: wrong(testCode), intent: 'signup' })).body.error.code, 'WRONG_CODE');
  assert.equal((await call('POST', '/v1/user/auth/verify', { phone, code: testCode, intent: 'signup' })).status, 200);
  assert.equal((await call('POST', '/v1/user/auth/verify', { phone, code: testCode, intent: 'login' })).body.error.code, 'CODE_EXPIRED');

  const p2 = '9822222222';
  const c2 = (await call('POST', '/v1/user/auth/signup', { phone: p2 })).body.testCode;
  await Promise.all(Array.from({ length: 12 }, () => call('POST', '/v1/user/auth/verify', { phone: p2, code: wrong(c2), intent: 'signup' })));
  assert.equal((await call('POST', '/v1/user/auth/verify', { phone: p2, code: c2, intent: 'signup' })).body.error.code, 'CODE_EXPIRED');
});

test('an expired OTP is refused', async () => {
  const phone = '9811111111';
  const { testCode } = (await call('POST', '/v1/user/auth/signup', { phone })).body;
  await Otp.updateOne({ phone }, { expiresAt: new Date(Date.now() - 1) });
  assert.equal((await call('POST', '/v1/user/auth/verify', { phone, code: testCode, intent: 'signup' })).body.error.code, 'CODE_EXPIRED');
});

test('codes cannot be asked for too often', async () => {
  const phone = '9811111111';
  const both = await Promise.all([1, 2, 3].map(() => call('POST', '/v1/user/auth/signup', { phone })));
  assert.deepEqual(both.map((r) => r.status).sort(), [200, 429, 429]);
  for (let i = 0; i < 4; i++) {
    await Otp.updateOne({ phone }, { sentAt: new Date(Date.now() - 31000) });
    assert.equal((await call('POST', '/v1/user/auth/signup', { phone })).status, 200);
  }
  await Otp.updateOne({ phone }, { sentAt: new Date(Date.now() - 31000) });
  assert.equal((await call('POST', '/v1/user/auth/signup', { phone })).status, 429);
});

test('the OTP itself is never saved', async () => {
  const { testCode } = (await call('POST', '/v1/user/auth/signup', { phone: '9811111111' })).body;
  assert.ok(!JSON.stringify(await Otp.findOne().lean()).includes(`"${testCode}"`));
});

test('details are checked, and under-18s cannot join', async () => {
  const { token } = await login('9811111111');
  const [y, m, d] = todayIST().split('-');
  const minor = await call('PUT', '/v1/user/me', { ...ASHA, dob: `${y - 17}-${m}-${d === '29' && m === '02' ? '28' : d}` }, token);
  assert.equal(minor.status, 400);
  assert.match(minor.body.error.message, /18 or older/);
  assert.equal((await call('PUT', '/v1/user/me', { ...ASHA, dob: '2001-02-30' }, token)).body.error.field, 'dob');
  assert.equal((await call('PUT', '/v1/user/me', { ...ASHA, topics: ['Gambling'] }, token)).status, 400);
  const ok = await call('PUT', '/v1/user/me', { ...ASHA, role: 'admin' }, token);
  assert.equal(ok.body.user.onboarded, true);
  assert.equal(ok.body.user.role, 'creator'); // nobody can make themselves an admin
});

test('login is needed, and a paused user is stopped at once', async () => {
  assert.equal((await call('GET', '/v1/user/tasks')).status, 401);
  assert.equal((await call('GET', '/v1/user/tasks', null, 'not-a-token')).status, 401);
  const token = await creator();
  await User.updateOne({}, { status: 'paused' });
  assert.equal((await call('GET', '/v1/user/tasks', null, token)).body.error.code, 'ACCOUNT_PAUSED');
});

test('tasks need filled-in details first', async () => {
  const { token } = await login('9811111111');
  assert.equal((await call('GET', '/v1/user/tasks', null, token)).body.error.code, 'DETAILS_NEEDED');
});

test('admin creates a task and the user sees it', async () => {
  const boss = await admin();
  const made = await call('POST', '/v1/admin/tasks', TASK(), boss);
  assert.equal(made.status, 201);
  assert.equal(made.body.task.rewardPaise, 30000);
  const token = await creator();
  const list = (await call('GET', '/v1/user/tasks', null, token)).body.tasks;
  assert.equal(list.length, 1);
  assert.equal(list[0].slotsLeft, 2);
  assert.equal(list[0].createdBy, undefined);
  assert.equal((await call('GET', `/v1/user/tasks/${list[0].id}`, null, token)).body.task.title, 'Launch video');
  assert.equal((await call('GET', '/v1/user/tasks?type=story_24h', null, token)).body.tasks.length, 0);
  assert.equal((await call('GET', '/v1/user/tasks?type=likes', null, token)).status, 400);
});

test('only admins can use the admin side', async () => {
  const token = await creator();
  assert.equal((await call('POST', '/v1/admin/tasks', TASK(), token)).status, 403);
  assert.equal((await call('GET', '/v1/admin/tasks', null, token)).status, 403);
  assert.equal((await call('GET', '/v1/admin/tasks')).status, 401);
});

test('an admin token cannot use the user APIs', async () => {
  const boss = await admin();
  assert.equal((await call('GET', '/v1/user/me', null, boss)).status, 403);
});

test('a user cannot sign up or log in on the admin APIs', async () => {
  const signup = await call('POST', '/v1/admin/auth/signup', { phone: '9811111111' });
  assert.equal(signup.status, 403);
  await login('9811111111');
  const userLogin = await call('POST', '/v1/admin/auth/login', { phone: '9811111111' });
  assert.equal(userLogin.status, 403);
});

test('the admin number cannot use the user login', async () => {
  await admin();
  const r = await call('POST', '/v1/user/auth/login', { phone: '9000000001' });
  assert.equal(r.status, 403);
  assert.equal(r.body.error.code, 'ADMIN_ONLY');
});

test('a task is refused when something is wrong', async () => {
  const boss = await admin();
  const bad = [
    [{ brandPaid: false }, 'brandPaid'], [{ lastDay: inDays(-1) }, 'lastDay'], [{ rewardRupees: 0 }, 'rewardRupees'],
    [{ rewardRupees: 10.5 }, 'rewardRupees'], [{ slots: 0 }, 'slots'], [{ type: 'subscribe' }, 'type'],
    [{ mediaUrl: '' }, 'mediaUrl'], [{ mediaUrl: 'javascript:alert(1)' }, 'mediaUrl'], [{ title: '' }, 'title'],
  ];
  for (const [change, field] of bad) {
    const r = await call('POST', '/v1/admin/tasks', { ...TASK(), ...change }, boss);
    assert.equal(r.status, 400, field);
    assert.equal(r.body.error.field, field);
  }
  assert.equal(await Task.countDocuments(), 0);
  assert.equal((await call('POST', '/v1/admin/tasks', { ...TASK(), type: 'make_reel', mediaUrl: '' }, boss)).status, 201);
});

test('paused, full and ended tasks are hidden', async () => {
  const boss = await admin();
  const { id } = (await call('POST', '/v1/admin/tasks', TASK(), boss)).body.task;
  const token = await creator();
  const seen = async () => (await call('GET', '/v1/user/tasks', null, token)).body.tasks.length;
  assert.equal(await seen(), 1);
  await call('PATCH', `/v1/admin/tasks/${id}`, { status: 'paused' }, boss);
  assert.equal(await seen(), 0);
  assert.equal((await call('GET', `/v1/user/tasks/${id}`, null, token)).status, 404);
  await call('PATCH', `/v1/admin/tasks/${id}`, { status: 'live' }, boss);
  assert.equal(await seen(), 1);
  await Task.updateOne({ _id: id }, { slotsTaken: 2 });
  assert.equal(await seen(), 0);
  await Task.updateOne({ _id: id }, { slotsTaken: 0, endsAt: new Date(Date.now() - 1000) });
  assert.equal(await seen(), 0);
  assert.equal((await call('GET', '/v1/user/tasks/nonsense', null, token)).status, 404);
});

test('a creator can take a task, send proof, and see wallet totals', async () => {
  const boss = await admin();
  const { id } = (await call('POST', '/v1/admin/tasks', TASK(), boss)).body.task;
  const token = await creator();
  const taken = await call('POST', `/v1/user/tasks/${id}/take`, {}, token);
  assert.equal(taken.status, 201);
  assert.equal((await call('POST', `/v1/user/tasks/${id}/proof`, { postUrl: 'instagram.com/reel/1' }, token)).body.work.status, 'waiting');
  const work = (await call('GET', '/v1/user/work', null, token)).body.work;
  assert.equal(work.length, 1);
  const proofs = (await call('GET', '/v1/admin/proofs', null, boss)).body.proofs;
  assert.equal((await call('POST', `/v1/admin/proofs/${proofs[0].id}/approve`, {}, boss)).status, 200);
  await call('PUT', '/v1/user/me/pay', { pan: 'ABCDE1234F', upiId: 'asha@upi' }, token);
  const wallet = (await call('GET', '/v1/user/wallet', null, token)).body;
  assert.equal(wallet.readyPaise, 30000);
  assert.equal((await call('POST', '/v1/user/wallet/withdraw', { amountPaise: 10000, upiId: 'asha@upi' }, token)).status, 200);
});

test('dates follow India time', () => {
  assert.equal(todayIST(new Date('2026-12-29T19:00:00Z')), '2026-12-30');
  assert.equal(endOfDayIST('2027-01-08').toISOString(), '2027-01-08T18:29:59.999Z');
  assert.equal(ageOn('2008-12-30', '2026-12-29'), 17);
  assert.equal(ageOn('2008-12-29', '2026-12-29'), 18);
  assert.equal(isRealDate('2025-02-29'), false);
});

test('the server refuses unsafe live settings', () => {
  const good = { jwtSecret: 'x'.repeat(40), isProduction: true, otpMode: 'sms' };
  assert.doesNotThrow(() => checkConfig(good));
  assert.throws(() => checkConfig({ ...good, otpMode: 'test' }));
  assert.throws(() => checkConfig({ ...good, jwtSecret: 'short' }));
});

const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
async function upload(token, bytes = PNG) {
  const res = await fetch(`${base}/v1/user/uploads?name=shot.png`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/octet-stream' }, body: bytes });
  return { status: res.status, body: await res.json() };
}

test('uploads are checked, served, and belong to the uploader', async () => {
  const boss = await admin();
  const { id } = (await call('POST', '/v1/admin/tasks', TASK(), boss)).body.task;
  const token = await creator();
  const other = await creator('9822222222');
  assert.equal((await upload(token, Buffer.from('<html>not a photo</html>'))).status, 400);
  const { media } = (await upload(token)).body;
  assert.equal(media.kind, 'image');
  assert.equal((await fetch(base.replace('/api', '') + media.url)).headers.get('content-type'), 'image/png');
  await call('POST', `/v1/user/tasks/${id}/take`, {}, other);
  assert.equal((await call('POST', `/v1/user/tasks/${id}/proof`, { mediaUrl: media.url }, other)).status, 400);
  await call('POST', `/v1/user/tasks/${id}/take`, {}, token);
  assert.equal((await call('POST', `/v1/user/tasks/${id}/proof`, { mediaUrl: media.url }, token)).body.work.mediaUrl, media.url);
});

test('an owner task goes live, counts results, and refunds unused places', async () => {
  const boss = await admin();
  const { token: owner } = await login('9833333333');
  await call('POST', '/v1/user/business/signup', { businessName: 'Cafe One', name: 'Ravi', businessType: 'Other' }, owner);
  await call('POST', '/v1/user/business/money', { amountRupees: 1000 }, owner);
  const { media } = (await upload(owner)).body;
  const body = { title: 'Cafe story', platformLabel: '24-hour story', instruction: 'Best coffee #ad', slots: 5, rewardRupees: 100, mediaUrl: media.url };
  const made = (await call('POST', '/v1/user/business/tasks', body, owner)).body;
  assert.equal(made.user.businessBalancePaise, 45000);
  const live = (await call('POST', `/v1/admin/owner-tasks/${made.task.id}/approve`, {}, boss)).body.task;
  assert.equal(live.canEnd, true);

  const token = await creator();
  const [task] = (await call('GET', '/v1/user/tasks', null, token)).body.tasks;
  assert.equal(task.mediaUrl, media.url);
  await call('POST', `/v1/user/tasks/${task.id}/take`, {}, token);
  const shot = (await upload(token)).body.media.url;
  const sent = (await call('POST', `/v1/user/tasks/${task.id}/proof`, { mediaUrl: shot }, token)).body.work;
  await call('POST', `/v1/admin/proofs/${sent.proofId}/approve`, {}, boss);
  await call('POST', `/v1/user/tasks/${task.id}/views`, { views: 500, mediaUrl: shot }, token);
  const seen = (await call('GET', `/v1/user/business/tasks/${made.task.id}`, null, owner)).body;
  assert.equal(seen.results.approved, 1);
  assert.equal(seen.results.views, 500);

  const ended = (await call('POST', `/v1/user/business/tasks/${made.task.id}/end`, {}, owner)).body;
  assert.equal(ended.user.businessBalancePaise, 85000);
  assert.equal((await call('POST', `/v1/user/business/tasks/${made.task.id}/end`, {}, owner)).status, 400);

  const again = (await call('POST', '/v1/user/business/tasks', body, owner)).body.task;
  await call('POST', `/v1/admin/owner-tasks/${again.id}/send-back`, {}, boss);
  assert.equal((await call('GET', '/v1/user/business', null, owner)).body.user.businessBalancePaise, 85000);
});

test('hearts need the full ad, and settings control notices', async () => {
  const token = await creator();
  await call('PUT', '/v1/user/me/settings', { notifyHeart: false }, token);
  await call('POST', '/v1/user/me/heart/start', {}, token);
  assert.equal((await call('POST', '/v1/user/me/heart/finish', {}, token)).body.error.code, 'AD_NOT_DONE');
  await User.updateOne({}, { heartStartedAt: new Date(Date.now() - 31000) });
  assert.equal((await call('POST', '/v1/user/me/heart/finish', {}, token)).body.user.heartCount, 10);
  assert.equal(await Notice.countDocuments(), 0);
  assert.equal((await call('GET', '/v1/user/me/export', null, token)).body.profile.name, 'Asha Mehta');
});
