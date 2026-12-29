import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { coins, coinsFromRupees, shortDate } from '../format';
import { useSession } from '../session';
import { colors, fonts } from '../theme';
import { BackButton, Body, Button, Chip, ErrorText, Field, Heading, Loading, Problem, Title } from '../ui';

const CoinMark = ({ size = 28 }) => (
  <Svg width={size} height={size} viewBox="0 0 32 32">
    <Circle cx={16} cy={16} r={15} fill={colors.marigold} />
    <Circle cx={16} cy={16} r={11} fill="none" stroke="#e09a00" strokeWidth={2} />
    <Path d="M20.2 12.2c-.8-1.2-2-1.8-3.5-1.8-2.6 0-4.5 1.9-4.5 5.6s1.9 5.6 4.5 5.6c1.5 0 2.7-.6 3.5-1.8" fill="none" stroke={colors.plum} strokeWidth={2.2} strokeLinecap="round" />
  </Svg>
);

export function WalletScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { api, user } = useSession();
  const [wallet, setWallet] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      setWallet(await api('GET', '/wallet'));
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }, [api]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (!wallet) return error ? <Problem message={error} onRetry={load} /> : <Loading />;

  const pendingLabel = `${wallet.pendingCount} ${wallet.pendingCount === 1 ? 'task' : 'tasks'} still open`;

  return (
    <View style={{ flex: 1, backgroundColor: colors.soft }}>
      <View style={{ backgroundColor: colors.teal, paddingHorizontal: 20, paddingTop: insets.top + 20, paddingBottom: 24, gap: 16, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 }}>
        <Title style={{ color: colors.white, fontSize: 32, lineHeight: 38 }}>Your wallet</Title>
        <View style={{ backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 22, padding: 18, gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <CoinMark />
            <Body style={{ color: colors.white }}>Ready to withdraw</Body>
          </View>
          <Title style={{ color: colors.white, fontSize: 40, lineHeight: 50 }}>{coins(wallet.readyPaise)}</Title>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1, backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 16, padding: 12, gap: 2 }}>
              <Body style={{ color: '#d5ecec', fontSize: 14, lineHeight: 20 }}>Pending</Body>
              <Body bold style={{ color: colors.white }}>{coins(wallet.pendingPaise)}</Body>
              <Body style={{ color: '#d5ecec', fontSize: 13, lineHeight: 18 }}>{pendingLabel}</Body>
            </View>
            <View style={{ flex: 1, backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 16, padding: 12, gap: 2 }}>
              <Body style={{ color: '#d5ecec', fontSize: 14, lineHeight: 20 }}>Withdrawn</Body>
              <Body bold style={{ color: colors.white }}>{coins(wallet.withdrawnPaise || 0)}</Body>
              <Body style={{ color: '#d5ecec', fontSize: 13, lineHeight: 18 }}>Sent to UPI</Body>
            </View>
          </View>
        </View>
        <Button title="Withdraw to UPI" tone="marigold" onPress={() => navigation.navigate(user.payVerified ? 'Withdraw' : 'VerifyPay')} />
        <Body style={{ color: colors.white, fontSize: 14, lineHeight: 20 }}>Minimum withdrawal 100 coins{wallet.upiId ? ` · ${wallet.upiId}` : ''}</Body>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 108, gap: 12 }}>
        <Heading>Money in and out</Heading>
        {wallet.ledger.length === 0 ? (
          <View style={{ backgroundColor: colors.white, borderRadius: 18, padding: 18 }}>
            <Body muted>Approved tasks and withdrawals will show here.</Body>
          </View>
        ) : wallet.ledger.map((row) => {
          const outgoing = row.amountPaise < 0;
          return (
            <View key={row.id} style={{ backgroundColor: colors.white, borderRadius: 18, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: outgoing ? colors.cream : '#d8f3f3', alignItems: 'center', justifyContent: 'center' }}>
                <Body bold style={{ color: outgoing ? colors.plum : colors.teal, fontFamily: fonts.title, fontSize: 20, lineHeight: 24 }}>{outgoing ? '−' : '+'}</Body>
              </View>
              <View style={{ flex: 1 }}>
                <Body bold>{row.title}</Body>
                <Body muted style={{ fontSize: 15, lineHeight: 20 }}>{row.note || shortDate(row.createdAt)}</Body>
              </View>
              <Body bold style={{ color: outgoing ? colors.plum : colors.teal }}>{outgoing ? '−' : '+'}{coins(Math.abs(row.amountPaise))}</Body>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

export function WithdrawScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { api, user } = useSession();
  const [ready, setReady] = useState(0);
  const [amount, setAmount] = useState('');
  const [upiId, setUpiId] = useState(user.upiId || '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useFocusEffect(useCallback(() => {
    api('GET', '/wallet').then((w) => {
      setReady(w.readyPaise);
      setAmount(String(Math.round(w.readyPaise / 100)));
    }).catch((err) => setError(err.message));
  }, [api]));

  async function send() {
    setBusy(true);
    setError('');
    try {
      await api('POST', '/wallet/withdraw', { amountPaise: Math.round(Number(amount) * 100), upiId });
      navigation.navigate('Tabs', { screen: 'Wallet' });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.white }}>
      <View style={{ backgroundColor: colors.teal, padding: 20, paddingTop: insets.top + 16, gap: 10 }}>
        <BackButton onPress={() => navigation.goBack()} />
        <Title style={{ color: colors.white }}>How much do you want?</Title>
        <Body style={{ color: colors.white }}>{coins(ready)} ready to withdraw</Body>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }}>
        <Field label="Amount in coins" value={amount} onChangeText={setAmount} keyboardType="number-pad" />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {['500', '1000'].map((n) => <Chip key={n} label={coinsFromRupees(n)} on={amount === n} onPress={() => setAmount(n)} />)}
          <Chip label="All" on={Number(amount) * 100 === ready} onPress={() => setAmount(String(Math.round(ready / 100)))} />
        </View>
        <Field label="UPI ID" value={upiId} onChangeText={setUpiId} autoCapitalize="none" />
        <Body muted>The name on your UPI account must match your profile. We never ask for your UPI PIN.</Body>
        {error ? <ErrorText>{error}</ErrorText> : null}
      </ScrollView>
      <View style={{ padding: 20, paddingBottom: Math.max(insets.bottom, 20) }}>
        <Button title="Withdraw now" busy={busy} onPress={send} />
      </View>
    </View>
  );
}

