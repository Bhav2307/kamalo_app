import {createAsyncThunk} from '@reduxjs/toolkit';
import type {AppDispatch, RootState} from '../../app/store';
import {isNewest, outdate, startRead} from '../sync/order';
import {getLoanApplication, getMyLoans, requestFunds} from './api';
import {loanActions} from './slice';
import {LoanApplication} from './types';

/** Reads the list again. It rejects when the server cannot be reached, so the screen can say so. */
export const loadApplications = () => async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
  const read = startRead();
  const list = await getMyLoans();
  // The user may have logged out in the meantime.
  if (getState().auth.token && isNewest('applications', read)) {dispatch(loanActions.applyApplications(list));}
};

export const loadApplication = (id: string) => async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
  const one = await getLoanApplication(id);
  if (getState().auth.token) {dispatch(loanActions.upsertApplication(one));}
};

/** A new application. A list that was asked for before it does not contain it, so that answer is dropped. */
export const addApplication = (application: LoanApplication) => (dispatch: AppDispatch): void => {
  outdate(['applications'], startRead());
  dispatch(loanActions.upsertApplication(application));
};

export const submitFunding = createAsyncThunk('loans/funding', async (b: {name: string; stage: string; amount: number; pitch: string}) => {await requestFunds(b);});
