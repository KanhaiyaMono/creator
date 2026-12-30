import { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';
import { earnRoleArt, shopRoleArt } from '../art';
import { useSession } from '../session';
import SocialIcon from '../SocialIcon';
import { colors, fonts } from '../theme';
import { BackButton, Body, Button, Chip, ErrorText, Field, Heading, Title } from '../ui';

const APPS = [
  ['Instagram', 'Reels, stories and posts'],
  ['Facebook', 'Page posts'],
  ['WhatsApp', 'Status clips'],
  ['Snapchat', '24-hour stories'],
  ['YouTube', 'Private creator feedback'],
];

export function RoleScreen() {
  const insets = useSafeAreaInsets();
  const { api, setUser } = useSession();
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  async function pick(accountType) {
    setBusy(accountType);
    setError('');
    try {
      setUser((await api('POST', '/me/role', { accountType })).user);
    } catch (err) {
      setError(err.message);
      setBusy('');
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.white }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: insets.top + 20, paddingBottom: Math.max(insets.bottom, 20), gap: 16 }}>
        <Title>What brings you here?</Title>
        <Choice art={earnRoleArt} color={colors.marigold} title="I want to earn" text="Complete tasks and withdraw to UPI" titleColor={colors.plum} textColor={colors.plum} onPress={() => pick('creator')} busy={busy === 'creator'} />
        <Choice art={shopRoleArt} color={colors.teal} title="I own a business" text="Add money, create tasks and get posts" titleColor={colors.white} textColor="#d5ecec" onPress={() => pick('business')} busy={busy === 'business'} />
        {error ? <ErrorText>{error}</ErrorText> : null}
      </ScrollView>
    </View>
  );
}

function Choice({ art, color, title, text, titleColor, textColor, onPress, busy }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} disabled={busy} style={{ backgroundColor: color, borderRadius: 28, overflow: 'hidden', opacity: busy ? 0.7 : 1 }}>
      <View style={{ height: 168, alignItems: 'center', justifyContent: 'center' }}>
        <SvgXml xml={art} width="100%" height="168" />
      </View>
      <View style={{ paddingHorizontal: 20, paddingBottom: 20, gap: 4 }}>
        <Heading style={{ color: titleColor, fontFamily: fonts.title, fontSize: 26, lineHeight: 32 }}>{title}</Heading>
        <Body style={{ color: textColor }}>{text}</Body>
      </View>
    </Pressable>
  );
}

export function FindAppsScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const { user } = useSession();
  const setup = Boolean(route.params?.setup);
  const [picked, setPicked] = useState(() => {
    const start = user.connectedApps?.length ? user.connectedApps : setup ? ['Instagram'] : [];
    const add = route.params?.add;
    return add && !start.includes(add) ? [...start, add] : start;
  });

  return (
    <View style={{ flex: 1, backgroundColor: colors.white }}>
      <View style={{ backgroundColor: colors.teal, padding: 20, paddingTop: insets.top + 16, gap: 10 }}>
        {setup ? null : <BackButton onPress={() => navigation.goBack()} />}
        <Title style={{ color: colors.white }}>Find your apps</Title>
        <Body style={{ color: colors.white }}>Pick the apps you already post on. You can add more later.</Body>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }}>
        {APPS.map(([name, note]) => (
          <Pressable
            key={name}
            accessibilityRole="button"
            onPress={() => setPicked((now) => (now.includes(name) ? now.filter((x) => x !== name) : [...now, name]))}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 18, backgroundColor: picked.includes(name) ? colors.cream : colors.soft }}
          >
            <SocialIcon name={name} size={44} />
            <View style={{ flex: 1 }}>
              <Heading>{name}</Heading>
              <Body muted>{note}</Body>
            </View>
            <Body bold>{picked.includes(name) ? 'Added' : 'Add'}</Body>
          </Pressable>
        ))}
      </ScrollView>
      <View style={{ padding: 20, paddingBottom: Math.max(insets.bottom, 20) }}>
        <Button title="Continue" disabled={!picked.length} onPress={() => navigation.navigate(route.params?.setup ? 'SetupConnectApp' : 'ConnectApp', { apps: picked, back: Boolean(route.params?.add) })} />
      </View>
    </View>
  );
}

