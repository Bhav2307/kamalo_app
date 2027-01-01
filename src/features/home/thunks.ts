import {createAsyncThunk} from '@reduxjs/toolkit';
import type {AppDispatch} from '../../app/store';
import {HERO, PRODUCTS} from '../../data/catalog';
import {isExpiring} from '../../utils/picture';
import {fetchHome} from './api';
import {applyCatalog} from './catalog';

export const loadHome = createAsyncThunk('home/load', async () => {
  const catalog = await fetchHome();
  applyCatalog(catalog);
  return Date.now();
});

/** The links of the photos and banners stop working after an hour. */
export const refreshPicturesOnTime = () => (dispatch: AppDispatch): void => {
  const now = Date.now();
  if ([...PRODUCTS, ...HERO].some(p => isExpiring(p.image ?? null, now))) {dispatch(loadHome());}
};
