import { useCallback, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { call, getToken, setToken } from './api';
import './style.css';

const TYPES = { post_video: 'Post our video', story_24h: '24-hour story', make_reel: 'Make their own reel' };
const TYPE_LABEL = { post_video: 'Instagram reel', story_24h: 'Instagram story', make_reel: 'Instagram reel' };
const NAV = [
  ['overview', 'Overview'],
  ['proofs', 'Review proof'],
  ['owners', 'Owner tasks'],
  ['tasks', 'Tasks'],
  ['create', 'Create task'],
  ['payouts', 'Payouts'],
  ['criteria', 'User criteria'],
  ['users', 'Users'],
  ['help', 'Help requests'],
];
const CHECKS = [
  'The link opens and the account is public',
  'The paid partnership label is on',
  'The brand is clearly shown',
  'Nothing unsafe or misleading',
];
const SEND_BACK = ['Label missing', 'Wrong post', 'Link does not open', 'Removed too early'];

const rupees = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
const paise = (n) => rupees((n || 0) / 100);
const day = (iso) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
const when = (iso) => {
  const d = new Date(iso);
  const t = d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
  const same = d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }) === today();
  return same ? `Sent today, ${t}` : `Sent yesterday, ${t}`;
};

function Login({ onDone }) {
  const [phone, setPhone] = useState('');
  const [sent, setSent] = useState(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (!sent) {
        try {
          setSent(await call('POST', '/auth/login', { phone }));
        } catch (err) {
          if (err.code !== 'NO_ACCOUNT') throw err;
          setSent(await call('POST', '/auth/signup', { phone }));
        }
      } else {
        const { token, user } = await call('POST', '/auth/verify', { phone, code, intent: sent.intent || 'login' });
        if (user.role !== 'admin') throw new Error('This number is not on the admin team');
        setToken(token);
        onDone();
      }
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  }

  return (
    <main className="login">
      <form onSubmit={submit}>
        <h1>Task admin</h1>
        {!sent ? (
          <Field id="phone" label="Mobile number" inputMode="numeric" autoComplete="tel" maxLength={10} value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))} autoFocus />
        ) : (
          <>
            <Field id="code" label={`Code sent to ${phone}`} inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} autoFocus />
            {sent.testCode && <p className="note">Test mode, no SMS sent. Your code is <strong>{sent.testCode}</strong></p>}
          </>
        )}
        {error && <p role="alert" className="error">{error}</p>}
        <button disabled={busy}>{sent ? 'Log in' : 'Send OTP'}</button>
        {sent && <button type="button" className="plain" onClick={() => { setSent(null); setCode(''); setError(''); }}>Use a different number</button>}
      </form>
    </main>
  );
}

const Field = ({ id, label, error, ...input }) => (
  <div className="field">
    <label htmlFor={id}>{label}</label>
    <input id={id} aria-invalid={Boolean(error)} {...input} />
    {error && <p className="error">{error}</p>}
  </div>
);

