import type {RootState} from '../../app/store';
export const selectNotices = (s: RootState) => s.notifications.items;
export const selectUnread = (s: RootState) => s.notifications.items.some(n => !n.read);
export const selectBanner = (s: RootState) => s.notifications.banner;
export const selectToast = (s: RootState) => s.notifications.toast;
