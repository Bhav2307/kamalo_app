import {PermissionsAndroid, Platform} from 'react-native';
import {
  AuthorizationStatus, deleteToken, getInitialNotification, getMessaging, getToken, onMessage, onNotificationOpenedApp,
  onTokenRefresh, requestPermission, setBackgroundMessageHandler,
} from '@react-native-firebase/messaging';
import type {RemoteMessage} from '@react-native-firebase/messaging';
import notifee, {AndroidImportance, EventType, Event} from '@notifee/react-native';
import {api} from './apiClient';
import {endpoints} from './endpoints';
import {openLink} from '../navigation/openLink';
import {navigationRef} from '../navigation/ref';
import type {LinkTarget} from '../types/models';

const CHANNEL_ID = 'kamalo_default';
export type PushData = {[key: string]: string | object} | undefined;

/** The server sends the destination as data: {screen, params}, where params is a JSON string. */
export const linkFromData = (data: PushData): LinkTarget | undefined => {
  if (!data || typeof data.screen !== 'string' || !data.screen) {return undefined;}
  let params: object | undefined;
  if (typeof data.params === 'string') {try {params = JSON.parse(data.params);} catch {/* ignore a bad params string */}}
  else if (data.params) {params = data.params;}
  return {screen: data.screen, params};
};

// A tap can arrive before the navigator is mounted (app started from a notification). Hold it until it is ready.
let pending: LinkTarget | undefined;
export const openWhenReady = (link?: LinkTarget) => {
  if (!link) {return;}
  if (navigationRef.isReady()) {openLink(link);} else {pending = link;}
};
export const flushPendingLink = () => {
  if (pending && navigationRef.isReady()) {const l = pending; pending = undefined; openLink(l);}
};

export const ensureChannel = () => notifee.createChannel({id: CHANNEL_ID, name: 'General', importance: AndroidImportance.HIGH});

export const requestPushPermission = async (): Promise<boolean> => {
  if (Platform.OS === 'android' && Platform.Version >= 33) {
    const r = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
    return r === PermissionsAndroid.RESULTS.GRANTED;
  }
  const status = await requestPermission(getMessaging());
  return status === AuthorizationStatus.AUTHORIZED || status === AuthorizationStatus.PROVISIONAL;
};

let registeredToken: string | null = null;
const register = async (token: string) => {
  if (token === registeredToken) {return;}
  try {
    await api.post(endpoints.deviceToken, {token, platform: Platform.OS});
    registeredToken = token;
  } catch {/* tried again on the next launch or token refresh */}
};
/** Call when the user signs out, before the session is cleared, so the server stops pushing to this device. */
export const unregisterDevice = async () => {
  try {
    const token = registeredToken ?? await getToken(getMessaging());
    await api.del(`${endpoints.deviceToken}?token=${encodeURIComponent(token)}`);
  } catch {/* the device is signed out either way */}
  registeredToken = null;
  try {await deleteToken(getMessaging());} catch {/* nothing to delete */}
};

const showLocal = async (msg: RemoteMessage) => {
  await ensureChannel();
  await notifee.displayNotification({
    title: msg.notification?.title ?? (msg.data?.title as string | undefined),
    body: msg.notification?.body ?? (msg.data?.body as string | undefined),
    data: msg.data as {[k: string]: string} | undefined,
    android: {channelId: CHANNEL_ID, pressAction: {id: 'default'}, smallIcon: 'ic_launcher'},
    ios: {foregroundPresentationOptions: {banner: true, list: true, sound: true}},
  });
};

/** Registered from index.js, which runs before React mounts. */
export const registerBackgroundHandlers = () => {
  // A message with a notification payload is shown by the system. Data-only messages are shown here.
  setBackgroundMessageHandler(getMessaging(), async (msg: RemoteMessage) => {if (!msg.notification) {await showLocal(msg);}});
  notifee.onBackgroundEvent(async (e: Event) => {if (e.type === EventType.PRESS) {openWhenReady(linkFromData(e.detail.notification?.data as PushData));}});
};

/** Starts listening once the user is signed in. Returns a function that stops. */
export const startPush = async (onReceive?: (data: PushData) => void): Promise<() => void> => {
  await ensureChannel();
  if (await requestPushPermission()) {
    const token = await getToken(getMessaging());
    if (token) {await register(token);}
  }
  const subs = [
    onTokenRefresh(getMessaging(), register),
    onMessage(getMessaging(), async (msg: RemoteMessage) => {await showLocal(msg); onReceive?.(msg.data);}),
    onNotificationOpenedApp(getMessaging(), (msg: RemoteMessage) => openWhenReady(linkFromData(msg.data))),
    notifee.onForegroundEvent(e => {if (e.type === EventType.PRESS) {openWhenReady(linkFromData(e.detail.notification?.data as PushData));}}),
  ];
  // The app was opened from a tap while it was not running.
  const first = await getInitialNotification(getMessaging());
  if (first) {openWhenReady(linkFromData(first.data));}
  const started = await notifee.getInitialNotification();
  if (started) {openWhenReady(linkFromData(started.notification.data as PushData));}
  return () => subs.forEach(s => s());
};
