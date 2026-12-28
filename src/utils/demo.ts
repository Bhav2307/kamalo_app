import {env} from '../services/env';

/** Prefilled form values belong to the demo only. With a server the field starts empty. */
export const demoValue = (value: string): string => (env.useMock ? value : '');
