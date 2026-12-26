import {createAsyncThunk} from '@reduxjs/toolkit';
import type {AppDispatch, RootState} from '../../app/store';
import {env} from '../../services/env';
import {pushToServer} from '../sync/push';
import {getSecrets, issueCard, updateCard} from './api';
import {cardActions} from './slice';

export const applyCard = createAsyncThunk('card/apply', issueCard);

type Control = 'frozen' | 'online' | 'pos' | 'contactless';
export const setCardControl = (key: Control) => (dispatch: AppDispatch, getState: () => RootState) => {
  dispatch(cardActions.toggle(key));
  dispatch(pushToServer(() => updateCard({[key]: getState().card[key]})));
};

export const changeCardLimit = (limit: number) => (dispatch: AppDispatch, getState: () => RootState) => {
  dispatch(cardActions.setLimit(limit));
  dispatch(pushToServer(() => updateCard({limit: getState().card.limit})));
};

/** The server keeps neither the number nor the CVV. They are asked for each time the user shows the details. */
export const loadCardSecrets = () => async (dispatch: AppDispatch): Promise<string | undefined> => {
  if (env.useMock) {return undefined;}
  try {
    const s = await getSecrets();
    const num = s.number.replace(/(\d{4})(?=\d)/g, '$1 ');
    dispatch(cardActions.setSecrets({num, cvv: s.cvv}));
    return num;
  } catch {
    return undefined; // the card keeps what it already has
  }
};
