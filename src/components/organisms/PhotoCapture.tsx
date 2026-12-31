import React, {useCallback, useEffect, useRef, useState} from 'react';
import {AppState, Image, Linking, PermissionsAndroid, Platform, StyleSheet, View} from 'react-native';
import {Camera, CameraType} from 'react-native-camera-kit';
import type {CameraApi} from 'react-native-camera-kit';
import {deletePhoto} from '../../services/image';
import {colors, radius, size, space} from '../../theme';
import {Button, Icon, Text} from '../atoms';
import type {IconName} from '../atoms/Icon';
import {Card} from '../molecules';

export interface CapturedPhoto {uri: string; name: string}
type Permission = 'unknown' | 'granted' | 'denied';

const CAPTURE_TIMEOUT_MS = 10000;
/** On Android the library never answers if the camera is not ready, so the wait has an end. */
const capture = async (camera: CameraApi): Promise<CapturedPhoto> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let gaveUp = false;
  const fileUri = (uri: string) => (/^[a-z]+:/i.test(uri) ? uri : `file://${uri}`);
  try {
    const {uri, name} = await Promise.race([
      // A photo that comes after the wait has ended is not shown, so it is deleted.
      camera.capture().then(p => {if (gaveUp && p.uri) {deletePhoto(fileUri(p.uri));} return p;}),
      new Promise<never>((_, reject) => {timer = setTimeout(() => {gaveUp = true; reject(new Error('The camera did not answer'));}, CAPTURE_TIMEOUT_MS);}),
    ]);
    if (!uri) {throw new Error('The camera gave no photo');}
    return {uri: fileUri(uri), name};
  } finally {clearTimeout(timer);}
};

export interface CaptureTexts {
  /** Opens the camera. */
  start: string;
  /** How to take a good photo. */
  hint: string;
  /** What to check before the photo is used. */
  check: string;
  /** Why the camera permission is needed. */
  denied: string;
  /** Describes the photo to a screen reader. */
  photo: string;
}
interface Props {
  busy: boolean;
  camera: 'front' | 'back';
  texts: CaptureTexts;
  icon: IconName;
  /** A page has to be readable in the preview, so it gets the whole width and is not cropped. */
  wide?: boolean;
  /** Why the last try to use the photo failed. */
  problem?: string | null;
  /** Shown under the photo. */
  note?: string;
  onSubmit: (photo: CapturedPhoto) => void;
  /** The user threw the photo away, so an error about it no longer applies. */
  onRetake?: () => void;
}
/** The camera, then a preview where the user keeps the photo or takes another. The photo file is deleted on a retake and when this closes. */
export const PhotoCapture = ({busy, camera: side, texts, icon, wide, problem, note, onSubmit, onRetake}: Props) => {
  const camera = useRef<CameraApi>(null);
  const [started, setStarted] = useState(false);
  const [permission, setPermission] = useState<Permission>('unknown');
  const [taking, setTaking] = useState(false);
  const [photo, setPhoto] = useState<CapturedPhoto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const open = useRef(true);
  useEffect(() => {open.current = true; return () => {open.current = false;};}, []);
  useEffect(() => (photo ? () => {deletePhoto(photo.uri);} : undefined), [photo]);

  const ask = async () => {
    setStarted(true); setError(null);
    // iOS asks by itself when the camera view opens.
    if (Platform.OS !== 'android') {setPermission('granted'); return;}
    const res = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.CAMERA);
    setPermission(res === PermissionsAndroid.RESULTS.GRANTED ? 'granted' : 'denied');
  };
  /** Reads the permission without asking. iOS answers -1 while its question is still open, so only `false` is a refusal. */
  const recheck = useCallback(async () => {
    if (Platform.OS === 'android') {
      if (await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.CAMERA)) {setPermission('granted');}
    } else if ((await camera.current?.checkDeviceCameraAuthorizationStatus()) === false) {setPermission('denied');}
  }, []);
  const live = started && permission === 'granted' && !photo;
  useEffect(() => {if (live) {recheck().catch(() => {});}}, [live, recheck]);
  // Coming back from the permission question or from the phone's settings.
  useEffect(() => {
    if (!started) {return;}
    const sub = AppState.addEventListener('change', state => {if (state === 'active') {recheck().catch(() => {});}});
    return () => sub.remove();
  }, [started, recheck]);

  const take = async () => {
    if (!camera.current || taking) {return;}
    setTaking(true); setError(null);
    try {
      const taken = await capture(camera.current);
      if (!open.current) {deletePhoto(taken.uri); return;}
      setPhoto(taken);
    } catch {setError('Could not take the photo. Try again.');}
    setTaking(false);
  };
  const retake = () => {setPhoto(null); setError(null); onRetake?.();};

  if (permission === 'denied') {
    return (
      <Card>
        <Text color="muted">{texts.denied}</Text>
        <Button label="Open settings" onPress={() => {Linking.openSettings().catch(() => {});}} />
        <Button variant="link" label="Try again" onPress={ask} />
      </Card>
    );
  }
  return (
    <View style={styles.wrap}>
      <View style={[styles.frame, wide && styles.wide, wide && !live && !photo && styles.closed]}>
        {photo ? <Image source={{uri: photo.uri}} style={styles.fill} resizeMode={wide ? 'contain' : 'cover'} accessibilityLabel={texts.photo} />
          : live ? <Camera ref={camera} style={styles.fill} cameraType={side === 'front' ? CameraType.Front : CameraType.Back} onError={() => setError('The camera could not start. Go back and try again.')} />
            : <Icon name={icon} color="muted" size={size.coinXl} />}
      </View>
      {error ?? problem ? <Text color="bad" center>{error ?? problem}</Text> : null}
      <Text color="muted" center>{photo ? texts.check : texts.hint}</Text>
      {photo ? (
        <>
          {note ? <Text variant="small" color="muted" center>{note}</Text> : null}
          <Button label="Use this photo" loading={busy} onPress={() => onSubmit(photo)} />
          <Button variant="ghost" label="Retake" disabled={busy} onPress={retake} />
        </>
      ) : live ? <Button label="Take photo" loading={taking} onPress={take} />
        : <Button label={texts.start} onPress={ask} />}
    </View>
  );
};
const styles = StyleSheet.create({
  wrap: {alignItems: 'center', gap: space.md},
  frame: {width: size.qrFrame, aspectRatio: 3 / 4, borderRadius: radius.lg, overflow: 'hidden', borderWidth: size.border * 2, borderColor: colors.copper, alignItems: 'center', justifyContent: 'center'},
  wide: {width: '100%'},
  // Until the camera opens there is nothing to see, so the other choices stay on the first screen.
  closed: {aspectRatio: 2},
  fill: {width: '100%', height: '100%'},
});
