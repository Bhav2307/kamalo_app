import {createAsyncThunk} from '@reduxjs/toolkit';
import {fetchHome} from './api';

export const loadHome = createAsyncThunk('home/load', async () => {
  await fetchHome();
});
