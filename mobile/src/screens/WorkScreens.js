import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, SvgXml } from 'react-native-svg';
import { reviewArt, shotArt } from '../art';
import { WORK_KIND, coins, shortDate } from '../format';
import { useSession } from '../session';
import { colors } from '../theme';
import { BackButton, Body, Button, ErrorText, Field, Heading, Loading, Problem, Title } from '../ui';

const FILTERS = [
  ['all', 'All'],
  ['todo', 'To do'],
  ['review', 'Review'],
  ['paid', 'Paid'],
];

const DOT = { taken: colors.pink, sent_back: colors.pink, waiting: colors.marigold, approved: colors.teal };

function sentWhen(iso) {
  if (!iso) return 'Sent today';
  return shortDate(iso) === shortDate(new Date().toISOString()) ? 'Sent today' : `Sent ${shortDate(iso)}`;
}

function workLine(item) {
  if (item.status === 'taken') return item.endsAt ? `To do · Post by ${shortDate(item.endsAt)}` : 'To do';
  if (item.status === 'sent_back') return 'To do · Needs a fix';
  if (item.status === 'waiting') return `In review · ${sentWhen(item.sentAt)}`;
  return `Paid on ${shortDate(item.updatedAt || item.sentAt)}`;
}

function openWork(navigation, item) {
  if (item.status === 'waiting' || item.status === 'approved') {
    navigation.navigate('InReview', { work: item, taskId: item.taskId });
    return;
  }
  if (item.type === 'comment') {
    navigation.navigate('Task', { id: item.taskId });
    return;
  }
  navigation.navigate('Proof', { taskId: item.taskId, work: item });
}

