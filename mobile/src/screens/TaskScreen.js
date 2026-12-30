import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, SvgXml } from 'react-native-svg';
import { openApp } from '../actions';
import { TaskMedia } from '../media';
import { PLATFORM_NAMES, TYPE_NAMES, coins, shortDate } from '../format';
import { useSession } from '../session';
import { colors, fonts } from '../theme';
import { BackButton, Body, Button, CopyButton, Heading, Loading, Problem, TextLink, Title } from '../ui';
import CommentTaskScreen from './CommentTaskScreen';
import { ART } from './TasksScreen';
import { isFeedback, openWork } from './WorkScreens';

export default function TaskScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const { api } = useSession();
  const [task, setTask] = useState(route.params.task || null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [needApp, setNeedApp] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      setTask((await api('GET', `/tasks/${route.params.id}`)).task);
    } catch (err) {
      if (err.code === 'NOT_FOUND') setTask(null);
      setError(err.message);
    }
  }, [api, route.params.id]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function take() {
    setBusy(true);
    setError('');
    setNeedApp(false);
    try {
      const { work } = await api('POST', `/tasks/${task.id}/take`, {});
      setTask((t) => ({ ...t, myStatus: work.status, work }));
      navigation.navigate('Proof', { taskId: task.id, work });
    } catch (err) {
      setError(err.message);
      setNeedApp(err.code === 'APP_NEEDED');
    }
    setBusy(false);
  }

  const back = <BackButton onPress={() => navigation.goBack()} style={{ position: 'absolute', left: 20, top: insets.top + 16, backgroundColor: task ? colors.white : colors.soft }} />;
  if (!task) return <View style={{ flex: 1 }}>{error ? <Problem message={error} onRetry={load} /> : <Loading />}{back}</View>;

  if (isFeedback(task.type)) return <CommentTaskScreen navigation={navigation} task={task} />;

  const taken = Boolean(task.myStatus);
  const action = !taken ? 'Take this task' : task.myStatus === 'waiting' ? 'See review' : task.myStatus === 'approved' ? 'See approved post' : 'Send proof';

  return (
    <View style={{ flex: 1, backgroundColor: colors.white }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 16 }} bounces={false}>
        <View style={{ height: 250 + insets.top }}>
          <SvgXml xml={ART[task.type] || ART.make_reel} width="100%" height="100%" />
          {back}
        </View>
        <View style={s.band}>
          <View style={{ flex: 1 }}>
            <Title style={{ color: colors.white, fontSize: 26, lineHeight: 31 }}>{task.title}</Title>
            <Body style={{ color: colors.white, fontSize: 16 }}>{TYPE_NAMES[task.type]} for {task.brand}</Body>
          </View>
          <Text style={s.pay}>{coins(task.rewardPaise)}</Text>
        </View>
        <View style={{ padding: 20, gap: 18 }}>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Fact label="Post by" value={shortDate(task.endsAt)} />
            <Fact label="Slots left" value={`${task.slotsLeft} of ${task.slots}`} />
            <Fact label="App" value={PLATFORM_NAMES[task.platform] || 'Instagram'} />
          </View>
          <View style={{ gap: 9 }}>
            <Heading>What to do</Heading>
            {task.steps.map((step) => (
              <View key={step} style={{ flexDirection: 'row', gap: 12 }}>
                <Svg width={24} height={24} viewBox="0 0 22 22">
                  <Circle cx={11} cy={11} r={11} fill={colors.marigold} />
                  <Path d="M6.5 11.5l3 3 6-6.5" fill="none" stroke={colors.plum} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
                </Svg>
                <Body style={{ flex: 1 }}>{step}</Body>
              </View>
            ))}
          </View>
          {task.mediaUrl ? (
            <View style={{ gap: 9 }}>
              <Heading>Brand file</Heading>
              <TaskMedia url={task.mediaUrl} />
            </View>
          ) : null}
          {task.caption ? (
            <View style={{ gap: 4 }}>
              <Heading>Caption</Heading>
              <Body selectable>{task.caption}</Body>
              <CopyButton text={task.caption} title="Copy caption" tone="marigold" />
            </View>
          ) : null}
          <View style={s.note}>
            <Body style={{ fontSize: 16 }}><Body bold style={{ fontSize: 16 }}>This is a paid ad.</Body> Posts without the paid partnership label are not approved.</Body>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 20 }}>
            <TextLink title={`Open ${PLATFORM_NAMES[task.platform] || 'Instagram'}`} onPress={() => openApp(task.platform)} />
            <TextLink title="Report this task" color={colors.muted} onPress={() => navigation.navigate('Help', { subject: 'Report a bad task', taskTitle: task.title })} />
          </View>
        </View>
      </ScrollView>
      <View style={{ padding: 20, paddingTop: 12, paddingBottom: Math.max(insets.bottom, 20), gap: 6 }}>
        {error ? <Body style={{ color: colors.error }}>{error}</Body> : null}
        {needApp ? <TextLink title={`Connect ${PLATFORM_NAMES[task.platform] || 'app'}`} onPress={() => { setNeedApp(false); setError(''); navigation.navigate('FindApps', { add: PLATFORM_NAMES[task.platform] }); }} /> : null}
        <Button
          title={action}
          busy={busy}
          onPress={() => {
            if (!taken) return take();
            openWork(navigation, task.work || { taskId: task.id, status: task.myStatus, title: task.title, type: task.type, platform: task.platform, brand: task.brand, rewardPaise: task.rewardPaise });
          }}
        />
      </View>
    </View>
  );
}

const Fact = ({ label, value }) => (
  <View style={{ flex: 1 }}>
    <Body muted style={{ fontSize: 14, lineHeight: 20 }}>{label}</Body>
    <Body bold style={{ fontSize: 18 }}>{value}</Body>
  </View>
);

const s = StyleSheet.create({
  band: { backgroundColor: colors.pink, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 16, paddingHorizontal: 20 },
  pay: { fontFamily: fonts.title, fontSize: 22, lineHeight: 28, color: colors.white, maxWidth: 120, textAlign: 'right' },
  note: { backgroundColor: colors.cream, borderRadius: 16, paddingVertical: 12, paddingHorizontal: 16 },
});
