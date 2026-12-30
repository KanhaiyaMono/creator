import { useEffect, useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';
import { commentAdArt } from '../art';
import { coins } from '../format';
import { TaskMedia } from '../media';
import { useSession } from '../session';
import { colors, fonts } from '../theme';
import { BackButton, Body, Button, Chip, ErrorText, Title } from '../ui';

const WATCH = ['No', 'Maybe', 'Yes'];

export default function CommentTaskScreen({ navigation, task }) {
  const insets = useSafeAreaInsets();
  const { api } = useSession();
  const [watch, setWatch] = useState('Maybe');
  const [comment, setComment] = useState(() => (task.work?.status === 'sent_back' ? (task.work.screenshotNote || '').replace(/^(No|Maybe|Yes): /, '') : ''));
  const youtube = task.type === 'youtube_feedback';
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function send() {
    const text = comment.trim();
    if (text.length < 40) {
      setError('Write at least 40 characters.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      if (!task.myStatus) await api('POST', `/tasks/${task.id}/take`, {});
      const { work } = await api('POST', `/tasks/${task.id}/proof`, {
        screenshotNote: `${watch}: ${text}`.slice(0, 1000),
      });
      navigation.replace('InReview', { work, taskId: task.id });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  useEffect(() => {
    if (task.myStatus === 'waiting' || task.myStatus === 'approved') {
      navigation.replace('InReview', {
        work: task.work || { title: task.title, brand: task.brand, rewardPaise: task.rewardPaise, sentAt: new Date().toISOString(), status: task.myStatus, type: task.type },
        taskId: task.id,
      });
    }
  }, [navigation, task]);

  if (task.myStatus === 'waiting' || task.myStatus === 'approved') return null;

  return (
    <View style={{ flex: 1, backgroundColor: colors.white }}>
      <View style={{ backgroundColor: colors.marigold, paddingHorizontal: 20, paddingTop: insets.top + 12, paddingBottom: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <BackButton onPress={() => navigation.goBack()} />
          <Title style={{ flex: 1, fontSize: 26, lineHeight: 32 }}>{youtube ? 'Give feedback' : 'Comment on an ad'}</Title>
          <Title style={{ fontSize: 18, lineHeight: 24 }}>{coins(task.rewardPaise)}</Title>
        </View>
      </View>
      <ScrollView contentContainerStyle={{ paddingBottom: 16 }} keyboardShouldPersistTaps="handled">
        {task.mediaUrl ? <View style={{ padding: 20, paddingBottom: 0 }}><TaskMedia url={task.mediaUrl} canSave={false} /></View> : (
          <View style={{ height: 196 }}>
            <SvgXml xml={commentAdArt} width="100%" height="100%" />
          </View>
        )}
        <View style={{ padding: 20, gap: 16 }}>
          {task.work?.sendBackReason ? <ErrorText>{task.work.sendBackReason}</ErrorText> : null}
          {task.caption ? <Body bold>{task.caption}</Body> : null}
          <Body>Tell the brand what you honestly think. Only they see it, and nothing is posted on your social accounts.</Body>
          <View style={{ gap: 10 }}>
            <Body bold>{youtube ? 'Would you keep watching this video?' : 'Would you stop to watch this ad?'}</Body>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {WATCH.map((label) => (
                <View key={label} style={{ flex: 1 }}>
                  <Chip label={label} on={watch === label} onPress={() => setWatch(label)} style={{ alignSelf: 'stretch' }} />
                </View>
              ))}
            </View>
          </View>
          <View style={{ gap: 6 }}>
            <Body bold>Your comment</Body>
            <TextInput
              accessibilityLabel="Your comment"
              value={comment}
              onChangeText={setComment}
              placeholder="What worked? What would you change?"
              placeholderTextColor="#6f5a78"
              multiline
              textAlignVertical="top"
              style={{ minHeight: 110, borderWidth: 2, borderColor: colors.field, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12, fontFamily: fonts.body, fontSize: 18, color: colors.plum, backgroundColor: colors.white }}
            />
            <Body muted style={{ fontSize: 15, lineHeight: 20 }}>{comment.trim().length < 40 ? `${comment.trim().length}/40 characters. ` : ''}Any honest opinion is paid.</Body>
          </View>
        </View>
      </ScrollView>
      <View style={{ padding: 20, paddingTop: 12, paddingBottom: Math.max(insets.bottom, 20), gap: 8 }}>
        {error ? <ErrorText>{error}</ErrorText> : null}
        <Button title="Send comment" busy={busy} onPress={send} />
      </View>
    </View>
  );
}
