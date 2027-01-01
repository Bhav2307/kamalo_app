import React, {useEffect, useState} from 'react';
import {AppState, StatusBar, View, StyleSheet} from 'react-native';
import {DarkTheme, NavigationContainer} from '@react-navigation/native';
import {SafeAreaProvider, useSafeAreaInsets} from 'react-native-safe-area-context';
import {Provider} from 'react-redux';
import {Overlays} from '../components/organisms/Overlays';
import {selectBanner, selectToast} from '../features/notifications/selectors';
import {noticeActions} from '../features/notifications/slice';
import {readNotice} from '../features/notifications/thunks';
import {refreshAfterPush} from '../features/sync/onPush';
import {syncFromServer} from '../features/sync/thunks';
import {resumeMandates} from '../features/auto/thunks';
import {resumePayments} from '../features/orders/thunks';
import {refreshHuntOnNewDay} from '../features/hunt/thunks';
import {refreshLaunchesOnTime} from '../features/launch/thunks';
import {resumeDigitalGold} from '../features/digitalGold/thunks';
import {loadHome, refreshPicturesOnTime} from '../features/home/thunks';
import {useAppDispatch, useAppSelector} from '../hooks';
import {LanguageContext} from '../hooks/language';
import {usePush} from '../hooks/usePush';
import {useUpiReturn} from '../hooks/useUpiReturn';
import {flushPendingLink, PushData} from '../services/push';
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

/** The logo stays at least this long, so that it does not flash by when the saved data loads at once. */
const MIN_SPLASH_MS = 500;

const Boot = () => {
  const dispatch = useAppDispatch();
  const [initial, setInitial] = useState<'Login' | 'Tabs' | null>(null);
  useEffect(() => {
    let unsubscribe = () => {};
    (async () => {
      const [saved] = await Promise.all([storage.load<Partial<RootState>>(), new Promise<void>(r => {setTimeout(r, MIN_SPLASH_MS);})]);
      if (saved) {dispatch(hydrate(saved));}
      let timer: ReturnType<typeof setTimeout>;
      unsubscribe = store.subscribe(() => {
        clearTimeout(timer);
        timer = setTimeout(() => storage.save(persisted(store.getState())), 300);
      });
      dispatch(loadHome());
      const loggedIn = store.getState().auth.loggedIn;
      if (loggedIn) {dispatch(syncFromServer()); dispatch(resumePayments()); dispatch(resumeDigitalGold()); dispatch(resumeMandates());}
      setInitial(loggedIn ? 'Tabs' : 'Login');
    })();
    return () => unsubscribe();
  }, [dispatch]);

  const loggedIn = useAppSelector(st => st.auth.loggedIn);
  const onPush = React.useCallback((data: PushData) => {dispatch(refreshAfterPush(data)); dispatch(resumeMandates());}, [dispatch]);
  usePush(!!initial && loggedIn, onPush);
  useUpiReturn(!!initial && loggedIn);

  // Coming back to the app is a good moment to finish a payment or trade that was left unconfirmed.
  useEffect(() => {
    const sub = AppState.addEventListener('change', s => {if (s === 'active') {dispatch(resumePayments()); dispatch(resumeDigitalGold()); dispatch(resumeMandates()); dispatch(refreshHuntOnNewDay()); dispatch(refreshLaunchesOnTime()); dispatch(refreshPicturesOnTime());}});
    return () => sub?.remove();
  }, [dispatch]);

  if (!initial) {return <SplashView />;}
  return (
    <View style={styles.fill}>
      <NavigationContainer ref={navigationRef} theme={theme} onReady={flushPendingLink}><RootNavigator initial={initial} /></NavigationContainer>
      <Banners />
    </View>
  );
};

const Localized = ({children}: {children: React.ReactNode}) => <LanguageContext.Provider value={useAppSelector(s => s.auth.lang)}>{children}</LanguageContext.Provider>;

export const App = () => (
  <Provider store={store}>
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" />
      <Localized><Boot /></Localized>
    </SafeAreaProvider>
  </Provider>
);
const styles = StyleSheet.create({fill: {flex: 1, backgroundColor: colors.bg}});
