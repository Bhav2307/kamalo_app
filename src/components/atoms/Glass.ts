import {StyleSheet} from 'react-native';
import {colors, glass, size} from '../../theme';

const line = {borderWidth: size.border} as const;
/** The liquid glass look. Components add these to their own size and radius. The values are in theme/colors.ts. */
export const glassStyles = StyleSheet.create({
  page: {backgroundColor: colors.bg},
  lightCopper: {experimental_backgroundImage: glass.lightCopper},
  lightBlue: {experimental_backgroundImage: glass.lightBlue},
  lightRose: {experimental_backgroundImage: glass.lightRose},
  splash: {backgroundColor: colors.bg, experimental_backgroundImage: glass.splash},
  /** Cards, icon tiles, chips, inputs. */
  surface: {...line, experimental_backgroundImage: glass.fill, borderColor: glass.border},
  photo: {backgroundColor: colors.white, experimental_backgroundImage: glass.photo},
  row: {backgroundColor: glass.row, borderColor: glass.border},
  tile: {boxShadow: glass.tileShadow},
  banner: {...line, borderColor: glass.bannerBorder, boxShadow: glass.bannerShadow},
  copper: {...line, experimental_backgroundImage: glass.copper, borderColor: glass.copperBorder, boxShadow: glass.copperShadow},
  ghost: {...line, experimental_backgroundImage: glass.ghost, borderColor: glass.ghostBorder, boxShadow: glass.ghostShadow},
  orb: {experimental_backgroundImage: glass.orb, boxShadow: glass.orbShadow},
  orbGhost: {experimental_backgroundImage: glass.orbGhost, boxShadow: glass.orbGhostShadow},
  orbCopper: {experimental_backgroundImage: glass.orbCopper, boxShadow: glass.orbShadow},
  lens: {...line, experimental_backgroundImage: glass.lens, borderColor: glass.copperBorder, boxShadow: glass.lensShadow},
  track: {backgroundColor: glass.track, boxShadow: glass.trackShadow},
  bar: {experimental_backgroundImage: glass.bar},
  shine: {experimental_backgroundImage: glass.shine},
  goldTint: {...line, experimental_backgroundImage: glass.goldTint, borderColor: glass.ring},
  silverTint: {...line, experimental_backgroundImage: glass.silverTint, borderColor: glass.border},
  mark: {experimental_backgroundImage: glass.mark},
  dock: {...line, backgroundColor: glass.dockBase, experimental_backgroundImage: glass.dock, borderColor: glass.dockBorder, boxShadow: glass.dockShadow},
  dockFade: {experimental_backgroundImage: glass.dockFade},
  dockOn: {experimental_backgroundImage: glass.dockOn, boxShadow: glass.dockOnShadow},
  scan: {borderWidth: 3, experimental_backgroundImage: glass.scan, borderColor: glass.scanRim, boxShadow: glass.scanShadow, outlineWidth: size.border, outlineColor: glass.scanLine},
  pulse: {backgroundColor: glass.pulse},
  ring: {...line, borderColor: glass.ring},
  disc: {...line, experimental_backgroundImage: glass.disc, borderColor: glass.ghostBorder, boxShadow: glass.discShadow},
  /** A solid base for glass that covers other content: sheets and notices. */
  solid: {backgroundColor: colors.bg},
});
