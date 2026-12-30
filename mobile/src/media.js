import * as ImagePicker from 'expo-image-picker';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useState } from 'react';
import { ActivityIndicator, Image, Modal, Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { askSettings, mediaKind, openLink, saveMedia, shareMedia } from './actions';
import { fileUrl } from './api';
import { useSession } from './session';
import { colors } from './theme';
import { Body, Button, ErrorText, Sheet, TextLink } from './ui';

const MB = 1024 * 1024;
const sizeText = (n) => (n ? (n >= MB ? `${(n / MB).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`) : '');

// Phones often hand over machine-made names such as "18.mp4" or a long id.
const friendlyName = (name) => (name && !/^(\d+|[0-9a-f-]{20,})(\.\w+)?$/i.test(name) ? name : '');

const PlayMark = ({ size = 28 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24"><Path d="M8 5v14l11-7z" fill={colors.white} /></Svg>
);

function Video({ uri, autoPlay, controls = true }) {
  const player = useVideoPlayer(uri, (p) => { if (autoPlay) { p.loop = true; p.play(); } });
  return <VideoView player={player} nativeControls={controls} contentFit="contain" style={{ width: '100%', height: '100%' }} />;
}

export function Thumb({ url, uri, kind, width = 56, height = 74, radius = 12 }) {
  const type = kind || mediaKind(url);
  const box = { width, height, borderRadius: radius, overflow: 'hidden', backgroundColor: colors.plum, alignItems: 'center', justifyContent: 'center' };
  if (type === 'image') return <Image source={{ uri: uri || fileUrl(url) }} style={box} resizeMode="cover" />;
  return <View style={box}><PlayMark /></View>;
}

export function MediaView({ url, uri, kind, height = 280, autoPlay = false }) {
  const type = kind || mediaKind(url);
  const source = uri || fileUrl(url);
  return (
    <View style={{ height, borderRadius: 16, overflow: 'hidden', backgroundColor: '#14081a' }}>
      {type === 'video' ? <Video uri={source} autoPlay={autoPlay} controls={!autoPlay} /> : <Image source={{ uri: source }} style={{ width: '100%', height: '100%' }} resizeMode="contain" />}
    </View>
  );
}

export function Viewer({ media, onClose }) {
  const insets = useSafeAreaInsets();
  const type = media ? media.kind || mediaKind(media.url) : '';
  const source = media ? media.uri || fileUrl(media.url) : '';
  return (
    <Modal visible={Boolean(media)} animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: '#000', paddingTop: insets.top + 8, paddingBottom: insets.bottom + 8 }}>
        <TextLink title="Close" color={colors.white} onPress={onClose} style={{ alignSelf: 'flex-end', marginRight: 20, marginBottom: 8 }} />
        <View style={{ flex: 1 }}>
          {media ? (type === 'video' ? <Video uri={source} autoPlay /> : <Image source={{ uri: source }} style={{ flex: 1 }} resizeMode="contain" />) : null}
        </View>
      </View>
    </Modal>
  );
}

async function pick(source, allowVideo) {
  const options = {
    mediaTypes: source === 'video' ? ['videos'] : source === 'gallery' && allowVideo ? ['images', 'videos'] : ['images'],
    quality: 0.8,
    videoMaxDuration: 90,
    videoExportPreset: ImagePicker.VideoExportPreset.H264_1280x720,
    preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
  };
  let result;
  if (source === 'gallery') {
    result = await ImagePicker.launchImageLibraryAsync(options);
  } else {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      askSettings('camera');
      return null;
    }
    result = await ImagePicker.launchCameraAsync(options);
  }
  return result.canceled ? null : result.assets[0];
}

const Option = ({ title, onPress }) => (
  <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ minHeight: 54, borderRadius: 16, backgroundColor: colors.soft, justifyContent: 'center', paddingHorizontal: 16, opacity: pressed ? 0.7 : 1 })}>
    <Body bold>{title}</Body>
  </Pressable>
);

