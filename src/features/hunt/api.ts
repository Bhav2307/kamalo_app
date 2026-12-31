import {api} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';
import {indiaDay} from '../../utils/format';
import type {Clue, ClueStep, Hunt, HuntCard, HuntPath, Leader, OpenResult, PastReward, SpinResult} from './types';

const num = (v: unknown, or = 0): number => (typeof v === 'number' && Number.isFinite(v) ? v : or);
const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const time = (v: unknown): number | null => {const t = Date.parse(str(v)); return Number.isFinite(t) ? t : null;};

interface ServerClueStep {text?: string; screen?: string}
interface ServerClue extends ServerClueStep {alternate?: ServerClueStep | null; expires_at?: string}
interface ServerCard {id?: string; type?: string; status?: string; title?: string; label?: string; coins?: number | null; expires_at?: string}
export interface ServerHunt {
  enabled?: boolean; min_amount?: number;
  daily_goal?: {completed?: number; total?: number; done?: boolean; reward_coins?: number; rewarded?: boolean; steps?: {id: string; title: string; done?: boolean}[]};
  spin?: {status?: string; payments_today?: number; payments_needed?: number; free_left?: number; slices?: {label?: string; coins?: number; color?: string}[]};
  cards?: ServerCard[]; clue?: ServerClue | null;
  week?: {days?: {date: string; paid?: boolean}[]; paid_days?: number; goal?: number; reward_coins?: number; done?: boolean};
  squad?: {paid_friends?: number; goal?: number; reward_coins?: number; done?: boolean};
  streak?: {count?: number; max?: number; done_today?: boolean};
}

const TITLES: Record<string, string> = {scratch: 'Scratch card', weekly: 'Weekly reward', week: 'Weekly reward', squad: 'Squad reward', spin: 'Spin', daily: 'Daily goal', daily_goal: 'Daily goal'};
const titleOf = (c: {title?: string; label?: string; type?: string}): string => c.title || TITLES[c.type ?? ''] || c.label || 'Reward';
const toStep = (c?: ServerClueStep | null): ClueStep | null => (c?.text ? {text: c.text, screen: str(c.screen)} : null);
const toClue = (c?: ServerClue | null): Clue | null => {
  const step = toStep(c);
  return step && {...step, alternate: toStep(c!.alternate), expires: time(c!.expires_at)};
};
/** Cards that are opened or out of date are not something to open. */
const SPENT = ['claimed', 'opened', 'expired', 'cancelled', 'revoked'];
const toCard = (c: ServerCard): HuntCard => ({id: c.id!, type: c.type ?? 'scratch', title: titleOf(c), coins: typeof c.coins === 'number' ? c.coins : null, expires: time(c.expires_at)});

/** Every part may be missing, so that one missing key never stops the screen. */
export const toHunt = (h: ServerHunt): Hunt => {
  const {daily_goal: g, spin: s, week: w, squad: q, streak: k} = h;
  const steps = (g?.steps ?? []).filter(x => !!x.title).map(x => ({id: x.id, title: x.title, done: !!x.done}));
  return {
    enabled: h.enabled === true, minAmount: num(h.min_amount), day: indiaDay(),
    goal: {completed: num(g?.completed, steps.filter(x => x.done).length), total: num(g?.total, steps.length), done: !!g?.done, coins: num(g?.reward_coins), rewarded: !!g?.rewarded, steps},
    spin: {status: str(s?.status), paidToday: num(s?.payments_today), needed: num(s?.payments_needed), freeLeft: num(s?.free_left),
      slices: (s?.slices ?? []).map(x => ({label: str(x.label), coins: num(x.coins), color: x.color || null}))},
    cards: (h.cards ?? []).filter(c => !!c.id && !SPENT.includes(c.status ?? '')).map(toCard), clue: toClue(h.clue),
    week: {days: w?.days ?? [], paidDays: num(w?.paid_days), goal: num(w?.goal), coins: num(w?.reward_coins), done: !!w?.done} as Hunt['week'],
    squad: {paid: num(q?.paid_friends), goal: num(q?.goal), coins: num(q?.reward_coins), done: !!q?.done},
    streak: {count: num(k?.count), max: num(k?.max), today: !!k?.done_today},
  };
};

export const getHunt = async (): Promise<Hunt> => toHunt(await api.get<ServerHunt | null>(endpoints.hunt) ?? {});
/** The server picks the result. The wheel only turns to it. */
export const spinWheel = async (): Promise<SpinResult> => {
  const r = await api.post<{coins?: number; slice?: number; label?: string; free?: boolean} | null>(endpoints.huntSpin);
  return {coins: num(r?.coins), slice: num(r?.slice, -1), label: str(r?.label), free: !!r?.free};
};
/** Safe to repeat: a card that is open already pays nothing more. */
export const openHuntCard = async (id: string): Promise<OpenResult> => {
  const r = await api.post<{coins?: number; clue?: ServerClue | null} | null>(endpoints.huntOpen(id));
  return {coins: num(r?.coins), clue: toClue(r?.clue)};
};

type Listed<T> = T[] | {items?: T[]; [key: string]: unknown} | null;
/** A list may come bare, as `items`, or under a name of its own. */
const rows = <T>(res: Listed<T>, ...names: string[]): T[] => {
  if (!res || Array.isArray(res)) {return res ?? [];}
  return ['items', ...names].map(n => res[n]).find((x): x is T[] => Array.isArray(x)) ?? [];
};

interface ServerPast extends ServerCard {at?: string; claimed_at?: string; opened_at?: string; created_at?: string}
export const getPastRewards = async (): Promise<PastReward[]> =>
  rows(await api.get<Listed<ServerPast>>(endpoints.huntRewards), 'rewards').map((r, i) => (
    {id: r.id ?? String(i), title: titleOf(r), coins: num(r.coins), ts: time(r.claimed_at ?? r.opened_at ?? r.at ?? r.created_at)}));

export type LeaderScope = 'all' | 'community';
interface ServerLeader {id?: string; user_id?: string; rank?: number; name?: string; coins?: number; me?: boolean; is_me?: boolean}
export const getLeaders = async (scope: LeaderScope): Promise<Leader[]> =>
  rows(await api.get<Listed<ServerLeader>>(endpoints.huntLeaderboard(scope)), 'leaderboard', 'leaders', 'entries').map((r, i) => {
    const rank = num(r.rank, i + 1);
    return {key: r.id ?? r.user_id ?? `${rank}-${i}`, rank, name: r.name || 'KAMALO user', coins: num(r.coins), me: !!(r.me ?? r.is_me)};
  });

interface ServerPath {id?: string; title?: string; name?: string; text?: string; progress?: number; goal?: number}
/** Empty until the admin switches the paths on. */
export const getPaths = async (): Promise<HuntPath[]> => {
  const res = await api.get<Listed<ServerPath> & {enabled?: boolean; silver?: ServerPath; gold?: ServerPath}>(endpoints.huntPaths);
  if (!res || (!Array.isArray(res) && !res.enabled)) {return [];}
  const named = (['silver', 'gold'] as const).flatMap(id => (res[id] ? [{id, title: id === 'silver' ? 'Silver path' : 'Gold path', ...res[id]}] : []));
  return [...rows<ServerPath>(res, 'paths'), ...named].map((p, i) => ({p, id: p.id ?? String(i), title: p.title || p.name || ''})).filter(x => !!x.title)
    .map(({p, id, title}) => ({id, title, text: str(p.text), progress: typeof p.progress === 'number' ? p.progress : null, goal: num(p.goal) > 0 ? num(p.goal) : null}));
};
