import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, Switch, View, useWindowDimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { confirm, shareFile, shareText, tell } from '../actions';
import { coins, shortDate } from '../format';
import { MediaPicker, MediaView } from '../media';
import { useSession } from '../session';
import SocialIcon from '../SocialIcon';
import { colors } from '../theme';
import { BackButton, Body, Button, Chip, CopyButton, ErrorText, Field, Heading, Loading, Problem, TextLink, Title } from '../ui';
import { FillHeart, GoldPortrait } from '../Heart3D';
import { openWork } from './WorkScreens';

function Page({ navigation, color, title, subtitle, children, footer }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: colors.white }}>
      <View style={{ backgroundColor: color, padding: 20, paddingTop: insets.top + 16, gap: 10 }}>
        {navigation ? <BackButton onPress={() => navigation.goBack()} /> : null}
        <Title style={{ color: color === colors.marigold ? colors.plum : colors.white }}>{title}</Title>
        {subtitle ? <Body style={{ color: color === colors.marigold ? colors.plum : colors.white }}>{subtitle}</Body> : null}
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 14, flexGrow: 1 }} keyboardShouldPersistTaps="handled">{children}</ScrollView>
      {footer ? <View style={{ padding: 20, paddingTop: 12, paddingBottom: Math.max(insets.bottom, 20), gap: 8 }}>{footer}</View> : null}
    </View>
  );
}

