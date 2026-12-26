import {useCallback} from 'react';
import {useDispatch, useSelector} from 'react-redux';
import type {AppDispatch, RootState} from '../app/store';
import {noticeActions} from '../features/notifications/slice';
import {translate} from '../utils/i18n';

export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();

export const useToast = () => {
  const dispatch = useAppDispatch();
  return useCallback((text: string) => {dispatch(noticeActions.toast(text));}, [dispatch]);
};
export const useT = () => {
  const lang = useAppSelector(s => s.auth.lang);
  return useCallback((text: string) => translate(text, lang), [lang]);
};
