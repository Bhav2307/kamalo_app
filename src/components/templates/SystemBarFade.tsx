import React from 'react';
import {Platform, StyleSheet, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {space} from '../../theme';
import {glassStyles} from '../atoms';

/**
 * Hides content that scrolls behind Android's see-through system buttons. `above` is how far the fade starts over them:
 * keep it within the room below the content, so that the last item is never covered.
 */
export const SystemBarFade = ({above}: {above: number}) => {
  const {bottom} = useSafeAreaInsets();
  if (Platform.OS !== 'android' || !bottom) {return null;}
  return <View testID="system-bar-fade" pointerEvents="none" style={[styles.fade, glassStyles.dockFade, {height: bottom + above}]} />;
};
const styles = StyleSheet.create({
  fade: {position: 'absolute', left: space.none, right: space.none, bottom: space.none},
});
