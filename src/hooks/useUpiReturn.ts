import {useEffect} from 'react';
import {Linking} from 'react-native';
import {openWhenReady} from '../services/push';

const RETURN_LINK = /^kamalo:\/\/upi\/callback(?:[/?#]|$)/i;
const readRequestId = (url: string): string | undefined => {
  const found = /[?&]requestId=([^&#]+)/.exec(url)?.[1];
  try {return found && decodeURIComponent(found);} catch {return undefined;}
};
/** Any app can open this link, so only the request ID is taken from it. The UPI screen asks the server what happened. */
const onLink = (url?: string | null) => {
  if (!url || !RETURN_LINK.test(url)) {return;}
  // When the UPI screen is open already, this gives it the ID.
  openWhenReady({screen: 'CardUpi', params: {returned: true, requestId: readRequestId(url)}});
};

/** Opens the UPI screen when the Zokudo app sends the user back, also when the phone had closed this app. */
export const useUpiReturn = (enabled: boolean) => {
  useEffect(() => {
    if (!enabled) {return;}
    const sub = Linking.addEventListener('url', ({url}) => onLink(url));
    Linking.getInitialURL().then(onLink).catch(() => {});
    return () => sub?.remove();
  }, [enabled]);
};
