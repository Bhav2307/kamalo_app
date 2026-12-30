import React, {ReactNode} from 'react';
import {KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {glassStyles} from '../atoms';
import {colors, layout, radius, size, space} from '../../theme';
import {SystemBarFade} from './SystemBarFade';

export const SheetLayout = ({children, onClose}: {children: ReactNode; onClose: () => void}) => {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior="padding" style={styles.overlay}>
      <Pressable accessibilityLabel="Close" style={styles.fill} onPress={onClose} />
      <View style={[styles.sheet, glassStyles.surface, glassStyles.solid, {maxHeight: `${layout.sheetMaxRatio * 100}%`}]}>
        <View style={styles.handle} />
        <ScrollView contentContainerStyle={[styles.body, {paddingBottom: space.xl + insets.bottom}]} keyboardShouldPersistTaps="handled">{children}</ScrollView>
        <SystemBarFade above={space.xl} />
      </View>
    </KeyboardAvoidingView>
  );
};
const styles = StyleSheet.create({
  overlay: {flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end'},
  fill: {flex: 1},
  sheet: {borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl},
  handle: {alignSelf: 'center', width: size.iconBox, height: space.xs, borderRadius: radius.pill, backgroundColor: colors.lineStrong, marginTop: space.sm},
  body: {padding: space.xl, gap: space.md},
});
