import React, {ReactNode} from 'react';
import {Pressable, RefreshControl, ScrollView, StyleSheet, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {colors, radius, size, space} from '../../theme';
import {glassStyles, Icon, Lights, Text} from '../atoms';

export interface Props {title?: string; onBack?: () => void; action?: ReactNode; header?: ReactNode; footer?: ReactNode; children: ReactNode; onRefresh?: () => void; /** Extra room below the content, for the floating dock. */ bottomSpace?: number}
export const ScreenLayout = ({title, onBack, action, header, footer, children, onRefresh, bottomSpace = 0}: Props) => {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.screen, glassStyles.page, {paddingTop: insets.top}]}>
      <Lights />
      {header}
      {title ? (
        <View style={styles.bar}>
          {onBack ? <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} style={[styles.back, glassStyles.surface]}><Icon name="back" /></Pressable> : null}
          <Text variant="h2" style={styles.grow} numberOfLines={1}>{title}</Text>
          {action}
        </View>
      ) : null}
      <ScrollView contentContainerStyle={[styles.body, {paddingBottom: space.xxxl + bottomSpace + (footer ? 0 : insets.bottom)}]} keyboardShouldPersistTaps="handled"
        refreshControl={onRefresh ? <RefreshControl refreshing={false} onRefresh={onRefresh} /> : undefined}>
        {children}
      </ScrollView>
      {footer}
    </View>
  );
};
const styles = StyleSheet.create({
  screen: {flex: 1},
  bar: {flexDirection: 'row', alignItems: 'center', gap: space.lg, paddingHorizontal: space.lg, height: size.header, borderBottomWidth: size.border * 1.5, borderBottomColor: colors.line},
  back: {width: size.back, height: size.back, borderRadius: radius.sm + space.xxs, alignItems: 'center', justifyContent: 'center'},
  grow: {flex: 1},
  body: {padding: space.lg, gap: space.lg, maxWidth: size.maxWidth, width: '100%', alignSelf: 'center'},
});
