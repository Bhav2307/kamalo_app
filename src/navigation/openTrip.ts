import {CommonActions, NavigationState} from '@react-navigation/native';
import {navigationRef} from './ref';
import type {RootParams} from './types';

/** Steps of a booking that is over. Going back must not lead to them: they could offer to pay again, or book an old search. */
const DONE: string[] = ['Payment', 'TravelReview', 'Trip', 'FlightPassengers', 'FlightResults', 'BusPassengers', 'BusSeats', 'BusResults', 'HotelGuests', 'HotelOffers', 'HotelResults'];
const endBooking = (next: (kept: string[]) => {name: string; params?: object}[]) => {
  if (!navigationRef.isReady()) {return;}
  navigationRef.dispatch((state: NavigationState) => {
    const kept = state.routes.filter(r => !DONE.includes(r.name));
    const routes = [...kept, ...next(kept.map(r => r.name))];
    return CommonActions.reset({...state, routes, index: routes.length - 1} as Parameters<typeof CommonActions.reset>[0]);
  });
};
export const openTrip = (params: RootParams['Trip']) => endBooking(() => [{name: 'Trip', params}]);
/** Back to the search the booking came from, or to the start of travel. */
export const searchAgain = () => endBooking(kept => (['FlightSearch', 'BusSearch', 'HotelSearch', 'Travel'].includes(kept[kept.length - 1]) ? [] : [{name: 'Travel'}]));
