import hi from '../assets/hi.json';

const table = hi as Record<string, string>;
/** Same method as the original: only phrases that match the dictionary exactly are replaced. */
export const translate = (text: string, lang: string): string => (lang === 'hi' ? table[text] ?? text : text);
