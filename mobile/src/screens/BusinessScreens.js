import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, TextInput, View } from 'react-native';
import { confirm, openLink, tell } from '../actions';
import { MediaPicker, MediaView, TaskMedia, Thumb } from '../media';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Rect } from 'react-native-svg';
import BusinessTabBar from '../BusinessTabBar';
import { coins, coinsFromRupees, shortDate } from '../format';
import { useSession } from '../session';
import { colors, fonts } from '../theme';
import { BackButton, Body, Button, Chip, ErrorText, Field, Heading, Loading, Problem, Sheet, TextLink, Title } from '../ui';

const POST_COLORS = [colors.pink, colors.teal, colors.plum];

const BUSINESS_TYPES = ['Food and restaurants', 'Fashion', 'Travel', 'Fitness', 'Tech', 'Other'];
const TASK_TYPES = ['Post our video', '24-hour story', 'Make a reel', 'Private feedback'];
const PAY_WAYS = [
  ['UPI', 'Any UPI app'],
  ['Debit or credit card', 'All major cards'],
  ['Net banking', 'Choose your bank next'],
];
const PAY_CHOICES = {
  UPI: ['Google Pay', 'PhonePe', 'Paytm', 'Other UPI app'],
  'Debit or credit card': ['Visa', 'Mastercard', 'RuPay'],
  'Net banking': ['SBI', 'HDFC Bank', 'ICICI Bank', 'Axis Bank', 'Kotak Bank'],
};
const digits = (t) => t.replace(/\D/g, '');

function setAsidePaise(tasks) {
  return tasks.reduce((sum, task) => {
    if (task.status !== 'approved') return sum;
    return sum + Math.max(0, task.slots - (task.approvedCount || 0)) * task.rewardPaise;
  }, 0);
}

function endsOn(task) {
  if (task.endsAt) return shortDate(task.endsAt);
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
      <ScrollView contentContainerStyle={{ padding: 20, gap: 14 }} keyboardShouldPersistTaps="handled">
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
        <Field label="GST number (if you have one)" value={gst} onChangeText={setGst} placeholder="15 characters" autoCapitalize="characters" maxLength={15} />
        <Field label="Instagram page or website" value={businessLink} onChangeText={setBusinessLink} placeholder="@yourbusiness" autoCapitalize="none" />
      </ScrollView>
      <View style={{ padding: 20, paddingTop: 12, paddingBottom: Math.max(insets.bottom, 20), gap: 8 }}>
        {error ? <ErrorText>{error}</ErrorText> : null}
        <Button title="Create business account" busy={busy} onPress={save} />
      </View>
    </View>
  );
}

