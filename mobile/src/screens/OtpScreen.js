import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';
import { request } from '../api';
import { otpArt } from '../art';
import { useSession } from '../session';
import { colors, fonts } from '../theme';
import { BackButton, Body, Button, ErrorText, Title } from '../ui';

export default function OtpScreen({ navigation, route }) {
  const { phone, intent = 'login' } = route.params;
  const insets = useSafeAreaInsets();
  const { logIn } = useSession();
  const [code, setCode] = useState('');
  const [testCode, setTestCode] = useState(route.params.testCode);
  const [wait, setWait] = useState(30);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (wait <= 0) return undefined;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function verify() {
    setBusy(true);
    setError('');
    try {
      await logIn(await request('POST', '/auth/verify', { body: { phone, code, intent } }));
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  async function resend() {
    setError('');
    try {
      const r = await request('POST', intent === 'signup' ? '/auth/signup' : '/auth/login', { body: { phone } });
      setTestCode(r.testCode);
      setCode('');
      setWait(30);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.white }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled" bounces={false}>
        <View style={{ height: 270 + insets.top, backgroundColor: colors.teal, paddingTop: insets.top, overflow: 'hidden' }}>
          <SvgXml xml={otpArt} width="100%" height="100%" />
          <BackButton onPress={() => navigation.goBack()} style={{ position: 'absolute', left: 20, top: insets.top + 16 }} />
        </View>
        <View style={{ flex: 1, padding: 20, paddingTop: 24, gap: 18 }}>
          <View>
            <Title>Enter your OTP</Title>
            <Body muted>We sent a 6-digit code to +91 {phone}</Body>
          </View>
          <View>
            <View style={{ flexDirection: 'row', gap: 8 }} importantForAccessibility="no-hide-descendants" aria-hidden>
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <View key={i} style={[s.box, { borderColor: error ? colors.error : code[i] ? colors.teal : colors.field }]}>
                  <Text style={s.digit}>{code[i] || ''}</Text>
                </View>
              ))}
            </View>
            {/* One real input sits over the boxes, so SMS autofill and paste work. */}
            <TextInput
              accessibilityLabel="6-digit OTP"
              value={code}
              onChangeText={(t) => {
                setCode(t.replace(/\D/g, '').slice(0, 6));
                setError('');
              }}
              keyboardType="number-pad"
              autoComplete={Platform.OS === 'android' ? 'sms-otp' : 'one-time-code'}
              textContentType="oneTimeCode"
              autoFocus
              caretHidden
              style={[StyleSheet.absoluteFill, { opacity: 0.011, fontSize: 16 }]}
            />
          </View>
          {error ? <ErrorText>{error}</ErrorText> : null}
          {testCode ? (
            <Pressable accessibilityRole="button" onPress={() => { setCode(testCode); setError(''); }} style={s.test}>
              <Body style={{ fontSize: 16 }}>Test mode, no SMS sent. Your code is <Body bold>{testCode}</Body>. Tap to fill it in.</Body>
            </Pressable>
          ) : null}
          <Pressable accessibilityRole="button" disabled={wait > 0} onPress={resend} style={{ minHeight: 44, justifyContent: 'center' }}>
            <Body bold style={{ color: wait > 0 ? colors.muted : '#c01a4e' }}>{wait > 0 ? `Send again in ${wait}s` : 'Send again'}</Body>
          </Pressable>
        </View>
        <View style={{ padding: 20, paddingBottom: Math.max(insets.bottom, 20) }}>
          <Button title={code.length === 6 ? 'Verify and continue' : 'Enter all 6 digits'} disabled={code.length !== 6} busy={busy} onPress={verify} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  box: { flex: 1, height: 58, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  digit: { fontFamily: fonts.heading, fontSize: 28, lineHeight: 38, color: colors.plum },
  test: { backgroundColor: colors.cream, borderRadius: 16, paddingVertical: 12, paddingHorizontal: 16 },
});
