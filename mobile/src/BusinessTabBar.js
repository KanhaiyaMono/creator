import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useT } from './i18n';
import { colors, fonts } from './theme';

const BusinessTasksIcon = ({ color }) => (
  <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2}>
    <Rect x={4} y={4} width={16} height={16} rx={3} />
    <Path d="M8 9h8M8 13h5" />
  </Svg>
);
const CreateIcon = ({ color }) => (
  <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2}>
    <Circle cx={12} cy={12} r={8} />
    <Path d="M12 8v8M8 12h8" />
  </Svg>
);
const WalletIcon = ({ color }) => (
  <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2}>
    <Rect x={3} y={6} width={18} height={13} rx={3} />
    <Path d="M16 12.5h5" />
  </Svg>
);

const ITEMS = [
  ['MyTasks', 'My tasks', BusinessTasksIcon],
  ['Create', 'Create', CreateIcon],
  ['AddMoney', 'Add money', WalletIcon],
];

export default function BusinessTabBar({ state, navigation, active = 'MyTasks' }) {
  const { bottom } = useSafeAreaInsets();
  const t = useT();
  const current = state ? state.routes[state.index].name : active;
  if (state && current !== 'MyTasks') return null;
  return (
    <View style={{ flexDirection: 'row', backgroundColor: colors.white, borderTopWidth: 1, borderTopColor: colors.line, paddingBottom: Math.max(bottom, 10), paddingTop: 8 }}>
      {ITEMS.map(([name, label, Icon]) => {
        const focused = current === name || (!state && active === name);
        const color = focused ? colors.pink : colors.muted;
        return (
          <Pressable
            key={name}
            accessibilityRole="button"
            accessibilityState={{ selected: focused }}
            onPress={() => (state ? navigation.navigate(name) : navigation.popTo('BusinessTabs', { screen: name }))}
            style={{ flex: 1, alignItems: 'center', gap: 2 }}
          >
            <Icon color={color} />
            <Text style={{ fontFamily: fonts.semi, fontSize: 12, lineHeight: 16, color }}>{t(label)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
