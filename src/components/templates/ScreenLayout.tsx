import React, {ReactNode} from 'react';
import {Pressable, RefreshControl, ScrollView, StyleSheet, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {colors, radius, size, space} from '../../theme';
import {Icon, Text} from '../atoms';

export interface Props {title?: string; onBack?: () => void; action?: ReactNode; header?: ReactNode; footer?: ReactNode; children: ReactNode; onRefresh?: () => void}
export const ScreenLayout = ({title, onBack, action, header, footer, children, onRefresh}: Props) => {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.screen, {paddingTop: insets.top}]}>
      {header}
      {title ? (
        <View style={styles.bar}>
          {onBack ? <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} style={styles.back}><Icon name="back" /></Pressable> : null}
          <Text variant="h2" style={styles.grow} numberOfLines={1}>{title}</Text>
          {action}
        </View>
      ) : null}
      <ScrollView contentContainerStyle={[styles.body, {paddingBottom: space.xxxl + (footer ? 0 : insets.bottom)}]} keyboardShouldPersistTaps="handled"
        refreshControl={onRefresh ? <RefreshControl refreshing={false} onRefresh={onRefresh} /> : undefined}>
        {children}
      </ScrollView>
      {footer}
    </View>
  );
};
const styles = StyleSheet.create({
  screen: {flex: 1, backgroundColor: colors.bg},
  bar: {flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, height: size.header, borderBottomWidth: size.border, borderBottomColor: colors.line},
  back: {width: size.iconBox, height: size.iconBox, borderRadius: radius.sm, borderWidth: size.border, borderColor: colors.lineStrong, alignItems: 'center', justifyContent: 'center'},
  grow: {flex: 1},
  body: {padding: space.lg, gap: space.lg, maxWidth: size.maxWidth, width: '100%', alignSelf: 'center'},
});
