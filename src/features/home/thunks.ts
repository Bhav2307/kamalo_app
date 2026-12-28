import {createAsyncThunk} from '@reduxjs/toolkit';
import {fetchHome} from './api';
import {applyCatalog} from './catalog';

export const loadHome = createAsyncThunk('home/load', async () => {
  const catalog = await fetchHome();
  applyCatalog(catalog);
  return Date.now();
});
