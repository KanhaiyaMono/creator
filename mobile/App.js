import { Baloo2_700Bold } from '@expo-google-fonts/baloo-2/700Bold';
import { Baloo2_800ExtraBold } from '@expo-google-fonts/baloo-2/800ExtraBold';
import { Mukta_400Regular } from '@expo-google-fonts/mukta/400Regular';
import { Mukta_600SemiBold } from '@expo-google-fonts/mukta/600SemiBold';
import { Mukta_700Bold } from '@expo-google-fonts/mukta/700Bold';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { Pressable, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import BusinessTabBar from './src/BusinessTabBar';
import Heart3D from './src/Heart3D';
import { useT } from './src/i18n';
import AboutYouScreen from './src/screens/AboutYouScreen';
import { AddMoneyScreen, BusinessHomeScreen, BusinessSignupScreen, CampaignResultsScreen, CreateOwnerTaskScreen, TaskProgressScreen } from './src/screens/BusinessScreens';
import { PaymentsBillsScreen, VerifyPayScreen, WalletScreen, WithdrawScreen } from './src/screens/MoneyScreens';
import { ConnectAppScreen, FindAppsScreen, QualifyScreen, RoleScreen } from './src/screens/OnboardScreens';
import OtpScreen from './src/screens/OtpScreen';
import { HeartScreen, HelpScreen, InviteScreen, LevelScreen, NoticesScreen, SettingsScreen } from './src/screens/ProfileMoreScreens';
import ProfileScreen from './src/screens/ProfileScreen';
import TaskScreen from './src/screens/TaskScreen';
import TasksScreen from './src/screens/TasksScreen';
import WelcomeScreen from './src/screens/WelcomeScreen';
import { InReviewScreen, MyWorkScreen, ProofScreen, StoryTimerScreen } from './src/screens/WorkScreens';
import { SessionProvider, useSession } from './src/session';
import { colors, fonts } from './src/theme';
import { Loading, Problem } from './src/ui';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();
const theme = { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: colors.white, primary: colors.pink } };

const TasksIcon = ({ color }) => (
  <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2}>
    <Rect x={3} y={3} width={8} height={11} rx={2.5} />
    <Rect x={13} y={3} width={8} height={6} rx={2.5} />
    <Rect x={3} y={17} width={8} height={4} rx={2} />
    <Rect x={13} y={12} width={8} height={9} rx={2.5} />
  </Svg>
);
const WorkIcon = ({ color }) => (
  <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2}>
    <Circle cx={12} cy={12} r={8} />
    <Path d="M12 8v5l3 2" />
  </Svg>
);
const WalletIcon = ({ color }) => (
  <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2}>
    <Rect x={3} y={6} width={18} height={13} rx={3} />
    <Path d="M16 12.5h5" />
  </Svg>
);
const ProfileIcon = ({ color }) => (
  <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round">
    <Circle cx={12} cy={8} r={4.5} />
    <Path d="M4 21c0-4.500 3.500-7 8-7s8 2.500 8 7" />
  </Svg>
);
const TAB_ICONS = { Tasks: TasksIcon, MyWork: WorkIcon, Wallet: WalletIcon, Profile: ProfileIcon };
const TAB_LABELS = { Tasks: 'Tasks', MyWork: 'My work', Heart: 'Heart', Wallet: 'Wallet', Profile: 'Profile' };

function TabBarArc({ width, height }) {
  const cx = width / 2;
  const dip = 38;
  const path = [
    'M0 0',
    `L${cx - 62} 0`,
    `C${cx - 44} 0 ${cx - 42} ${dip} ${cx} ${dip}`,
    `C${cx + 42} ${dip} ${cx + 44} 0 ${cx + 62} 0`,
    `L${width} 0`,
    `L${width} ${height}`,
    `L0 ${height}`,
    'Z',
  ].join(' ');
  const edge = `M0 0 L${cx - 62} 0 C${cx - 44} 0 ${cx - 42} ${dip} ${cx} ${dip} C${cx + 42} ${dip} ${cx + 44} 0 ${cx + 62} 0 L${width} 0`;
  return (
    <Svg width={width} height={height} style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}>
      <Path d={path} fill={colors.white} />
      <Path d={edge} fill="none" stroke={colors.line} strokeWidth={1.5} />
    </Svg>
  );
}

