import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

// Phones keep the login in the secure keychain. The web version is only for testing.
const KEY = 'login_token';
const HIDE_EARN = 'hide_earn_amount';
const web = Platform.OS === 'web';

export const loadToken = async () => (web ? localStorage.getItem(KEY) : SecureStore.getItemAsync(KEY));
export const saveToken = async (token) => (web ? localStorage.setItem(KEY, token) : SecureStore.setItemAsync(KEY, token));
export const clearToken = async () => (web ? localStorage.removeItem(KEY) : SecureStore.deleteItemAsync(KEY));

export const loadHideEarn = async () => {
  const value = web ? localStorage.getItem(HIDE_EARN) : await SecureStore.getItemAsync(HIDE_EARN);
  return value !== '0';
};
export const saveHideEarn = async (hide) => (web ? localStorage.setItem(HIDE_EARN, hide ? '1' : '0') : SecureStore.setItemAsync(HIDE_EARN, hide ? '1' : '0'));
