import type {RootState} from '../../app/store';
import {LoanApplication} from './types';

const NONE: LoanApplication[] = [];
export const selectLoans = (s: RootState) => s.loans;
/** State saved by an older version of the app has no applications. */
export const selectApplications = (s: RootState): LoanApplication[] => s.loans.applications ?? NONE;
