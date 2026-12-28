import {useSyncExternalStore} from 'react';
import {AccessibilityInfo} from 'react-native';

let still = false;
let started = false;
const listeners = new Set<() => void>();
const set = (on: boolean) => {if (on !== still) {still = on; listeners.forEach(l => l());}};
const subscribe = (l: () => void) => {
  listeners.add(l);
  if (!started) {
    started = true;
    AccessibilityInfo.isReduceMotionEnabled().then(set, () => {});
    AccessibilityInfo.addEventListener('reduceMotionChanged', set);
  }
  return () => {listeners.delete(l);};
};
/** True when the "remove animations" setting of the phone is on. */
export const useStill = () => useSyncExternalStore(subscribe, () => still);
