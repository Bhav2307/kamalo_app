/** The last 100 calls, kept in memory, for the API activity screen. */
import {ApiLogEntry, onApiCall} from './apiClient';

const entries: ApiLogEntry[] = [];
onApiCall(e => {entries.unshift(e); entries.length = Math.min(entries.length, 100);});
export const apiLog = () => entries;
export const clearSelection = () => '';
