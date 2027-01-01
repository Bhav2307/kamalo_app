import {api} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';
import type {Launch, LaunchSpin, LaunchStatus} from './types';

const num = (v: unknown, or = 0): number => (typeof v === 'number' && Number.isFinite(v) ? v : or);
const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const time = (v: unknown): number | null => {const t = Date.parse(str(v)); return Number.isFinite(t) ? t : null;};

export interface ServerLaunch {
  id?: string; title?: string; status?: string; starts_at?: string; ends_at?: string;
  product?: {id?: string; name?: string; price?: number; old_price?: number; image?: string | null; art?: string};
  max_discount_pct?: number; slices?: {percent?: number; chance_percent?: number}[];
  draw?: {prize?: string; winners?: number; drawn_at?: string | null; names?: string[]} | null;
  me?: {spin?: number | null; can_spin?: boolean; price?: number; discount_used?: boolean; entered?: boolean; won?: boolean};
}
const STATUSES: LaunchStatus[] = ['upcoming', 'live', 'ended', 'drawn', 'off'];

/** Null without the parts that nothing can be shown or sold without. A status this app does not know sells nothing. */
export const toLaunch = (l: ServerLaunch): Launch | null => {
  const {product: p, draw: d, me} = l;
  const startsAt = time(l.starts_at);
  const endsAt = time(l.ends_at);
  if (!l.id || !p?.id || !p.name || startsAt === null || endsAt === null) {return null;}
  const price = num(p.price);
  return {
    id: l.id, title: str(l.title), status: STATUSES.find(s => s === l.status) ?? 'off', startsAt, endsAt,
    product: {id: p.id, name: p.name, price, oldPrice: num(p.old_price), image: /^https?:/.test(str(p.image)) ? str(p.image) : null, art: str(p.art)},
    maxPct: num(l.max_discount_pct), slices: (l.slices ?? []).map(s => ({percent: num(s.percent), chance: num(s.chance_percent)})),
    draw: d?.prize ? {prize: d.prize, winners: num(d.winners, 1), drawnAt: time(d.drawn_at), names: d.names ?? []} : null,
    me: {spin: typeof me?.spin === 'number' ? me.spin : null, canSpin: !!me?.can_spin, price: num(me?.price, price), discountUsed: !!me?.discount_used, entered: !!me?.entered, won: !!me?.won},
  };
};
/** How far the clock of the phone is behind the server. */
const skewOf = (serverTime?: string): number => {const t = time(serverTime); return t === null ? 0 : t - Date.now();};

export const getLaunches = async (): Promise<{items: Launch[]; skew: number}> => {
  const res = await api.get<{items?: ServerLaunch[]; server_time?: string} | null>(endpoints.launches);
  return {items: (res?.items ?? []).map(toLaunch).filter((l): l is Launch => !!l), skew: skewOf(res?.server_time)};
};
export const getLaunch = async (id: string): Promise<{launch: Launch | null; skew: number}> => {
  const res = await api.get<(ServerLaunch & {server_time?: string}) | null>(endpoints.launch(id));
  return {launch: toLaunch(res ?? {}), skew: skewOf(res?.server_time)};
};
/** The server picks the result. The wheel only turns to it. */
export const spinLaunch = async (id: string): Promise<LaunchSpin & {price: number | null}> => {
  const r = await api.post<{slice?: number; percent?: number; price?: number} | null>(endpoints.launchSpin(id));
  return {slice: num(r?.slice, -1), percent: num(r?.percent), price: typeof r?.price === 'number' ? r.price : null};
};