export function BusinessHomeScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { api, user, setUser } = useSession();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const load = useCallback(async () => {
    try { const r = await api('GET', '/business'); setData(r); setUser(r.user); setError(''); } catch (err) { setError(err.message); }
  }, [api, setUser]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  if (!data) return error ? <Problem message={error} onRetry={load} /> : <Loading />;
  const held = setAsidePaise(data.tasks);

  return (
    <View style={{ flex: 1, backgroundColor: colors.white }}>
      <View style={{ backgroundColor: colors.teal, padding: 20, paddingTop: insets.top + 24, gap: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Title style={{ color: colors.white, flex: 1 }}>{user.businessName}</Title>
          <TextLink title="Account" color={colors.white} onPress={() => navigation.navigate('Settings')} />
        </View>
        <Body style={{ color: colors.white }}>Money for new tasks</Body>
        <Title style={{ color: colors.white, fontSize: 40, lineHeight: 46 }}>{coins(user.businessBalancePaise)}</Title>
        {held ? <Body style={{ color: colors.white }}>{coins(held)} more is set aside for live tasks</Body> : null}
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
          <View style={{ flex: 1 }}><Button title="Add money" tone="marigold" onPress={() => navigation.navigate('AddMoney')} /></View>
          <View style={{ flex: 1 }}><Button title="Create task" onPress={() => navigation.navigate('Create')} /></View>
        </View>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 12, paddingBottom: 28 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Heading>Your tasks</Heading>
          <Pressable onPress={() => navigation.navigate('PaymentsBills')}><Body bold style={{ color: colors.pink }}>Payments and bills</Body></Pressable>
        </View>
        {data.tasks.length === 0 ? <Body muted>Create a task to see progress here.</Body> : data.tasks.map((task) => {
          const done = task.approvedCount || 0;
          const live = task.status === 'approved' && done < task.slots;
          const pct = task.slots ? Math.min(1, done / task.slots) : 0;
          return (
            <Pressable key={task.id} onPress={() => navigation.navigate('TaskProgress', { id: task.id })} style={{ backgroundColor: colors.soft, borderRadius: 18, padding: 14, gap: 8 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                <Body bold style={{ flex: 1 }}>{task.title}</Body>
                <Body bold style={{ color: live ? colors.teal : colors.muted }}>{task.status === 'pending' ? 'In review' : live ? 'Live' : task.status === 'approved' || task.status === 'ended' ? 'Finished' : 'Sent back'}</Body>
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
  const [paying, setPaying] = useState(false);
  const [choice, setChoice] = useState('');
  const [testMode, setTestMode] = useState(true);
  useEffect(() => { api('GET', '/business').then((r) => setTestMode(r.testPayments !== false)).catch(() => {}); }, [api]);
  function review() {
    const n = Number(amount);
    if (!(n >= 100)) return setError('Add at least 100 coins');
    if (n > 500000) return setError('You can add up to 5,00,000 coins at a time');
    if (!testMode) return setError('Payments are not available yet');
    setError('');
    setChoice(PAY_CHOICES[payWith][0]);
    setPaying(true);
  }
  async function save() {
    setBusy(true);
    setError('');
    try {
      setUser((await api('POST', '/business/money', { amountRupees: Number(amount), payWith: `${payWith} · ${choice}` })).user);
      setPaying(false);
      navigation.navigate('MyTasks');
      tell('Money added', `${coinsFromRupees(amount)} added to your balance.`);
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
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
        <Body muted>{testMode ? 'Test mode: no real money is charged. We never ask for your PIN or card number.' : 'We never see your PIN or card number.'}</Body>
      </ScrollView>
      <View style={{ padding: 20, paddingTop: 12, paddingBottom: Math.max(insets.bottom, 20), gap: 8 }}>
        {error && !paying ? <ErrorText>{error}</ErrorText> : null}
        <Button title={`Pay ${coinsFromRupees(amount || 0)}`} onPress={review} />
      </View>
      <Sheet open={paying} onClose={() => !busy && setPaying(false)} title={`Pay ${coinsFromRupees(amount || 0)}`}>
        <Body bold>{payWith === 'UPI' ? 'Choose your UPI app' : payWith === 'Net banking' ? 'Choose your bank' : 'Choose your card type'}</Body>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {PAY_CHOICES[payWith].map((c) => <Chip key={c} label={c} on={choice === c} onPress={() => setChoice(c)} />)}
        </View>
        <View style={{ backgroundColor: colors.cream, borderRadius: 16, padding: 14 }}>
          <Body>This is a test payment. Coins are added and nothing is charged.</Body>
        </View>
        {error ? <ErrorText>{error}</ErrorText> : null}
        <Button title="Confirm test payment" busy={busy} onPress={save} />
      </Sheet>
    </View>
  );
}

export function CreateOwnerTaskScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const { api, user, setUser } = useSession();
  const [title, setTitle] = useState('');
  const [platformLabel, setPlatform] = useState('Post our video');
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [instruction, setInstruction] = useState('');
  const [slots, setSlots] = useState('50');
  const [reward, setReward] = useState('100');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const rewards = (Number(slots) || 0) * (Number(reward) || 0);
  const fee = Math.round(rewards * 10) / 100;
  const total = rewards + fee;
  const left = (user.businessBalancePaise || 0) / 100 - total;
  const optional = platformLabel === 'Make a reel';
  const feedback = platformLabel === 'Private feedback';

  const copy = route.params?.copy;
  useEffect(() => {
    if (!copy) return;
    setTitle(copy.title);
    setPlatform(TASK_TYPES.includes(copy.platformLabel) ? copy.platformLabel : 'Post our video');
    setFile(copy.mediaUrl ? { url: copy.mediaUrl } : null);
    setInstruction(copy.instruction);
    setSlots(String(copy.slots));
    setReward(String(copy.rewardPaise / 100));
    setError('');
    navigation.setParams({ copy: undefined });
  }, [copy, navigation]);

  async function save() {
    if (!file && !optional) return setError('Add a video or photo for this task');
    setBusy(true);
    setError('');
    try {
      const r = await api('POST', '/business/tasks', { title, platformLabel, instruction, mediaUrl: file?.url || '', slots: Number(slots), rewardRupees: Number(reward) });
      setUser(r.user);
      setTitle('');
      setFile(null);
      setInstruction('');
      navigation.navigate('MyTasks');
      navigation.navigate('TaskProgress', { id: r.task.id });
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  }
  return (
    <View style={{ flex: 1, backgroundColor: colors.white }}>
      <View style={{ backgroundColor: colors.pink, paddingHorizontal: 20, paddingTop: insets.top + 16, paddingBottom: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <BackButton onPress={() => navigation.navigate('MyTasks')} />
        <Title style={{ color: colors.white }}>Create a task</Title>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 14 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {TASK_TYPES.map((p) => <Chip key={p} label={p} on={platformLabel === p} onPress={() => setPlatform(p)} onColor={colors.plum} />)}
        </View>
        <Field label="Task name" value={title} onChangeText={setTitle} placeholder="Post our new kaju katli video" maxLength={60} />
        <MediaPicker value={file} onChange={setFile} onBusy={setUploading} allowVideo title="Add a video or photo" hint={optional ? 'Optional reference for users' : 'From your gallery or camera'} icon={
          <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: colors.plum, alignItems: 'center', justifyContent: 'center' }}>
            <Svg width={22} height={22} viewBox="0 0 24 24">
              <Rect x={4} y={7} width={8} height={8} rx={1.5} transform="rotate(45 8 11)" fill={colors.marigold} />
              <Rect x={12} y={7} width={8} height={8} rx={1.5} transform="rotate(45 16 11)" fill={colors.cream} />
            </Svg>
          </View>
        } />
        <Field label={feedback ? 'What should users look at?' : 'Caption users copy'} value={instruction} onChangeText={setInstruction} placeholder={feedback ? 'Is our new offer clear?' : 'Fresh kaju katli at Ganga Sweets #ad'} multiline maxLength={400} />
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1 }}><Field label="Reward each (coins)" value={reward} onChangeText={(t) => setReward(digits(t))} keyboardType="number-pad" /></View>
          <View style={{ flex: 1 }}><Field label="How many users" value={slots} onChangeText={(t) => setSlots(digits(t))} keyboardType="number-pad" /></View>
        </View>
        <View style={{ backgroundColor: colors.cream, borderRadius: 16, padding: 16, gap: 6 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Body>Rewards</Body><Body>{coinsFromRupees(rewards)}</Body></View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Body>Service fee (10%)</Body><Body>{coinsFromRupees(fee)}</Body></View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Body bold>Total</Body><Body bold style={{ fontFamily: fonts.title, fontSize: 22 }}>{coinsFromRupees(total)}</Body></View>
          {left >= 0 ? <Body muted>{coinsFromRupees(left)} left in your wallet after this</Body> : (
            <>
              <Body style={{ color: colors.error }}>You need {coinsFromRupees(-left)} more</Body>
              <TextLink title="Add money" onPress={() => navigation.navigate('AddMoney')} />
            </>
          )}
          <Body muted>Runs for 10 days, or until every place is taken</Body>
        </View>
      </ScrollView>
      <View style={{ padding: 20, paddingTop: 12, paddingBottom: Math.max(insets.bottom, 20), gap: 8 }}>
        {error ? <ErrorText>{error}</ErrorText> : null}
        <Button title="Send for approval" busy={busy} disabled={uploading} onPress={save} />
      </View>
    </View>
  );
}

function useCampaign(id) {
  const { api } = useSession();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(() => {
    setError('');
    api('GET', `/business/tasks/${id}`).then(setData).catch((err) => setError(err.message));
  }, [api, id]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  return { data, error, load };
}

const runAgain = (navigation, task) => navigation.popTo('BusinessTabs', { screen: 'Create', params: { copy: task } });

function PostSheet({ post, onClose }) {
  return (
    <Sheet open={Boolean(post)} onClose={onClose} title={post?.name || ''}>
      {post ? (
        <>
          <Body muted>{post.when} · {post.status}</Body>
          {post.feedback ? <Body>{post.feedback}</Body> : null}
          {post.mediaUrl ? <MediaView url={post.mediaUrl} height={320} /> : null}
          {post.views ? <Body bold>{post.views.toLocaleString('en-IN')} views</Body> : null}
          {post.viewsMediaUrl ? <MediaView url={post.viewsMediaUrl} height={240} /> : null}
          {post.postUrl ? <Button title="Open post" onPress={() => openLink(post.postUrl)} /> : null}
        </>
      ) : null}
    </Sheet>
  );
}

export function TaskProgressScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const { api, setUser } = useSession();
  const { data, error, load } = useCampaign(route.params.id);
  const [post, setPost] = useState(null);
  const [ending, setEnding] = useState(false);
  if (!data) return error ? <Problem message={error} onRetry={load} /> : <Loading />;
  const { task } = data;
  const done = task.approvedCount || 0;
  const pct = task.slots ? Math.min(1, done / task.slots) : 0;
  const used = done * task.rewardPaise;
  const closed = task.status === 'ended' || task.status === 'sent_back';
  const held = closed ? task.refundedPaise || 0 : Math.max(0, task.slots - done) * task.rewardPaise;

  async function end() {
    if (!(await confirm('End this task now?', 'No new users can take it. Rewards for places nobody took come back to your balance.', 'End task'))) return;
    setEnding(true);
    try {
      const r = await api('POST', `/business/tasks/${task.id}/end`, {});
      setUser(r.user);
      load();
      tell('Task ended', `${coins(r.task.refundedPaise)} returned to your balance.`);
    } catch (err) {
      tell('Could not end the task', err.message);
    }
    setEnding(false);
  }
  return (
    <View style={{ flex: 1, backgroundColor: colors.white }}>
      <View style={{ backgroundColor: colors.marigold, padding: 20, paddingTop: insets.top + 16, gap: 8 }}>
        <BackButton onPress={() => navigation.popTo('BusinessTabs', { screen: 'MyTasks' })} />
        <Title>{task.title}</Title>
        <Body>{task.platformLabel} · {task.status === 'ended' ? 'Ended' : task.status === 'sent_back' ? 'Sent back' : `Ends ${endsOn(task)}`}</Body>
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
          <View><Body muted>{closed ? 'Returned' : 'Set aside'}</Body><Body bold>{coins(held)}</Body></View>
        </View>
        {task.status === 'sent_back' ? <Body style={{ color: colors.error }}>{task.warning || 'Our team sent this task back. Edit it and send it again.'}</Body> : task.warning ? <Body style={{ color: colors.error }}>{task.warning}</Body> : null}
        <Heading>Latest posts</Heading>
        {(data.posts || []).length === 0 ? <Body muted>{task.status === 'pending' ? 'Waiting for approval before posts come in.' : 'No posts yet.'}</Body> : data.posts.map((item, i) => (
          <Pressable key={item.id} accessibilityRole="button" onPress={() => setPost(item)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            {item.mediaUrl ? <Thumb url={item.mediaUrl} width={44} height={44} /> : (
              <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: POST_COLORS[i % 3], alignItems: 'center', justifyContent: 'center' }}>
                <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: colors.marigold }} />
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Body bold>{item.name}</Body>
              <Body muted>{item.when}</Body>
            </View>
            <Body bold style={{ color: item.status === 'Approved' ? colors.teal : colors.muted }}>{item.status}</Body>
          </Pressable>
        ))}
        <Body muted>Our team checks every post before the reward is paid.</Body>
        {task.instruction ? <View><Heading>Your brief</Heading><Body>{task.instruction}</Body></View> : null}
        {task.mediaUrl ? <TaskMedia url={task.mediaUrl} canSave={false} /> : null}
        {task.canEnd ? <TextLink title={ending ? 'Ending…' : 'End task now'} color={colors.error} disabled={ending} onPress={end} /> : null}
        <TextLink title="Get help with this task" onPress={() => navigation.navigate('Help', { subject: task.status === 'sent_back' ? 'My task was sent back' : 'Problem with a post', taskTitle: task.title })} />
      </ScrollView>
      <View style={{ padding: 20, paddingTop: 12, paddingBottom: 12 }}>
        {task.status === 'sent_back'
          ? <Button title="Edit and resend" onPress={() => runAgain(navigation, task)} />
          : <Button title="See results" onPress={() => navigation.navigate('CampaignResults', { id: task.id })} />}
      </View>
      <BusinessTabBar navigation={navigation} active="MyTasks" />
      <PostSheet post={post} onClose={() => setPost(null)} />
    </View>
  );
}

export function CampaignResultsScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const { data, error, load } = useCampaign(route.params.id);
  const [post, setPost] = useState(null);
  if (!data) return error ? <Problem message={error} onRetry={load} /> : <Loading />;
  const { task, results } = data;
  const posts = (data.posts || []).filter((p) => p.status === 'Approved').sort((a, b) => (b.views || 0) - (a.views || 0));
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
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {posts.map((item, i) => (
              <Pressable key={item.id} accessibilityRole="button" onPress={() => setPost(item)} style={{ width: '31%', gap: 4 }}>
                {item.mediaUrl ? <Thumb url={item.mediaUrl} width="100%" height={100} radius={16} /> : (
                  <View style={{ height: 100, borderRadius: 16, backgroundColor: [colors.teal, colors.plum, colors.pink][i % 3], alignItems: 'center', justifyContent: 'center' }}>
                    <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: colors.marigold }} />
                  </View>
                )}
                <Body bold>{item.name}</Body>
                <Body muted>{(item.views || 0).toLocaleString('en-IN')} views</Body>
              </Pressable>
            ))}
          </View>
        )}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Body>Cost for 1,000 views</Body>
          <Body bold>{results.views ? coins(results.costPerThousandPaise) : '—'}</Body>
        </View>
        <Body muted>Views come from screenshots users send after posting. We do not sell or promise likes or followers.</Body>
      </ScrollView>
      <View style={{ padding: 20, paddingBottom: Math.max(insets.bottom, 20) }}>
        <Button title="Run a similar task" onPress={() => runAgain(navigation, task)} />
      </View>
      <PostSheet post={post} onClose={() => setPost(null)} />
    </View>
  );
}
