import type {AppDispatch} from '../../app/store';
import {noticeActions} from '../notifications/slice';
import {syncFromServer} from './thunks';

/**
 * Sends a change to the backend after the screen has already shown it.
 * If the server refuses, the user sees its message and the screen is brought back in line with the server.
 */
export const pushToServer = (call: () => Promise<unknown>) => async (dispatch: AppDispatch): Promise<boolean> => {
  try {
    await call();
    return true;
  } catch (e) {
    dispatch(noticeActions.toast((e as Error).message || 'Could not save this change'));
    dispatch(syncFromServer());
    return false;
  }
};
