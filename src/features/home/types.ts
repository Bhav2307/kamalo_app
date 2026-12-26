export interface HomeState {status: 'loading' | 'ready' | 'error'; error: string | null; search: string; mart: string; shopMode: 'online' | 'offline'; shopCat: string; shopQuery: string}
