import {createAsyncThunk} from '@reduxjs/toolkit';
import type {AppDispatch} from '../../app/store';
import {api} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';
import {env} from '../../services/env';
import {uid} from '../../utils/format';
import {syncFromServer} from '../sync/thunks';
import {walletActions} from './slice';

/** `to` is the id of a contact the server lists. Without a server the amount is taken off the demo balance. */
export const sendMoney = createAsyncThunk<void, {to: string; name: string; amount: number}, {dispatch: AppDispatch}>('wallet/send', async ({to, name, amount}, {dispatch}) => {
  if (env.useMock) {
    dispatch(walletActions.move({title: `Sent · ${name}`, amt: -amount}));
    return;
  }
  await api.post(endpoints.walletSend, {to, amount, request_id: uid('RQ')});
  await dispatch(syncFromServer());
});
