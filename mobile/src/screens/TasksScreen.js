import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { SvgXml } from 'react-native-svg';
import { reelArt, storyArt, videoArt } from '../art';
import { PLATFORM_NAMES, TYPE_NAMES, coins, shortDate } from '../format';
import { useSession } from '../session';
import { loadHideEarn, saveHideEarn } from '../storage';
import { colors, fonts } from '../theme';
import { Body, Chip, Heading, Loading, Problem, Title } from '../ui';

export const ART = { post_video: videoArt, story_24h: storyArt, make_reel: reelArt, facebook_post: videoArt, whatsapp_clip: reelArt, snapchat_story: storyArt, comment: reelArt, youtube_feedback: videoArt };
const FILTERS = [['all', 'All apps'], ['instagram', 'Instagram'], ['facebook', 'Facebook'], ['whatsapp', 'WhatsApp'], ['snapchat', 'Snapchat'], ['youtube', 'YouTube']];

export default function TasksScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { api, user } = useSession();
  const [filter, setFilter] = useState('all');
  const [tasks, setTasks] = useState(null);
  const [readyPaise, setReadyPaise] = useState(0);
  const [hideEarn, setHideEarn] = useState(true);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const latest = useRef(0);

  useEffect(() => {
    loadHideEarn().then(setHideEarn).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    const turn = ++latest.current; // ignore answers that arrive late
    try {
      const [{ tasks: list }, wallet] = await Promise.all([api('GET', '/tasks'), api('GET', '/wallet')]);
      if (turn === latest.current) {
        setTasks(list);
        setReadyPaise(wallet.readyPaise || 0);
        setError('');
      }
    } catch (err) {
      if (turn === latest.current) setError(err.message);
    }
  }, [api]);

  async function toggleEarn() {
    const next = !hideEarn;
    setHideEarn(next);
    saveHideEarn(next).catch(() => {});
  }

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const shown = (tasks || []).filter((t) => filter === 'all' || t.platform === filter);
  const open = (task) => navigation.navigate('Task', { id: task.id, task });

  return (
    <View style={{ flex: 1, backgroundColor: colors.white }}>
      <View style={{ backgroundColor: colors.marigold, paddingTop: insets.top + 18, paddingBottom: 16, gap: 12 }}>
        <View style={{ paddingHorizontal: 20, gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <Title style={{ flex: 1, fontSize: 30, lineHeight: 36 }}>Hi {user.name.split(' ')[0]}</Title>
            <View style={{ height: 40, backgroundColor: colors.white, borderRadius: 20, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
              <Pressable accessibilityRole="button" accessibilityLabel="Open wallet" onPress={() => navigation.navigate('Wallet')} style={{ height: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                <View style={{ width: 18, height: 18, alignItems: 'center', justifyContent: 'center' }}>
                  <WalletMark />
                </View>
                <Text style={{ fontFamily: fonts.title, fontSize: 16, lineHeight: 18, color: colors.plum, textAlign: 'center', includeFontPadding: false, textAlignVertical: 'center', transform: [{ translateY: 3 }] }}>{hideEarn ? '••••' : coins(readyPaise)}</Text>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={hideEarn ? 'Show earn amount' : 'Hide earn amount'} hitSlop={8} onPress={toggleEarn} style={{ width: 20, height: 40, alignItems: 'center', justifyContent: 'center' }}>
                <EyeIcon hidden={hideEarn} />
              </Pressable>
            </View>
          </View>
          <Body>Pick a task</Body>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 20 }}>
          {FILTERS.map(([id, label]) => (
            <Chip key={id} label={label} on={filter === id} onPress={() => setFilter(id)} offColor="#ffe09a" onColor={colors.plum} />
          ))}
        </View>
      </View>
      {tasks === null ? (
        error ? <Problem message={error} onRetry={load} /> : <Loading />
      ) : (
        <FlatList
          data={shown}
          keyExtractor={(t) => t.id}
          contentContainerStyle={{ padding: 20, paddingBottom: 44, gap: 14, flexGrow: 1 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={async () => {
                setRefreshing(true);
                await load();
                setRefreshing(false);
              }}
            />
          }
          ListHeaderComponent={error ? <Body style={{ color: colors.error }}>{error}</Body> : null}
          ListEmptyComponent={
            <View style={{ flex: 1, justifyContent: 'center', paddingVertical: 60 }}>
              <Heading style={{ textAlign: 'center' }}>No tasks here right now</Heading>
              <Body muted style={{ textAlign: 'center' }}>New ones are added often. Pull down to check again.</Body>
            </View>
          }
          renderItem={({ item, index }) => (index === 0 ? <BigCard task={item} onPress={() => open(item)} /> : <Row task={item} onPress={() => open(item)} />)}
        />
      )}
    </View>
  );
}

const WalletMark = () => (
  <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={colors.plum} strokeWidth={2.2}>
    <Rect x={3} y={6} width={18} height={13} rx={3} />
    <Path d="M16 12.5h5" />
  </Svg>
);

const EyeIcon = ({ hidden }) => (
  <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={colors.plum} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <Path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
    <Circle cx={12} cy={12} r={3} />
    {hidden ? <Path d="M4 4l16 16" /> : null}
  </Svg>
);

const spots = (t) => `${t.slotsLeft} ${t.slotsLeft === 1 ? 'slot' : 'slots'} left`;
const describe = (t) => `${t.title}, ${t.brand}, ${coins(t.rewardPaise)}, ${spots(t)}`;

const BigCard = ({ task, onPress }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={describe(task)} onPress={onPress} style={s.big}>
    <View style={{ height: 168 }}>
      <SvgXml xml={ART[task.type]} width="100%" height="100%" />
      <View style={s.tag}><Text style={s.tagText}>{TYPE_NAMES[task.type]}</Text></View>
    </View>
    <View style={s.bigText}>
      <View style={{ flex: 1 }}>
        <Heading style={{ color: colors.white }}>{task.title}</Heading>
        <Body style={{ color: colors.white, fontSize: 15, lineHeight: 21 }}>{task.brand} · {spots(task)}</Body>
      </View>
      <Text style={[s.pay, { color: colors.white, fontSize: 22, lineHeight: 28 }]}>{coins(task.rewardPaise)}</Text>
    </View>
  </Pressable>
);

const Row = ({ task, onPress }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={describe(task)} onPress={onPress} style={s.row}>
    <View style={s.thumb}><SvgXml xml={ART[task.type]} width="100%" height="100%" /></View>
    <View style={{ flex: 1 }}>
      <Body bold style={{ lineHeight: 22 }}>{task.title}</Body>
      <Body muted style={{ fontSize: 15, lineHeight: 20 }}>{PLATFORM_NAMES[task.platform] || 'Instagram'} · {task.brand} · {spots(task)}</Body>
      <Body muted style={{ fontSize: 15, lineHeight: 20 }}>Until {shortDate(task.endsAt)}</Body>
    </View>
    <Text style={s.pay}>{coins(task.rewardPaise)}</Text>
  </Pressable>
);

const s = StyleSheet.create({
  big: { borderRadius: 24, overflow: 'hidden', backgroundColor: colors.pink },
  bigText: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 18 },
  tag: { position: 'absolute', left: 16, top: 16, backgroundColor: colors.plum, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 5 },
  tagText: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 21, color: colors.white },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, paddingRight: 16, borderRadius: 20, backgroundColor: colors.soft },
  thumb: { width: 68, height: 76, borderRadius: 16, overflow: 'hidden' },
  pay: { fontFamily: fonts.title, fontSize: 16, lineHeight: 22, color: colors.plum, maxWidth: 92, textAlign: 'right' },
});
