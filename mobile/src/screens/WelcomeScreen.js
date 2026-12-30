import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';
import { request } from '../api';
import { welcomeArt } from '../art';
import { colors, fonts } from '../theme';
import { Body, Button, ErrorText, Title } from '../ui';

export default function WelcomeScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function sendOtp() {
    if (!/^[6-9]\d{9}$/.test(phone)) return setError('Enter a valid 10-digit mobile number');
    setBusy(true);
    setError('');
    try {
      let intent = 'login';
      let sent;
      try {
        sent = await request('POST', '/auth/login', { body: { phone } });
      } catch (err) {
        if (err.code !== 'NO_ACCOUNT') throw err;
        intent = 'signup';
        sent = await request('POST', '/auth/signup', { body: { phone } });
      }
      navigation.navigate('Otp', { phone, testCode: sent.testCode, intent });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.marigold }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled" bounces={false}>
        <View style={{ flex: 1, minHeight: 250, paddingTop: insets.top }} accessible accessibilityLabel="A dancer stepping out of a phone, with coins around her">
          <SvgXml xml={welcomeArt} width="100%" height="100%" />
        </View>
        <View style={[s.panel, { paddingBottom: Math.max(insets.bottom, 16) + 6 }]}>
          <Title style={{ color: colors.white, fontSize: 38, lineHeight: 43 }}>Post a reel.{'\n'}Get paid for it.</Title>
          <Body style={{ color: '#e3d3ea' }}>Pick a brand task, post it from your phone, and withdraw to UPI.</Body>
          <View style={{ gap: 5 }}>
            <Body bold style={{ color: colors.white, fontSize: 15 }}>Mobile number</Body>
            <View style={s.phone}>
              <Text style={s.code}>+91</Text>
              <TextInput
                accessibilityLabel="Mobile number"
                value={phone}
                onChangeText={(t) => {
                  const n = t.replace(/\D/g, '');
                  setPhone(n.length > 10 && n.startsWith('91') ? n.slice(2, 12) : n.slice(0, 10));
                  setError('');
                }}
                placeholder="10-digit number"
                placeholderTextColor="#6f5a78"
                keyboardType="number-pad"
                autoComplete="tel"
                textContentType="telephoneNumber"
                onSubmitEditing={sendOtp}
                style={s.input}
              />
            </View>
            {error ? <ErrorText style={{ color: '#ffb9cd' }}>{error}</ErrorText> : null}
          </View>
          <Button title="Send OTP" tone="marigold" busy={busy} onPress={sendOtp} />
          <Body style={{ color: '#e3d3ea', fontSize: 14, textAlign: 'center' }}>Free to join. We never ask for a deposit.</Body>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  panel: { backgroundColor: colors.plum, borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingTop: 24, paddingHorizontal: 24, gap: 14 },
  phone: { flexDirection: 'row', alignItems: 'center', gap: 12, height: 54, borderRadius: 16, backgroundColor: colors.white, paddingHorizontal: 16 },
  code: { fontFamily: fonts.semi, fontSize: 18, color: colors.plum },
  input: { flex: 1, minWidth: 0, height: 50, fontFamily: fonts.body, fontSize: 18, color: colors.plum },
});
