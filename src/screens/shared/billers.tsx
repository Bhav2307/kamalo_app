import React from 'react';
import {ErrorState, Skeleton} from '../../components/molecules';
import {BILLERS} from '../../data/catalog';
import {loadHome} from '../../features/home/thunks';
import {useAppDispatch, useAppSelector} from '../../hooks';
import {size} from '../../theme';

/** BILLERS is filled in place when the catalogue loads. The user can be here before that, so a screen that shows it has to listen. */
export const useBillersReady = (): boolean => {
  useAppSelector(s => s.home.catalogAt);
  return Object.keys(BILLERS).length > 0;
};
/** In the place of the billers while there are none: still loading, or failed. */
export const NoBillersYet = () => {
  const dispatch = useAppDispatch();
  const loading = useAppSelector(s => s.home.status === 'loading');
  return loading ? <Skeleton height={size.hero} /> : <ErrorState title="Billers could not be loaded" text="Check your connection and try again." onRetry={() => dispatch(loadHome())} />;
};
/** What the customer number of a category is called. */
export const numberLabel = (category: string): string => (category === 'FASTag' ? 'Vehicle number' : category === 'Insurance' ? 'Policy number' : 'Consumer number');
