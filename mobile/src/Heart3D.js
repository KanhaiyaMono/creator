import { useId } from 'react';
import Svg, { Defs, Ellipse, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';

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
