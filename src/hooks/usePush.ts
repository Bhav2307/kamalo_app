import {useEffect} from 'react';
import {PushData, startPush} from '../services/push';

/** Registers the device for push while signed in, and runs onReceive when a message arrives in the foreground. */
export const usePush = (enabled: boolean, onReceive?: (data: PushData) => void) => {
  useEffect(() => {
    if (!enabled) {return;}
    let stop: (() => void) | undefined;
    let cancelled = false;
    startPush(onReceive).then(s => {if (cancelled) {s();} else {stop = s;}}).catch(() => {});
    return () => {cancelled = true; stop?.();};
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);
};