function AppTabBar({ state, navigation }) {
  const t = useT();
  const { bottom } = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const barHeight = 68 + bottom;
  return (
    <View style={{ height: barHeight, overflow: 'visible', backgroundColor: 'transparent' }}>
      <TabBarArc width={width} height={barHeight} />
      <View style={{ flex: 1, flexDirection: 'row', paddingBottom: Math.max(bottom, 10), paddingTop: 8 }}>
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const color = focused ? '#c01a4e' : colors.muted;
          const onPress = () => navigation.navigate(route.name);
          if (route.name === 'Heart') {
            return (
              <Pressable key={route.key} accessibilityRole="button" accessibilityState={{ selected: focused }} accessibilityLabel="Heart" onPress={onPress} style={{ flex: 1, alignItems: 'center' }}>
                <View
                  style={{
                    position: 'absolute',
                    top: -26,
                    width: 76,
                    height: 76,
                    borderRadius: 38,
                    backgroundColor: colors.white,
                    borderWidth: 3,
                    borderColor: focused ? colors.pink : '#f3a8ba',
                    alignItems: 'center',
                    justifyContent: 'center',
                    shadowColor: colors.plum,
                    shadowOpacity: 0.22,
                    shadowRadius: 10,
                    shadowOffset: { width: 0, height: 6 },
                    elevation: 10,
                  }}
                >
                  <Heart3D size={48} filled />
                </View>
              </Pressable>
            );
          }
          const Icon = TAB_ICONS[route.name];
          return (
            <Pressable key={route.key} accessibilityRole="button" accessibilityState={{ selected: focused }} accessibilityLabel={TAB_LABELS[route.name]} onPress={onPress} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 2, gap: 2 }}>
              <Icon color={color} />
              <Text style={{ fontFamily: fonts.semi, fontSize: 12, lineHeight: 16, color }}>{t(TAB_LABELS[route.name])}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function Tabs() {
  return (
    <Tab.Navigator tabBar={(props) => <AppTabBar {...props} />} screenOptions={{ headerShown: false }}>
      <Tab.Screen name="Tasks" component={TasksScreen} />
      <Tab.Screen name="MyWork" component={MyWorkScreen} options={{ title: 'My work' }} />
      <Tab.Screen name="Heart" component={HeartScreen} />
      <Tab.Screen name="Wallet" component={WalletScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

function BusinessTabs() {
  return (
    <Tab.Navigator tabBar={(props) => <BusinessTabBar {...props} />} screenOptions={{ headerShown: false }}>
      <Tab.Screen name="MyTasks" component={BusinessHomeScreen} />
      <Tab.Screen name="Create" component={CreateOwnerTaskScreen} />
      <Tab.Screen name="AddMoney" component={AddMoneyScreen} />
    </Tab.Navigator>
  );
}

// Each stage has its own screen names, so finishing a stage always opens the first screen of the next one.
function stageOf(status, user) {
  if (status === 'out') return 'out';
  if (!user.accountType && !user.onboarded) return 'role';
  if (user.accountType === 'business') return user.businessName ? 'business' : 'businessSetup';
  if (!user.onboarded) return 'details';
  return user.qualified ? 'creator' : 'apps';
}

function Screens() {
  const { status, user, message, restore } = useSession();
  if (status === 'loading') return <Loading />;
  if (status === 'error') return <Problem message={message} onRetry={restore} />;
  const stage = stageOf(status, user);
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {stage === 'out' ? (
        <>
          <Stack.Screen name="Welcome" component={WelcomeScreen} />
          <Stack.Screen name="Otp" component={OtpScreen} />
        </>
      ) : stage === 'role' ? (
        <Stack.Screen name="Role" component={RoleScreen} />
      ) : stage === 'businessSetup' ? (
        <Stack.Screen name="BusinessSignup" component={BusinessSignupScreen} />
      ) : stage === 'business' ? (
        <>
          <Stack.Screen name="BusinessTabs" component={BusinessTabs} />
          <Stack.Screen name="TaskProgress" component={TaskProgressScreen} />
          <Stack.Screen name="CampaignResults" component={CampaignResultsScreen} />
          <Stack.Screen name="PaymentsBills" component={PaymentsBillsScreen} />
          <Stack.Screen name="Settings" component={SettingsScreen} />
          <Stack.Screen name="Help" component={HelpScreen} />
        </>
      ) : stage === 'details' ? (
        <Stack.Screen name="AboutYou" component={AboutYouScreen} />
      ) : stage === 'apps' ? (
        <>
          <Stack.Screen name="SetupFindApps" component={FindAppsScreen} initialParams={{ setup: true }} />
          <Stack.Screen name="SetupConnectApp" component={ConnectAppScreen} />
          <Stack.Screen name="SetupQualify" component={QualifyScreen} />
        </>
      ) : (
        <>
          <Stack.Screen name="Tabs" component={Tabs} />
          <Stack.Screen name="Task" component={TaskScreen} />
          <Stack.Screen name="Proof" component={ProofScreen} />
          <Stack.Screen name="InReview" component={InReviewScreen} />
          <Stack.Screen name="StoryTimer" component={StoryTimerScreen} />
          <Stack.Screen name="Withdraw" component={WithdrawScreen} />
          <Stack.Screen name="VerifyPay" component={VerifyPayScreen} />
          <Stack.Screen name="EditDetails" component={AboutYouScreen} />
          <Stack.Screen name="FindApps" component={FindAppsScreen} />
          <Stack.Screen name="ConnectApp" component={ConnectAppScreen} />
          <Stack.Screen name="Help" component={HelpScreen} />
          <Stack.Screen name="Invite" component={InviteScreen} />
          <Stack.Screen name="Level" component={LevelScreen} />
          <Stack.Screen name="Settings" component={SettingsScreen} />
          <Stack.Screen name="Notices" component={NoticesScreen} />
        </>
      )}
    </Stack.Navigator>
  );
}

export default function App() {
  const [loaded, fontError] = useFonts({ Baloo2_700Bold, Baloo2_800ExtraBold, Mukta_400Regular, Mukta_600SemiBold, Mukta_700Bold });
  if (!loaded && !fontError) return null;
  return (
    <SafeAreaProvider>
      <SessionProvider>
        <NavigationContainer theme={theme}>
          <Screens />
        </NavigationContainer>
      </SessionProvider>
      <StatusBar style="auto" />
    </SafeAreaProvider>
  );
}
