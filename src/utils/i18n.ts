import hi from '../assets/hi.json';

/**
 * Keys are the English texts. `{n}` stands for a number or an amount, `{}` for anything. In the translation, {0} is the
 * first of them, {1} the second and so on. Capital letters make no difference.
 */
const table = new Map(Object.entries(hi as Record<string, string>).map(([k, v]) => [k.toLowerCase(), v]));

interface Pattern {find: RegExp; to: string; fixed: number}
const HOLE = /\{n?\}/g;
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const toPattern = ([key, to]: [string, string]): Pattern => {
  const holes = key.match(HOLE) ?? [];
  const source = key.split(HOLE).map((part, i) => escape(part) + (i < holes.length ? (holes[i] === '{n}' ? '([-+]?₹?\\d[\\d,.]*|—)' : '(.+?)') : '')).join('');
  return {find: new RegExp(`^${source}$`, 'is'), to, fixed: key.replace(HOLE, '').length};
};
/** Made on first use, so that English users do not pay for it. The most exact pattern comes first. */
let patterns: Pattern[] | null = null;
const getPatterns = () => (patterns ??= Object.entries(hi as Record<string, string>).filter(([k]) => k.search(HOLE) >= 0).map(toPattern).sort((a, b) => b.fixed - a.fixed));

const find = (text: string): string => {
  const exact = table.get(text.toLowerCase());
  if (exact !== undefined) {return exact;}
  // A line such as "₹500 · Paid" is made of parts that are translated one by one.
  if (text.includes(' · ')) {return text.split(' · ').map(find).join(' · ');}
  for (const p of getPatterns()) {
    const m = p.find.exec(text);
    if (m) {return p.to.replace(/\{(\d)\}/g, (_, i) => {const part = m[Number(i) + 1]; return table.get(part.toLowerCase()) ?? part;});}
  }
  return text;
};

/** Texts repeat a lot, and numbers that count up make many new ones, so the memory is emptied when it is full. */
const known = new Map<string, string>();
const MAX_KNOWN = 1000;
/** A text without a translation, such as a name or a text from the server, stays as it is. */
export const translate = (text: string, lang: string): string => {
  if (lang !== 'hi' || !/[a-z]/i.test(text)) {return text;}
  const before = known.get(text);
  if (before !== undefined) {return before;}
  const [, lead, core, trail] = /^(\s*)(.*?)(\s*)$/s.exec(text)!;
  const done = lead + find(core) + trail;
  if (known.size >= MAX_KNOWN) {known.clear();}
  known.set(text, done);
  return done;
};
