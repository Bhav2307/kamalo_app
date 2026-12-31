import ImageResizer from '@bam.tech/react-native-image-resizer';
import {unlink} from '@dr.pogodin/react-native-fs';

/** The backend refuses photos over 5 MB. At this size a selfie is well under 1 MB and a face is still sharp. */
const MAX_SIDE = 1280;
const QUALITY = 80;
/** A bill has small print, so its copy is larger. It is still well under the 5 MB limit. */
export const BILL_PHOTO = {maxSide: 2400, quality: 85};
/** A smaller JPEG copy of a photo. The copy carries no location or other camera details. */
export const shrinkPhoto = async (uri: string, {maxSide, quality} = {maxSide: MAX_SIDE, quality: QUALITY}): Promise<string> =>
  (await ImageResizer.createResizedImage(uri, maxSide, maxSide, 'JPEG', quality, 0, undefined, false, {mode: 'contain', onlyScaleDown: true})).uri;

/** Removes a photo, or the app's own copy of a picked file, from the cache. A content:// file belongs to another app and is left alone. It never fails: a file that is already gone is fine. */
export const deletePhoto = async (uri: string): Promise<void> => {
  // Only ever a single photo or PDF, because deleting a folder would take everything in it.
  if (!/^file:\/\/.+\.(jpe?g|png|webp|hei[cf]|gif|bmp|pdf)$/i.test(uri)) {return;}
  try {await unlink(decodeURI(uri));} catch {/* already gone */}
};
