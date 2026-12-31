import {errorCodes, isErrorWithCode, pick, types} from '@react-native-documents/picker';
import {launchImageLibrary} from 'react-native-image-picker';

export interface PickedFile {uri: string; name: string; kind: 'photo' | 'pdf'; /** In bytes, when the phone knows it. */ size?: number}

/** The phone's own photo picker, so the app needs no permission. Null when the user closes it. */
export const pickPhoto = async (): Promise<PickedFile | null> => {
  const res = await launchImageLibrary({mediaType: 'photo', selectionLimit: 1, assetRepresentationMode: 'compatible'});
  if (res.didCancel) {return null;}
  const asset = res.assets?.[0];
  if (res.errorCode || !asset?.uri) {throw new Error('Could not open your photos. Try again.');}
  return {uri: asset.uri, name: asset.fileName ?? 'bill.jpg', kind: 'photo'};
};

/** The phone's own file picker, showing PDFs only. Null when the user closes it. */
export const pickPdf = async (): Promise<PickedFile | null> => {
  try {
    const [file] = await pick({type: types.pdf});
    return {uri: file.uri, name: file.name ?? 'bill.pdf', kind: 'pdf', ...(file.size ? {size: file.size} : {})};
  } catch (e) {
    if (isErrorWithCode(e) && e.code === errorCodes.OPERATION_CANCELED) {return null;}
    throw new Error('Could not open your files. Try again.');
  }
};
