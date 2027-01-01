/** The only place in the app where colour values are written. Copied from the dark theme of the KAMALO gold design.
 * The brand metal is gold. Its tokens keep their first name, `copper`. */
export const colors = {
  bg: '#0A1020', surface: '#111C35', surfaceRaised: '#17274A', line: '#1F2F55', lineStrong: 'rgba(255,255,255,0.16)', dotOff: '#2C3C62',
  text: '#FFFFFF', soft: '#CDD7EA', muted: '#9AA8C2', faint: '#6F7F9F', ink: '#2A1E09', white: '#FFFFFF', /** The dark squares of a QR code. */ qr: '#000000', cream: '#FDEBC4',
  copperHi: '#EDCC8D', copper: '#E9B452', copperLo: '#78633C', copperDot: '#EDCC8D',
  good: '#2FD38B', warn: '#F5A623', bad: '#FF5A4F',
  teal: '#3ED4E0', violet: '#A98BFF', pink: '#FF7EB3', amber: '#F5C04A', sky: '#5AA8FF', lime: '#2FD38B', rose: '#FF6B8B',
  overlay: 'rgba(2,6,20,0.66)', tag: 'rgba(255,255,255,0.19)', transparent: 'transparent',
} as const;

export const gradients = {
  copper: ['#F3D690', '#DDAD57', '#CD9734'], violet: ['#7A2BE0', '#D11FD0'], teal: ['#0D7F87', '#1EA36A'],
  sunset: ['#F97316', '#DB2777'], emerald: ['#059669', '#65A30D'], night: ['#1E293B', '#334155'],
  festive: ['#3B0764', '#831843'], sky: ['#1769D1', '#23B6C9'], silver: ['#64748B', '#E2E8F0'],
} as const;

export const brandColors: Record<string, string> = {
  hp: '#1A56C4', amz: '#232F3E', blk: '#0C831F', flp: '#2874F0', pvr: '#D11A2A', swg: '#FC6A19', ubr: '#0B0B0B',
  ele: '#6D3BF0', jio: '#0B2A8F', myn: '#E11D63', cro: '#0F9D8A', htl: '#876822', zom: '#CB202D', bb: '#84C225', nyk: '#E80071',
};

/** The drawings of products without a photo (components/atoms/ProductArt.tsx). */
export const artColors = {
  white: '#FFFFFF', shadow: 'rgba(17,28,53,0.12)', dark: '#1F2937', darkHi: '#3B475A', steel: '#B8C4D6', steelHi: '#E3EAF4', steelLo: '#8593AA',
  cream: '#FFF1D6', creamLo: '#EBCF9C', wood: '#A8703F', gold: '#E9B452', orange: '#F08A4B', red: '#D9485F', maroon: '#8E2A3F', leaf: '#2FA36B',
  denim: '#3F659F', denimHi: '#7596C9', denimLo: '#2B4777', sky: '#6DB4F7', lilac: '#B9A6F2', lilacLo: '#937DDB',
} as const;

export type Tone = 'teal' | 'violet' | 'pink' | 'amber' | 'sky' | 'lime' | 'rose' | 'copper' | 'good' | 'warn' | 'bad' | 'muted';
export type GradientName = keyof typeof gradients;

/**
 * Liquid glass: gradients and shadows for `glassStyles` (components/atoms/Glass.ts).
 * There is no live blur. The glass sits on soft lights, where a blur would look the same and cost frames.
 */
