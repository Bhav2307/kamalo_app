/** Spacing, type sizes and component sizes in dp, converted 1:1 from the CSS pixels of the original (base width 360). */
export const space = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 } as const;
export const font = { tiny: 11, small: 12.5, body: 14, bodyLg: 15, title: 17, h3: 19, h2: 22, big: 30 } as const;
export const lineHeight = { tiny: 15, small: 18, body: 21, bodyLg: 22, title: 24, h3: 27, h2: 30, big: 40 } as const;
export const radius = { sm: 12, md: 16, lg: 20, xl: 22, pill: 999 } as const;
export const size = {
  icon: 20, iconSm: 16, iconLg: 26, iconBox: 40, button: 50, buttonSm: 36, input: 50, chip: 34, header: 56,
  tabBar: 66, scanButton: 62, avatar: 56, coin: 26, coinLg: 52, coinXl: 96, switchW: 44, switchH: 26, knob: 20,
  progress: 8, dot: 8, hero: 192, maxWidth: 440, pinKey: 56, otpBox: 46, productCard: 156, offerCard: 220,
  qrFrame: 230, border: 1, scratch: 90,
} as const;
export const screenPadding = space.lg;
export const layout = { designWidth: 360, sheetMaxRatio: 0.88 } as const;
