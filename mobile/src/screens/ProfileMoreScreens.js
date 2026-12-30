import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, Share, Switch, View, useWindowDimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { coins } from '../format';
import { useSession } from '../session';
import SocialIcon from '../SocialIcon';
import { colors } from '../theme';
import { BackButton, Body, Button, Chip, ErrorText, Field, Heading, Loading, Title } from '../ui';
import { FillHeart, GoldPortrait } from '../Heart3D';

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
  const { api, user, setUser } = useSession();
  const [info, setInfo] = useState(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { api('GET', '/me/invite').then(setInfo).catch(() => {}); }, [api]);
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
  const hearts = heartCountOf(user);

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
    setError('');
    try {
      setUser((await api('POST', '/me/heart/start', {})).user);
      setPhase('ad');
    } catch (err) { setError(err.message); }
  }
  async function finishAd() {
    setError('');
    try {
      const { user: saved } = await api('POST', '/me/heart/finish', {});
      setUser(saved);
      setPhase(heartPhase(saved));
    } catch (err) { setError(err.message); }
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
          {error ? <ErrorText style={{ marginTop: 10 }}>{error}</ErrorText> : null}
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
        <View style={{ marginTop: 8 }}>
          <FillHeart size={heartSize} percent={hearts} caption={waiting ? 'come back later' : 'tap me'} />
        </View>
        {waiting ? (
          <View style={{ marginTop: 4, backgroundColor: HEART_INK, borderRadius: 18, paddingVertical: 12, paddingHorizontal: 28, alignSelf: 'stretch', alignItems: 'center' }}>
            <Body style={{ color: colors.white, fontSize: 14 }}>Next tap in</Body>
            <Title style={{ color: colors.white, fontSize: 32, lineHeight: 38 }}>{left}</Title>
          </View>
        ) : (
          <View style={{ marginTop: 4, alignSelf: 'stretch' }}>
            <Pressable accessibilityRole="button" onPress={ad ? finishAd : start} style={{ minHeight: 56, borderRadius: 16, backgroundColor: HEART_GOLD, alignItems: 'center', justifyContent: 'center' }}>
              <Body bold style={{ fontSize: 20 }}>{ad ? 'Ad finished' : 'Watch ad, get 10 hearts'}</Body>
            </Pressable>
          </View>
        )}
        {error ? <ErrorText style={{ marginTop: 10 }}>{error}</ErrorText> : null}
        <View style={{ flex: 1 }} />
        <Body style={{ color: colors.white, textAlign: 'center', marginBottom: 28, fontSize: 15, lineHeight: 21 }}>{HEART_NOTE}</Body>
      </View>
    </View>
  );
}
