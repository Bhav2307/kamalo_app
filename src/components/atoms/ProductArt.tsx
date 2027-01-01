import React, {memo, ReactNode} from 'react';
import Svg, {Circle, Ellipse, G, Path, Rect} from 'react-native-svg';
import {artColors as c} from '../../theme';

const box = (x: number, y: number, width: number, height: number, rx: number, fill: string, opacity = 1) => <Rect x={x} y={y} width={width} height={height} rx={rx} fill={fill} opacity={opacity} />;
const line = (d: string, stroke: string, strokeWidth = 2) => <Path d={d} stroke={stroke} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" fill="none" />;
const flame = (x: number, y: number) => <><Path d={`M${x} ${y - 15}C${x + 9} ${y - 5} ${x + 5} ${y} ${x} ${y}C${x - 5} ${y} ${x - 9} ${y - 5} ${x} ${y - 15}Z`} fill={c.orange} /><Path d={`M${x} ${y - 8}C${x + 4} ${y - 3} ${x + 2} ${y} ${x} ${y}C${x - 2} ${y} ${x - 4} ${y - 3} ${x} ${y - 8}Z`} fill={c.cream} /></>;
const sack = (label: string, grain: string) => (
  <>
    <Path d="M36 34Q60 28 84 34L92 96Q92 104 84 104H36Q28 104 28 96Z" fill={c.cream} />
    <Path d="M78 33L84 34L92 96Q92 104 84 104H74Q84 70 78 33Z" fill={c.creamLo} />
    <Path d="M36 34L32 20Q46 26 60 20Q74 26 88 20L84 34Q60 40 36 34Z" fill={c.creamLo} />
    {line('M36 34Q60 40 84 34', c.wood, 3)}
    {box(40, 52, 40, 36, 8, label)}
    {[[52, 64], [60, 61], [68, 64], [56, 71], [64, 71], [52, 78], [60, 79], [68, 78]].map(([x, y]) => <Ellipse key={`${x}-${y}`} cx={x} cy={y} rx={4} ry={2.4} fill={grain} transform={`rotate(-28 ${x} ${y})`} />)}
  </>
);

