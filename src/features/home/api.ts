import {api} from '../../services/apiClient';
import {endpoints} from '../../services/endpoints';
import {APP_CONFIG} from '../../data/catalog';
import type {CatalogPayload} from './catalog';

type List<T> = {items: T[]};
const items = <T>(p: Promise<List<T>>) => p.then(r => r.items);

/** The first four decide whether the home screen can be drawn. The rest only add to the catalogue and may fail. */
export const fetchHome = async (): Promise<CatalogPayload> => {
  const [banners, , boosters, giftcards] = await Promise.all([
    items<NonNullable<CatalogPayload['banners']>[number]>(api.get(endpoints.banners)), api.get(endpoints.hotOffers(APP_CONFIG.city)),
    items<NonNullable<CatalogPayload['boosters']>[number]>(api.get(endpoints.boosters)), items<NonNullable<CatalogPayload['giftcards']>[number]>(api.get(endpoints.giftcards)),
  ]);
  const [offers, products, merchants, billers, plans, autoItems, faqs, config, categories, content] = await Promise.allSettled([
    items<NonNullable<CatalogPayload['offers']>[number]>(api.get(endpoints.offers)), items<NonNullable<CatalogPayload['products']>[number]>(api.get(endpoints.products)),
    items<NonNullable<CatalogPayload['merchants']>[number]>(api.get(endpoints.catalogMerchants)), api.get<NonNullable<CatalogPayload['billers']>>(endpoints.billers),
    items<NonNullable<CatalogPayload['plans']>[number]>(api.get(endpoints.plans)), items<NonNullable<CatalogPayload['autoItems']>[number]>(api.get(endpoints.autoItems)),
    api.get<NonNullable<CatalogPayload['faqs']>>(endpoints.faqs),
    api.get<NonNullable<CatalogPayload['config']>>(endpoints.config), api.get<NonNullable<CatalogPayload['categories']>>(endpoints.categories),
    api.get<NonNullable<CatalogPayload['content']>>(endpoints.homeContent),
  ]);
  const ok = <T>(r: PromiseSettledResult<T>): T | undefined => (r.status === 'fulfilled' ? r.value : undefined);
  return {banners, boosters, giftcards, offers: ok(offers), products: ok(products), merchants: ok(merchants), billers: ok(billers), plans: ok(plans), autoItems: ok(autoItems), faqs: ok(faqs), config: ok(config), categories: ok(categories), content: ok(content)};
};
