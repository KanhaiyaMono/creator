import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, SvgXml } from 'react-native-svg';
import { openApp, openLink, pasteText, webLink } from '../actions';
import { reviewArt } from '../art';
import { PLATFORM_NAMES, WORK_KIND, coins, shortDate } from '../format';
import { MediaPicker, Thumb, Viewer } from '../media';
import { useSession } from '../session';
import { colors } from '../theme';
import { BackButton, Body, Button, ErrorText, Field, Heading, Loading, Problem, TextLink, Title } from '../ui';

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

export const isFeedback = (type) => type === 'comment' || type === 'youtube_feedback';

export function openWork(navigation, item) {
  if (item.status === 'waiting' || item.status === 'approved') {
    navigation.navigate('InReview', { work: item, taskId: item.taskId });
    return;
  }
  if (isFeedback(item.type)) {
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
        {shown.length === 0 ? (
          <View style={{ gap: 12 }}>
            <Body muted>{work.length ? 'Nothing here right now.' : 'Take a task to see it here.'}</Body>
            <Button title="Find a task" tone="marigold" onPress={() => navigation.navigate('Tasks')} />
          </View>
        ) : shown.map((item) => (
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
  const [shot, setShot] = useState(work.mediaUrl ? { url: work.mediaUrl } : null);
  const [uploading, setUploading] = useState(false);
  const [checks, setChecks] = useState([true, true, true]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const story = work.type === 'story_24h' || work.type === 'snapchat_story' || work.type === 'whatsapp_clip';
  const [linkLabel, linkHint] = linkCopy(work);
  // Stories and WhatsApp status often have no link to share.
  const optional = story;
  const keepLabel = story ? 'I will keep the post up for 24 hours' : 'I will keep the post up for 3 days';

  async function paste() {
    const text = await pasteText();
    const found = text.split(/\s+/).find((part) => webLink(part));
    if (!found) return setError('Copy the link to your post first.');
    setPostUrl(found);
    setError('');
  }

  async function send() {
    const link = webLink(postUrl);
    if (!postUrl.trim() && !optional) {
      setError('Paste the post link.');
      return;
    }
    if (postUrl.trim() && !link) {
      setError('That does not look like a link. Copy it again from the app.');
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
      const { work: saved } = await api('POST', `/tasks/${taskId}/proof`, { postUrl: link, mediaUrl: shot.url, screenshotNote: shot.name || 'Proof uploaded' });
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
        {work.sendBackReason ? <Body style={{ color: colors.error }}>{work.sendBackReason}</Body> : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 20 }}>
          <TextLink title={`Open ${PLATFORM_NAMES[work.platform] || 'Instagram'}`} onPress={() => openApp(work.platform)} />
          <TextLink title="See task details" onPress={() => {
            const { routes, index } = navigation.getState();
            const prev = routes[index - 1];
            if (prev?.name === 'Task' && prev.params?.id === taskId) navigation.goBack();
            else navigation.navigate('Task', { id: taskId });
          }} />
        </View>
        {story ? <Button title="Open story timer" tone="marigold" onPress={() => navigation.navigate('StoryTimer', { taskId, work })} /> : null}
        <View style={{ gap: 4 }}>
          <Field label={optional ? `${linkLabel} (optional)` : linkLabel} value={postUrl} onChangeText={setPostUrl} placeholder={linkHint} autoCapitalize="none" autoCorrect={false} keyboardType="url" />
          <TextLink title="Paste link" onPress={paste} style={{ alignSelf: 'flex-start' }} />
        </View>
        <View style={{ gap: 8 }}>
          <Body bold style={{ fontSize: 17 }}>Screenshot of the live post</Body>
          <MediaPicker value={shot} onChange={setShot} onBusy={setUploading} allowVideo hint="Screenshot, photo or screen recording" />
        </View>
        <View style={{ gap: 12 }}>
          <Body bold>Before you send</Body>
          <CheckRow label="My account is public" on={checks[0]} onPress={() => setChecks((c) => [!c[0], c[1], c[2]])} />
          <CheckRow label="The paid partnership label is on" on={checks[1]} onPress={() => setChecks((c) => [c[0], !c[1], c[2]])} />
          <CheckRow label={keepLabel} on={checks[2]} onPress={() => setChecks((c) => [c[0], c[1], !c[2]])} />
        </View>
      </ScrollView>
      <View style={{ padding: 20, paddingTop: 12, paddingBottom: Math.max(insets.bottom, 20), gap: 8 }}>
        {error ? <ErrorText>{error}</ErrorText> : null}
        <Button title="Send for review" busy={busy} disabled={uploading} onPress={send} />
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

// Shown in the page so the media picker's own sheet is not a modal inside a modal.
function ViewsForm({ work, onClose, onSaved }) {
  const { api } = useSession();
  const [views, setViews] = useState(work.views ? String(work.views) : '');
  const [shot, setShot] = useState(work.viewsMediaUrl ? { url: work.viewsMediaUrl } : null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function save() {
    if (!Number(views)) return setError('Enter the number of views.');
    if (!shot) return setError('Add a screenshot of your views.');
    setBusy(true);
    setError('');
    try {
      onSaved((await api('POST', `/tasks/${work.taskId}/views`, { views: Number(views), mediaUrl: shot.url })).work);
      onClose();
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  }
  return (
    <View style={{ gap: 12, marginTop: 14, backgroundColor: colors.white }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Heading style={{ flex: 1 }}>How many views?</Heading>
        <TextLink title="Cancel" onPress={onClose} />
      </View>
      <Field label="Number of views" value={views} onChangeText={(t) => setViews(t.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={9} />
      <MediaPicker value={shot} onChange={setShot} onBusy={setUploading} title="Add views screenshot" />
      {error ? <ErrorText>{error}</ErrorText> : null}
      <Button title="Save views" busy={busy} disabled={uploading} onPress={save} />
    </View>
  );
}

export function InReviewScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const { api } = useSession();
  const [work, setWork] = useState(route.params.work || {});
  const [viewing, setViewing] = useState(false);
  const [adding, setAdding] = useState(false);
  const scroll = useRef(null);
  useEffect(() => {
    const id = route.params.work?.id;
    const taskId = route.params.taskId;
    let alive = true;
    const load = id ? api('GET', `/work/${id}`).then((r) => r.work) : api('GET', `/tasks/${taskId}`).then((r) => r.task.work);
    load.then((w) => { if (alive && w) setWork(w); }).catch(() => {});
    return () => { alive = false; };
  }, [api, route.params.work?.id, route.params.taskId]);
  const paid = work.status === 'approved';
  const pending = coins(work.rewardPaise || 0);
  const sentNote = work.sentAt && shortDate(work.sentAt) !== shortDate(new Date().toISOString()) ? shortDate(work.sentAt) : 'Today';
  const feedback = isFeedback(work.type);
  const story = ['story_24h', 'snapchat_story', 'whatsapp_clip'].includes(work.type);

  if (work.status === 'sent_back') {
    return (
      <View style={{ flex: 1, backgroundColor: colors.white, padding: 24, paddingTop: insets.top + 24, gap: 16 }}>
        <Title>One thing to fix</Title>
        <Body>{work.sendBackReason || 'Please send the proof again.'}</Body>
        <Button title="Fix and resend" onPress={() => (feedback ? navigation.replace('Task', { id: work.taskId }) : navigation.replace('Proof', { taskId: work.taskId, work }))} />
        <Button title="Go back" tone="marigold" onPress={() => navigation.goBack()} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.white }}>
      <ScrollView ref={scroll} style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1 }} bounces={false} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets onContentSizeChange={() => adding && scroll.current?.scrollToEnd({ animated: true })}>
        <View style={{ backgroundColor: colors.pink, paddingBottom: 28 }}>
          <View style={{ height: 150 + insets.top, paddingTop: insets.top + 8 }}>
            <SvgXml xml={reviewArt} width="100%" height="100%" />
          </View>
          <View style={{ paddingHorizontal: 24, paddingTop: 8, gap: 6 }}>
            <Title style={{ color: colors.white, textAlign: 'center', fontSize: 28, lineHeight: 34 }}>{paid ? `Paid! ${pending} in your wallet` : `Sent! ${pending} pending`}</Title>
            <Body style={{ color: colors.white, textAlign: 'center' }}>{paid ? (feedback ? 'Your feedback passed review.' : 'This post passed review.') : feedback ? 'We check most feedback within 24 hours.' : 'We check most posts within 24 hours.'}</Body>
          </View>
        </View>
        <View style={{ flex: 1, marginTop: -18, backgroundColor: colors.white, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 24, paddingTop: 24, paddingBottom: 12 }}>
          <Step done title={feedback ? 'Feedback sent' : 'Proof sent'} note={sentNote} />
          <Step done={paid} current={!paid} title="Being checked" note={feedback ? 'A real, honest opinion' : 'Link, label and screenshot'} />
          {feedback ? null : <Step done={paid} title={story ? 'Post stays live for 24 hours' : 'Post stays live for 3 days'} note="We check once more before paying" />}
          <Step done={paid} title="Added to your wallet" note="Ready to withdraw to UPI" last />
          {work.mediaUrl || work.postUrl ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 18, backgroundColor: colors.soft, borderRadius: 16, padding: 12 }}>
              {work.mediaUrl ? <Pressable accessibilityRole="button" accessibilityLabel="View proof" onPress={() => setViewing(true)}><Thumb url={work.mediaUrl} /></Pressable> : null}
              <View style={{ flex: 1 }}>
                <Body bold numberOfLines={1}>{work.title}</Body>
                {work.mediaUrl ? <TextLink title="View proof" onPress={() => setViewing(true)} /> : null}
                {work.postUrl ? <TextLink title="Open my post" onPress={() => openLink(work.postUrl)} /> : null}
              </View>
            </View>
          ) : null}
          {feedback && work.screenshotNote ? <Body muted style={{ marginTop: 16 }}>{work.screenshotNote}</Body> : null}
          {paid && !feedback && work.taskId && adding ? <ViewsForm work={work} onClose={() => setAdding(false)} onSaved={setWork} /> : null}
          {paid && !feedback && work.taskId && !adding ? (
            <TextLink style={{ marginTop: 10 }} title={work.views ? `${work.views.toLocaleString('en-IN')} views · Update` : 'Add your view count'} onPress={() => setAdding(true)} />
          ) : null}
        </View>
      </ScrollView>
      <View style={{ padding: 20, paddingTop: 12, paddingBottom: Math.max(insets.bottom, 20), flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Button title="Find another" onPress={() => navigation.popTo('Tabs', { screen: 'Tasks' })} />
        </View>
        <View style={{ flex: 1 }}>
          <Button title="See wallet" tone="marigold" onPress={() => navigation.popTo('Tabs', { screen: 'Wallet' })} />
        </View>
      </View>
      <Viewer media={viewing ? { url: work.mediaUrl } : null} onClose={() => setViewing(false)} />
    </View>
  );
}

export function StoryTimerScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const { api } = useSession();
  const [left, setLeft] = useState('24:00:00');
  const [started, setStarted] = useState(route.params.work?.storyStartedAt);
  const [error, setError] = useState('');
  const [turn, setTurn] = useState(0);

  useEffect(() => {
    let alive = true;
    setError('');
    api('POST', `/tasks/${route.params.taskId}/story-start`, {}).then(({ work }) => {
      if (alive) setStarted(work.storyStartedAt);
    }).catch((err) => { if (alive) setError(err.message); });
    return () => { alive = false; };
  }, [api, route.params.taskId, turn]);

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
        {error ? <Problem message={error} onRetry={() => setTurn((n) => n + 1)} /> : (
          <>
            <Title>{left}</Title>
            <Body muted>{left === '00:00:00' ? '24 hours done. Send your proof now.' : 'left on this story'}</Body>
          </>
        )}
      </View>
      <View style={{ padding: 20, paddingBottom: Math.max(insets.bottom, 20) }}>
        <Button title="Send proof" onPress={() => navigation.popTo('Proof', route.params)} />
      </View>
    </View>
  );
}
