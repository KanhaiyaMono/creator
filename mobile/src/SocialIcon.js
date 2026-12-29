import { View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

const BACK = {
  Instagram: '#e0245e',
  Facebook: '#1877f2',
  WhatsApp: '#1a7577',
  Snapchat: '#ffb81c',
  YouTube: '#e0245e',
};

export default function SocialIcon({ name, size = 48 }) {
  const radius = Math.round(size * 0.33);
  const icon = Math.round(size * 0.54);
  return (
    <View
      accessibilityLabel={name}
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        backgroundColor: BACK[name] || '#2a1036',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Mark name={name} size={icon} color={name === 'Snapchat' ? '#2a1036' : '#ffffff'} />
    </View>
  );
}

function Mark({ name, size, color }) {
  if (name === 'Instagram') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Rect x={3.5} y={3.5} width={17} height={17} rx={5} stroke={color} strokeWidth={2} />
        <Circle cx={12} cy={12} r={4} stroke={color} strokeWidth={2} />
        <Circle cx={17.2} cy={6.8} r={1.2} fill={color} />
      </Svg>
    );
  }
  if (name === 'Facebook') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path
          fill={color}
          d="M14.2 8.2h2.3V5h-2.3c-2.6 0-4.4 1.8-4.4 4.5V12H7.5v3.2h2.3V21h3.3v-5.8h2.6L16.2 12h-3.1V9.6c0-.8.4-1.4 1.1-1.4z"
        />
      </Svg>
    );
  }
  if (name === 'WhatsApp') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Path
          d="M12 3.6A8.4 8.4 0 0 0 5.2 16.3L4 20.4l4.2-1.1A8.4 8.4 0 1 0 12 3.6z"
          stroke={color}
          strokeWidth={1.8}
          strokeLinejoin="round"
        />
        <Path
          d="M9.1 8.8c.2-.5.4-.5.7-.5h.5c.2 0 .4 0 .5.4l.7 1.7c.1.2 0 .4-.1.6l-.4.5c-.1.1-.1.3 0 .5.4.7 1.1 1.4 1.9 1.8.2.1.4.1.5 0l.6-.4c.2-.1.4-.1.6 0l1.6.8c.3.1.4.3.4.5 0 .8-.5 1.6-1.3 1.8-.6.2-1.4.2-3.3-.7-2.3-1.1-3.8-3.4-3.9-3.6-.1-.2-1-1.4-1-2.6 0-1.2.6-1.8.9-2.1z"
          fill={color}
        />
      </Svg>
    );
  }
  if (name === 'Snapchat') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path
          fill={color}
          d="M12 3.4c2.5 0 4.4 1.9 4.4 4.5v1.3c.5.2 1.1.3 1.6.2.4 0 .6.4.4.7-.5.7-1.3 1.1-1.8 1.4.3 1.3 1.4 2.3 2.8 2.6.4.1.5.6.1.8-1 .5-1.8.6-2.3.6-.2.7-.8 1.8-2.4 1.8-.6 0-1-.2-1.4-.4-.4.2-.8.4-1.4.4-1.6 0-2.2-1.1-2.4-1.8-.5 0-1.3-.1-2.3-.6-.4-.2-.3-.7.1-.8 1.4-.3 2.5-1.3 2.8-2.6-.5-.3-1.3-.7-1.8-1.4-.2-.3 0-.7.4-.7.5.1 1.1 0 1.6-.2V7.9c0-2.6 1.9-4.5 4.4-4.5z"
        />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect x={2.5} y={6} width={19} height={12} rx={3.5} fill={color} />
      <Path d="M10.2 9.2v5.6L15.4 12z" fill="#e0245e" />
    </Svg>
  );
}
