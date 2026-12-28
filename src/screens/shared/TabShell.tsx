import React, {ReactNode} from 'react';
import {useNavigation} from '@react-navigation/native';
import {DOCK_SPACE} from '../../components/organisms/BottomTabBar';
import {Header} from '../../components/organisms/Header';
import {ScreenLayout} from '../../components/templates/ScreenLayout';
import {selectUnread} from '../../features/notifications/selectors';
import {selectCoins} from '../../features/rewards/selectors';
import {useAppSelector} from '../../hooks';
import {coinValue, fmt, inr} from '../../utils/format';
import {hasSilver, silverPct} from '../../utils/rules';

export const TabShell = ({children, onRefresh, refreshing, motion}: {children: ReactNode; onRefresh?: () => void; refreshing?: boolean; motion?: boolean}) => {
  const nav = useNavigation();
  const coins = useAppSelector(selectCoins);
  const unread = useAppSelector(selectUnread);
  return (
    <ScreenLayout onRefresh={onRefresh} refreshing={refreshing} motion={motion} bottomSpace={DOCK_SPACE}
    header={
      <Header coins={fmt(coins)} value={inr(coinValue(coins))} unread={unread}
        tier={hasSilver(coins) ? 'Silver' : `${Math.floor(silverPct(coins))}% Silver`}
        onSearch={() => nav.navigate('Tabs', {screen: 'Shop'})} onNotifications={() => nav.navigate('Notifications')}
        onProfile={() => nav.navigate('Profile')} onCoins={() => nav.navigate('RedeemSheet')} onTier={() => nav.navigate('Tabs', {screen: 'Fincado'})} />
    }
    >
      {children}
    </ScreenLayout>
  );
};
