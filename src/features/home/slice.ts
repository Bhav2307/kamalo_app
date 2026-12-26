import {createSlice, PayloadAction} from '@reduxjs/toolkit';
import {loadHome} from './thunks';
import {HomeState} from './types';

const initial: HomeState = {status: 'loading', error: null, catalogAt: 0, search: '', mart: 'Electronics', shopMode: 'online', shopCat: 'Hot', shopQuery: ''};
const slice = createSlice({
  name: 'home',
  initialState: initial,
  reducers: {
    setSearch: (s, a: PayloadAction<string>) => {s.search = a.payload;},
    setMart: (s, a: PayloadAction<string>) => {s.mart = a.payload;},
    setShopMode: (s, a: PayloadAction<HomeState['shopMode']>) => {s.shopMode = a.payload;},
    setShopCat: (s, a: PayloadAction<string>) => {s.shopCat = a.payload; s.shopQuery = '';},
    setShopQuery: (s, a: PayloadAction<string>) => {s.shopQuery = a.payload;},
  },
  extraReducers: b => {
    b.addCase(loadHome.pending, s => {s.status = 'loading'; s.error = null;});
    b.addCase(loadHome.fulfilled, (s, a) => {s.status = 'ready'; s.catalogAt = a.payload;});
    b.addCase(loadHome.rejected, (s, a) => {s.status = 'error'; s.error = a.error.message ?? 'Could not load offers';});
  },
});
export const homeActions = slice.actions;
export default slice.reducer;
