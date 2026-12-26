import React, {useState} from 'react';
import {LayoutChangeEvent, StyleSheet, View, ViewProps} from 'react-native';
import Svg, {Circle, Defs, LinearGradient, Rect, Stop} from 'react-native-svg';
import {colors, GradientName, gradients} from '../../theme';

export interface GradientProps extends ViewProps {name: GradientName; decorated?: boolean}
/** A view with a diagonal gradient behind its children. */
export const Gradient = ({name, decorated, children, style, ...rest}: GradientProps) => {
  const stops = gradients[name];
  const [box, setBox] = useState({w: 0, h: 0});
  const onLayout = (e: LayoutChangeEvent) => {
    const {width, height} = e.nativeEvent.layout;
    setBox(b => (b.w === width && b.h === height ? b : {w: width, h: height}));
    rest.onLayout?.(e);
  };
  return (
    <View {...rest} onLayout={onLayout} style={[styles.clip, style]}>
      {box.w > 0 && box.h > 0 ? <Svg style={StyleSheet.absoluteFill} width={box.w} height={box.h}>
        <Defs>
          <LinearGradient id={name} x1="0" y1="0" x2="1" y2="1">
            {stops.map((c, i) => <Stop key={c} offset={i / (stops.length - 1)} stopColor={c} />)}
          </LinearGradient>
        </Defs>
        <Rect width={box.w} height={box.h} fill={`url(#${name})`} />
        {decorated ? <Circle cx={box.w * 0.9} cy={box.h * 0.12} r="56" fill={colors.white} opacity={0.12} /> : null}
      </Svg> : null}
      {children}
    </View>
  );
};
const styles = StyleSheet.create({clip: {overflow: 'hidden'}});
