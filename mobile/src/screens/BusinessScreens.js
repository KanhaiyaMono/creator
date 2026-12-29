import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Rect } from 'react-native-svg';
import BusinessTabBar from '../BusinessTabBar';
import { coins, coinsFromRupees, shortDate } from '../format';
import { useSession } from '../session';
import { colors, fonts } from '../theme';
import { BackButton, Body, Button, Chip, ErrorText, Field, Heading, Loading, Problem, Title } from '../ui';

const POST_COLORS = [colors.pink, colors.teal, colors.plum];

const BUSINESS_TYPES = ['Food and restaurants', 'Fashion', 'Travel', 'Fitness', 'Tech', 'Other'];
const TASK_TYPES = ['Post our video', '24-hour story', 'Make a reel', 'Private feedback'];
const PAY_WAYS = [
  ['UPI', 'Any UPI app'],
  ['Debit or credit card', 'All major cards'],
  ['Net banking', 'Choose your bank next'],
];

function setAsidePaise(tasks) {
  return tasks.reduce((sum, task) => {
    if (task.status !== 'approved') return sum;
    return sum + Math.max(0, task.slots - (task.approvedCount || 0)) * task.rewardPaise;
  }, 0);
}

function endsOn(task) {
  const start = new Date(task.createdAt || Date.now());
  start.setDate(start.getDate() + 10);
  return shortDate(start.toISOString());
}

export function BusinessSignupScreen() {
  const insets = useSafeAreaInsets();
  const { api, user, setUser, logOut } = useSession();
  const [businessName, setBusinessName] = useState(user.businessName || '');
  const [name, setName] = useState(user.name || '');
  const [businessType, setBusinessType] = useState(user.businessType || 'Food and restaurants');
  const [gst, setGst] = useState(user.gst || '');
  const [businessLink, setBusinessLink] = useState(user.businessLink || '');
  const [openTypes, setOpenTypes] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    setError('');
    try {
      setUser((await api('POST', '/business/signup', { businessName, name, businessType, gst, businessLink })).user);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.white }}>
      <View style={{ backgroundColor: colors.teal, padding: 20, paddingTop: insets.top + 16, gap: 10 }}>
        <BackButton onPress={logOut} />
        <Title style={{ color: colors.white }}>Tell us about your{'\n'}business</Title>
        <Body style={{ color: colors.white }}>Users see this name on your tasks.</Body>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 14 }}>
        <Field label="Business name" value={businessName} onChangeText={setBusinessName} placeholder="Ganga Sweets" />
        <Field label="Your name" value={name} onChangeText={setName} placeholder="Your name" />
        <View style={{ gap: 5 }}>
          <Body bold style={{ fontSize: 17 }}>Type of business</Body>
          <Pressable accessibilityRole="button" onPress={() => setOpenTypes((v) => !v)} style={{ minHeight: 54, borderWidth: 2, borderColor: colors.field, borderRadius: 16, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Body>{businessType}</Body>
            <Svg width={18} height={18} viewBox="0 0 24 24">
              <Path d="M6 9l6 6 6-6" fill="none" stroke={colors.plum} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
          </Pressable>
          {openTypes ? BUSINESS_TYPES.map((type) => (
            <Pressable key={type} onPress={() => { setBusinessType(type); setOpenTypes(false); }} style={{ paddingVertical: 10, paddingHorizontal: 8 }}>
              <Body bold={type === businessType}>{type}</Body>
            </Pressable>
          )) : null}
        </View>
        <Field label="GST number (if you have one)" value={gst} onChangeText={setGst} placeholder="15 characters" autoCapitalize="characters" />
        <Field label="Instagram page or website" value={businessLink} onChangeText={setBusinessLink} placeholder="@yourbusiness" autoCapitalize="none" />
        {error ? <ErrorText>{error}</ErrorText> : null}
      </ScrollView>
      <View style={{ padding: 20, paddingBottom: Math.max(insets.bottom, 20) }}>
        <Button title="Create business account" busy={busy} onPress={save} />
      </View>
    </View>
  );
}

