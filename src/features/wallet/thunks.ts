import {createAsyncThunk} from '@reduxjs/toolkit';
import type {AppDispatch} from '../../app/store';
import {api} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';
import {uid} from '../../utils/format';
import {syncFromServer} from '../sync/thunks';

/** `to` is the id of a contact the server lists. */
export const sendMoney = createAsyncThunk<void, {to: string; name: string; amount: number}, {dispatch: AppDispatch}>('wallet/send', async ({to, amount}, {dispatch}) => {
  await api.post(endpoints.walletSend, {to, amount, request_id: uid('RQ')});
  await dispatch(syncFromServer());
});
