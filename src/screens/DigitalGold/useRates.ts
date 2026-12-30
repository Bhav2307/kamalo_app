import {useCallback, useRef, useState} from 'react';
import {AppState} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {loadRates} from '../../features/digitalGold/thunks';
import {useAppDispatch, useAppSelector} from '../../hooks';
import {messages} from '../../utils/validators';

/**
 * The live price while the screen is open. It is asked for again when it expires. An expired price is never given out.
 * After a failure it waits for `reload` or for the user to come back to the screen. It looks at the clock once a second,
 * but draws its component only when the price arrives or expires. `Countdown` shows the seconds.
 */
export const useRates = () => {
  const dispatch = useAppDispatch();
  const saved = useAppSelector(s => s.digitalGold.rates);
  const validTill = saved?.validTill ?? 0;
  /** The price that has expired, by its end. */
  const [expired, setExpired] = useState(() => (Date.now() >= validTill ? validTill : -1));
  const [error, setError] = useState<string | null>(null);
  const loading = useRef(false);
  const failed = useRef(false);
  const reload = useCallback(async () => {
    if (loading.current) {return;}
    loading.current = true;
    failed.current = false;
    setError(null);
    const res = await dispatch(loadRates());
    loading.current = false;
    if (loadRates.rejected.match(res)) {failed.current = true; setError(res.error.message ?? messages.unknown);}
  }, [dispatch]);
  useFocusEffect(useCallback(() => {
    failed.current = false;
    const tick = () => {
      if (Date.now() < validTill) {return;}
      setExpired(validTill);
      if (!failed.current && AppState.currentState !== 'background') {reload();}
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [reload, validTill]));
  const rates = saved && expired !== validTill ? saved : null;
  return {rates, error: rates ? null : error, reload};
};