export function BusinessHomeScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { api, user } = useSession();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    try { setData(await api('GET', '/business')); setError(''); } catch (err) { setError(err.message); }
  }, [api]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  if (!data) return error ? <Problem message={error} onRetry={load} /> : <Loading />;
  const held = setAsidePaise(data.tasks);

  return (
    <View style={{ flex: 1, backgroundColor: colors.white }}>
      <View style={{ backgroundColor: colors.teal, padding: 20, paddingTop: insets.top + 24, gap: 6 }}>
        <Title style={{ color: colors.white }}>{user.businessName}</Title>
        <Body style={{ color: colors.white }}>Money for new tasks</Body>
        <Title style={{ color: colors.white, fontSize: 40, lineHeight: 46 }}>{coins(user.businessBalancePaise)}</Title>
        {held ? <Body style={{ color: colors.white }}>{coins(held)} more is set aside for live tasks</Body> : null}
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
          <View style={{ flex: 1 }}><Button title="Add money" tone="marigold" onPress={() => navigation.navigate('AddMoney')} /></View>
          <View style={{ flex: 1 }}><Button title="Create task" onPress={() => navigation.navigate('Create')} /></View>
        </View>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 12, paddingBottom: 28 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Heading>Your tasks</Heading>
          <Pressable onPress={() => navigation.navigate('PaymentsBills')}><Body bold style={{ color: colors.pink }}>Payments and bills</Body></Pressable>
        </View>
        {data.tasks.length === 0 ? <Body muted>Create a task to see progress here.</Body> : data.tasks.map((task) => {
          const done = task.approvedCount || 0;
          const live = task.status === 'approved' && done < task.slots;
          const pct = task.slots ? Math.min(1, done / task.slots) : 0;
          return (
            <Pressable key={task.id} onPress={() => navigation.navigate(task.status === 'approved' ? 'TaskProgress' : 'TaskProgress', { id: task.id })} style={{ backgroundColor: colors.soft, borderRadius: 18, padding: 14, gap: 8 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                <Body bold style={{ flex: 1 }}>{task.title}</Body>
                <Body bold style={{ color: live ? colors.teal : colors.muted }}>{task.status === 'pending' ? 'In review' : live ? 'Live' : task.status === 'approved' ? 'Finished' : 'Sent back'}</Body>
              </View>
              <View style={{ height: 8, borderRadius: 4, backgroundColor: '#eadff0', overflow: 'hidden' }}>
                <View style={{ width: `${Math.round(pct * 100)}%`, height: 8, backgroundColor: colors.pink }} />
              </View>
              <Body muted>{done} of {task.slots} posts approved</Body>
            </Pressable>
          );
        })}
        <Body muted>When a task ends, money for unused places comes back here.</Body>
      </ScrollView>
    </View>
  );
}

export function AddMoneyScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { api, user, setUser } = useSession();
  const [amount, setAmount] = useState('5000');
  const [payWith, setPayWith] = useState('UPI');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    try {
      setUser((await api('POST', '/business/money', { amountRupees: Number(amount), payWith })).user);
      navigation.navigate('MyTasks');
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }
  return (
    <View style={{ flex: 1, backgroundColor: colors.white }}>
      <View style={{ backgroundColor: colors.marigold, padding: 20, paddingTop: insets.top + 16, gap: 10 }}>
        <BackButton onPress={() => navigation.navigate('MyTasks')} />
        <Title>Add money</Title>
        <Body>You have {coins(user.businessBalancePaise)} for new tasks</Body>
        <View style={{ backgroundColor: colors.white, borderRadius: 16, paddingHorizontal: 16, minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Title>Coins</Title>
          <TextInput accessibilityLabel="Amount in coins" value={amount ? Number(amount).toLocaleString('en-IN') : ''} onChangeText={(text) => setAmount(text.replace(/\D/g, ''))} keyboardType="number-pad" style={{ flex: 1, fontFamily: fonts.title, fontSize: 34, color: colors.plum }} />
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {['2000', '5000', '10000'].map((n) => (
            <Chip key={n} label={coinsFromRupees(n)} on={amount === n} onPress={() => setAmount(n)} onColor={colors.plum} offColor="#ffe09a" />
          ))}
        </View>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 12, flexGrow: 1 }}>
        <Heading>Pay with</Heading>
        {PAY_WAYS.map(([name, note]) => (
          <Pressable key={name} onPress={() => setPayWith(name)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.line }}>
            <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: payWith === name ? colors.pink : colors.field, alignItems: 'center', justifyContent: 'center' }}>
              {payWith === name ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.pink }} /> : null}
            </View>
            <View>
              <Body bold>{name}</Body>
              <Body muted>{note}</Body>
            </View>
          </Pressable>
        ))}
        <Body muted>You will finish paying on a secure payment page. We never see your PIN or card number.</Body>
        {error ? <ErrorText>{error}</ErrorText> : null}
      </ScrollView>
      <View style={{ padding: 20, paddingBottom: Math.max(insets.bottom, 20) }}>
        <Button title={`Pay ${coinsFromRupees(amount || 0)}`} busy={busy} onPress={save} />
      </View>
    </View>
  );
}

