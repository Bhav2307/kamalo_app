/** The only place in the app where colour values are written. Copied from the CSS variables of KAMALO 1.3.0. */
export const colors = {
  bg: '#0B1424', surface: '#122037', surfaceRaised: '#182A46', line: '#22355A', lineStrong: '#2E4572',
  text: '#EEF1F7', muted: '#9AA8C2', faint: '#6B7A96', ink: '#0B1424', white: '#FFFFFF',
  copperHi: '#F2B999', copper: '#D48C69', copperLo: '#9C5536',
  good: '#3DD68C', warn: '#F5A524', bad: '#F2685B',
  teal: '#2DD4BF', violet: '#A78BFA', pink: '#F472B6', amber: '#FBBF24', sky: '#60A5FA', lime: '#A3E635', rose: '#FB7185',
  overlay: 'rgba(3,8,18,0.66)', transparent: 'transparent',
} as const;

export const gradients = {
  copper: ['#F2B999', '#D48C69', '#9C5536'], violet: ['#7C3AED', '#C026D3'], teal: ['#0D9488', '#2563EB'],
  sunset: ['#F97316', '#DB2777'], emerald: ['#059669', '#65A30D'], night: ['#1E293B', '#334155'],
  festive: ['#3B0764', '#831843'], sky: ['#0369A1', '#38BDF8'], silver: ['#64748B', '#E2E8F0'],
} as const;

export const brandColors: Record<string, string> = {
  hp: '#1A56B8', amz: '#232F3E', blk: '#2E7D32', flp: '#2874F0', pvr: '#B5121B', swg: '#E2620E', ubr: '#111111',
  ele: '#6D4AFF', jio: '#0A2885', myn: '#C2185B', cro: '#008577', htl: '#7A4B2A', zom: '#CB202D', bb: '#84C225', nyk: '#E80071',
};

export type Tone = 'teal' | 'violet' | 'pink' | 'amber' | 'sky' | 'lime' | 'rose' | 'copper' | 'good' | 'warn' | 'bad' | 'muted';
export type GradientName = keyof typeof gradients;
