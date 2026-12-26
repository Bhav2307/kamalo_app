import {KycLevel, Lang} from '../../types/models';

export interface AuthState {
  loggedIn: boolean; onboarded: boolean; token: string | null; refreshToken: string | null; requestId: string | null; phone: string; name: string; email: string;
  kyc: KycLevel; pan: string; lang: Lang; interests: string[];
  prefs: {offers: boolean; coins: boolean; payments: boolean; auto: boolean};
  failNext: boolean; status: 'idle' | 'loading' | 'error'; error: string | null;
}
