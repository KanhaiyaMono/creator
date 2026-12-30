import { useId } from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';
import { fonts } from './theme';

const HEART = 'M100 172 C100 172 22 124 22 74 C22 44 46 26 72 26 C88 26 97 36 100 50 C103 36 112 26 128 26 C154 26 178 44 178 74 C178 124 100 172 100 172 Z';

export default function Heart3D({ size = 180, filled = true }) {
  const id = useId().replace(/:/g, '');
  const fill = `heartFill${id}`;
  const shine = `heartShine${id}`;
  const shade = `heartShade${id}`;

  return (
    <Svg width={size} height={size} viewBox="0 0 200 200">
      <Defs>
        <LinearGradient id={fill} x1="0.22" y1="0.04" x2="0.82" y2="1">
          <Stop offset="0" stopColor={filled ? '#ff6b88' : '#ffe8ee'} />
          <Stop offset="0.38" stopColor={filled ? '#e0245e' : '#f7c3d0'} />
          <Stop offset="1" stopColor={filled ? '#b01448' : '#e39aab'} />
        </LinearGradient>
        <LinearGradient id={shade} x1="0.2" y1="0.15" x2="0.9" y2="1">
          <Stop offset="0" stopColor="#ffffff" stopOpacity="0" />
          <Stop offset="1" stopColor="#7a0d32" stopOpacity={filled ? 0.28 : 0.12} />
        </LinearGradient>
        <RadialGradient id={shine} cx="34%" cy="28%" r="32%">
          <Stop offset="0" stopColor="#ffffff" stopOpacity="0.72" />
          <Stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Ellipse cx="102" cy="184" rx="52" ry="10" fill="#2a1036" opacity="0.14" />
      <Path d={HEART} fill={`url(#${fill})`} />
      <Path d={HEART} fill={`url(#${shade})`} />
      <Ellipse cx="72" cy="66" rx="22" ry="14" fill={`url(#${shine})`} />
      <Ellipse cx="84" cy="56" rx="8" ry="5" fill="#ffffff" opacity="0.55" />
    </Svg>
  );
}

export function FillHeart({ size = 220, percent = 0, caption = 'tap me' }) {
  const id = useId().replace(/:/g, '');
  const clip = `heartClip${id}`;
  const fill = Math.max(0, Math.min(100, percent));
  const top = 172 - (fill / 100) * 146;
  const liquid = `M0 ${top + 5} C 36 ${top - 9}, 68 ${top + 11}, 100 ${top} C 132 ${top - 11}, 164 ${top + 9}, 200 ${top - 3} L 200 200 L 0 200 Z`;
  const wave = `M0 ${top + 5} C 36 ${top - 9}, 68 ${top + 11}, 100 ${top} C 132 ${top - 11}, 164 ${top + 9}, 200 ${top - 3}`;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} viewBox="0 0 200 200">
        <Defs>
          <ClipPath id={clip}>
            <Path d={HEART} />
          </ClipPath>
        </Defs>
        <Path d={HEART} fill="#734c8c" />
        {fill > 0 ? <Path d={liquid} fill="#b02e50" clipPath={`url(#${clip})`} /> : null}
        {fill > 0 ? <Path d={wave} fill="none" stroke="#ce3a60" strokeWidth="7" clipPath={`url(#${clip})`} /> : null}
        <Path d={HEART} fill="none" stroke="#ffffff" strokeWidth="9" />
        <Path d="M58 78 C52 62 62 50 76 52" fill="none" stroke="#d7c4e4" strokeWidth="8" strokeLinecap="round" />
      </Svg>
      <View style={{ position: 'absolute', alignItems: 'center' }}>
        <Text style={{ fontFamily: fonts.title, fontSize: Math.round(size * 0.18), lineHeight: Math.round(size * 0.22), color: '#ffffff' }}>{fill}%</Text>
        <Text style={{ fontFamily: fonts.semi, fontSize: Math.round(size * 0.07), lineHeight: Math.round(size * 0.1), color: '#ffffff' }}>{caption}</Text>
      </View>
    </View>
  );
}

export function GoldPortrait({ size = 168 }) {
  return (
    <View style={{ width: size + 56, height: size + 36, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size + 56} height={size + 36} viewBox="0 0 224 204" style={{ position: 'absolute' }}>
        <Path d="M28 46 C28 38 36 32 44 36 C48 28 60 30 60 40 C60 50 44 62 44 62 C44 62 28 50 28 46Z" fill="#f5bb47" />
        <Path d="M176 28 C176 20 184 14 192 18 C196 10 208 12 208 22 C208 32 192 44 192 44 C192 44 176 32 176 28Z" fill="#ffffff" />
        <Path d="M18 118 C18 112 24 108 30 111 C33 105 42 107 42 114 C42 121 30 130 30 130 C30 130 18 121 18 118Z" fill="#ffffff" />
        <Path d="M186 96 C186 90 192 86 198 89 C201 83 210 85 210 92 C210 99 198 108 198 108 C198 108 186 99 186 96Z" fill="#f5bb47" />
        <Path d="M168 158 C168 152 174 148 180 151 C183 145 192 147 192 154 C192 161 180 170 180 170 C180 170 168 161 168 158Z" fill="#f5bb47" />
        <Circle cx="112" cy="100" r="78" fill="none" stroke="#f5bb47" strokeWidth="10" />
        <Circle cx="112" cy="100" r="66" fill="none" stroke="#ffe08a" strokeWidth="5" />
        <Circle cx="112" cy="100" r="60" fill="#b02e50" />
        <G>
          <Circle cx="128" cy="62" r="16" fill="#1d1224" />
          <Path d="M78 78 C78 52 96 42 112 42 C132 42 146 56 146 78 C146 86 142 92 136 96 L88 96 C82 92 78 86 78 78Z" fill="#1d1224" />
          <Circle cx="112" cy="92" r="28" fill="#c9844a" />
          <Path d="M86 90 C88 70 100 62 112 62 C126 62 138 72 138 90 C132 78 122 74 112 74 C102 74 92 80 86 90Z" fill="#1d1224" />
          <Path d="M100 96 C104 92 108 92 110 96" fill="none" stroke="#1d1224" strokeWidth="2.4" strokeLinecap="round" />
          <Path d="M116 96 C120 92 124 92 128 96" fill="none" stroke="#1d1224" strokeWidth="2.4" strokeLinecap="round" />
          <Path d="M102 108 C108 116 118 116 124 108" fill="none" stroke="#ffffff" strokeWidth="3.2" strokeLinecap="round" />
          <Path d="M84 128 C90 118 102 114 112 114 C124 114 136 118 142 128 L150 160 L74 160 Z" fill="#2a9aa0" />
        </G>
      </Svg>
    </View>
  );
}
