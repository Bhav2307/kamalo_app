import React, {useEffect, useRef, useState} from 'react';
import {AppState, StatusBar, View, StyleSheet} from 'react-native';
import {DarkTheme, NavigationContainer} from '@react-navigation/native';
import {SafeAreaProvider, useSafeAreaInsets} from 'react-native-safe-area-context';
import {Provider} from 'react-redux';
import {Overlays} from '../components/organisms/Overlays';
import {selectBanner, selectToast} from '../features/notifications/selectors';
import {noticeActions} from '../features/notifications/slice';
import {readNotice} from '../features/notifications/thunks';
import {syncFromServer} from '../features/sync/thunks';
import {resumePayments} from '../features/orders/thunks';
import {loadHome} from '../features/home/thunks';
import {useAppDispatch, useAppSelector} from '../hooks';
import {usePush} from '../hooks/usePush';
import {flushPendingLink} from '../services/push';
import {kycGate} from '../navigation/kycGate';
import {openLink} from '../navigation/openLink';
import {navigationRef} from '../navigation/ref';
import {RootNavigator} from '../navigation/RootNavigator';
import {setKycHandler, setSessionHandlers, setTokenProvider} from '../services/apiClient';
import {storage} from '../services/storage';
import {colors} from '../theme';
import {SplashView} from '../screens/Auth/AuthScreens';
import {authActions} from '../features/auth/slice';
import {hydrate, persisted, RootState, store} from './store';

setTokenProvider(() => store.getState().auth.token);
setSessionHandlers({
  getRefreshToken: () => store.getState().auth.refreshToken,
  onTokens: tokens => {store.dispatch(authActions.setTokens(tokens));},
  onExpired: () => {
    store.dispatch(authActions.logout());
    store.dispatch(noticeActions.toast('Please log in again'));
    if (navigationRef.isReady()) {navigationRef.reset({index: 0, routes: [{name: 'Login'}]});}
  },
});
setKycHandler(kycGate(store));
const theme = {...DarkTheme, colors: {...DarkTheme.colors, background: colors.bg, card: colors.surface, text: colors.text, border: colors.line, primary: colors.copper}};

const Banners = () => {
  const dispatch = useAppDispatch();
  const insets = useSafeAreaInsets();
  const banner = useAppSelector(selectBanner);
  const toast = useAppSelector(selectToast);
  const hideBanner = React.useCallback(() => {dispatch(noticeActions.hideBanner());}, [dispatch]);
  const hideToast = React.useCallback(() => {dispatch(noticeActions.toast(null));}, [dispatch]);
  return (
    <Overlays banner={banner} toast={toast} top={insets.top} onHideBanner={hideBanner} onHideToast={hideToast}
      onBanner={n => {dispatch(readNotice(n.id)); hideBanner(); if (n.link) {openLink(n.link);}}} />
  );
};

const Boot = () => {
  const dispatch = useAppDispatch();
  const skip = useRef<() => void>(undefined);
  const [initial, setInitial] = useState<'Login' | 'Tabs' | null>(null);
  useEffect(() => {
    let unsubscribe = () => {};
    (async () => {
      const [saved] = await Promise.all([storage.load<Partial<RootState>>(), new Promise<void>(r => {skip.current = r; setTimeout(r, 1900);})]);
      if (saved) {dispatch(hydrate(saved));}
      let timer: ReturnType<typeof setTimeout>;
      unsubscribe = store.subscribe(() => {
        clearTimeout(timer);
        timer = setTimeout(() => storage.save(persisted(store.getState())), 300);
      });
      dispatch(loadHome());
      const loggedIn = store.getState().auth.loggedIn;
      if (loggedIn) {dispatch(syncFromServer()); dispatch(resumePayments());}
      setInitial(loggedIn ? 'Tabs' : 'Login');
    })();
    return () => unsubscribe();
  }, [dispatch]);

  const loggedIn = useAppSelector(st => st.auth.loggedIn);
  const refreshInbox = React.useCallback(() => {dispatch(syncFromServer());}, [dispatch]);
  usePush(!!initial && loggedIn, refreshInbox);

  // Coming back to the app is a good moment to finish a payment that was left unconfirmed.
  useEffect(() => {
    const sub = AppState.addEventListener('change', s => {if (s === 'active') {dispatch(resumePayments());}});
    return () => sub?.remove();
  }, [dispatch]);

  if (!initial) {return <SplashView onContinue={() => skip.current?.()} />;}
  return (
    <View style={styles.fill}>
      <NavigationContainer ref={navigationRef} theme={theme} onReady={flushPendingLink}><RootNavigator initial={initial} /></NavigationContainer>
      <Banners />
    </View>
  );
};

export const App = () => (
  <Provider store={store}>
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" />
      <Boot />
    </SafeAreaProvider>
  </Provider>
);
const styles = StyleSheet.create({fill: {flex: 1, backgroundColor: colors.bg}});
