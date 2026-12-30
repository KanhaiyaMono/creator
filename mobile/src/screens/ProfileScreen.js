import { useFocusEffect } from '@react-navigation/native';
import { useCallback } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSession } from '../session';
import SocialIcon from '../SocialIcon';
import { colors } from '../theme';
import { Body, Heading, Title } from '../ui';

const APPS = ['Instagram', 'WhatsApp', 'Facebook', 'Snapchat', 'YouTube'];

export default function ProfileScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { api, user, setUser, logOut } = useSession();
  useFocusEffect(useCallback(() => { api('GET', '/me').then((r) => setUser(r.user)).catch(() => {}); }, [api, setUser]));
  const connected = user.connectedApps || [];
  const rows = [
    ['My level', `${user.level}, ${Math.max(0, (user.level === 'Silver' ? 25 : user.level === 'Gold' ? 50 : user.level === 'Star' ? 0 : 10) - (user.approvedCount || 0))} tasks to the next level`, 'Level'],
    ['Payment details', user.payVerified ? 'PAN and UPI saved' : 'PAN check and UPI ID', 'VerifyPay'],
    ['Invite friends', 'Get 50 coins for each friend', 'Invite'],
    ['Help', 'Ask us or report a task', 'Help'],
    ['Notifications', 'Approvals, payments and new tasks', 'Notices'],
    ['Heart', user.heartFull || (user.heartCount || 0) >= 100 ? 'Heart is full' : user.heartReadyAt && new Date(user.heartReadyAt) > new Date() ? 'See the heart wait' : 'Tap the heart', 'Heart'],
    ['Settings', 'Language, alerts and privacy', 'Settings'],
  ];

  return (
    <View style={{ flex: 1, backgroundColor: colors.white }}>
      <View style={{ backgroundColor: colors.marigold, padding: 20, paddingTop: insets.top + 24, gap: 4, borderWidth: (user.heartFullUntil && new Date(user.heartFullUntil) > new Date()) || user.heartFull || (user.heartCount || 0) >= 100 ? 6 : 0, borderColor: '#e0b000' }}>
        <Title>{user.name}</Title>
        <Body>+91 {user.phone} · Verified</Body>
        <Body>{user.approvedCount || 0} tasks completed</Body>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 44, gap: 8 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Heading>Connected apps</Heading>
          <Pressable onPress={() => navigation.navigate('FindApps')}><Body bold style={{ color: colors.pink }}>Manage</Body></Pressable>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: '2.6%', marginBottom: 8, rowGap: 12 }}>
          {APPS.map((name) => (
            <Pressable key={name} accessibilityRole="button" onPress={() => navigation.navigate('FindApps', { add: name })} style={{ alignItems: 'center', gap: 4, width: '23%' }}>
              <SocialIcon name={name} />
              <Body style={{ fontSize: 13 }}>{name}</Body>
              <Body muted style={{ fontSize: 12 }}>{connected.includes(name) ? 'Connected' : 'Not yet'}</Body>
            </Pressable>
          ))}
        </View>
        {rows.map(([label, note, screen]) => (
          <Pressable key={label} onPress={() => navigation.navigate(screen, screen === 'VerifyPay' ? { fromProfile: true } : undefined)} style={{ paddingVertical: 12, borderBottomWidth: 1, borderColor: colors.line, flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <Body bold>{label}</Body>
              <Body muted style={{ fontSize: 15 }}>{note}</Body>
            </View>
            <Body muted>›</Body>
          </Pressable>
        ))}
        <Pressable onPress={() => navigation.navigate('EditDetails', { editing: true })} style={{ paddingVertical: 12 }}>
          <Body bold>Edit my details</Body>
        </Pressable>
        <Pressable onPress={logOut} style={{ paddingVertical: 12 }}>
          <Body bold style={{ color: colors.error }}>Log out</Body>
        </Pressable>
      </ScrollView>
    </View>
  );
}
