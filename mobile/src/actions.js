import * as Clipboard from 'expo-clipboard';
import { File, Paths } from 'expo-file-system';
import * as MailComposer from 'expo-mail-composer';
import { Asset, requestPermissionsAsync } from 'expo-media-library';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Alert, Linking, Platform, Share } from 'react-native';
import { fileUrl } from './api';

const web = Platform.OS === 'web';

export function tell(title, message = '') {
  if (web) window.alert(message ? `${title}\n\n${message}` : title);
  else Alert.alert(title, message);
}

export function confirm(title, message, yes = 'Yes') {
  if (web) return Promise.resolve(window.confirm(`${title}\n\n${message}`));
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      { text: yes, style: 'destructive', onPress: () => resolve(true) },
    ], { cancelable: true, onDismiss: () => resolve(false) });
  });
}

export function askSettings(what) {
  if (web) return tell(`Allow ${what}`, `Allow ${what} in your browser settings and try again.`);
  Alert.alert(`Allow ${what}`, `Turn on ${what} access for this app in your phone settings.`, [
    { text: 'Not now', style: 'cancel' },
    { text: 'Open settings', onPress: () => Linking.openSettings() },
  ]);
}

export async function copyText(text) {
  try {
    await Clipboard.setStringAsync(text);
    return true;
  } catch {
    tell('Could not copy', 'Press and hold the text to copy it.');
    return false;
  }
}

export async function pasteText() {
  try {
    return ((await Clipboard.getStringAsync()) || '').trim();
  } catch {
    return '';
  }
}

export async function shareText(message) {
  try {
    await Share.share({ message });
  } catch (err) {
    if (err?.name === 'AbortError') return;
    if (await copyText(message)) tell('Copied', 'Sharing is not available here, so the text was copied.');
  }
}

// "instagram.com/p/1" -> "https://instagram.com/p/1". Only web links are opened.
export function webLink(text) {
  const t = (text || '').trim();
  if (!t || /\s/.test(t)) return '';
  if (/^https?:\/\/[^/]+\.[^/]+/i.test(t)) return t;
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/.*)?$/i.test(t)) return `https://${t}`;
  return '';
}

export async function openLink(text) {
  const url = webLink(text);
  if (!url) return tell('This link cannot be opened');
  try {
    await Linking.openURL(url);
  } catch {
    tell('Could not open the link', url);
  }
}

const APPS = {
  instagram: 'https://www.instagram.com/',
  facebook: 'https://www.facebook.com/',
  whatsapp: 'https://wa.me/',
  snapchat: 'https://www.snapchat.com/',
  youtube: 'https://www.youtube.com/',
};
export const openApp = (platform) => openLink(APPS[platform] || APPS.instagram);

export function mediaKind(url) {
  const clean = (url || '').split(/[?#]/)[0].toLowerCase();
  if (/\.(mp4|mov|m4v|webm|3gp)$/.test(clean)) return 'video';
  if (/\.(jpe?g|png|gif|webp|heic|heif)$/.test(clean)) return 'image';
  return url ? 'link' : '';
}

async function download(url) {
  const name = url.split(/[?#]/)[0].split('/').pop();
  try {
    return await File.downloadFileAsync(fileUrl(url), new File(Paths.cache, name), { idempotent: true });
  } catch {
    throw new Error('The download stopped. Check your internet and try again.');
  }
}

function webDownload(href, name) {
  const a = document.createElement('a');
  a.href = href;
  a.download = name;
  a.target = '_blank';
  a.click();
}

// Returns true when saved to the gallery. Falls back to the share sheet.
export async function saveMedia(url) {
  if (web) {
    webDownload(fileUrl(url), '');
    return true;
  }
  const file = await download(url);
  try {
    const { granted } = await requestPermissionsAsync(true);
    if (granted) {
      await Asset.create(file.uri);
      return true;
    }
  } catch {}
  await Sharing.shareAsync(file.uri, { dialogTitle: 'Save file' });
  return false;
}

export async function shareMedia(url) {
  if (web) return shareText(fileUrl(url));
  const file = await download(url);
  await Sharing.shareAsync(file.uri);
}

export async function shareFile(name, text, mimeType) {
  if (web) return webDownload(URL.createObjectURL(new Blob([text], { type: mimeType })), name);
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  await file.write(text);
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: name });
}

export async function emailPdf({ name, subject, body, html }) {
  if (web) return Print.printAsync({ html });
  // Written from base64 because Expo Go may keep the printed file where this app cannot read it.
  const { base64 } = await Print.printToFileAsync({ html, base64: true });
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  await file.write(base64, { encoding: 'base64' });
  let opened = false;
  if (await MailComposer.isAvailableAsync().catch(() => false)) {
    opened = await MailComposer.composeAsync({ subject, body, attachments: [file.uri] }).then(() => true, () => false);
  }
  if (!opened) {
    await Sharing.shareAsync(file.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: subject });
  }
}
