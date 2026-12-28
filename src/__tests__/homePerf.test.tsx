import React, {Profiler} from 'react';
import TestRenderer, {act} from 'react-test-renderer';
import {NavigationContainer} from '@react-navigation/native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {Provider} from 'react-redux';
import {store} from '../app/store';
import {HERO} from '../data/catalog';
import {homeActions} from '../features/home/slice';
import {loadHome} from '../features/home/thunks';
import {syncFromServer} from '../features/sync/thunks';
import {navigationRef} from '../navigation/ref';
import {RootNavigator} from '../navigation/RootNavigator';
import {setFetch, setTokenProvider} from '../services/apiClient';
import {createBackend} from '../../jest/backend';

jest.mock('react-native-camera-kit', () => ({Camera: () => null, CameraType: {Back: 'back'}}));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

let commits = 0;
let tree: TestRenderer.ReactTestRenderer;
const wait = async (ms: number) => {await act(async () => {await jest.advanceTimersByTimeAsync(ms);});};
/** How many texts of the screen were given new props, which happens when their section renders again. */
const textProps = () => tree.root.findAll(n => (n.type as unknown) === 'Text').map(n => n.props);
const changedTexts = (before: object[]) => textProps().filter(p => !before.includes(p)).length;

beforeAll(async () => {
  jest.useFakeTimers();
  setTokenProvider(() => store.getState().auth.token);
  setFetch(createBackend().fetch);
  await act(async () => {
    tree = TestRenderer.create(
      <Provider store={store}>
        <SafeAreaProvider>
          <Profiler id="app" onRender={() => {commits += 1;}}>
            <NavigationContainer ref={navigationRef}><RootNavigator initial="Tabs" /></NavigationContainer>
          </Profiler>
        </SafeAreaProvider>
      </Provider>,
    );
  });
  await act(async () => {await store.dispatch(loadHome()); await store.dispatch(syncFromServer());});
  // The test server sends no banners. The next refresh shows these.
  const slide = {eb: 'Deal', h: 'Title', p: 'Text', cta: 'Go', tag: '', g: 'teal' as const};
  HERO.splice(0, HERO.length, {...slide, k: 'a'}, {...slide, k: 'b'}, {...slide, k: 'c'});
  await act(async () => {store.dispatch(loadHome.fulfilled(Date.now() + 1, ''));});
  await wait(3000);
});
afterAll(() => {act(() => tree.unmount()); setFetch(null); setTokenProvider(() => null); jest.useRealTimers();});

describe('Home performance', () => {
  it('does not render anything while the banner moves', async () => {
    commits = 0;
    const before = textProps();
    await wait(13000);
    expect({commits, texts: changedTexts(before)}).toEqual({commits: 0, texts: 0});
  });
  it('renders only the search part while typing', async () => {
    const before = textProps();
    const all = before.length;
    await act(async () => {store.dispatch(homeActions.setSearch('zzzz'));});
    const changed = changedTexts(before);
    await act(async () => {store.dispatch(homeActions.setSearch(''));});
    expect(all).toBeGreaterThan(60);
    expect(changed).toBeLessThan(5);
  });
});
