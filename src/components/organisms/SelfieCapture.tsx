import React from 'react';
import {CapturedPhoto, CaptureTexts, PhotoCapture} from './PhotoCapture';

export type SelfiePhoto = CapturedPhoto;
const TEXTS: CaptureTexts = {
  start: 'Start selfie check',
  hint: 'Keep your face inside the frame, in good light. Remove a cap or sunglasses.',
  check: 'Is your face clear and fully visible?',
  denied: 'Camera permission is off. Allow camera access for KAMALO to take your selfie.',
  photo: 'Your selfie',
};
interface Props {
  busy: boolean;
  /** Shown under the photo. */
  note?: string;
  onSubmit: (photo: SelfiePhoto) => void;
  /** The user threw the photo away, so an error about it no longer applies. */
  onRetake?: () => void;
}
export const SelfieCapture = (props: Props) => <PhotoCapture camera="front" icon="user" texts={TEXTS} {...props} />;