export function CreateOwnerTaskScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { api, user, setUser } = useSession();
  const [title, setTitle] = useState('');
  const [platformLabel, setPlatform] = useState('Post our video');
  const [fileName, setFileName] = useState('');
  const [instruction, setInstruction] = useState('');
  const [slots, setSlots] = useState('50');
  const [reward, setReward] = useState('100');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const rewards = (Number(slots) || 0) * (Number(reward) || 0);
  const fee = Math.round(rewards * 0.1);
  const total = rewards + fee;
  const left = Math.max(0, (user.businessBalancePaise || 0) / 100 - total);

  async function save() {
    setBusy(true);
    try {
      const r = await api('POST', '/business/tasks', { title, platformLabel, instruction, slots: Number(slots), rewardRupees: Number(reward) });
      setUser(r.user);
      navigation.navigate('TaskProgress', { id: r.task.id });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }
  return (
    <View style={{ flex: 1, backgroundColor: colors.white }}>
      <View style={{ backgroundColor: colors.pink, paddingHorizontal: 20, paddingTop: insets.top + 16, paddingBottom: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <BackButton onPress={() => navigation.navigate('MyTasks')} />
        <Title style={{ color: colors.white }}>Create a task</Title>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 14 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {TASK_TYPES.map((p) => <Chip key={p} label={p} on={platformLabel === p} onPress={() => setPlatform(p)} onColor={colors.plum} />)}
        </View>
        <Field label="Task name" value={title} onChangeText={setTitle} placeholder="Post our new kaju katli video" />
        <Pressable onPress={() => setFileName(fileName ? '' : 'kaju-katli.mp4')} style={{ borderWidth: 2, borderStyle: 'dashed', borderColor: colors.field, borderRadius: 16, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.soft }}>
          <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: colors.plum, alignItems: 'center', justifyContent: 'center' }}>
            <Svg width={22} height={22} viewBox="0 0 24 24">
              <Rect x={4} y={7} width={8} height={8} rx={1.5} transform="rotate(45 8 11)" fill={colors.marigold} />
              <Rect x={12} y={7} width={8} height={8} rx={1.5} transform="rotate(45 16 11)" fill={colors.cream} />
            </Svg>
          </View>
          <View style={{ flex: 1 }}>
            <Body bold>{fileName || 'Add a video or photo'}</Body>
            <Body muted>Tap to change video or photo</Body>
          </View>
        </Pressable>
        <Field label="Caption users copy" value={instruction} onChangeText={setInstruction} placeholder="Fresh kaju katli at Ganga Sweets #ad" />
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1 }}><Field label="Reward each (coins)" value={reward} onChangeText={setReward} keyboardType="number-pad" /></View>
          <View style={{ flex: 1 }}><Field label="How many users" value={slots} onChangeText={setSlots} keyboardType="number-pad" /></View>
        </View>
        <View style={{ backgroundColor: colors.cream, borderRadius: 16, padding: 16, gap: 6 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Body>Rewards</Body><Body>{coinsFromRupees(rewards)}</Body></View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Body>Service fee (10%)</Body><Body>{coinsFromRupees(fee)}</Body></View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Body bold>Total</Body><Body bold style={{ fontFamily: fonts.title, fontSize: 22 }}>{coinsFromRupees(total)}</Body></View>
          <Body muted>{coinsFromRupees(left)} left in your wallet after this</Body>
          <Body muted>Runs for 10 days, or until every place is taken</Body>
        </View>
        {error ? <ErrorText>{error}</ErrorText> : null}
      </ScrollView>
      <View style={{ padding: 20, paddingBottom: Math.max(insets.bottom, 20) }}>
        <Button title="Send for approval" busy={busy} onPress={save} />
      </View>
    </View>
  );
}