export function MyWorkScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { api } = useSession();
  const [work, setWork] = useState(null);
  const [filter, setFilter] = useState('all');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      setWork((await api('GET', '/work')).work);
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }, [api]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (work === null) return error ? <Problem message={error} onRetry={load} /> : <Loading />;

  const fix = work.find((item) => item.status === 'sent_back');
  const shown = work.filter((item) => {
    if (filter === 'todo') return item.status === 'taken' || item.status === 'sent_back';
    if (filter === 'review') return item.status === 'waiting';
    if (filter === 'paid') return item.status === 'approved';
    return true;
  });

  return (
    <View style={{ flex: 1, backgroundColor: colors.white }}>
      <View style={{ backgroundColor: colors.plum, paddingHorizontal: 20, paddingTop: insets.top + 22, paddingBottom: 18, gap: 14 }}>
        <Title style={{ color: colors.white }}>My work</Title>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {FILTERS.map(([id, label]) => {
            const on = filter === id;
            return (
              <Pressable key={id} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => setFilter(id)} style={{ minHeight: 36, paddingHorizontal: 14, borderRadius: 18, justifyContent: 'center', backgroundColor: on ? colors.white : '#4a2458' }}>
                <Body bold style={{ color: on ? colors.plum : colors.white, fontSize: 15, lineHeight: 20 }}>{label}</Body>
              </Pressable>
            );
          })}
        </View>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 108, gap: 12 }}>
        {fix ? (
          <View style={{ backgroundColor: colors.marigold, borderRadius: 22, padding: 16, gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <Heading>One thing to fix</Heading>
              <Body bold>{coins(fix.rewardPaise)}</Body>
            </View>
            <Body>{fix.title}: {fix.sendBackReason || 'Please send the proof again.'}</Body>
            <Button title="Fix and resend" onPress={() => openWork(navigation, fix)} />
          </View>
        ) : null}
        {shown.length === 0 ? <Body muted>Take a task to see it here.</Body> : shown.map((item) => (
          <Pressable key={item.id} onPress={() => openWork(navigation, item)} style={{ backgroundColor: colors.soft, borderRadius: 18, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: DOT[item.status] || colors.pink }} />
            <View style={{ flex: 1 }}>
              <Body bold>{WORK_KIND[item.type] || 'Task'}: {item.title}</Body>
              <Body muted style={{ fontSize: 15, lineHeight: 20 }}>{workLine(item)}</Body>
            </View>
            <Body bold>{coins(item.rewardPaise)}</Body>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

function CheckRow({ label, on, onPress }) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ width: 24, height: 24, borderRadius: 6, backgroundColor: on ? colors.pink : colors.white, borderWidth: 2, borderColor: on ? colors.pink : colors.field, alignItems: 'center', justifyContent: 'center' }}>
        {on ? (
          <Svg width={14} height={14} viewBox="0 0 16 16">
            <Path d="M3.5 8.5l3 3 6-6.5" fill="none" stroke={colors.white} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
          </Svg>
        ) : null}
      </View>
      <Body>{label}</Body>
    </Pressable>
  );
}

function linkCopy(work) {
  const platform = work?.platform;
  if (work?.type === 'facebook_post' || platform === 'facebook') return ['Link to your post', 'Paste the Facebook link'];
  if (work?.type === 'story_24h' || work?.type === 'snapchat_story') return ['Link to your story', 'Paste the story link'];
  if (work?.type === 'whatsapp_clip') return ['Link to your clip', 'Paste the WhatsApp link'];
  if (work?.type === 'youtube_feedback') return ['Link to the video', 'Paste the YouTube link'];
  return ['Link to your reel', 'Paste the Instagram link'];
}

export function ProofScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const { api } = useSession();
  const taskId = route.params.taskId;
  const work = route.params.work || {};
  const [postUrl, setPostUrl] = useState(work.postUrl || '');
  const [shot, setShot] = useState(Boolean(work.screenshotNote));
  const [checks, setChecks] = useState([true, true, true]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const story = work.type === 'story_24h' || work.type === 'snapchat_story' || work.type === 'whatsapp_clip';
  const [linkLabel, linkHint] = linkCopy(work);
  const keepLabel = story ? 'I will keep the post up for 24 hours' : 'I will keep the post up for 3 days';

  async function send() {
    if (!postUrl.trim()) {
      setError('Paste the post link.');
      return;
    }
    if (!shot) {
      setError('Add a screenshot of the live post.');
      return;
    }
    if (checks.some((on) => !on)) {
      setError('Tick all three checks before you send.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const { work: saved } = await api('POST', `/tasks/${taskId}/proof`, { postUrl, screenshotNote: 'Screenshot added' });
      navigation.replace('InReview', { work: saved, taskId });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.white }}>
      <View style={{ backgroundColor: colors.marigold, padding: 20, paddingTop: insets.top + 16, gap: 8 }}>
        <BackButton onPress={() => navigation.goBack()} />
        <Title>Posted it? Send proof.</Title>
        <Body>{work.title || 'Your task'} · {coins(work.rewardPaise || 0)}</Body>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 18 }} keyboardShouldPersistTaps="handled">
        {story ? <Button title="Open story timer" tone="marigold" onPress={() => navigation.navigate('StoryTimer', { taskId, work })} /> : null}
        <Field label={linkLabel} value={postUrl} onChangeText={setPostUrl} placeholder={linkHint} autoCapitalize="none" />
        <View style={{ gap: 8 }}>
          <Body bold style={{ fontSize: 17 }}>Screenshot of the live post</Body>
          <Pressable accessibilityRole="button" accessibilityLabel={shot ? 'Replace screenshot' : 'Add screenshot'} onPress={() => setShot(true)} style={{ borderWidth: 2, borderStyle: 'dashed', borderColor: colors.field, borderRadius: 20, backgroundColor: colors.soft, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 112 }}>
            {shot ? <SvgXml xml={shotArt} width={56} height={74} /> : (
              <View style={{ width: 56, height: 74, borderRadius: 12, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' }}>
                <Body bold style={{ fontSize: 28, lineHeight: 32 }}>+</Body>
              </View>
            )}
            <View style={{ flex: 1, gap: 2 }}>
              <Body bold>{shot ? 'Screenshot added' : 'Add a screenshot'}</Body>
              <Body muted>{shot ? 'Tap to replace' : 'Tap to add'}</Body>
            </View>
          </Pressable>
        </View>
        <View style={{ gap: 12 }}>
          <Body bold>Before you send</Body>
          <CheckRow label="My account is public" on={checks[0]} onPress={() => setChecks((c) => [!c[0], c[1], c[2]])} />
          <CheckRow label="The paid partnership label is on" on={checks[1]} onPress={() => setChecks((c) => [c[0], !c[1], c[2]])} />
          <CheckRow label={keepLabel} on={checks[2]} onPress={() => setChecks((c) => [c[0], c[1], !c[2]])} />
        </View>
        {work.sendBackReason ? <Body style={{ color: colors.error }}>{work.sendBackReason}</Body> : null}
        {error ? <ErrorText>{error}</ErrorText> : null}
      </ScrollView>
      <View style={{ padding: 20, paddingBottom: Math.max(insets.bottom, 20) }}>
        <Button title="Send for review" busy={busy} onPress={send} />
      </View>
    </View>
  );
}

function Step({ done, current, title, note, last }) {
  const ring = done ? colors.teal : current ? colors.pink : colors.line;
  return (
    <View style={{ flexDirection: 'row', gap: 14 }}>
      <View style={{ alignItems: 'center', width: 22 }}>
        <View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: done ? colors.teal : colors.white, borderWidth: 3, borderColor: ring }} />
        {last ? null : <View style={{ width: 3, flex: 1, minHeight: 28, backgroundColor: done ? colors.teal : colors.line, marginVertical: 4 }} />}
      </View>
      <View style={{ flex: 1, paddingBottom: last ? 0 : 16 }}>
        <Body bold>{title}</Body>
        <Body muted style={{ fontSize: 15, lineHeight: 20 }}>{note}</Body>
      </View>
    </View>
  );
}

