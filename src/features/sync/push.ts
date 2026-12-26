import type {AppDispatch} from '../../app/store';
import {env} from '../../services/env';
import {noticeActions} from '../notifications/slice';
import {syncFromServer} from './thunks';

/**
 * Sends a change to the backend after the screen has already shown it.
 * With the built-in mock there is no server to tell, so nothing is sent.
 * If the server refuses, the user sees its message and the screen is brought back in line with the server.
 */
export const pushToServer = (call: () => Promise<unknown>) => async (dispatch: AppDispatch): Promise<boolean> => {
  if (env.useMock) {return true;}
  try {
    await call();
    return true;
  } catch (e) {
    dispatch(noticeActions.toast((e as Error).message || 'Could not save this change'));
    dispatch(syncFromServer());
    return false;
  }
};