export function TaskProgressScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const { api } = useSession();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(() => {
    api('GET', `/business/tasks/${route.params.id}`).then(setData).catch((err) => setError(err.message));
  }, [api, route.params.id]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  if (!data) return error ? <Problem message={error} onRetry={load} /> : <Loading />;
  const { task, results } = data;
  const done = task.approvedCount || 0;
  const pct = task.slots ? Math.min(1, done / task.slots) : 0;
  const used = done * task.rewardPaise;
  const held = Math.max(0, task.slots - done) * task.rewardPaise;
  return (
    <View style={{ flex: 1, backgroundColor: colors.white }}>
      <View style={{ backgroundColor: colors.marigold, padding: 20, paddingTop: insets.top + 16, gap: 8 }}>
        <BackButton onPress={() => navigation.navigate('BusinessTabs', { screen: 'MyTasks' })} />
        <Title>{task.title}</Title>
        <Body>{task.platformLabel} · Ends {endsOn(task)}</Body>
        <Title style={{ fontSize: 40, lineHeight: 46 }}>{done} of {task.slots}</Title>
        <Body>posts approved</Body>
        <View style={{ height: 10, borderRadius: 5, backgroundColor: '#ffe09a', overflow: 'hidden' }}>
          <View style={{ width: `${Math.round(pct * 100)}%`, height: 10, backgroundColor: colors.pink }} />
        </View>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 14 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <View><Body muted>Reward each</Body><Body bold>{coins(task.rewardPaise)}</Body></View>
          <View><Body muted>Used so far</Body><Body bold>{coins(used)}</Body></View>
          <View><Body muted>Set aside</Body><Body bold>{coins(held)}</Body></View>
        </View>
        <Heading>Latest posts</Heading>
        {(data.posts || []).length === 0 ? <Body muted>{task.status === 'pending' ? 'Waiting for approval before posts come in.' : 'No posts yet.'}</Body> : data.posts.map((post, i) => (
          <View key={post.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: POST_COLORS[i % 3], alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: colors.marigold }} />
            </View>
            <View style={{ flex: 1 }}>
              <Body bold>{post.name}</Body>
              <Body muted>{post.when}</Body>
            </View>
            <Body bold style={{ color: post.status === 'Approved' ? colors.teal : colors.muted }}>{post.status}</Body>
          </View>
        ))}
        {task.warning ? <Body style={{ color: colors.error }}>{task.warning}</Body> : null}
        <Body muted>Our team checks every post before the reward is paid.</Body>
      </ScrollView>
      <View style={{ padding: 20, paddingBottom: 12 }}>
        <Button title="See results" onPress={() => navigation.navigate('CampaignResults', { id: task.id })} />
      </View>
      <BusinessTabBar navigation={navigation} active="MyTasks" />
    </View>
  );
}

export function CampaignResultsScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const { api } = useSession();
  const [data, setData] = useState(null);
  useFocusEffect(useCallback(() => {
    api('GET', `/business/tasks/${route.params.id}`).then(setData).catch(() => {});
  }, [api, route.params.id]));
  if (!data) return <Loading />;
  const { task, results } = data;
  const posts = data.posts || [];
  return (
    <View style={{ flex: 1, backgroundColor: colors.white }}>
      <View style={{ backgroundColor: colors.pink, padding: 20, paddingTop: insets.top + 16, gap: 8 }}>
        <BackButton onPress={() => navigation.goBack()} />
        <Title style={{ color: colors.white }}>{task.title} results</Title>
        <Body style={{ color: colors.white }}>{results.approved} posts approved so far</Body>
      </View>
      <View style={{ backgroundColor: colors.marigold, padding: 20, flexDirection: 'row', justifyContent: 'space-between' }}>
        <View>
          <Title>{results.views.toLocaleString('en-IN')}</Title>
          <Body>Views in total</Body>
        </View>
        <View>
          <Title>{coins(results.spentPaise)}</Title>
          <Body>Spent so far</Body>
        </View>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 14, flexGrow: 1 }}>
        <Heading>Most viewed posts</Heading>
        {posts.length === 0 ? <Body muted>Approved posts will show here.</Body> : (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {posts.slice(0, 3).map((post, i) => (
              <View key={post.id} style={{ flex: 1, gap: 6 }}>
                <View style={{ height: 88, borderRadius: 16, backgroundColor: [colors.teal, colors.plum, colors.pink][i], padding: 8 }}>
                  <Body style={{ color: colors.white }}>▶</Body>
                  <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                    <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: colors.marigold }} />
                  </View>
                </View>
                <Body bold>{post.name}</Body>
                <Body muted>{(post.views || 0).toLocaleString('en-IN')} views</Body>
              </View>
            ))}
          </View>
        )}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Body>Cost for 1,000 views</Body>
          <Body bold>{coins(results.costPerThousandPaise)}</Body>
        </View>
        <Body muted>Views come from screenshots users send 3 days after posting. We do not sell or promise likes or followers.</Body>
      </ScrollView>
      <View style={{ padding: 20, paddingBottom: Math.max(insets.bottom, 20) }}>
        <Button title="Run a similar task" onPress={() => navigation.navigate('BusinessTabs', { screen: 'Create' })} />
      </View>
    </View>
  );
}
