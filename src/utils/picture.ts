/** The link of a picture is signed anew in every answer, and each one works for an hour. */
const signedAt = (url: string): number | null => {
  const m = /[?&]X-Amz-Date=(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z/.exec(url);
  return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) : null;
};
/** Null for a link that does not say when it expires. */
const expiresAt = (url: string): number | null => {
  const from = signedAt(url);
  const seconds = /[?&]X-Amz-Expires=(\d+)/.exec(url)?.[1];
  return from === null || !seconds ? null : from + Number(seconds) * 1000;
};
/** A link is replaced this long before it stops working. */
const MARGIN_MS = 10 * 60000;
export const isExpiring = (url: string | null, now: number): boolean => {
  const end = url && expiresAt(url);
  return !!end && end - now < MARGIN_MS;
};
/** Keeps the old link of the same picture while it works, so that the picture is not loaded again and does not flicker. */
export const keepLink = (old: string | null | undefined, next: string | null): string | null => {
  const now = next && signedAt(next);
  return old && next && now && old.split('?')[0] === next.split('?')[0] && !isExpiring(old, now) ? old : next;
};
