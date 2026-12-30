import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { toServerDate, typeDate } from '../format';
import { useSession } from '../session';
import { colors } from '../theme';
import { BackButton, Body, Button, Chip, ErrorText, Field, Title } from '../ui';

const TOPICS = ['Food', 'Fashion', 'Travel', 'Fitness', 'Tech', 'Comedy', 'Study'];
const fromServerDate = (d) => (d ? d.split('-').reverse().join('/') : '');

// Used once after login, and again from Profile to edit.
export default function AboutYouScreen({ navigation, route }) {
  const editing = route.params?.editing;
  const insets = useSafeAreaInsets();
  const { api, user, setUser, logOut } = useSession();
  const [name, setName] = useState(user.name || '');
  const [dob, setDob] = useState(fromServerDate(user.dob));
  const [city, setCity] = useState(user.city || '');
  const [topics, setTopics] = useState(user.topics);
  const [invite, setInvite] = useState('');
  const [error, setError] = useState({});
  const [busy, setBusy] = useState(false);

  async function save() {
    const date = toServerDate(dob);
    if (!date) return setError({ field: 'dob', message: 'Enter your date of birth as day, month, year' });
    setBusy(true);
    setError({});
    try {
      const { user: saved } = await api('PUT', '/me', { name, dob: date, city, topics });
      let next = saved;
      if (!editing && invite.trim()) {
        next = (await api('POST', '/me/invite', { code: invite.trim() })).user;
      }
      setUser(next);
      if (editing) navigation.goBack();
    } catch (err) {
      setError({ field: err.field, message: err.message });
      setBusy(false);
    }
  }
  const problem = (field) => (error.field === field ? error.message : undefined);
  const known = ['name', 'dob', 'city'].includes(error.field);

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.white }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
        <View style={{ backgroundColor: colors.marigold, padding: 20, paddingTop: insets.top + 16, gap: 12 }}>
          <BackButton onPress={editing ? () => navigation.goBack() : logOut} />
          <View>
            <Title>Tell us about you</Title>
            <Body>We use this to show tasks that suit you.</Body>
          </View>
        </View>
        <View style={{ flex: 1, padding: 20, gap: 16 }}>
          <Field label="Full name" value={name} onChangeText={setName} error={problem('name')} autoComplete="name" maxLength={80} />
          <Field label="Date of birth" value={dob} onChangeText={(t) => setDob(typeDate(t))} error={problem('dob')} placeholder="DD/MM/YYYY" keyboardType="number-pad" maxLength={10} />
          <Field label="City" value={city} onChangeText={setCity} error={problem('city')} maxLength={60} />
          <View style={{ gap: 8 }}>
            <Body bold>What do you post about?</Body>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {TOPICS.map((t) => (
                <Chip key={t} label={t} on={topics.includes(t)} onPress={() => setTopics((now) => (now.includes(t) ? now.filter((x) => x !== t) : [...now, t]))} />
              ))}
            </View>
          </View>
          {!editing ? <Field label="Invite code, if you have one" value={invite} onChangeText={setInvite} autoCapitalize="characters" maxLength={12} /> : null}
          {error.message && !known ? <ErrorText>{error.message}</ErrorText> : null}
        </View>
        <View style={{ padding: 20, paddingBottom: Math.max(insets.bottom, 20) }}>
          <Button title={editing ? 'Save' : 'Continue'} busy={busy} onPress={save} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