function Overview({ go }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { call('GET', '/overview').then(setData).catch((e) => setError(e.message)); }, []);
  if (error) return <p className="error">{error}</p>;
  if (!data) return <p>Loading</p>;
  const date = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' });
  return (
    <>
      <h1>What needs you today</h1>
      <p className="sub">{date}</p>
      <div className="stats">
        <button className="stat gold" onClick={() => go('proofs')}><strong>{data.postsToCheck}</strong><span>Posts to check</span><small>{data.oldestProofAt ? `Oldest sent ${when(data.oldestProofAt).replace('Sent ', '')}` : 'Nothing waiting'}</small></button>
        <button className="stat pink" onClick={() => go('owners')}><strong>{data.ownerTasksToApprove}</strong><span>Owner tasks to approve</span><small>{paise(data.ownerTasksSetAsidePaise)} set aside</small></button>
        <button className="stat plum" onClick={() => go('help')}><strong>{data.helpWaiting}</strong><span>Help requests</span><small>1 about a reward</small></button>
        <button className="stat teal" onClick={() => go('payouts')}><strong>{data.payoutsOnHold}</strong><span>Payouts on hold</span><small>{paise(data.payoutsOnHoldPaise)} waiting</small></button>
      </div>
      <div className="split">
        <section>
          <h2>Money</h2>
          <dl>
            <div><dt>Rewards for places taken</dt><dd>{paise(data.rewardsTakenPaise)}</dd></div>
            <div><dt>Rewards still open</dt><dd>{paise(data.rewardsOpenPaise)}</dd></div>
            <div><dt>Ready to pay users</dt><dd>{paise(data.readyToPayPaise)}</dd></div>
            <div><dt>Service fee on live tasks (10%)</dt><dd>{paise(data.serviceFeePaise)}</dd></div>
          </dl>
        </section>
        <section>
          <h2>Tasks</h2>
          <dl>
            <div><dt>Live tasks</dt><dd>{data.liveTasks}</dd></div>
            <div><dt>Places taken</dt><dd>{data.placesTaken} of {data.placesTotal}</dd></div>
            <div><dt>Next to end</dt><dd>{data.nextToEnd ? `${data.nextToEnd.title}, ${day(data.nextToEnd.endsAt)}` : '—'}</dd></div>
            <div><dt>Most filled</dt><dd>{data.mostFilled ? `${data.mostFilled.title}, ${data.mostFilled.slotsTaken} of ${data.mostFilled.slots}` : '—'}</dd></div>
          </dl>
        </section>
      </div>
    </>
  );
}