/** Drawings for the server's `art` names, on a field of 120 by 120. */
const ART: Record<string, ReactNode> = {
  earbuds: (
    <>
      {box(30, 24, 60, 40, 17, c.darkHi)}{box(35, 30, 50, 30, 12, c.dark)}
      {[46, 74].map(x => <G key={x}>{box(x - 3, 42, 6, 22, 3, c.steelHi)}<Circle cx={x} cy={42} r={9} fill={c.white} /><Circle cx={x + (x < 60 ? 3 : -3)} cy={42} r={3.5} fill={c.steelLo} /></G>)}
      {box(28, 58, 64, 44, 19, c.dark)}{box(34, 62, 52, 4, 2, c.darkHi)}<Circle cx={60} cy={80} r={2.5} fill={c.leaf} />
    </>
  ),
  rice: sack(c.leaf, c.white),
  dal: sack(c.maroon, c.orange),
  kurta: (
    <>
      <Path d="M46 20L30 28L16 62L29 68L37 50L32 104H88L83 50L91 68L104 62L90 28L74 20Q60 34 46 20Z" fill={c.red} />
      <Path d="M83 50L88 104H74L76 30L90 28L104 62L91 68Z" fill={c.maroon} opacity={0.35} />
      {line('M46 20Q60 34 74 20M60 28V58', c.gold, 3)}{line('M33 97H87M18 58L31 64M102 58L89 64', c.gold)}
      {[36, 44, 52].map(y => <Circle key={y} cx={60} cy={y} r={1.8} fill={c.cream} />)}
    </>
  ),
  jacket: (
    <>
      <Path d="M44 20L28 28L15 76L29 80L37 54V98H83V54L91 80L105 76L92 28L76 20L60 32Z" fill={c.denim} />
      <Path d="M44 20L60 34L50 44L38 24ZM76 20L60 34L70 44L82 24Z" fill={c.denimHi} />
      {box(42, 50, 13, 15, 2, c.denimLo)}{box(65, 50, 13, 15, 2, c.denimLo)}{box(37, 90, 46, 9, 2, c.denimLo)}
      {line('M60 36V90', c.denimLo)}{line('M37 46H56M64 46H83M17 70L30 74M103 70L90 74', c.gold, 1.2)}
      {[46, 58, 70, 82].map(y => <Circle key={y} cx={63} cy={y} r={1.8} fill={c.gold} />)}
    </>
  ),
  bottle: (
    <>
      {box(49, 28, 22, 14, 2, c.steelLo)}{box(46, 12, 28, 18, 5, c.dark)}{box(50, 15, 4, 12, 2, c.darkHi)}
      {box(42, 36, 36, 68, 11, c.steel)}{box(48, 42, 6, 56, 3, c.white, 0.8)}{box(69, 42, 5, 56, 2.5, c.steelLo, 0.7)}{box(42, 60, 36, 18, 0, c.sky)}{box(48, 60, 6, 18, 0, c.white, 0.35)}
    </>
  ),
  stand: (
    <>
      <Path d="M52 70H68L74 100H46Z" fill={c.steelLo} />{box(28, 97, 64, 7, 3.5, c.steel)}
      {box(37, 14, 46, 78, 8, c.dark)}{box(41, 19, 38, 68, 5, c.sky)}<Path d="M41 62Q54 48 79 66V82Q79 87 74 87H46Q41 87 41 82Z" fill={c.lilac} />
      <Circle cx={68} cy={36} r={6} fill={c.cream} />{box(54, 21, 12, 3, 1.5, c.dark)}{box(33, 86, 54, 8, 4, c.steel)}
    </>
  ),
  gift: (
    <>
      {box(28, 52, 64, 52, 5, c.red)}{box(76, 52, 16, 52, 5, c.maroon, 0.35)}{box(53, 52, 14, 52, 0, c.gold)}
      {box(22, 40, 76, 17, 5, c.red)}{box(22, 53, 76, 4, 2, c.maroon, 0.4)}{box(53, 40, 14, 17, 0, c.gold)}
      <Path d="M60 40C46 8 22 20 34 34Q42 41 60 40ZM60 40C74 8 98 20 86 34Q78 41 60 40Z" fill={c.gold} />
      <Path d="M58 38C48 20 34 24 40 32Q46 37 58 38ZM62 38C72 20 86 24 80 32Q74 37 62 38Z" fill={c.creamLo} /><Circle cx={60} cy={39} r={6} fill={c.gold} />
    </>
  ),
  watch: (
    <>
      <Path d="M46 36L49 10H71L74 36ZM46 84L49 110H71L74 84Z" fill={c.darkHi} />{box(84, 50, 5, 14, 2, c.steelLo)}
      {box(34, 30, 52, 60, 16, c.steel)}{box(38, 34, 44, 52, 13, c.dark)}
      <Circle cx={60} cy={60} r={15} stroke={c.darkHi} strokeWidth={5} fill="none" />{line('M60 45A15 15 0 1 1 46 65', c.leaf, 5)}{line('M60 52V60L66 63', c.white, 2.5)}
    </>
  ),
  candles: (
    <>
      {box(64, 44, 34, 60, 7, c.lilac)}{box(64, 44, 34, 9, 4, c.lilacLo)}{box(70, 66, 22, 20, 3, c.cream)}{line('M81 44V38M75 74H87M77 79H85', c.dark, 1.6)}{flame(81, 38)}
      {box(22, 62, 36, 42, 7, c.cream)}{box(22, 62, 36, 8, 4, c.creamLo)}{box(28, 78, 24, 16, 3, c.white)}{line('M40 62V56M33 84H47M36 89H44', c.dark, 1.6)}{flame(40, 56)}
    </>
  ),
  pan: (
    <>
      {line('M74 76L102 104', c.wood, 11)}{line('M78 78L100 100', c.orange, 2)}{line('M70 72L79 81', c.steelLo, 8)}
      <Circle cx={50} cy={52} r={37} fill={c.steelLo} /><Circle cx={50} cy={52} r={34} fill={c.dark} /><Circle cx={50} cy={52} r={27} fill={c.darkHi} />{line('M30 46A21 21 0 0 1 46 31', c.steelLo, 3)}
    </>
  ),
  bedsheet: (
    <>
      {box(20, 86, 80, 18, 8, c.sky)}{box(20, 70, 80, 18, 8, c.lilac)}{box(20, 54, 80, 18, 8, c.steelHi)}
      {line('M28 95H92M28 79H92M28 63H92', c.white, 1.6)}{line('M28 63H92', c.steel, 1.6)}
      <Path d="M30 26Q60 32 90 26Q96 40 90 54Q60 49 30 54Q24 40 30 26Z" fill={c.white} stroke={c.steel} strokeWidth={1.5} />{line('M40 36Q46 40 44 46M80 36Q74 40 76 46', c.steel, 1.5)}
    </>
  ),
};
/** Drawings for the `art` names of banners. */
const BANNER_ART: Record<string, ReactNode> = {
  fuel: (
    <>
      {box(24, 18, 48, 86, 7, c.red)}{box(60, 18, 12, 86, 6, c.maroon, 0.35)}{box(18, 97, 60, 8, 4, c.dark)}{box(32, 27, 32, 23, 4, c.dark)}{line('M38 35H56M38 42H49', c.cream, 2.5)}
      <Path d="M48 60C56 70 58 74 58 79A10 10 0 0 1 38 79C38 74 40 70 48 60Z" fill={c.cream} />
      {line('M72 62H80Q86 62 86 68V82Q86 90 92 90Q99 90 99 82V46L87 32', c.dark, 5)}{box(92, 42, 13, 17, 4, c.steel)}
    </>
  ),
  festive: (
    <>
      {[0, 45, 90, 135, 180, 225, 270, 315].map(a => <G key={a} transform={`rotate(${a} 60 32)`}>{line('M60 8V2', c.gold, 3)}</G>)}
      <Circle cx={60} cy={34} r={22} fill={c.gold} opacity={0.3} /><Path d="M60 12C74 28 72 40 60 50C48 40 46 28 60 12Z" fill={c.orange} /><Path d="M60 28C67 37 66 44 60 50C54 44 53 37 60 28Z" fill={c.cream} />
      <Path d="M14 56Q60 72 106 56Q100 100 60 100Q20 100 14 56Z" fill={c.red} /><Path d="M14 56Q60 72 106 56Q104 63 100 66Q60 80 20 66Q16 63 14 56Z" fill={c.gold} />
      {[36, 52, 68, 84].map(x => <Circle key={x} cx={x} cy={84 - Math.abs(60 - x) / 6} r={4} fill={c.cream} />)}
    </>
  ),
  grocery: (
    <>
      {box(70, 14, 12, 44, 5, c.leaf)}{box(72, 8, 8, 10, 2, c.dark)}<Ellipse cx={42} cy={34} rx={9} ry={22} fill={c.creamLo} transform="rotate(-14 42 34)" />{line('M36 26L43 23M38 36L46 33', c.wood, 2.5)}
      <Circle cx={60} cy={46} r={14} fill={c.red} />{line('M60 33Q61 27 66 25', c.leaf, 3)}
      <Path d="M22 48H98L91 100Q90 105 85 105H35Q30 105 29 100Z" fill={c.cream} /><Path d="M84 48H98L91 100Q90 105 85 105H76Z" fill={c.creamLo} />{line('M44 60Q46 80 60 80Q74 80 76 60', c.wood, 4)}
    </>
  ),
  travel: (
    <>
      {line('M46 38V26Q46 21 51 21H69Q74 21 74 26V38', c.dark, 5)}{box(20, 36, 80, 62, 10, c.orange)}{box(84, 36, 16, 62, 8, c.maroon, 0.25)}{box(34, 36, 7, 62, 0, c.creamLo)}{box(79, 36, 7, 62, 0, c.creamLo)}
      {box(30, 97, 12, 8, 3, c.dark)}{box(78, 97, 12, 8, 3, c.dark)}<Circle cx={60} cy={67} r={15} fill={c.cream} /><Path d="M49 69L71 58L64 77L60 69Z" fill={c.sky} />
    </>
  ),
  bills: (
    <>
      <Path d="M28 14L36 20L44 14L52 20L60 14L68 20L76 14L84 20V104L76 98L68 104L60 98L52 104L44 98L36 104L28 98Z" fill={c.white} />
      {line('M38 36H72M38 48H62', c.steel, 4)}{line('M38 82H54', c.steelLo, 5)}<Circle cx={80} cy={70} r={23} fill={c.gold} /><Path d="M84 53L69 74H79L76 88L92 66H82Z" fill={c.white} />
    </>
  ),
  silver: (
    <>
      <Circle cx={60} cy={58} r={45} fill={c.steelLo} /><Circle cx={60} cy={55} r={45} fill={c.steelHi} /><Circle cx={60} cy={55} r={36} fill={c.steel} /><Circle cx={60} cy={55} r={36} stroke={c.white} strokeWidth={2} fill="none" />
      {line('M50 37V73M70 37L51 55L70 73', c.white, 8)}{line('M28 42A35 35 0 0 1 46 24', c.white, 4)}
    </>
  ),
};
export const hasBannerArt = (art?: string): boolean => !!art && Object.hasOwn(BANNER_ART, art);
/** For a name this app does not know. */
const PARCEL = (
  <>
    <Path d="M60 20L98 38V82L60 102L22 82V38Z" fill={c.creamLo} /><Path d="M60 58L98 38V82L60 102Z" fill={c.wood} opacity={0.55} /><Path d="M60 20L98 38L60 58L22 38Z" fill={c.cream} />
    <Path d="M41 29L79 48V62L70 66V52L32 34Z" fill={c.gold} />
  </>
);

/** Stands in for a product that has no photo. */
export const ProductArt = memo(({art, s}: {art?: string; s: number}) => (
  <Svg width={s} height={s} viewBox="0 0 120 120"><Ellipse cx={60} cy={106} rx={40} ry={5} fill={c.shadow} />{(art && Object.hasOwn(ART, art) && ART[art]) || PARCEL}</Svg>
));
export const BannerArt = memo(({art, s}: {art: string; s: number}) => (
  <Svg width={s} height={s} viewBox="0 0 120 120"><Ellipse cx={60} cy={107} rx={42} ry={5} fill={c.shadow} />{BANNER_ART[art]}</Svg>
));
