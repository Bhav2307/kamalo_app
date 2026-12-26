import {LinkTarget} from '../types/models';
import {navigationRef} from './ref';

export const openLink = (link: LinkTarget) => {
  if (navigationRef.isReady()) {(navigationRef.navigate as (name: string, params?: object) => void)(link.screen, link.params);}
};
