import React, {ReactNode, useMemo, useRef} from 'react';
import {Animated, KeyboardAvoidingView, Pressable, RefreshControl, StyleSheet, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {colors, radius, size, space} from '../../theme';
import {glassStyles, Icon, Lights, ScrollMotion, Text} from '../atoms';
import {SystemBarFade} from './SystemBarFade';

export interface Props {title?: string; onBack?: () => void; action?: ReactNode; header?: ReactNode; footer?: ReactNode; children: ReactNode; onRefresh?: () => void; refreshing?: boolean; /** Lets `Reveal` blocks follow the scroll position. */ motion?: boolean; /** Extra room below the content, for the floating dock. */ bottomSpace?: number}
/** The page around the content: the lights, the title bar and the footer. */
export const ScreenFrame = ({title, onBack, action, header, footer, children}: Pick<Props, 'title' | 'onBack' | 'action' | 'header' | 'footer' | 'children'>) => {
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
      {footer ? (
        // The room for the system buttons is not needed while the keyboard covers them, so the offset takes it off again.
        <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={-insets.bottom} style={styles.grow}>
          {children}
          <View style={{paddingBottom: insets.bottom}}>{footer}</View>
        </KeyboardAvoidingView>
      ) : children}
      {/* A footer already stands above the system buttons, and the tabs (the only pages with a header) have the dock's fade. */}
      {footer || header ? null : <SystemBarFade above={space.xxxl} />}
    </View>
  );
};
export const ScreenLayout = ({title, onBack, action, header, footer, children, onRefresh, refreshing = false, motion, bottomSpace = 0}: Props) => {
  const insets = useSafeAreaInsets();
  const scrollY = useRef(new Animated.Value(0)).current;
  const onScroll = useMemo(() => (motion ? Animated.event([{nativeEvent: {contentOffset: {y: scrollY}}}], {useNativeDriver: true}) : undefined), [motion, scrollY]);
  return (
    <ScreenFrame title={title} onBack={onBack} action={action} header={header} footer={footer}>
      <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} contentContainerStyle={[styles.body, {paddingBottom: space.xxxl + bottomSpace + (footer ? 0 : insets.bottom)}]} keyboardShouldPersistTaps="handled"
        refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.copperHi]} progressBackgroundColor={colors.surfaceRaised} tintColor={colors.copperHi} /> : undefined}>
        <ScrollMotion.Provider value={motion ? scrollY : null}>{children}</ScrollMotion.Provider>
      </Animated.ScrollView>
    </ScreenFrame>
  );
};
const styles = StyleSheet.create({
  screen: {flex: 1},
  bar: {flexDirection: 'row', alignItems: 'center', gap: space.lg, paddingHorizontal: space.lg, height: size.header, borderBottomWidth: size.border * 1.5, borderBottomColor: colors.line},
  back: {width: size.back, height: size.back, borderRadius: radius.sm + space.xxs, alignItems: 'center', justifyContent: 'center'},
  grow: {flex: 1},
  body: {padding: space.lg, gap: space.lg, maxWidth: size.maxWidth, width: '100%', alignSelf: 'center'},
});
