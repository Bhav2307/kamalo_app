import React, {ReactElement, ReactNode} from 'react';
import {FlatList, StyleSheet, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {size, space} from '../../theme';
import {ScreenFrame} from './ScreenLayout';

const GAPS = {
  none: undefined,
  md: () => <View style={styles.md} />,
  lg: () => <View style={styles.lg} />,
};

export interface ListLayoutProps<T> {
  title: string; onBack: () => void; action?: ReactNode;
  data: readonly T[]; keyOf: (item: T) => string;
  /** Return a memo component with steady props, so that a change draws only the rows it concerns. */
  renderItem: (info: {item: T; index: number}) => ReactElement;
  /** Room between two rows. */ gap?: keyof typeof GAPS;
  /** Shown instead of the rows when there are none. */ empty?: ReactElement;
  /** Shown below the rows. */ after?: ReactNode;
  /** Shown above the rows. It scrolls with them. */ children?: ReactNode;
}
/** Looks like ScreenLayout, for a page with a long list: only the rows near the visible part are drawn. */
export const ListLayout = <T, >({title, onBack, action, data, keyOf, renderItem, gap = 'none', empty, after, children}: ListLayoutProps<T>) => {
  const insets = useSafeAreaInsets();
  return (
    <ScreenFrame title={title} onBack={onBack} action={action}>
      <FlatList data={data} keyExtractor={keyOf} renderItem={renderItem} ItemSeparatorComponent={GAPS[gap]} initialNumToRender={10} windowSize={7}
        ListHeaderComponent={children ? <View style={styles.before}>{children}</View> : undefined} ListEmptyComponent={empty}
        ListFooterComponent={after ? <View style={styles.after}>{after}</View> : undefined}
        contentContainerStyle={[styles.body, {paddingBottom: space.xxxl + insets.bottom}]} keyboardShouldPersistTaps="handled" />
    </ScreenFrame>
  );
};
const styles = StyleSheet.create({
  body: {padding: space.lg, maxWidth: size.maxWidth, width: '100%', alignSelf: 'center'},
  before: {gap: space.lg, paddingBottom: space.lg},
  after: {gap: space.lg, paddingTop: space.lg},
  md: {height: space.md},
  lg: {height: space.lg},
});
