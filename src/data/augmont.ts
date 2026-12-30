export type GoldPage = 'about' | 'faqs' | 'terms';
/**
 * Texts that Augmont must supply. While `text` is null the page says that it is not ready.
 * Fill all three, and the blanks for the partner's name in the terms, before the module goes live.
 */
export const AUGMONT_PAGES: Record<GoldPage, {title: string; text: string | null}> = {
  about: {title: 'About Us', text: null},
  faqs: {title: 'FAQs', text: null},
  terms: {title: 'Terms & Conditions', text: null},
};