export function ConnectAppScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const { api, user, setUser } = useSession();
  const apps = route.params.apps;
  const [handles, setHandles] = useState(user.appHandles || {});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    setError('');
    try {
      const { user: saved } = await api('PUT', '/me/apps', { apps, handles });
      setUser(saved);
      // Already qualified users came here from Profile to manage their apps.
      if (saved.qualified) route.params.back ? navigation.pop(2) : navigation.popTo('Tabs', { screen: 'Profile' });
      else navigation.navigate('SetupQualify');
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.white }}>
      <View style={{ backgroundColor: colors.pink, padding: 20, paddingTop: insets.top + 16, gap: 10 }}>
        <BackButton onPress={() => navigation.goBack()} />
        <Title style={{ color: colors.white }}>{apps.length === 1 ? `Connect ${apps[0]}` : 'Connect your apps'}</Title>
        <Body style={{ color: colors.white }}>Add the name people see on each app. We never ask for your password.</Body>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }} keyboardShouldPersistTaps="handled">
        {apps.map((app) => (
          <Field key={app} label={`${app} name`} value={handles[app] || ''} onChangeText={(t) => setHandles((h) => ({ ...h, [app]: t }))} placeholder={`Your ${app} name`} autoCapitalize="none" autoCorrect={false} maxLength={80} />
        ))}
        {error ? <ErrorText>{error}</ErrorText> : null}
      </ScrollView>
      <View style={{ padding: 20, paddingBottom: Math.max(insets.bottom, 20) }}>
        <Button title="Save and continue" busy={busy} onPress={save} />
      </View>
    </View>
  );
}

export function QualifyScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { api, user, setUser } = useSession();
  const [criteria, setCriteria] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api('GET', '/me/qualify').then((r) => setCriteria(r.criteria)).catch((err) => setError(err.message));
  }, [api]);

  async function confirm() {
    setBusy(true);
    setError('');
    try {
      const { user: saved } = await api('POST', '/me/qualify', {});
      setUser(saved);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  const apps = user.connectedApps || [];
  return (
    <View style={{ flex: 1, backgroundColor: colors.white }}>
      <View style={{ backgroundColor: colors.marigold, padding: 20, paddingTop: insets.top + 16, gap: 8 }}>
        <BackButton onPress={() => navigation.goBack()} />
        <Title>Do you qualify?</Title>
        <Body>These are the checks for the apps you connected.</Body>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 14 }}>
        {apps.map((app) => {
          const rule = criteria?.apps?.[app] || criteria?.apps?.[app === 'WhatsApp' ? 'WhatsApp clips' : app] || {};
          return (
            <View key={app} style={{ backgroundColor: colors.soft, borderRadius: 18, padding: 16, gap: 4 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <SocialIcon name={app} size={36} />
                <Heading>{app}</Heading>
              </View>
              {rule.noMinimum ? <Body>No follower minimum. {rule.alsoNeeded}</Body> : (
                <>
                  <Body>{rule.minFollowers || 0} followers, {rule.minPosts || 0} posts, {rule.minAgeMonths || 0} months old</Body>
                  <Body muted>{rule.alsoNeeded}</Body>
                </>
              )}
            </View>
          );
        })}
        {error ? <ErrorText>{error}</ErrorText> : null}
      </ScrollView>
      <View style={{ padding: 20, paddingBottom: Math.max(insets.bottom, 20) }}>
        <Button title="Yes, I qualify" busy={busy} onPress={confirm} />
      </View>
    </View>
  );
}

export function ChipRow({ items, value, onChange }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {items.map((item) => <Chip key={item} label={item} on={value === item} onPress={() => onChange(item)} />)}
    </View>
  );
}
