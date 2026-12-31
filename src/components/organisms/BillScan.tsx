import React, {useEffect, useRef, useState} from 'react';
import {BackHandler, Image, StyleSheet} from 'react-native';
import {scanBill, ScannedBill} from '../../features/bills/api';
import {deletePhoto} from '../../services/image';
import {PickedFile, pickPdf, pickPhoto} from '../../services/pickFile';
import {radius} from '../../theme';
import {Button, Text} from '../atoms';
import {Card, Row} from '../molecules';
import {CaptureTexts, PhotoCapture} from './PhotoCapture';

const TEXTS: CaptureTexts = {
  start: 'Open camera',
  hint: 'Put the whole bill inside the frame, flat and in good light.',
  check: 'Is the customer number sharp and easy to read?',
  denied: 'Camera permission is off. Allow camera access for KAMALO to take a photo of your bill.',
  photo: 'Your bill',
};

interface Props {
  billerCode: string;
  onScanned: (bill: ScannedBill) => void;
  /** The user wants to type the number. */
  onClose: () => void;
}
/** A photo from the camera or the gallery, or a PDF, that the server reads the customer number from. Nothing is sent before the user confirms the file. */
export const BillScan = ({billerCode, onScanned, onClose}: Props) => {
  const [file, setFile] = useState<PickedFile | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const open = useRef(true);
  const picking = useRef(false);
  useEffect(() => {open.current = true; return () => {open.current = false;};}, []);
  useEffect(() => (file ? () => {deletePhoto(file.uri);} : undefined), [file]);
  // The phone's back button closes the scan, not the whole bill screen.
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {close.current(); return true;});
    return () => sub.remove();
  }, []);

  const choose = async (from: () => Promise<PickedFile | null>) => {
    if (picking.current) {return;}
    picking.current = true; setError(null);
    try {
      const picked = await from();
      if (picked && !open.current) {deletePhoto(picked.uri);} else if (picked) {setFile(picked);}
    } catch (e) {if (open.current) {setError((e as Error).message);}}
    picking.current = false;
  };
  const send = async (bill: PickedFile) => {
    if (busy) {return;}
    setBusy(true); setError(null);
    try {
      const found = await scanBill(billerCode, bill);
      // An answer that comes after the user has left must not fill in another biller's form.
      if (open.current) {onScanned(found);}
    } catch (e) {
      if (open.current) {setError((e as Error).message); setBusy(false);}
    }
  };

  return (
    <>
      {file ? (
        <>
          {file.kind === 'photo' ? <Image source={{uri: file.uri}} style={styles.preview} resizeMode="contain" accessibilityLabel={TEXTS.photo} />
            : <Card><Row label="PDF" value={file.name} /></Card>}
          {error ? <Text color="bad" center>{error}</Text> : null}
          <Button label="Read this bill" loading={busy} onPress={() => send(file)} />
          <Button variant="ghost" label="Choose another" disabled={busy} onPress={() => {setFile(null); setError(null);}} />
        </>
      ) : (
        <>
          <PhotoCapture camera="back" icon="receipt" wide texts={TEXTS} busy={busy} problem={error} onSubmit={photo => send({...photo, kind: 'photo'})} onRetake={() => setError(null)} />
          <Button variant="ghost" label="Choose from gallery" disabled={busy} onPress={() => choose(pickPhoto)} />
          <Button variant="ghost" label="Choose a PDF" disabled={busy} onPress={() => choose(pickPdf)} />
        </>
      )}
      <Text variant="small" color="muted" center>Your bill is sent to Google Gemini to read the customer number. We do not save the file.</Text>
      <Button variant="link" label="Type the number instead" onPress={onClose} />
    </>
  );
};
const styles = StyleSheet.create({
  preview: {width: '100%', aspectRatio: 3 / 4, borderRadius: radius.lg},
});
