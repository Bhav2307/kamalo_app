import React, {useEffect} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {Notice} from '../../types/models';
import {colors, radius, size, space} from '../../theme';
import {Coin, Text} from '../atoms';

export interface Props {banner: Notice | null; toast: string | null; top: number; onBanner: (n: Notice) => void; onHideBanner: () => void; onHideToast: () => void}
export const Overlays = ({banner, toast, top, onBanner, onHideBanner, onHideToast}: Props) => {
  useEffect(() => {
    if (!banner) {return;}
    const t = setTimeout(onHideBanner, 4200);
    return () => clearTimeout(t);
  }, [banner, onHideBanner]);
  useEffect(() => {
    if (!toast) {return;}
    const t = setTimeout(onHideToast, 2400);
    return () => clearTimeout(t);
  }, [toast, onHideToast]);
  return (
    <>
      {banner ? (
        <Pressable accessibilityRole="alert" onPress={() => onBanner(banner)} style={[styles.banner, {top: top + space.sm}]}>
          <Coin s={size.iconBox} />
          <View style={styles.grow}>
            <Text variant="tiny" color="copperHi">KAMALO · now</Text>
            <Text variant="bodyBold">{banner.title}</Text>
            <Text variant="small" color="muted">{banner.body}</Text>
          </View>
        </Pressable>
      ) : null}
      {toast ? <View style={styles.toast} pointerEvents="none"><Text variant="bodyBold" color="ink">{toast}</Text></View> : null}
    </>
  );
};
const styles = StyleSheet.create({
  banner: {position: 'absolute', left: space.sm, right: space.sm, flexDirection: 'row', gap: space.md, padding: space.md, borderRadius: radius.md, backgroundColor: colors.surfaceRaised, borderWidth: size.border, borderColor: colors.lineStrong},
  grow: {flex: 1},
  toast: {position: 'absolute', bottom: size.tabBar + space.xxxl, alignSelf: 'center', maxWidth: '90%', backgroundColor: colors.text, borderRadius: radius.sm, paddingHorizontal: space.lg, paddingVertical: space.md},
});
