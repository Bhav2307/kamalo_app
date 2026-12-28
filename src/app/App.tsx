import React, {useEffect, useState} from 'react';
import {StatusBar, View, StyleSheet} from 'react-native';
import {DarkTheme, NavigationContainer} from '@react-navigation/native';
import {SafeAreaProvider, useSafeAreaInsets} from 'react-native-safe-area-context';
import {Provider} from 'react-redux';
import {Overlays} from '../components/organisms/Overlays';
import {selectBanner, selectToast} from '../features/notifications/selectors';
import {noticeActions} from '../features/notifications/slice';
import {notify, readNotice} from '../features/notifications/thunks';
import {syncFromServer} from '../features/sync/thunks';
import {rewardsActions} from '../features/rewards/slice';
import {clearDemoCatalog} from '../features/home/catalog';
import {loadHome} from '../features/home/thunks';
import {env} from '../services/env';
import {useAppDispatch, useAppSelector} from '../hooks';
import {openLink} from '../navigation/openLink';
import {navigationRef} from '../navigation/ref';
import {RootNavigator} from '../navigation/RootNavigator';
import {setSessionHandlers, setTokenProvider} from '../services/apiClient';
import '../services/apiLog';
import {storage} from '../services/storage';
import {colors} from '../theme';
import {SplashView} from '../screens/Auth/AuthScreens';
import {authActions} from '../features/auth/slice';
import {hydrate, persisted, RootState, store} from './store';

if (!env.useMock) {clearDemoCatalog();}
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
  const [initial, setInitial] = useState<'Login' | 'Tabs' | null>(null);
  useEffect(() => {
    let unsubscribe = () => {};
    let expiry: ReturnType<typeof setInterval>;
    let welcome: ReturnType<typeof setTimeout>;
    (async () => {
      const [saved] = await Promise.all([storage.load<Partial<RootState>>(), new Promise<void>(r => setTimeout(r, 1900))]);
      if (saved) {dispatch(hydrate(saved));}
      dispatch(rewardsActions.expireJob());
      let timer: ReturnType<typeof setTimeout>;
      unsubscribe = store.subscribe(() => {
        clearTimeout(timer);
        timer = setTimeout(() => storage.save(persisted(store.getState())), 300);
      });
      expiry = setInterval(() => dispatch(rewardsActions.expireJob()), 60000);
      dispatch(loadHome());
      const loggedIn = store.getState().auth.loggedIn;
      if (loggedIn) {dispatch(syncFromServer());}
      setInitial(loggedIn ? 'Tabs' : 'Login');
      // Unlike the original, this does not add a new inbox item on every start.
      if (env.useMock && loggedIn && !store.getState().notifications.items.some(n => n.title === 'Grocery Booster is live')) {
        welcome = setTimeout(() => dispatch(notify({cat: 'offers', title: 'Grocery Booster is live', body: 'Earn 3X Coins on Blinkit till Wednesday.'})), 2500);
      }
    })();
    return () => {unsubscribe(); clearInterval(expiry); clearTimeout(welcome);};
  }, [dispatch]);

  if (!initial) {return <SplashView />;}
  return (
    <View style={styles.fill}>
      <NavigationContainer ref={navigationRef} theme={theme}><RootNavigator initial={initial} /></NavigationContainer>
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
