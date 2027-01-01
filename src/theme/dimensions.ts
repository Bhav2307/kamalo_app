/** Spacing, type sizes and component sizes in dp, converted 1:1 from the CSS pixels of the original (base width 360). */
export const space = { none: 0, xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 } as const;
export const font = { dock: 10.5, tiny: 11, small: 12.5, body: 14, bodyLg: 15, title: 17, stat: 20, h3: 18, h2: 24, big: 36, hero: 46 } as const;
export const lineHeight = { dock: 14, tiny: 15, small: 18, body: 21, bodyLg: 22, title: 24, stat: 27, h3: 24, h2: 30, big: 42, hero: 54 } as const;
export const radius = { xs: 9, sm: 12, md: 18, lg: 20, xl: 26, pill: 999 } as const;
export const size = {
  icon: 20, iconSm: 16, iconLg: 26, iconBox: 40, button: 56, orb: 42, buttonSm: 36, input: 50, chip: 38, header: 74, back: 46, tile: 50, dotLine: 34, spotW: 113, spotH: 78,
  tabBar: 76, tabItem: 60, scanButton: 62, avatar: 56, coin: 26, coinLg: 52, coinXl: 96, switchW: 44, switchH: 26, knob: 20,
  progress: 7, dot: 8, hero: 176, disc: 190, discCoin: 132, rings: 360, loadBar: 120, maxWidth: 440, pinKey: 56, otpBox: 46, productCard: 170, offerCard: 226,
  qrFrame: 230, border: 1, scratch: 104, scratchCard: 180, launchPhoto: 160, bannerArt: 124, launchHero: 240, productPhoto: 140, productHero: 200, wheel: 280, light: 460,
} as const;
export const screenPadding = space.lg;
export const layout = { designWidth: 360, sheetMaxRatio: 0.88 } as const;