export function HelpScreen({ navigation, route }) {
  const { api } = useSession();
  const [subject, setSubject] = useState(route.params?.subject || '');
  const [taskTitle, setTaskTitle] = useState(route.params?.taskTitle || '');
  const [message, setMessage] = useState('');
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [data, setData] = useState({ answers: {}, tasks: [], requests: [] });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const load = useCallback(() => api('GET', '/help').then((r) => {
    setData(r);
    setSubject((now) => (r.answers[now] ? now : Object.keys(r.answers)[0]));
  }).catch((err) => setError(err.message)), [api]);
  useEffect(() => { load(); }, [load]);

  async function send() {
    setBusy(true);
    setError('');
    try {
      await api('POST', '/help', { subject, taskTitle, message, mediaUrl: file?.url || '' });
      setSent(true);
      setMessage('');
      setFile(null);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const titles = [...new Set([route.params?.taskTitle, ...data.tasks.map((t) => t.title)].filter(Boolean))];
  const footer = (
    <>
      {error ? <ErrorText>{error}</ErrorText> : null}
      {sent ? <Body bold style={{ color: colors.teal }}>Message sent. We will reply here.</Body> : null}
      <Button title="Send message" busy={busy} disabled={uploading || message.trim().length < 4} onPress={send} />
    </>
  );
  return (
    <Page navigation={navigation} color={colors.pink} title="How can we help?" footer={footer}>
      <Body bold>What is the problem?</Body>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {Object.keys(data.answers).map((item) => <Chip key={item} label={item} on={subject === item} onPress={() => setSubject(item)} />)}
      </View>
      {data.answers[subject] ? (
        <View style={{ backgroundColor: colors.cream, borderRadius: 16, padding: 14 }}>
          <Body bold>Quick answer</Body>
          <Body>{data.answers[subject]}</Body>
        </View>
      ) : null}
      {titles.length ? (
        <>
          <Body bold>Which task?</Body>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {titles.map((t) => <Chip key={t} label={t} on={taskTitle === t} onPress={() => setTaskTitle(taskTitle === t ? '' : t)} />)}
          </View>
        </>
      ) : null}
      <Field label="Still stuck? Write to us" value={message} onChangeText={(t) => { setMessage(t); setSent(false); }} placeholder="Tell us what happened" multiline maxLength={1000} textAlignVertical="top" style={{ minHeight: 100, paddingVertical: 12 }} />
      <MediaPicker value={file} onChange={setFile} onBusy={setUploading} allowVideo title="Attach a file (optional)" />
      {data.requests?.length ? <Heading>Your messages</Heading> : null}
      {(data.requests || []).map((r) => (
        <View key={r.id} style={{ backgroundColor: colors.soft, borderRadius: 16, padding: 14, gap: 4 }}>
          <Body bold>{r.subject}</Body>
          <Body muted style={{ fontSize: 14, lineHeight: 20 }}>{shortDate(r.sentAt)} · {r.status === 'replied' ? 'Replied' : 'Waiting for a reply'}</Body>
          <Body>{r.message}</Body>
          {r.reply ? <Body style={{ color: colors.teal }}>Reply: {r.reply}</Body> : null}
        </View>
      ))}
    </Page>
  );
}

export function InviteScreen({ navigation }) {
  const { api, user, setUser } = useSession();
  const [info, setInfo] = useState(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => {
    setLoadError('');
    api('GET', '/me/invite').then(setInfo).catch((err) => setLoadError(err.message));
  }, [api]);
  useEffect(() => { load(); }, [load]);
  async function apply() {
    setBusy(true);
    setError('');
    try {
      setUser((await api('POST', '/me/invite', { code })).user);
      setInfo(await api('GET', '/me/invite'));
      setCode('');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  if (!info) return <Page navigation={navigation} color={colors.marigold} title="Invite friends">{loadError ? <Problem message={loadError} onRetry={load} /> : <Loading />}</Page>;
  return (
    <Page navigation={navigation} color={colors.marigold} title="Invite a friend, get 50 coins" subtitle="Added once your friend's first task is approved. Joining is free for them." footer={<Button title="Share invite" onPress={() => shareText(`Join me on Creator Tasks and earn coins for brand tasks. Enter my invite code ${info.code} when you sign up.`)} />}>
      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.cream, borderRadius: 16, padding: 14, gap: 12 }}>
        <Heading selectable style={{ flex: 1 }}>{info.code}</Heading>
        <CopyButton text={info.code} />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Stat n={info.joined} label="joined" />
        <Stat n={info.finished} label="finished a task" />
        <Stat n={coins(info.earnedPaise)} label="you earned" />
      </View>
      {!user.invitedBy ? (
        <>
          <Field label="Have a friend's invite code?" value={code} onChangeText={setCode} autoCapitalize="characters" maxLength={12} />
          {error ? <ErrorText>{error}</ErrorText> : null}
          <Button title="Save invite code" busy={busy} disabled={code.trim().length < 4} onPress={apply} />
        </>
      ) : (
        <Body muted>An invite is already saved on this account.</Body>
      )}
    </Page>
  );
}
const Stat = ({ n, label }) => (
  <View style={{ alignItems: 'center' }}>
    <Heading>{n}</Heading>
    <Body muted>{label}</Body>
  </View>
);

export function LevelScreen({ navigation }) {
  const { user } = useSession();
  const approved = user.approvedCount || 0;
  const next = approved >= 50 ? null : approved >= 25 ? ['Star', 50] : approved >= 10 ? ['Gold', 25] : ['Silver', 10];
  const rows = [['Starter', 'Take 1 task at a time', 0], ['Silver', 'Take 3 tasks at a time', 10], ['Gold', 'Take 5 tasks, posts checked first', 25], ['Star', 'Invited to top brand campaigns', 50]];
  return (
    <Page navigation={navigation} color={colors.plum} title={`${user.level} creator`} subtitle={`${approved} tasks approved.${next ? ` ${next[1] - approved} more to reach ${next[0]}.` : ''}`} footer={<Button title="Find a task" onPress={() => navigation.popTo('Tabs', { screen: 'Tasks' })} />}>
      <Heading>What each level gives you</Heading>
      {rows.map(([name, note, need]) => (
        <View key={name} style={{ backgroundColor: user.level === name ? colors.cream : colors.soft, borderRadius: 16, padding: 14 }}>
          <Body bold>{name}{user.level === name ? ' · you are here' : ''}</Body>
          <Body muted>{note} · {need} tasks</Body>
        </View>
      ))}
      <Body muted>Only approved tasks count. Two rejected posts in a row pause your level for 7 days.</Body>
    </Page>
  );
}

export function SettingsScreen({ navigation }) {
  const { api, user, setUser, logOut } = useSession();
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);
  const owner = user.accountType === 'business';
  async function run(fn) {
    setError('');
    try { await fn(); } catch (err) { setError(err.message); }
  }
  const save = (patch) => run(async () => setUser((await api('PUT', '/me/settings', patch)).user));
  async function disconnect(app) {
    if (!(await confirm(`Disconnect ${app}?`, `You will need to connect ${app} again to take its tasks.`, 'Disconnect'))) return;
    run(async () => setUser((await api('POST', '/me/apps/disconnect', { app })).user));
  }
  async function exportData() {
    setExporting(true);
    await run(async () => shareFile('creator-tasks-my-data.json', JSON.stringify(await api('GET', '/me/export'), null, 2), 'application/json'));
    setExporting(false);
  }
  async function remove() {
    if (!(await confirm('Delete your account?', 'Your account will be closed and you will be logged out. Any coins left will no longer be available.', 'Delete'))) return;
    run(async () => { await api('DELETE', '/me'); await logOut(); });
  }
  return (
    <Page navigation={navigation} color={colors.marigold} title="Settings">
      <Body bold>App language</Body>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {['English', 'Hindi'].map((language) => <Chip key={language} label={language} on={user.language === language} onPress={() => save({ language })} />)}
      </View>
      {owner ? (
        <View style={{ backgroundColor: colors.soft, borderRadius: 16, padding: 14 }}>
          <Body bold>{user.businessName}</Body>
          <Body>{user.name} · +91 {user.phone}</Body>
          {user.businessType ? <Body muted>{user.businessType}</Body> : null}
          {user.gst ? <Body muted>GST {user.gst}</Body> : null}
        </View>
      ) : (
        <>
          <Toggle label="New tasks" value={user.notifyNewTasks} onValueChange={(notifyNewTasks) => save({ notifyNewTasks })} />
          <Toggle label="Approvals and payments" value={user.notifyApprovals} onValueChange={(notifyApprovals) => save({ notifyApprovals })} />
          <Toggle label="Heart ready to tap" value={user.notifyHeart} onValueChange={(notifyHeart) => save({ notifyHeart })} />
          <Body bold>Disconnect a social app</Body>
          {(user.connectedApps || []).map((app) => (
            <Pressable key={app} accessibilityRole="button" onPress={() => disconnect(app)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 }}>
              <SocialIcon name={app} size={36} />
              <Body style={{ flex: 1 }}>{app}</Body>
              <Body bold style={{ color: colors.pink }}>Disconnect</Body>
            </Pressable>
          ))}
          {!user.connectedApps?.length ? <TextLink title="Connect an app" onPress={() => navigation.navigate('FindApps')} /> : null}
        </>
      )}
      {owner ? <TextLink title="Help" onPress={() => navigation.navigate('Help')} /> : null}
      <TextLink title={exporting ? 'Preparing your data…' : 'Download a copy of my data'} disabled={exporting} onPress={exportData} />
      {owner ? <TextLink title="Log out" color={colors.error} onPress={logOut} /> : null}
      <TextLink title="Delete my account" color={colors.error} onPress={remove} />
      {error ? <ErrorText>{error}</ErrorText> : null}
    </Page>
  );
}
const Toggle = ({ label, value, onValueChange }) => (
  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
    <Body>{label}</Body>
    <Switch accessibilityLabel={label} value={Boolean(value)} onValueChange={onValueChange} />
  </View>
);

