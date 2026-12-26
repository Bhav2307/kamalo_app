import {createAsyncThunk} from '@reduxjs/toolkit';
import {fetchHome} from './api';
import {applyCatalog} from './catalog';

export const loadHome = createAsyncThunk('home/load', async () => {
  const catalog = await fetchHome();
  // Parts that are not in the backend's shape (the built-in mock answers in the original app's shape) are skipped inside.
  applyCatalog(catalog);
  return Date.now();
});
