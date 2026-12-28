import React from 'react';
import {StyleSheet, View, ViewProps} from 'react-native';
import {GradientName, gradients} from '../../theme';
import {glassStyles} from './Glass';

export interface GradientProps extends ViewProps {name: GradientName; /** Adds the glass edge and shadow of a banner. */ decorated?: boolean}
const fills = StyleSheet.create(Object.fromEntries(
  Object.entries(gradients).map(([name, stops]) => [name, {experimental_backgroundImage: `linear-gradient(120deg, ${stops.join(', ')})`}]),
) as Record<GradientName, object>);
/** A view with a diagonal gradient behind its children. The system draws it, so it needs no measuring and no SVG. */
export const Gradient = ({name, decorated, style, ...rest}: GradientProps) => (
  <View {...rest} style={[fills[name], decorated && glassStyles.banner, style]} />
);