function Proofs() {
  const [proofs, setProofs] = useState(null);
  const [current, setCurrent] = useState(null);
  const [checks, setChecks] = useState([false, false, false, false]);
  const [error, setError] = useState('');
  const load = () => call('GET', '/proofs').then((r) => {
    setProofs(r.proofs);
    setCurrent((c) => r.proofs.find((p) => p.id === c?.id) || r.proofs[0] || null);
    setChecks([false, false, false, false]);
  }).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);
  const allTicked = checks.every(Boolean);

  async function approve() {
    try {
      await call('POST', `/proofs/${current.id}/approve`);
      await load();
    } catch (e) { setError(e.message); }
  }
  async function sendBack(reason) {
    try {
      await call('POST', `/proofs/${current.id}/send-back`, { reason });
      await load();
    } catch (e) { setError(e.message); }
  }

  if (error) return <p className="error">{error}</p>;
  if (!proofs) return <p>Loading</p>;
  return (
    <>
      <h1>Review proof</h1>
      <p className="sub">{proofs.length} posts are waiting</p>
      {!proofs.length ? <p className="empty">No posts are waiting.</p> : (
        <div className="review">
          <div className="queue">
            {proofs.map((p) => (
              <button key={p.id} className={current?.id === p.id ? ' on' : ''} onClick={() => { setCurrent(p); setChecks([false, false, false, false]); }}>
                <span><b>{p.userName}</b><small>{p.taskTitle}</small><small>{when(p.sentAt)}</small></span>
                <strong>{paise(p.rewardPaise)}</strong>
              </button>
            ))}
          </div>
          {current && (
            <>
              <figure className="shot">
                {current.mediaUrl ? <Media url={current.mediaUrl} /> : <ChaiArt />}
                <figcaption>{current.screenshotNote}</figcaption>
              </figure>
              <div className="detail">
                <h2>{current.taskTitle}</h2>
                <p className="sub">{current.brand} · {current.typeLabel}</p>
                {current.postUrl && <p className="linkbox">Post link: <a href={/^https?:\/\//i.test(current.postUrl) ? current.postUrl : `https://${current.postUrl}`} target="_blank" rel="noreferrer">{current.postUrl}</a></p>}
                <p><b>Open the post and check</b></p>
                {CHECKS.map((label, i) => (
                  <label key={label} className="check"><input type="checkbox" checked={checks[i]} onChange={() => setChecks((c) => c.map((v, n) => n === i ? !v : v))} />{label}</label>
                ))}
                <button className="wide" disabled={!allTicked} onClick={approve}>{allTicked ? 'Approve' : 'Tick all 4 checks to approve'}</button>
                <p>Something wrong? Pick a reason to send it back.</p>
                <div className="reasons">{SEND_BACK.map((r) => <button key={r} className="ghost" onClick={() => sendBack(r)}>{r}</button>)}</div>
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
}

function Media({ url }) {
  const style = { maxWidth: '100%', maxHeight: 420, borderRadius: 16, display: 'block', margin: '8px auto' };
  if (/\.(mp4|mov|webm|3gp)$/i.test(url)) return <video key={url} src={url} controls style={style} />;
  return <a href={url} target="_blank" rel="noreferrer"><img src={url} alt="Uploaded file" style={style} /></a>;
}

function ChaiArt() {
  return (
    <svg viewBox="0 0 220 280" role="img" aria-label="Screenshot of the post">
      <rect width="220" height="280" rx="24" fill="#1f6f78" />
      <circle cx="168" cy="58" r="34" fill="#f0b429" />
      <path d="M40 250c20-70 120-70 140 0" fill="#c9842a" />
      <rect x="78" y="118" width="70" height="92" rx="10" fill="#f4e1c4" />
      <path d="M148 140h18c10 0 16 8 16 18s-6 18-16 18h-18" fill="none" stroke="#f4e1c4" strokeWidth="10" />
      <path d="M96 108c8-18 8-28 0-40M118 108c8-18 8-28 0-40" fill="none" stroke="#fff6e8" strokeWidth="6" strokeLinecap="round" />
      <circle cx="52" cy="214" r="16" fill="#e0a15a" />
    </svg>
  );
}

function OwnerTasks() {
  const [tasks, setTasks] = useState(null);
  const [error, setError] = useState('');
  const load = () => call('GET', '/owner-tasks').then((r) => setTasks(r.tasks)).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);
  async function act(id, action) {
    try {
      await call('POST', `/owner-tasks/${id}/${action}`);
      await load();
    } catch (e) { setError(e.message); }
  }
  if (error) return <p className="error">{error}</p>;
  if (!tasks) return <p>Loading</p>;
  return (
    <>
      <h1>Tasks from business owners</h1>
      <p className="sub">Check each task before users can see it. The money is already set aside.</p>
      <div className="cards">
        {tasks.map((t) => (
          <article key={t.id} className="owner">
            <div>
              <h2>{t.title}</h2>
              <p className="sub">{t.ownerName} · {t.platformLabel}</p>
              <p>{t.instruction}</p>
              {t.mediaUrl && <Media url={t.mediaUrl} />}
              {t.warning && <p className="warn">{t.warning}</p>}
            </div>
            <div className="money"><strong>{paise(t.totalPaise)}</strong><small>{t.slots} users, {paise(t.rewardPaise)} each</small></div>
            <div className="row">
              {t.allowed && <button className="ok" onClick={() => act(t.id, 'approve')}>Approve</button>}
              <button className="bad" onClick={() => act(t.id, 'send-back')}>Send back</button>
            </div>
          </article>
        ))}
      </div>
      {!tasks.length && <p className="empty">No owner tasks are waiting.</p>}
      <p className="note">Always send back: paid likes, follows, subscribes, public comments or reviews, and anything unsafe or misleading.</p>
    </>
  );
}

function Tasks({ go }) {
  const [tasks, setTasks] = useState(null);
  const [error, setError] = useState('');
  const load = () => call('GET', '/tasks').then((r) => setTasks(r.tasks)).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);
  const live = (tasks || []).filter((t) => t.status === 'live' && new Date(t.endsAt) >= new Date());
  const taken = live.reduce((n, t) => n + t.slotsTaken, 0);
  const slots = live.reduce((n, t) => n + t.slots, 0);
  const takenPay = live.reduce((n, t) => n + t.slotsTaken * t.rewardPaise, 0);
  const allPay = live.reduce((n, t) => n + t.slots * t.rewardPaise, 0);
  async function setStatus(task, status) {
    try {
      const { task: saved } = await call('PATCH', `/tasks/${task.id}`, { status });
      setTasks((all) => all.map((t) => (t.id === saved.id ? saved : t)));
    } catch (e) { setError(e.message); }
  }
  if (error) return <p className="error">{error}</p>;
  if (!tasks) return <p>Loading</p>;
  return (
    <>
      <div className="headrow">
        <div><h1>Tasks</h1><p className="sub">Pause a task to hide it from users. Open spots close on their own when a task is full.</p></div>
        <button onClick={() => go('create')}>Create task</button>
      </div>
      <div className="banner">
        <div><strong>{live.length}</strong><span>tasks live now</span></div>
        <div><strong>{taken} of {slots}</strong><span>places taken</span></div>
        <div><strong>{paise(takenPay)}</strong><span>in rewards for places taken, from {paise(allPay)}</span></div>
      </div>
      <div className="scroll">
        <table>
          <thead><tr><th>Task</th><th>Brand</th><th>Type</th><th>Reward</th><th>Places taken</th><th>Last day</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            {tasks.map((t) => (
              <tr key={t.id}>
                <th>{t.title}</th>
                <td>{t.brand}</td>
                <td>{TYPE_LABEL[t.type] || t.type}</td>
                <td>{paise(t.rewardPaise)}</td>
                <td><span className="bar"><i style={{ width: `${Math.min(100, (t.slotsTaken / t.slots) * 100)}%` }} /></span> {t.slotsTaken} of {t.slots}</td>
                <td>{day(t.endsAt)}</td>
                <td><span className={t.status === 'live' ? 'pill' : 'pill badpill'}>{t.status === 'live' ? 'Live' : 'Paused'}</span></td>
                <td><button className={t.status === 'live' ? 'small' : 'small ok'} onClick={() => setStatus(t, t.status === 'live' ? 'paused' : 'live')}>{t.status === 'live' ? 'Pause' : 'Resume'}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

const EMPTY = { title: '', brand: '', type: 'post_video', caption: '', mediaUrl: '', rewardRupees: '', slots: '', lastDay: '', brandPaid: false };

function CreateTask({ onCreated }) {
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (key) => (e) => { setForm((f) => ({ ...f, [key]: e.target.value })); setError({}); };
  const digits = (key) => (e) => { setForm((f) => ({ ...f, [key]: e.target.value.replace(/\D/g, '').slice(0, 6) })); setError({}); };
  const total = Number(form.rewardRupees) * Number(form.slots);
  const problem = (f) => (error.field === f ? error.message : undefined);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError({});
    try {
      const { task } = await call('POST', '/tasks', { ...form, rewardRupees: Number(form.rewardRupees), slots: Number(form.slots) });
      setForm(EMPTY);
      onCreated(task);
    } catch (err) {
      setError({ field: err.field, message: err.message });
    }
    setBusy(false);
  }

  return (
    <>
      <h1>Create a task</h1>
      <p className="sub">The phone shows what users will see.</p>
      <div className="createwrap">
        <form className="create" onSubmit={submit}>
          <fieldset>
            <legend>What should users do?</legend>
            <div className="types">
              {Object.entries(TYPES).map(([id, label]) => (
                <label key={id} className={form.type === id ? 'on' : ''}>
                  <input type="radio" name="type" value={id} checked={form.type === id} onChange={set('type')} />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="two">
            <Field id="brand" label="Brand" value={form.brand} onChange={set('brand')} error={problem('brand')} />
            <Field id="title" label="Task name" value={form.title} onChange={set('title')} error={problem('title')} />
          </div>
          {form.type !== 'make_reel' && (
            <Field id="mediaUrl" label="Link to the video or photo" type="url" placeholder="https://" value={form.mediaUrl} onChange={set('mediaUrl')} error={problem('mediaUrl')} />
          )}
          <Field id="caption" label="Caption users copy" value={form.caption} onChange={set('caption')} error={problem('caption')} />
          <div className="three">
            <Field id="reward" label="Reward per user (₹)" inputMode="numeric" value={form.rewardRupees} onChange={digits('rewardRupees')} error={problem('rewardRupees')} />
            <Field id="slots" label="Number of users" inputMode="numeric" value={form.slots} onChange={digits('slots')} error={problem('slots')} />
            <Field id="lastDay" label="Last day to post" type="date" min={today()} value={form.lastDay} onChange={set('lastDay')} error={problem('lastDay')} />
          </div>
          <div className="total">
            <div>Total rewards<strong>{rupees(total)}</strong></div>
            <label><input type="checkbox" checked={form.brandPaid} onChange={(e) => { setForm((f) => ({ ...f, brandPaid: e.target.checked })); setError({}); }} />Brand has paid this amount</label>
          </div>
          {error.message && <p role="alert" className="error">{error.message}</p>}
          <button disabled={busy}>{busy ? 'Publishing' : 'Publish task'}</button>
        </form>
        <aside className="phone">
          <div className="phonehead">
            <b>{form.title || 'Task name'}</b>
            <strong>{form.rewardRupees ? rupees(form.rewardRupees) : '₹0'}</strong>
            <small>{TYPE_LABEL[form.type]}{form.brand ? ` for ${form.brand}` : ''}</small>
          </div>
          <div className="phoneart">▶</div>
          <ol>
            <li>Save the video</li>
            <li>Copy the caption{form.caption ? `: ${form.caption}` : ''}</li>
            <li>Post it with the paid partnership label</li>
            <li>Paste the link</li>
          </ol>
          <p className="sub">{form.slots || 0} places · Ends {form.lastDay ? day(form.lastDay) : '—'}</p>
          <button type="button">Take this task</button>
        </aside>
      </div>
    </>
  );
}

function Payouts() {
  const [payouts, setPayouts] = useState(null);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const load = () => call('GET', '/payouts').then((r) => setPayouts(r.payouts)).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);
  const ready = (payouts || []).filter((p) => p.status === 'ready');
  const held = (payouts || []).filter((p) => p.status === 'held' || p.status === 'asked');
  const readyTotal = ready.reduce((n, p) => n + p.amountPaise, 0);
  async function pay() {
    try {
      const r = await call('POST', '/payouts/pay-ready');
      setNote(`Paid ${r.paid} users`);
      await load();
    } catch (e) { setError(e.message); }
  }
  async function ask(id) {
    try {
      await call('POST', `/payouts/${id}/ask`);
      await load();
    } catch (e) { setError(e.message); }
  }
  if (error) return <p className="error">{error}</p>;
  if (!payouts) return <p>Loading</p>;
  return (
    <>
      <div className="payhead">
        <div><p>Payouts</p><strong>{paise(readyTotal)}</strong><span>ready to send to {ready.length} users</span></div>
        <button className="goldbtn" onClick={pay} disabled={!ready.length}>Pay {ready.length} users</button>
      </div>
      {note && <p className="note">{note}</p>}
      <h2>Ready to pay</h2>
      <table>
        <thead><tr><th>User</th><th>UPI ID</th><th>Tasks approved</th><th>Amount</th><th>Status</th></tr></thead>
        <tbody>{ready.map((p) => <tr key={p.id}><th>{p.userName}</th><td>{p.upiId}</td><td>{p.tasksApproved}</td><td>{paise(p.amountPaise)}</td><td><span className="pill">Ready</span></td></tr>)}</tbody>
      </table>
      <h2>On hold until you check</h2>
      <table>
        <thead><tr><th>User</th><th>UPI ID</th><th>Why it is held</th><th>Amount</th><th>Action</th></tr></thead>
        <tbody>{held.map((p) => <tr key={p.id}><th>{p.userName}</th><td>{p.upiId}</td><td>{p.holdReason}</td><td>{paise(p.amountPaise)}</td><td><button className="small" onClick={() => ask(p.id)}>{p.status === 'asked' ? 'Asked' : 'Ask user'}</button></td></tr>)}</tbody>
      </table>
      <p className="sub">Asking for details sends the user a message. The money stays on hold until they reply.</p>
    </>
  );
}

function Criteria() {
  const [criteria, setCriteria] = useState(null);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { call('GET', '/criteria').then((r) => setCriteria(r.criteria)).catch((e) => setError(e.message)); }, []);
  const apps = useMemo(() => criteria ? Object.entries(criteria.apps) : [], [criteria]);
  function setApp(name, key, value) {
    setSaved(false);
    setCriteria((c) => ({ ...c, apps: { ...c.apps, [name]: { ...c.apps[name], [key]: value } } }));
  }
  async function save() {
    try {
      const r = await call('PUT', '/criteria', {
        apps: criteria.apps,
        holdSuddenJump: criteria.holdSuddenJump,
        recheckMonthly: criteria.recheckMonthly,
        oneAccountPerPhone: criteria.oneAccountPerPhone,
      });
      setCriteria(r.criteria);
      setSaved(true);
    } catch (e) { setError(e.message); }
  }
  if (error) return <p className="error">{error}</p>;
  if (!criteria) return <p>Loading</p>;
  return (
    <>
      <div className="headrow">
        <div><h1>Who can take tasks</h1><p className="sub">Users see these criteria when they connect an app.</p></div>
        <button className="ok" onClick={save}>{saved ? 'Saved' : 'Save'}</button>
      </div>
      <div className="agebox"><strong>Everyone must be 18 or older</strong><span>This is always on, because users enter paid work and receive money.</span></div>
      <table>
        <thead><tr><th>Task app</th><th>Min. followers</th><th>Min. posts</th><th>Min. age (months)</th><th>Also needed</th></tr></thead>
        <tbody>
          {apps.map(([name, rule]) => (
            <tr key={name}>
              <th>{name}</th>
              {rule.noMinimum ? <><td>None</td><td>None</td><td>None</td></> : (
                <>
                  <td><input value={rule.minFollowers} onChange={(e) => setApp(name, 'minFollowers', Number(e.target.value.replace(/\D/g, '') || 0))} /></td>
                  <td><input value={rule.minPosts} onChange={(e) => setApp(name, 'minPosts', Number(e.target.value.replace(/\D/g, '') || 0))} /></td>
                  <td><input value={rule.minAgeMonths} onChange={(e) => setApp(name, 'minAgeMonths', Number(e.target.value.replace(/\D/g, '') || 0))} /></td>
                </>
              )}
              <td>{rule.alsoNeeded}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h2>Stop fake accounts</h2>
      <label className="check"><input type="checkbox" checked={criteria.holdSuddenJump} onChange={(e) => { setSaved(false); setCriteria((c) => ({ ...c, holdSuddenJump: e.target.checked })); }} />Hold accounts with a sudden jump in followers for a manual check</label>
      <label className="check"><input type="checkbox" checked={criteria.recheckMonthly} onChange={(e) => { setSaved(false); setCriteria((c) => ({ ...c, recheckMonthly: e.target.checked })); }} />Check every account again each month</label>
      <label className="check"><input type="checkbox" checked={criteria.oneAccountPerPhone} onChange={(e) => { setSaved(false); setCriteria((c) => ({ ...c, oneAccountPerPhone: e.target.checked })); }} />Allow one user account per phone and UPI ID</label>
    </>
  );
}

function Users() {
  const [users, setUsers] = useState(null);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');
  const [error, setError] = useState('');
  const load = () => call('GET', '/users').then((r) => setUsers(r.users)).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);
  async function toggle(u) {
    try {
      const { user } = await call('PATCH', `/users/${u.id}`, { status: u.status === 'active' ? 'paused' : 'active' });
      setUsers((all) => all.map((x) => (x.id === user.id ? user : x)));
    } catch (e) { setError(e.message); }
  }
  if (error) return <p className="error">{error}</p>;
  if (!users) return <p>Loading</p>;
  const shown = users.filter((u) => (filter === 'all' || u.status === filter) && u.name.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <h1>Users</h1>
      <p className="sub">Pause an account when something looks wrong. The user is told why.</p>
      <div className="filters">
        <label className="grow">Find a user<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Type a name" /></label>
        {['all', 'active', 'paused'].map((id) => <button key={id} className={filter === id ? 'chip on' : 'chip'} onClick={() => setFilter(id)}>{id[0].toUpperCase() + id.slice(1)}</button>)}
      </div>
      <table>
        <thead><tr><th>User</th><th>Level</th><th>Connected apps</th><th>Approved</th><th>Rejected</th><th>Status</th><th>Action</th></tr></thead>
        <tbody>
          {shown.map((u) => (
            <tr key={u.id}>
              <th>{u.name}</th>
              <td>{u.level}</td>
              <td>{u.connectedApps.join(', ') || '—'}</td>
              <td>{u.approvedCount}</td>
              <td>{u.rejectedCount}</td>
              <td><span className={u.status === 'active' ? 'pill' : 'pill badpill'}>{u.status === 'active' ? 'Active' : 'Paused'}</span></td>
              <td><button className={u.status === 'active' ? 'small' : 'small ok'} onClick={() => toggle(u)}>{u.status === 'active' ? 'Pause' : 'Resume'}</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

function Help() {
  const [requests, setRequests] = useState(null);
  const [current, setCurrent] = useState(null);
  const [reply, setReply] = useState('');
  const [error, setError] = useState('');
  const load = () => call('GET', '/help').then((r) => {
    setRequests(r.requests);
    setCurrent((c) => r.requests.find((x) => x.id === c?.id) || r.requests.find((x) => x.status === 'waiting') || r.requests[0] || null);
  }).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);
  async function send() {
    try {
      await call('POST', `/help/${current.id}/reply`, { reply });
      setReply('');
      await load();
    } catch (e) { setError(e.message); }
  }
  if (error) return <p className="error">{error}</p>;
  if (!requests) return <p>Loading</p>;
  const waiting = requests.filter((r) => r.status === 'waiting');
  return (
    <>
      <h1>Help requests</h1>
      <p className="sub">{waiting.length} people are waiting for a reply</p>
      <div className="help">
        <div className="queue">
          {requests.map((r) => (
            <button key={r.id} className={current?.id === r.id ? ' on' : ''} onClick={() => { setCurrent(r); setReply(r.reply || ''); }}>
              <span><b>{r.userName}</b><small>{r.subject}</small><small>{when(r.sentAt)}</small></span>
              <em>{r.status === 'waiting' ? 'Waiting' : 'Replied'}</em>
            </button>
          ))}
        </div>
        {current && (
          <div className="detail">
            <h2>{current.subject}</h2>
            <p className="sub">{current.detail || `${current.userName}`}</p>
            <p className="bubble">{current.message}</p>
            {current.mediaUrl && <Media url={current.mediaUrl} />}
            {current.recordsNote && <p className="note">{current.recordsNote}</p>}
            <label className="field">Your reply<textarea value={reply} onChange={(e) => setReply(e.target.value)} rows={4} /></label>
            <button onClick={send} disabled={reply.trim().length < 2}>Send reply</button>
          </div>
        )}
      </div>
    </>
  );
}

function Admin({ onLogOut }) {
  const [page, setPage] = useState('overview');
  const fail = useCallback((err) => (['LOGIN_NEEDED', 'ADMIN_ONLY', 'USER_ONLY', 'ACCOUNT_PAUSED'].includes(err.code) ? onLogOut() : null), [onLogOut]);
  useEffect(() => { call('GET', '/overview').catch(fail); }, [fail]);
  return (
    <div className="shell">
      <aside>
        <p className="brand">Task admin</p>
        {NAV.map(([id, label]) => <button key={id} className={page === id ? 'on' : ''} onClick={() => setPage(id)}>{label}</button>)}
        <button className="logout" onClick={onLogOut}>Log out</button>
      </aside>
      <main className="page">
        {page === 'overview' && <Overview go={setPage} />}
        {page === 'proofs' && <Proofs />}
        {page === 'owners' && <OwnerTasks />}
        {page === 'tasks' && <Tasks go={setPage} />}
        {page === 'create' && <CreateTask onCreated={() => setPage('tasks')} />}
        {page === 'payouts' && <Payouts />}
        {page === 'criteria' && <Criteria />}
        {page === 'users' && <Users />}
        {page === 'help' && <Help />}
      </main>
    </div>
  );
}

function App() {
  const [inside, setInside] = useState(Boolean(getToken()));
  const logOut = useCallback(() => { setToken(null); setInside(false); }, []);
  return inside ? <Admin onLogOut={logOut} /> : <Login onDone={() => setInside(true)} />;
}

createRoot(document.getElementById('root')).render(<App />);
