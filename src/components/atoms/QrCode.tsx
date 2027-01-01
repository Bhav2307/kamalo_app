import React, {useMemo} from 'react';
import Svg, {Path, Rect} from 'react-native-svg';
import qrcode from 'qrcode-generator';
import {colors, size} from '../../theme';

/** Scanners need this much white around the code. */
const QUIET = 4;
/** One path for all dark squares, and the width of the whole picture in squares. */
export const qrPath = (text: string): {d: string; width: number} => {
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  let d = '';
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {if (qr.isDark(y, x)) {d += `M${x + QUIET} ${y + QUIET}h1v1h-1z`;}}
  }
  return {d, width: n + 2 * QUIET};
};
/** Always black on white, whatever the theme, because some scanners cannot read other colours. */
export const QrCode = ({text, label, s = size.qrFrame}: {text: string; /** For screen readers. */ label: string; s?: number}) => {
  const {d, width} = useMemo(() => qrPath(text), [text]);
  return <Svg accessible accessibilityLabel={label} width={s} height={s} viewBox={`0 0 ${width} ${width}`}><Rect width={width} height={width} fill={colors.white} /><Path d={d} fill={colors.qr} /></Svg>;
};
