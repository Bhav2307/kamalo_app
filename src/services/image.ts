import ImageResizer from '@bam.tech/react-native-image-resizer';
import {unlink} from '@dr.pogodin/react-native-fs';

/** The backend refuses photos over 5 MB. At this size a selfie is well under 1 MB and a face is still sharp. */
const MAX_SIDE = 1280;
const QUALITY = 80;
/** A smaller JPEG copy of a photo. The copy carries no location or other camera details. */
export const shrinkPhoto = async (uri: string): Promise<string> =>
  (await ImageResizer.createResizedImage(uri, MAX_SIDE, MAX_SIDE, 'JPEG', QUALITY, 0, undefined, false, {mode: 'contain', onlyScaleDown: true})).uri;

/** Removes a photo from the app's cache. It never fails: a file that is already gone is fine. */
export const deletePhoto = async (uri: string): Promise<void> => {
  // Only ever a single photo file, because deleting a folder would take everything in it.
  if (!/^file:\/\/.+\.jpe?g$/i.test(uri)) {return;}
  try {await unlink(decodeURI(uri));} catch {/* already gone */}
};
