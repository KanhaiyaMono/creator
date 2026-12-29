import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, Share, Switch, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { coins } from '../format';
import { useSession } from '../session';
import SocialIcon from '../SocialIcon';
import { colors } from '../theme';
import { BackButton, Body, Button, Chip, ErrorText, Field, Heading, Loading, Title } from '../ui';
import Heart3D from '../Heart3D';

function Page({ navigation, color, title, subtitle, children, footer }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: colors.white }}>
      <View style={{ backgroundColor: color, padding: 20, paddingTop: insets.top + 16, gap: 10 }}>
        {navigation ? <BackButton onPress={() => navigation.goBack()} /> : null}
        <Title style={{ color: color === colors.marigold ? colors.plum : colors.white }}>{title}</Title>
        {subtitle ? <Body style={{ color: color === colors.marigold ? colors.plum : colors.white }}>{subtitle}</Body> : null}
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 14, flexGrow: 1 }}>{children}</ScrollView>
      {footer ? <View style={{ padding: 20, paddingBottom: Math.max(insets.bottom, 20) }}>{footer}</View> : null}
    </View>
  );
}

export function HelpScreen({ navigation }) {
  const { api } = useSession();
  const [subject, setSubject] = useState('My post was rejected');
  const [taskTitle, setTaskTitle] = useState('');
  const [message, setMessage] = useState('');
  const [data, setData] = useState({ answers: {}, tasks: [] });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => { api('GET', '/help').then(setData).catch((err) => setError(err.message)); }, [api]);

  async function send() {
    setBusy(true);
    setError('');
    try {
      await api('POST', '/help', { subject, taskTitle, message });
      setSent(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Page navigation={navigation} color={colors.pink} title="How can we help?" footer={<Button title={sent ? 'Message sent' : 'Send message'} busy={busy} disabled={sent} onPress={send} />}>
      <Body bold>What is the problem?</Body>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {Object.keys(data.answers).map((item) => <Chip key={item} label={item} on={subject === item} onPress={() => setSubject(item)} />)}
      </View>
      <View style={{ backgroundColor: colors.cream, borderRadius: 16, padding: 14 }}>
        <Body bold>Quick answer</Body>
        <Body>{data.answers[subject]}</Body>
      </View>
      <Body bold>Which task?</Body>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {data.tasks.map((t) => <Chip key={t.id} label={t.title} on={taskTitle === t.title} onPress={() => setTaskTitle(t.title)} />)}
      </View>
      <Field label="Still stuck? Write to us" value={message} onChangeText={setMessage} placeholder="Tell us what happened" multiline />
      {error ? <ErrorText>{error}</ErrorText> : null}
    </Page>
  );
}

export function InviteScreen({ navigation }) {
  const { api } = useSession();
  const [info, setInfo] = useState(null);
  useEffect(() => { api('GET', '/me/invite').then(setInfo).catch(() => {}); }, [api]);
  if (!info) return <Loading />;
  return (
    <Page navigation={navigation} color={colors.marigold} title="Invite a friend, get 50 coins" subtitle="Added once your friend's first task is approved. Joining is free for them." footer={<Button title="Share invite link" onPress={() => Share.share({ message: `Join me on Creator tasks. Use code ${info.code}.` })} />}>
      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.cream, borderRadius: 16, padding: 14, gap: 12 }}>
        <Heading style={{ flex: 1 }}>{info.code}</Heading>
        <Button title="Copy" onPress={() => Share.share({ message: info.code })} />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Stat n={info.joined} label="joined" />
        <Stat n={info.finished} label="finished a task" />
        <Stat n={coins(info.earnedPaise)} label="you earned" />
      </View>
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
    <Page navigation={navigation} color={colors.plum} title={`${user.level} creator`} subtitle={`${approved} tasks approved.${next ? ` ${next[1] - approved} more to reach ${next[0]}.` : ''}`} footer={<Button title="Find a task" onPress={() => navigation.navigate('Tabs', { screen: 'Tasks' })} />}>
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
  async function save(patch) {
    try { setUser((await api('PUT', '/me/settings', patch)).user); } catch (err) { setError(err.message); }
  }
  async function disconnect(app) {
    try { setUser((await api('POST', '/me/apps/disconnect', { app })).user); } catch (err) { setError(err.message); }
  }
  return (
    <Page navigation={navigation} color={colors.marigold} title="Settings">
      <Body bold>App language</Body>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {['English', 'Hindi'].map((language) => <Chip key={language} label={language} on={user.language === language} onPress={() => save({ language })} />)}
      </View>
      <Toggle label="New tasks" value={user.notifyNewTasks} onValueChange={(notifyNewTasks) => save({ notifyNewTasks })} />
      <Toggle label="Approvals and payments" value={user.notifyApprovals} onValueChange={(notifyApprovals) => save({ notifyApprovals })} />
      <Toggle label="Heart ready to tap" value={user.notifyHeart} onValueChange={(notifyHeart) => save({ notifyHeart })} />
      <Body bold>Disconnect a social app</Body>
      {(user.connectedApps || []).map((app) => (
        <Pressable key={app} onPress={() => disconnect(app)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <SocialIcon name={app} size={36} />
          <Body>{app} · Disconnect</Body>
        </Pressable>
      ))}
      <Body>Ask for a copy of my data</Body>
      <Pressable onPress={async () => { await api('DELETE', '/me'); await logOut(); }}><Body style={{ color: colors.error }}>Delete my account</Body></Pressable>
      {error ? <ErrorText>{error}</ErrorText> : null}
    </Page>
  );
}
const Toggle = ({ label, value, onValueChange }) => (
  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
    <Body>{label}</Body>
    <Switch value={Boolean(value)} onValueChange={onValueChange} />
  </View>
);

export function NoticesScreen({ navigation }) {
  const { api } = useSession();
  const [notices, setNotices] = useState(null);
  useFocusEffect(useCallback(() => {
    api('GET', '/me/notices').then((r) => {
      setNotices(r.notices);
      api('POST', '/me/notices/read', {}).catch(() => {});
    }).catch(() => setNotices([]));
  }, [api]));
  return (
    <Page navigation={navigation} color={colors.teal} title="Notifications">
      {notices === null ? <Loading /> : notices.length === 0 ? <Body muted>No notices yet.</Body> : notices.map((n) => (
        <View key={n.id} style={{ backgroundColor: colors.soft, borderRadius: 16, padding: 14 }}>
          <Body bold>{n.title}</Body>
          <Body muted>{n.body}</Body>
        </View>
      ))}
    </Page>
  );
}

export function HeartScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { api, user, setUser } = useSession();
  const heartSize = Math.min(Math.round(width * 0.78), 300);
  const [phase, setPhase] = useState(user.heartFull ? (user.heartReadyAt && new Date(user.heartReadyAt) > new Date() ? 'wait' : 'full') : 'tap');
  const [left, setLeft] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (phase !== 'wait' || !user.heartReadyAt) return undefined;
    const tick = () => {
      const ms = Math.max(0, new Date(user.heartReadyAt) - Date.now());
      if (ms === 0) setPhase('full');
      const h = Math.floor(ms / 3600000);
      const m = Math.floor((ms % 3600000) / 60000);
      setLeft(`${h}h ${m}m`);
    };
    tick();
    const t = setInterval(tick, 30000);
    return () => clearInterval(t);
  }, [phase, user.heartReadyAt]);

  async function start() {
    try {
      setUser((await api('POST', '/me/heart/start', {})).user);
      setPhase('ad');
    } catch (err) { setError(err.message); }
  }
  async function finishAd() {
    try {
      const { user: saved } = await api('POST', '/me/heart/finish', {});
      setUser(saved);
      setPhase('wait');
    } catch (err) { setError(err.message); }
  }

  const copy = {
    tap: ['Tap the heart', 'Watch a short ad to fill the heart.'],
    ad: ['Ad playing', 'Stay on this screen until the ad ends.'],
    wait: ['Heart filled', `Come back in ${left || '12 hours'}.`],
    full: ['Heart is full', 'Tap again to start the next fill.'],
  }[phase];

  return (
    <View style={{ flex: 1, backgroundColor: colors.white }}>
      <View style={{ backgroundColor: colors.pink, paddingHorizontal: 20, paddingTop: insets.top + 16, paddingBottom: 20, gap: 8 }}>
        <Title style={{ color: colors.white }}>{copy[0]}</Title>
        <Body style={{ color: colors.white }}>{copy[1]}</Body>
      </View>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 }}>
        <Heart3D size={heartSize} filled={phase === 'full' || phase === 'wait' || phase === 'ad'} />
        {error ? <ErrorText>{error}</ErrorText> : null}
      </View>
      <View style={{ paddingHorizontal: 20, paddingBottom: 40 }}>
        {phase === 'tap' || phase === 'full' ? <Button title="Tap the heart" tone="marigold" onPress={start} /> :
          phase === 'ad' ? <Button title="Ad finished" onPress={finishAd} /> :
          <Button title="Back to tasks" onPress={() => navigation.navigate('Tasks')} />}
      </View>
    </View>
  );
}
