import React from 'react';
import Svg, {Circle, Path, Rect} from 'react-native-svg';
import {colors, size, Tone} from '../../theme';

const paths = {
  home: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10', shop: 'M5 8h14l-1 12H6L5 8zm4 0V6a3 3 0 016 0v2', scan: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M4 12h16',
  auto: 'M4 12a8 8 0 0114-5l2 2M20 4v5h-5M20 12a8 8 0 01-14 5l-2-2M4 20v-5h5', target: 'M12 3a9 9 0 100 18 9 9 0 000-18zm0 4a5 5 0 100 10 5 5 0 000-10zm0 4a1 1 0 100 2 1 1 0 000-2z',
  search: 'M11 4a7 7 0 100 14 7 7 0 000-14zm5 12l5 5', bell: 'M6 16V10a6 6 0 0112 0v6l2 2H4l2-2zm4 5h4', user: 'M12 4a4 4 0 100 8 4 4 0 000-8zM4 21a8 8 0 0116 0',
  back: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', close: 'M6 6l12 12M18 6L6 18', check: 'M5 13l4 4L19 7', plus: 'M12 5v14M5 12h14',
  star: 'M12 3l3 6 6 1-4.500 4 1 6-5.500-3-5.500 3 1-6L3 10l6-1 3-6z', gift: 'M4 11h16v10H4zM3 7h18v4H3zM12 7v14M12 7S9 2 7 4s2 3 5 3zm0 0s3-5 5-3-2 3-5 3z',
  card: 'M3 6h18v12H3zM3 10h18', wallet: 'M4 7h15a1 1 0 011 1v11H4a1 1 0 01-1-1V6a2 2 0 012-2h11v3M16 13h4', receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2V3zM9 8h6M9 12h6',
  shield: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6l8-3z', phone: 'M7 3h10v18H7zM11 18h2', users: 'M9 5a3.500 3.500 0 100 7 3.500 3.500 0 000-7zM2 20a7 7 0 0114 0M16 5a3.500 3.500 0 010 7M18 14a7 7 0 014 6',
  clock: 'M12 3a9 9 0 100 18 9 9 0 000-18zm0 4v5l3 2', chat: 'M4 5h16v11H9l-5 4V5z', box: 'M12 3l8 4v10l-8 4-8-4V7l8-4zm-8 4l8 4 8-4M12 11v10',
  globe: 'M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18', trash: 'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14',
  money: 'M3 7h18v10H3zM12 9.500a2.500 2.500 0 100 5 2.500 2.500 0 000-5z', bolt: 'M13 2L4 14h7l-1 8 9-12h-7l1-8z', drop: 'M12 3s7 7 7 12a7 7 0 01-14 0c0-5 7-12 7-12z',
  wifi: 'M2 9a15 15 0 0120 0M5 13a10 10 0 0114 0M9 17a4 4 0 016 0M12 20h.01', send: 'M21 3L10 14M21 3l-7 18-4-7-7-4 18-7z', store: 'M4 10v10h16V10M3 10l2-6h14l2 6H3zm7 10v-6h4v6',
  arrow: 'M5 12h14M13 6l6 6-6 6', percent: 'M5 19L19 5M7 4.500a2.500 2.500 0 100 5 2.500 2.500 0 000-5zM17 14.500a2.500 2.500 0 100 5 2.500 2.500 0 000-5z',
  plane: 'M12 2c1 0 2 2 2 4v4l8 5v2l-8-2v4l3 2v1l-5-1-5 1v-1l3-2v-4l-8 2v-2l8-5V6c0-2 1-4 2-4z',
  bus: 'M5 4h14v13H5zM5 11h14M12 4v7M7 17v3M17 17v3M8 14h.01M16 14h.01', bed: 'M3 5v15M3 16h18v4M21 16v-3a3 3 0 00-3-3h-8v6M6.500 9a1.500 1.500 0 100 3 1.500 1.500 0 000-3z',
  calendar: 'M4 6h16v15H4zM4 11h16M8 3v5M16 3v5', snow: 'M12 3v18M4 7.500l16 9M20 7.500l-16 9',
} as const;
export type IconName = keyof typeof paths;
export interface IconProps {name: IconName; color?: Tone | 'text' | 'faint' | 'ink' | 'white' | 'copperHi' | 'cream' | 'copperDot'; size?: number}

export const Icon = ({name, color = 'text', size: s = size.icon}: IconProps) => (
  <Svg width={s} height={s} viewBox="0 0 24 24" fill="none">
    <Path d={paths[name]} stroke={colors[color]} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);
export const QrArt = ({s = size.qrFrame / 2}: {s?: number}) => (
  <Svg width={s} height={s} viewBox="0 0 24 24">
    <Path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3z" stroke={colors.ink} strokeWidth={1.8} fill="none" />
    <Rect x={5.5} y={5.5} width={2} height={2} fill={colors.ink} /><Rect x={16.5} y={5.5} width={2} height={2} fill={colors.ink} />
    <Rect x={5.5} y={16.5} width={2} height={2} fill={colors.ink} /><Circle cx={15.5} cy={15.5} r={1.4} fill={colors.ink} /><Circle cx={19.5} cy={19.5} r={1.4} fill={colors.ink} />
  </Svg>
);
