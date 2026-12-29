import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors, fonts } from './theme';

export const Title = ({ style, ...p }) => <Text accessibilityRole="header" style={[s.title, style]} {...p} />;
export const Heading = ({ style, ...p }) => <Text accessibilityRole="header" style={[s.heading, style]} {...p} />;
export const Body = ({ style, bold, muted, ...p }) => (
  <Text style={[s.body, bold && { fontFamily: fonts.bold }, muted && { color: colors.muted }, style]} {...p} />
);

export function Button({ title, onPress, busy, disabled, tone = 'plum' }) {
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
        <Text style={[s.buttonText, { color: disabled ? colors.muted : yellow ? colors.plum : colors.white }]}>{title}</Text>
      )}
    </Pressable>
  );
}

export function Field({ label, error, style, ...p }) {
  return (
    <View style={{ gap: 5 }}>
      <Body bold style={{ fontSize: 17 }}>{label}</Body>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor="#6f5a78"
        style={[s.input, error && { borderColor: colors.error }, style]}
        {...p}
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
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: Boolean(on) }}
      onPress={onPress}
      style={[s.chip, { backgroundColor: on ? onColor : offColor }, style]}
    >
      <Text style={{ fontFamily: fonts.semi, fontSize: 16, color: on ? colors.white : colors.plum, textAlign: 'center' }}>{label}</Text>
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

const s = StyleSheet.create({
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
