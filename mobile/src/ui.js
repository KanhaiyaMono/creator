import { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { copyText } from './actions';
import { useT } from './i18n';
import { colors, fonts } from './theme';

export function Title({ style, children, ...p }) {
  const t = useT();
  return <Text accessibilityRole="header" style={[s.title, style]} {...p}>{t(children)}</Text>;
}
export function Heading({ style, children, ...p }) {
  const t = useT();
  return <Text accessibilityRole="header" style={[s.heading, style]} {...p}>{t(children)}</Text>;
}
export function Body({ style, bold, muted, children, ...p }) {
  const t = useT();
  return <Text style={[s.body, bold && { fontFamily: fonts.bold }, muted && { color: colors.muted }, style]} {...p}>{t(children)}</Text>;
}

export function Button({ title, onPress, busy, disabled, tone = 'plum' }) {
  const t = useT();
  const off = disabled || busy;
  const yellow = tone === 'marigold';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(off), busy: Boolean(busy) }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        { backgroundColor: disabled ? colors.line : yellow ? colors.marigold : colors.plum },
        pressed && { opacity: 0.85 },
      ]}
    >
      {busy ? (
        <ActivityIndicator color={yellow ? colors.plum : colors.white} />
      ) : (
        <Text style={[s.buttonText, { color: disabled ? colors.muted : yellow ? colors.plum : colors.white }]}>{t(title)}</Text>
      )}
    </Pressable>
  );
}

export function Field({ label, error, style, ...p }) {
  const t = useT();
  return (
    <View style={{ gap: 5 }}>
      <Body bold style={{ fontSize: 17 }}>{label}</Body>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor="#6f5a78"
        style={[s.input, error && { borderColor: colors.error }, style]}
        {...p}
        placeholder={t(p.placeholder)}
      />
      {error ? <ErrorText>{error}</ErrorText> : null}
    </View>
  );
}

export const ErrorText = ({ children, style }) => (
  <Text accessibilityLiveRegion="polite" accessibilityRole="alert" style={[s.body, { fontSize: 15, color: colors.error }, style]}>
    {children}
  </Text>
);

export function Chip({ label, on, onPress, offColor = colors.soft, onColor = colors.pink, style }) {
  const t = useT();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: Boolean(on) }}
      onPress={onPress}
      style={[s.chip, { backgroundColor: on ? onColor : offColor }, style]}
    >
      <Text style={{ fontFamily: fonts.semi, fontSize: 16, color: on ? colors.white : colors.plum, textAlign: 'center' }}>{t(label)}</Text>
    </Pressable>
  );
}

export const BackButton = ({ onPress, style }) => (
  <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={onPress} style={[s.back, style]}>
    <Svg width={22} height={22} viewBox="0 0 24 24">
      <Path d="M15 5l-7 7 7 7" fill="none" stroke={colors.plum} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  </Pressable>
);

export const Loading = () => (
  <View style={s.center}>
    <ActivityIndicator size="large" color={colors.pink} accessibilityLabel="Loading" />
  </View>
);

export const Problem = ({ message, onRetry }) => (
  <View style={[s.center, { padding: 24, gap: 16 }]}>
    <Body style={{ textAlign: 'center' }}>{message}</Body>
    <View style={{ alignSelf: 'stretch' }}>
      <Button title="Try again" onPress={onRetry} />
    </View>
  </View>
);

export const TextLink = ({ title, onPress, color = colors.pink, disabled, style }) => (
  <Pressable accessibilityRole="button" hitSlop={8} disabled={disabled} onPress={onPress} style={({ pressed }) => [{ minHeight: 32, justifyContent: 'center', opacity: pressed || disabled ? 0.6 : 1 }, style]}>
    <Body bold style={{ color }}>{title}</Body>
  </Pressable>
);

export function CopyButton({ text, title = 'Copy', tone }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return undefined;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);
  return <Button title={copied ? 'Copied' : title} tone={tone} onPress={async () => setCopied(await copyText(text))} />;
}

export function Sheet({ open, onClose, title, children }) {
  const { bottom } = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView style={{ flex: 1, justifyContent: 'flex-end' }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable accessibilityLabel="Close" onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(42,16,54,0.55)' }]} />
        <View style={[s.sheet, { paddingBottom: Math.max(bottom, 16) + 8 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Heading style={{ flex: 1 }}>{title}</Heading>
            <TextLink title="Close" onPress={onClose} />
          </View>
          <ScrollView contentContainerStyle={{ gap: 12 }} keyboardShouldPersistTaps="handled">{children}</ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  sheet: { maxHeight: '88%', backgroundColor: colors.white, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, gap: 12 },
  title: { fontFamily: fonts.title, fontSize: 34, lineHeight: 40, color: colors.plum },
  heading: { fontFamily: fonts.heading, fontSize: 21, lineHeight: 27, color: colors.plum },
  body: { fontFamily: fonts.body, fontSize: 17, lineHeight: 25, color: colors.plum },
  button: { minHeight: 56, borderRadius: 16, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  buttonText: { fontFamily: fonts.heading, fontSize: 20, lineHeight: 28 },
  input: { minHeight: 54, borderWidth: 2, borderColor: colors.field, borderRadius: 16, paddingHorizontal: 16, fontFamily: fonts.body, fontSize: 18, color: colors.plum, backgroundColor: colors.white },
  chip: { minHeight: 44, paddingHorizontal: 16, borderRadius: 22, justifyContent: 'center' },
  back: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.white },
});
