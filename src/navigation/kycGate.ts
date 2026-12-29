import {StackActions} from '@react-navigation/native';
import type {AppStore} from '../app/store';
import {noticeActions} from '../features/notifications/slice';
import {navigationRef} from './ref';
import {isSheet} from './RootNavigator';

/** Opens KYC, with the server's reason, when it refuses something for lack of KYC. */
export const kycGate = (store: Pick<AppStore, 'dispatch' | 'getState'>) => (message: string) => {
  const route = navigationRef.isReady() ? navigationRef.getCurrentRoute()?.name : undefined;
  // With full KYC the refusal has another cause. The screen that asked shows it.
  if (!route || route === 'Kyc' || store.getState().auth.kyc === 'full') {return;}
  store.dispatch(noticeActions.toast(message));
  // A screen cannot open on top of a sheet, so it takes the sheet's place.
  if (isSheet(route)) {navigationRef.dispatch(StackActions.replace('Kyc'));} else {navigationRef.navigate('Kyc');}
};
