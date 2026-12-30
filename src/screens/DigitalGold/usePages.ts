import {useCallback, useRef, useState} from 'react';
import {useFocusEffect} from '@react-navigation/native';
import {GOLD_PAGE} from '../../features/digitalGold/api';

/** A list that is read page by page, newest first. Page 1 is read again on every return to the screen. `fetch` must stay the same. */
export const usePages = <T extends {id: string}>(fetch: (page: number) => Promise<T[]>) => {
  const [items, setItems] = useState<T[] | null>(null);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const page = useRef(0);
  const failed = useRef(1);
  const load = useCallback(async (next: number) => {
    setBusy(true);
    setError(null);
    try {
      const got = await fetch(next);
      const isNew = (list: T[]) => (x: T) => !list.some(o => o.id === x.id);
      // A new entry moves the older ones down a page, so the same one can come twice.
      setItems(old => (!old ? got : next === 1 ? [...got, ...old.filter(isNew(got))] : [...old, ...got.filter(isNew(old))]));
      if (next > page.current) {page.current = next; setMore(got.length === GOLD_PAGE);}
    } catch (e) {failed.current = next; setError((e as Error).message);}
    setBusy(false);
  }, [fetch]);
  useFocusEffect(useCallback(() => {load(1);}, [load]));
  return {items, more, busy, error, loadMore: () => load(page.current + 1), retry: () => load(failed.current)};
};