export function VerifyPayScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { api, user, setUser } = useSession();
  const [pan, setPan] = useState(user.pan || '');
  const [upiId, setUpiId] = useState(user.upiId || '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    setError('');
    try {
      setUser((await api('PUT', '/me/pay', { pan, upiId })).user);
      navigation.replace('Withdraw');
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.white }}>
      <View style={{ backgroundColor: colors.marigold, padding: 20, paddingTop: insets.top + 16, gap: 10 }}>
        <BackButton onPress={() => navigation.goBack()} />
        <Title>Verify for payments</Title>
        <Body>PAN check and UPI ID, so rewards reach the right account.</Body>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }}>
        <Field label="PAN" value={pan} onChangeText={setPan} autoCapitalize="characters" maxLength={10} />
        <Field label="UPI ID" value={upiId} onChangeText={setUpiId} autoCapitalize="none" />
        {error ? <ErrorText>{error}</ErrorText> : null}
      </ScrollView>
      <View style={{ padding: 20, paddingBottom: Math.max(insets.bottom, 20) }}>
        <Button title="Save and continue" busy={busy} onPress={save} />
      </View>
    </View>
  );
}

export function PaymentsBillsScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { api, user } = useSession();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useFocusEffect(useCallback(() => {
    api('GET', '/business').then(setData).catch((err) => setError(err.message));
  }, [api]));

  if (!data) return error ? <Problem message={error} onRetry={() => api('GET', '/business').then(setData)} /> : <Loading />;

  const months = [...new Set(data.ledger.map((row) => new Date(row.createdAt).toLocaleString('en-IN', { month: 'long', year: 'numeric' })))];

  return (
    <View style={{ flex: 1, backgroundColor: colors.white }}>
      <View style={{ backgroundColor: colors.teal, padding: 20, paddingTop: insets.top + 16, gap: 8 }}>
        <BackButton onPress={() => navigation.goBack()} />
        <Title style={{ color: colors.white }}>Payments and bills</Title>
        <Body style={{ color: colors.white }}>{coins(user.businessBalancePaise)} for new tasks</Body>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 4 }}>
        {data.ledger.map((row) => (
          <View key={row.id} style={{ paddingVertical: 12, borderBottomWidth: 1, borderColor: colors.line, flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Body bold>{row.title}</Body>
              <Body muted>{[row.note, row.createdAt ? shortDate(row.createdAt) : ''].filter(Boolean).join(', ')}</Body>
            </View>
            <Body bold style={{ color: row.amountPaise >= 0 ? colors.teal : colors.plum }}>{row.amountPaise >= 0 ? '+' : '−'}{coins(Math.abs(row.amountPaise))}</Body>
          </View>
        ))}
        <Heading style={{ marginTop: 16 }}>Bills for your accountant</Heading>
        {months.map((month) => (
          <View key={month} style={{ backgroundColor: colors.soft, borderRadius: 16, padding: 14, marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Body bold>{month}</Body>
              <Body muted>Rewards and service fee</Body>
            </View>
            <View style={{ backgroundColor: colors.plum, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 }}>
              <Body bold style={{ color: colors.white }}>Email bill</Body>
            </View>
          </View>
        ))}
      </ScrollView>
      <View style={{ padding: 20, paddingBottom: Math.max(insets.bottom, 20) }}>
        <Button title="Add money" onPress={() => navigation.navigate('BusinessTabs', { screen: 'AddMoney' })} />
      </View>
    </View>
  );
}