// value is { url, kind, name, size, uri } or null. The file uploads as soon as it is chosen.
export function MediaPicker({ value, onChange, onBusy, allowVideo = false, title = 'Add a screenshot', hint, icon }) {
  const { send } = useSession();
  const [choosing, setChoosing] = useState(false);
  const [viewing, setViewing] = useState(false);
  const [progress, setProgress] = useState(null);
  const [failed, setFailed] = useState(null);
  const [error, setError] = useState('');

  async function start(asset) {
    const kind = asset.type === 'video' || asset.mimeType?.startsWith('video') ? 'video' : 'image';
    const limit = kind === 'video' ? 100 : 15;
    if (asset.fileSize > limit * MB) return setError(`That file is too big. Choose one under ${limit} MB.`);
    setError('');
    setFailed(null);
    setProgress(0);
    onBusy?.(true);
    try {
      const media = await send(asset, setProgress);
      onChange({ ...media, uri: asset.uri });
    } catch (err) {
      setError(err.message);
      setFailed(asset);
    } finally {
      setProgress(null);
      onBusy?.(false);
    }
  }

  async function choose(source) {
    setChoosing(false);
    setError('');
    setFailed(null);
    // iOS cannot open the picker while the sheet is still closing.
    if (Platform.OS === 'ios') await new Promise((r) => setTimeout(r, 450));
    try {
      const asset = await pick(source, allowVideo);
      if (asset) await start(asset);
    } catch {
      setError(source === 'gallery' ? 'Could not open your gallery. Please try again.' : 'Could not open the camera on this device.');
    }
  }

  const uploading = progress !== null;
  const kind = value ? value.kind || mediaKind(value.url) : '';
  return (
    <View style={{ gap: 8 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={value ? 'Replace file' : title}
        disabled={uploading}
        onPress={() => setChoosing(true)}
        style={{ borderWidth: 2, borderStyle: 'dashed', borderColor: colors.field, borderRadius: 18, backgroundColor: colors.soft, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 96 }}
      >
        {uploading ? (
          <View style={{ width: 56, alignItems: 'center' }}><ActivityIndicator color={colors.pink} /></View>
        ) : value ? <Thumb {...value} /> : icon || (
          <View style={{ width: 56, height: 68, borderRadius: 12, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' }}>
            <Body bold style={{ fontSize: 28, lineHeight: 32 }}>+</Body>
          </View>
        )}
        <View style={{ flex: 1, gap: 2 }}>
          {uploading ? (
            <>
              <Body bold>{`Uploading ${Math.round(progress * 100)}%`}</Body>
              <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.line, overflow: 'hidden', marginTop: 6 }}>
                <View style={{ width: `${Math.round(progress * 100)}%`, height: 6, backgroundColor: colors.pink }} />
              </View>
            </>
          ) : value ? (
            <>
              <Body bold numberOfLines={1}>{friendlyName(value.name) || (kind === 'video' ? 'Video added' : 'Photo added')}</Body>
              <Body muted>{[sizeText(value.size), 'Tap to replace'].filter(Boolean).join(' · ')}</Body>
            </>
          ) : (
            <>
              <Body bold>{title}</Body>
              <Body muted>{hint || 'From your gallery or camera'}</Body>
            </>
          )}
        </View>
      </Pressable>
      {value && !uploading ? (
        <View style={{ flexDirection: 'row', gap: 20 }}>
          <TextLink title={kind === 'video' ? 'Play video' : 'View photo'} onPress={() => setViewing(true)} />
          <TextLink title="Remove" color={colors.muted} onPress={() => onChange(null)} />
        </View>
      ) : null}
      {error ? <ErrorText>{error}</ErrorText> : null}
      {failed ? <TextLink title="Try again" onPress={() => start(failed)} /> : null}
      <Sheet open={choosing} onClose={() => setChoosing(false)} title={title}>
        <Option title="Choose from gallery" onPress={() => choose('gallery')} />
        <Option title="Take a photo" onPress={() => choose('photo')} />
        {allowVideo ? <Option title="Record a video" onPress={() => choose('video')} /> : null}
      </Sheet>
      <Viewer media={viewing ? value : null} onClose={() => setViewing(false)} />
    </View>
  );
}

// The brand's file on a task, with save and share.
export function TaskMedia({ url, canSave = true }) {
  const [busy, setBusy] = useState('');
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [viewing, setViewing] = useState(false);
  const kind = mediaKind(url);
  if (!kind) return null;
  if (kind === 'link') return <Button title="Open brand file" tone="marigold" onPress={() => openLink(url)} />;

  async function run(name, fn) {
    setBusy(name);
    setError('');
    try { await fn(); } catch (err) { setError(err.message || 'Something went wrong. Please try again.'); }
    setBusy('');
  }
  const noun = kind === 'video' ? 'video' : 'photo';
  return (
    <View style={{ gap: 10 }}>
      {kind === 'video' ? <MediaView url={url} /> : (
        <Pressable accessibilityRole="button" accessibilityLabel="View photo" onPress={() => setViewing(true)}><MediaView url={url} /></Pressable>
      )}
      {canSave ? (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1.4 }}>
            <Button title={saved ? 'Saved' : `Save ${noun}`} tone="marigold" busy={busy === 'save'} disabled={saved || (Boolean(busy) && busy !== 'save')} onPress={() => run('save', async () => setSaved(await saveMedia(url)))} />
          </View>
          <View style={{ flex: 1 }}>
            <Button title="Share" busy={busy === 'share'} disabled={Boolean(busy) && busy !== 'share'} onPress={() => run('share', () => shareMedia(url))} />
          </View>
        </View>
      ) : null}
      {error ? <ErrorText>{error}</ErrorText> : null}
      <Viewer media={viewing ? { url } : null} onClose={() => setViewing(false)} />
    </View>
  );
}
