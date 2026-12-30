/** What the server returns when a HyperVerge check starts. The token is short-lived. The HyperVerge app key stays on the server. */
export interface HyperKycSession {accessToken: string; workflowId: string; transactionId: string}

/** How the HyperVerge screens closed. Only for choosing what to tell the user. `problem` is missing when the user just left. */
export interface HyperKycClosed {finished: boolean; problem?: string}

const FINISHED = ['auto_approved', 'auto_declined', 'needs_review'];
const CONNECTION = 'The connection was lost. Check your internet and try again.';
const PERMISSION = 'Allow the camera and the other permissions of the check in your phone settings, then try again.';
/** The SDK's error codes that the user can do something about. */
const PROBLEMS: Record<number, string> = {
  105: 'Verification could not open. Update the app and try again.',
  106: PERMISSION,
  107: 'The camera did not work. Close other apps that use it and try again.',
  108: PERMISSION,
  110: CONNECTION,
  111: CONNECTION,
  113: 'Your face was not clear. Try again in good light.',
  114: 'This check does not work on a rooted phone.',
  118: 'Your phone storage is full. Free some space and try again.',
  126: 'Accept the consent in the check to finish it.',
};
const USER_CANCELLED = 103;

const readClosed = (result: {status?: string; errorCode?: number} | null | undefined): HyperKycClosed => {
  if (FINISHED.includes(result?.status ?? '')) {return {finished: true};}
  if (result?.status !== 'error' || result.errorCode === USER_CANCELLED) {return {finished: false};}
  return {finished: false, problem: PROBLEMS[result.errorCode ?? 0] ?? 'Something went wrong in the check. Try again.'};
};

/**
 * Opens the HyperVerge screens and resolves when they close. The answer never says approved or declined: the SDK's
 * result can be empty on Android and could be forged on the phone, so only the server says how the check ended. The
 * SDK's result also holds personal details, so it must not be logged.
 */
export const openHyperKyc = ({accessToken, workflowId, transactionId}: HyperKycSession, lang: 'en' | 'hi'): Promise<HyperKycClosed> =>
  new Promise((resolve, reject) => {
    try {
      // Loaded here, not at the top: the native module exists only in a build made after the package was added.
      const sdk = require('react-native-hyperkyc-sdk').default as {launch: (config: object, done: (result: Parameters<typeof readClosed>[0]) => void) => void};
      // The app is always dark. The SDK is light unless it is told otherwise.
      sdk.launch({accessToken, workflowId, transactionId, defaultLangCode: lang, themeMode: 'DARK'}, result => resolve(readClosed(result)));
    } catch {reject(new Error('Verification could not open. Update the app and try again.'));}
  });
