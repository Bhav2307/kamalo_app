import {api} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';
import type {ServerPayMethod} from '../home/catalog';
import type {ServerBreakdown, ServerJourney, ServerCard, ServerCommunity, ServerLedgerEntry, ServerLoan, ServerLot, ServerMandate, ServerNotice, ServerOrder, ServerShop, ServerTicket, ServerUser, ServerWalletEntry} from './types';

interface Balance {gold: {earn: number; silver_achievers: number}; streak: {count: number}}
interface Missions {treasure: {items: {done: boolean}[]}; drive: {items: {done: boolean}[]}}

export const getProfile = () => api.get<{user: ServerUser; wallet_balance: number}>(endpoints.profile);
export const getBalance = () => api.get<Balance>(endpoints.rewards);
export const getLots = () => api.get<ServerLot[]>(endpoints.lots);
export const getLedger = () => api.get<ServerLedgerEntry[]>(endpoints.ledger);
export const getBreakdown = () => api.get<ServerBreakdown>(endpoints.coinBreakdown);
export const getJourney = () => api.get<ServerJourney>(endpoints.coinJourney);
export const getMissions = () => api.get<Missions>(endpoints.missions);
export const getOrders = () => api.get<ServerOrder[]>(endpoints.orders);
export const getWallet = () => api.get<{active: boolean; balance: number; people?: {id: string; name: string}[]}>(endpoints.wallet);
export const getPassbook = () => api.get<ServerWalletEntry[]>(endpoints.passbook);
export const getMandates = () => api.get<{items: ServerMandate[]}>(endpoints.mandates);
export const getCard = () => api.get<ServerCard | null>(endpoints.cards);
export const getLoans = () => api.get<{loans: ServerLoan[]}>(endpoints.lendingProducts);
export const getShop = () => api.get<ServerShop | null>(endpoints.myShop);
export const getNotifications = () => api.get<{items: ServerNotice[]}>(endpoints.notifications);
export const getTickets = () => api.get<ServerTicket[]>(endpoints.myTickets);
export const getCommunity = () => api.get<ServerCommunity>(endpoints.autoCommunity);
export const getPayMethods = () => api.get<{items: ServerPayMethod[]}>(endpoints.payMethods);