export const glass = {
  /** The lights that drift behind every screen (components/atoms/Lights.tsx). They fade out before the edge of their box. */
  lightCopper: 'radial-gradient(circle 230px at 50% 50%, rgba(187,151,86,0.50), rgba(174,140,80,0.30) 35%, rgba(166,134,77,0.09) 70%, rgba(166,134,77,0))',
  lightBlue: 'radial-gradient(circle 230px at 50% 50%, rgba(38,82,176,0.62), rgba(32,68,146,0.38) 35%, rgba(28,58,122,0.11) 70%, rgba(28,58,122,0))',
  lightRose: 'radial-gradient(circle 230px at 50% 50%, rgba(166,134,77,0.30), rgba(166,134,77,0.17) 35%, rgba(166,134,77,0.05) 70%, rgba(166,134,77,0))',
  splash: 'radial-gradient(ellipse 360px 340px at 50% 40%, rgba(181,148,85,0.30), transparent 70%), radial-gradient(ellipse 300px 260px at 50% 100%, rgba(60,90,170,0.18), transparent 70%)',
  /**
   * The first layer is the lit top edge. It is a gradient and not a shadow, because this look is on every card, chip and
   * icon: the four shadows of the design on each of them made scrolling stutter.
   */
  fill: 'linear-gradient(180deg, rgba(255,255,255,0.30), rgba(255,255,255,0) 2.5px), linear-gradient(135deg, rgba(255,255,255,0.12), rgba(255,255,255,0.03))',
  /** Behind the photo of a product. */
  photo: 'linear-gradient(180deg, #FFFFFF 55%, #E9EEF7)',
  border: 'rgba(255,255,255,0.18)',
  /** One row of a card that is drawn row by row. A flat tone, so that no seams show between the rows. */
  row: 'rgba(255,255,255,0.075)',
  tileShadow: 'inset 0 1px 0 rgba(255,255,255,0.35), 0 4px 10px rgba(2,6,20,0.40)',
  /** Coloured banners. */
  bannerBorder: 'rgba(255,255,255,0.18)',
  bannerShadow: 'inset 0 1.5px 0 rgba(255,255,255,0.35), 0 14px 30px rgba(2,6,20,0.45)',
  copper: 'linear-gradient(180deg, rgba(255,255,255,0.50) 0%, rgba(255,255,255,0.12) 46%, rgba(255,255,255,0) 52%), linear-gradient(100deg, #F3D690, #DDAD57 55%, #CD9734)',
  copperBorder: 'rgba(254,244,221,0.75)',
  copperShadow: 'inset 0 1.5px 0 rgba(255,255,255,0.90), inset 0 -7px 14px rgba(147,106,33,0.28), 0 10px 24px rgba(193,152,77,0.38), 0 2px 0 rgba(0,0,0,0.25)',
  ghost: 'linear-gradient(180deg, rgba(255,255,255,0.20), rgba(255,255,255,0.04) 50%, rgba(255,255,255,0.02))',
  ghostBorder: 'rgba(255,255,255,0.28)',
  ghostShadow: 'inset 0 1.5px 0 rgba(255,255,255,0.55), inset 0 -6px 12px rgba(255,255,255,0.04), 0 8px 20px rgba(2,6,20,0.40)',
  /** The round arrow of a large button. */
  orb: 'linear-gradient(180deg, rgba(255,255,255,0.85), rgba(255,255,255,0.35))',
  orbShadow: 'inset 0 1.5px 0 rgba(255,255,255,1), 0 4px 10px rgba(118,83,23,0.35)',
  orbGhost: 'linear-gradient(180deg, rgba(255,255,255,0.28), rgba(255,255,255,0.06))',
  orbGhostShadow: 'inset 0 1.5px 0 rgba(255,255,255,0.60), 0 4px 10px rgba(2,6,20,0.35)',
  orbCopper: 'linear-gradient(135deg, #F3D690, #CD9734)',
  /** The picked chip or segment. */
  lens: 'linear-gradient(180deg, rgba(255,255,255,0.50), rgba(255,255,255,0) 52%), linear-gradient(100deg, #F3D690, #DDAD57)',
  lensShadow: 'inset 0 1.5px 0 rgba(255,255,255,0.90), 0 6px 16px rgba(193,152,77,0.35)',
  track: 'rgba(255,255,255,0.09)',
  trackShadow: 'inset 0 1px 2px rgba(0,0,0,0.40)',
  bar: 'linear-gradient(90deg, #EDCC8D, #C2A164)',
  /** The band of light that crosses a card (`Shine`). */
  shine: 'linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.16) 50%, rgba(255,255,255,0))',
  /** Cards that stand for gold and for silver. */
  goldTint: 'linear-gradient(180deg, rgba(255,255,255,0.30), rgba(255,255,255,0) 2.5px), linear-gradient(135deg, rgba(243,214,144,0.30), rgba(205,151,52,0.07))',
  silverTint: 'linear-gradient(180deg, rgba(255,255,255,0.30), rgba(255,255,255,0) 2.5px), linear-gradient(135deg, rgba(226,232,240,0.26), rgba(100,116,139,0.08))',
  mark: 'linear-gradient(90deg, #F3D690, #CD9734)',
  dock: 'linear-gradient(180deg, rgba(255,255,255,0.14), rgba(255,255,255,0.04))',
  /** Nearly solid, so that content scrolling below the dock does not show through its labels. */
  dockBase: 'rgba(10,16,32,0.985)',
  /** Fades the page out around the dock and behind the system buttons. */
  dockFade: 'linear-gradient(180deg, rgba(10,16,32,0), rgba(10,16,32,0.92) 55%, #0A1020)',
  dockBorder: 'rgba(255,255,255,0.22)',
  dockShadow: 'inset 0 1.5px 0 rgba(255,255,255,0.40), 0 18px 36px rgba(2,6,20,0.55)',
  dockOn: 'linear-gradient(180deg, rgba(255,255,255,0.20), rgba(255,255,255,0.06))',
  dockOnShadow: 'inset 0 1px 0 rgba(255,255,255,0.50), 0 6px 14px rgba(2,6,20,0.35)',
  scan: 'linear-gradient(180deg, rgba(255,255,255,0.55), rgba(255,255,255,0) 50%), linear-gradient(135deg, #F3D690, #CD9734)',
  scanShadow: 'inset 0 2px 0 rgba(255,255,255,0.70), 0 12px 26px rgba(193,152,77,0.50)',
  scanRim: 'rgba(10,16,32,0.90)',
  scanLine: 'rgba(254,244,221,0.60)',
  pulse: 'rgba(242,213,152,0.50)',
  ring: 'rgba(242,213,152,0.22)',
  disc: 'linear-gradient(145deg, rgba(255,255,255,0.18), rgba(255,255,255,0.04) 55%, rgba(255,255,255,0.08))',
  discShadow: 'inset 0 2px 0 rgba(255,255,255,0.50), inset 0 -14px 28px rgba(181,148,85,0.18), 0 24px 50px rgba(2,6,20,0.55), 0 0 60px rgba(242,213,152,0.18)',
} as const;