export function NoticesScreen({ navigation }) {
  const { api } = useSession();
  const [notices, setNotices] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(() => {
    setError('');
    api('GET', '/me/notices').then((r) => {
      setNotices(r.notices);
      api('POST', '/me/notices/read', {}).catch(() => {});
    }).catch((err) => setError(err.message));
  }, [api]);
  useFocusEffect(load);

  function targetOf(n) {
    if (n.target) return n.target;
    return { pay: 'wallet', heart: 'heart', proof: 'mywork', help: 'help' }[n.kind] || '';
  }
  async function open(n) {
    const [kind, id] = targetOf(n).split(':');
    if (kind === 'task') navigation.navigate('Task', { id });
    if (kind === 'wallet') navigation.popTo('Tabs', { screen: 'Wallet' });
    if (kind === 'heart') navigation.popTo('Tabs', { screen: 'Heart' });
    if (kind === 'mywork') navigation.popTo('Tabs', { screen: 'MyWork' });
    if (kind === 'help') navigation.navigate('Help');
    if (kind === 'work') {
      try { openWork(navigation, (await api('GET', `/work/${id}`)).work); } catch (err) { tell('Could not open this', err.message); }
    }
  }
  return (
    <Page navigation={navigation} color={colors.teal} title="Notifications">
      {error ? <Problem message={error} onRetry={load} /> : notices === null ? <Loading /> : notices.length === 0 ? <Body muted>No notices yet.</Body> : notices.map((n) => (
        <Pressable key={n.id} accessibilityRole="button" disabled={!targetOf(n)} onPress={() => open(n)} style={{ backgroundColor: n.read ? colors.soft : colors.cream, borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Body bold>{n.title}</Body>
            <Body muted>{n.body}</Body>
            {n.createdAt ? <Body muted style={{ fontSize: 13, lineHeight: 18 }}>{shortDate(n.createdAt)}</Body> : null}
          </View>
          {targetOf(n) ? <Body muted>›</Body> : null}
        </Pressable>
      ))}
    </Page>
  );
}

const HEART_BG = '#542d6d';
const HEART_FULL_BG = '#b02e50';
const HEART_GOLD = '#f5bb47';
const HEART_INK = '#271134';
const HEART_NOTE = 'It takes 10 ads to fill the heart. A full heart gives your profile a gold frame for 7 days. Hearts are not cash.';

function heartCountOf(user) {
  return Math.max(0, Math.min(100, user.heartCount || (user.heartFull ? 100 : 0)));
}
function heartWaiting(user) {
  return Boolean(user.heartReadyAt && new Date(user.heartReadyAt) > new Date());
}
function heartPhase(user) {
  const count = heartCountOf(user);
  if (count >= 100) return 'full';
  if (heartWaiting(user)) return 'wait';
  return 'tap';
}
function clockLeft(iso) {
  const ms = Math.max(0, new Date(iso) - Date.now());
  const h = String(Math.floor(ms / 3600000)).padStart(2, '0');
  const m = String(Math.floor((ms % 3600000) / 60000)).padStart(2, '0');
  const s = String(Math.floor((ms % 60000) / 1000)).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

function HeartTop({ navigation, hearts }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: insets.top + 10, paddingHorizontal: 18, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
      <BackButton onPress={() => navigation.navigate('Tasks')} />
      <View style={{ backgroundColor: HEART_INK, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6 }}>
        <Body bold style={{ color: colors.white, fontSize: 14 }}>{hearts} hearts</Body>
      </View>
    </View>
  );
}

export function HeartScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { api, user, setUser } = useSession();
  const heartSize = Math.min(Math.round(width * 0.68), 250);
  const [phase, setPhase] = useState(heartPhase(user));
  const [left, setLeft] = useState(user.heartReadyAt ? clockLeft(user.heartReadyAt) : '12:00:00');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [adLeft, setAdLeft] = useState(30);
  const [sponsor, setSponsor] = useState(null);
  const hearts = heartCountOf(user);

  useEffect(() => navigation.addListener('blur', () => setPhase((now) => (now === 'ad' ? 'tap' : now))), [navigation]);

  useEffect(() => {
    if (phase !== 'ad') return undefined;
    const end = Date.now() + 30000;
    setAdLeft(30);
    const t = setInterval(() => {
      const s = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setAdLeft(s);
      if (!s) clearInterval(t);
    }, 250);
    return () => clearInterval(t);
  }, [phase]);

  useFocusEffect(useCallback(() => {
    setPhase((current) => (current === 'ad' ? current : heartPhase(user)));
  }, [user]));

  useEffect(() => {
    if (phase !== 'wait' || !user.heartReadyAt) return undefined;
    const tick = () => {
      if (!heartWaiting(user)) setPhase(heartPhase(user));
      setLeft(clockLeft(user.heartReadyAt));
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [phase, user]);

  async function start() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const [{ user: saved }, list] = await Promise.all([api('POST', '/me/heart/start', {}), api('GET', '/tasks').catch(() => ({ tasks: [] }))]);
      const ads = list.tasks.filter((t) => t.mediaUrl?.startsWith('/'));
      setSponsor(ads[Math.floor(Math.random() * ads.length)] || null);
      setAdLeft(30);
      setUser(saved);
      setPhase('ad');
    } catch (err) { setError(err.message); }
    setBusy(false);
  }
  async function finishAd() {
    if (busy || adLeft > 0) return;
    setBusy(true);
    setError('');
    try {
      const { user: saved } = await api('POST', '/me/heart/finish', {});
      setUser(saved);
      setPhase(heartPhase(saved));
    } catch (err) { setError(err.message); }
    setBusy(false);
  }

  if (phase === 'full') {
    return (
      <View style={{ flex: 1, backgroundColor: HEART_FULL_BG }}>
        <StatusBar style="light" />
        <HeartTop navigation={navigation} hearts={hearts || 100} />
        <View style={{ flex: 1, alignItems: 'center', paddingHorizontal: 28, paddingTop: 8, paddingBottom: Math.max(insets.bottom, 8) }}>
          <GoldPortrait size={168} />
          <View style={{ marginTop: -18, backgroundColor: HEART_INK, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 6 }}>
            <Body bold style={{ color: colors.white }}>Full heart</Body>
          </View>
          <Title style={{ color: colors.white, textAlign: 'center', fontSize: 32, lineHeight: 38, marginTop: 18 }}>You filled your heart!</Title>
          <Body style={{ color: colors.white, textAlign: 'center', marginTop: 10 }}>Your profile now has a gold frame for 7 days. Your heart starts again from empty after your next ad.</Body>
          {heartWaiting(user) ? null : <TextLink title="Start a new heart" color={HEART_GOLD} disabled={busy} onPress={start} style={{ marginTop: 12 }} />}
          {error ? <ErrorText style={{ marginTop: 10, color: colors.cream }}>{error}</ErrorText> : null}
          <View style={{ flex: 1 }} />
          <View style={{ alignSelf: 'stretch', paddingBottom: 18 }}>
            <Pressable accessibilityRole="button" onPress={() => navigation.navigate('Profile')} style={{ minHeight: 56, borderRadius: 16, backgroundColor: HEART_GOLD, alignItems: 'center', justifyContent: 'center' }}>
              <Body bold style={{ fontSize: 20 }}>See my profile</Body>
            </Pressable>
          </View>
        </View>
      </View>
    );
  }

  const waiting = phase === 'wait';
  const ad = phase === 'ad';
  return (
    <View style={{ flex: 1, backgroundColor: HEART_BG }}>
      <StatusBar style="light" />
      <HeartTop navigation={navigation} hearts={hearts} />
      <View style={{ flex: 1, alignItems: 'center', paddingHorizontal: 24, paddingTop: 10, paddingBottom: Math.max(insets.bottom, 8) }}>
        <Title style={{ color: colors.white, textAlign: 'center', fontSize: 30, lineHeight: 36 }}>
          {ad ? 'Ad playing' : waiting ? 'You got 10 hearts!' : 'Tap to fill your heart'}
        </Title>
        <Body style={{ color: colors.white, textAlign: 'center', marginTop: 4 }}>
          {ad ? 'Stay on this screen until the ad ends.' : waiting ? 'Your heart is a little fuller now' : 'Watch one 30-second ad each time'}
        </Body>
        {ad && sponsor ? (
          <View style={{ alignSelf: 'stretch', marginVertical: 10, gap: 4 }}>
            <MediaView url={sponsor.mediaUrl} height={heartSize - 30} autoPlay />
            <Body style={{ color: colors.white, textAlign: 'center', fontSize: 14, lineHeight: 20 }}>{sponsor.brand} · {sponsor.title}</Body>
          </View>
        ) : (
          <Pressable accessibilityRole="button" accessibilityLabel="Tap the heart" disabled={waiting || ad || busy} onPress={start} style={{ marginTop: 8 }}>
            <FillHeart size={heartSize} percent={hearts} caption={waiting ? 'come back later' : ad ? `${adLeft}s` : 'tap me'} />
          </Pressable>
        )}
        {waiting ? (
          <View style={{ marginTop: 4, backgroundColor: HEART_INK, borderRadius: 18, paddingVertical: 12, paddingHorizontal: 28, alignSelf: 'stretch', alignItems: 'center' }}>
            <Body style={{ color: colors.white, fontSize: 14 }}>Next tap in</Body>
            <Title style={{ color: colors.white, fontSize: 32, lineHeight: 38 }}>{left}</Title>
          </View>
        ) : (
          <View style={{ marginTop: 4, alignSelf: 'stretch' }}>
            <Pressable accessibilityRole="button" disabled={busy || (ad && adLeft > 0)} onPress={ad ? finishAd : start} style={{ minHeight: 56, borderRadius: 16, backgroundColor: HEART_GOLD, alignItems: 'center', justifyContent: 'center', opacity: busy || (ad && adLeft > 0) ? 0.6 : 1 }}>
              <Body bold style={{ fontSize: 20 }}>{ad ? (adLeft > 0 ? `Reward in ${adLeft}s` : 'Collect 10 hearts') : 'Watch ad, get 10 hearts'}</Body>
            </Pressable>
          </View>
        )}
        {ad && adLeft > 0 ? <TextLink title="Stop watching" color={colors.white} onPress={() => setPhase(heartPhase(user))} style={{ marginTop: 8 }} /> : null}
        {error ? <ErrorText style={{ marginTop: 10, color: colors.cream }}>{error}</ErrorText> : null}
        <View style={{ flex: 1 }} />
        <Body style={{ color: colors.white, textAlign: 'center', marginBottom: 28, fontSize: 15, lineHeight: 21 }}>{HEART_NOTE}</Body>
      </View>
    </View>
  );
}
