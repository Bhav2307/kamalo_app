import React from 'react';
import {StyleSheet, View, ViewProps} from 'react-native';
import Svg, {Circle, Defs, LinearGradient, Rect, Stop} from 'react-native-svg';
import {colors, GradientName, gradients} from '../../theme';

export interface GradientProps extends ViewProps {name: GradientName; decorated?: boolean}
/** A view with a diagonal gradient behind its children. */
export const Gradient = ({name, decorated, children, style, ...rest}: GradientProps) => {
  const stops = gradients[name];
  return (
    <View {...rest} style={[styles.clip, style]}>
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
        <Defs>
          <LinearGradient id={name} x1="0" y1="0" x2="1" y2="1">
            {stops.map((c, i) => <Stop key={c} offset={i / (stops.length - 1)} stopColor={c} />)}
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${name})`} />
        {decorated ? <Circle cx="90%" cy="12%" r="56" fill={colors.white} opacity={0.12} /> : null}
      </Svg>
      {children}
    </View>
  );
};
const styles = StyleSheet.create({clip: {overflow: 'hidden'}});