export function InReviewScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const { api } = useSession();
  const [work, setWork] = useState(route.params.work || {});
  useEffect(() => {
    if (!route.params.work?.id) return undefined;
    let alive = true;
    api('GET', `/work/${route.params.work.id}`).then((r) => { if (alive) setWork(r.work); }).catch(() => {});
    return () => { alive = false; };
  }, [api, route.params.work?.id]);
  const paid = work.status === 'approved';
  const pending = coins(work.rewardPaise || 0);
  const sentNote = work.sentAt && shortDate(work.sentAt) !== shortDate(new Date().toISOString()) ? shortDate(work.sentAt) : 'Today';

  return (
    <View style={{ flex: 1, backgroundColor: colors.white }}>
      <View style={{ backgroundColor: colors.pink, paddingBottom: 28 }}>
        <View style={{ height: 210 + insets.top, paddingTop: insets.top + 8 }}>
          <SvgXml xml={reviewArt} width="100%" height="100%" />
        </View>
        <View style={{ paddingHorizontal: 24, paddingTop: 8, gap: 6 }}>
          <Title style={{ color: colors.white, textAlign: 'center', fontSize: 28, lineHeight: 34 }}>{paid ? `Paid! ${pending} in your wallet` : `Sent! ${pending} pending`}</Title>
          <Body style={{ color: colors.white, textAlign: 'center' }}>{paid ? 'This post passed review.' : 'We check most posts within 24 hours.'}</Body>
        </View>
      </View>
      <View style={{ flex: 1, marginTop: -18, backgroundColor: colors.white, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 24, paddingTop: 24 }}>
        <Step done title="Proof sent" note={sentNote} />
        <Step done={paid} current={!paid} title="Being checked" note="Link, label and screenshot" />
        <Step done={paid} title="Post stays live for 3 days" note="We check once more before paying" />
        <Step done={paid} title="Added to your wallet" note="Ready to withdraw to UPI" last />
      </View>
      <View style={{ padding: 20, paddingBottom: Math.max(insets.bottom, 20), flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Button title="Find another" onPress={() => navigation.navigate('Tabs', { screen: 'Tasks' })} />
        </View>
        <View style={{ flex: 1 }}>
          <Button title="See wallet" tone="marigold" onPress={() => navigation.navigate('Tabs', { screen: 'Wallet' })} />
        </View>
      </View>
    </View>
  );
}

export function StoryTimerScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const { api } = useSession();
  const [left, setLeft] = useState('24:00:00');
  const [started, setStarted] = useState(route.params.work?.storyStartedAt);

  useEffect(() => {
    let alive = true;
    api('POST', `/tasks/${route.params.taskId}/story-start`, {}).then(({ work }) => {
      if (alive) setStarted(work.storyStartedAt);
    }).catch(() => {});
    return () => { alive = false; };
  }, [api, route.params.taskId]);

  useEffect(() => {
    if (!started) return undefined;
    const tick = () => {
      const end = new Date(started).getTime() + 24 * 3600000;
      const ms = Math.max(0, end - Date.now());
      const h = String(Math.floor(ms / 3600000)).padStart(2, '0');
      const m = String(Math.floor((ms % 3600000) / 60000)).padStart(2, '0');
      const s = String(Math.floor((ms % 60000) / 1000)).padStart(2, '0');
      setLeft(`${h}:${m}:${s}`);
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [started]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.white }}>
      <View style={{ backgroundColor: colors.pink, padding: 20, paddingTop: insets.top + 16, gap: 10 }}>
        <BackButton onPress={() => navigation.goBack()} />
        <Title style={{ color: colors.white }}>Story timer</Title>
        <Body style={{ color: colors.white }}>Keep the story up for the full 24 hours.</Body>
      </View>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 }}>
        <Title>{left}</Title>
        <Body muted>left on this story</Body>
      </View>
      <View style={{ padding: 20, paddingBottom: Math.max(insets.bottom, 20) }}>
        <Button title="Send proof" onPress={() => navigation.navigate('Proof', route.params)} />
      </View>
    </View>
  );
}
