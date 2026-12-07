import type { Category, GameListResponse } from '@/lib/types';
import { getApiInternalUrl } from '@/lib/i18n/server';
import { fetchJsonISR, PORTAL_REVALIDATE_SECONDS } from '@/lib/seo';
import type { CollectionDef } from '@/lib/collections';

export const COLLECTION_PAGE_SIZE = 48;

export interface CollectionPageData {
  games: GameListResponse['items'];
  total: number;
  categories: Category[];
}

/** Translate a collection definition into a public games API query string. */
export function buildCollectionGamesUrl(collection: CollectionDef, page = 1): string {
  const apiUrl = getApiInternalUrl();
  const sp = new URLSearchParams();
  if (collection.query.q) sp.set('q', collection.query.q);
  if (collection.query.category) sp.set('category', collection.query.category);
  if (collection.query.tag) sp.set('tag', collection.query.tag);
  if (collection.query.mobileOnly) sp.set('mobileOnly', 'true');
  if (collection.query.sort) sp.set('sort', collection.query.sort);
  sp.set('page', String(page));
  sp.set('pageSize', String(COLLECTION_PAGE_SIZE));
  return `${apiUrl}/api/games?${sp.toString()}`;
}

/** Same filters, but only the total is needed — keep the payload to one row. */
export function buildCollectionCountUrl(collection: CollectionDef): string {
  return buildCollectionGamesUrl(collection, 1).replace(
    `pageSize=${COLLECTION_PAGE_SIZE}`,
    'pageSize=1',
  );
}

export async function loadCollectionTotal(collection: CollectionDef): Promise<number> {
  const res = await fetchJsonISR<GameListResponse>(
    buildCollectionCountUrl(collection),
    PORTAL_REVALIDATE_SECONDS,
  );
  return res.total;
}

export async function loadCollectionPageData(
  collection: CollectionDef,
  page = 1,
): Promise<CollectionPageData> {
  const apiUrl = getApiInternalUrl();
  const [gamesRes, catRes] = await Promise.all([
    fetchJsonISR<GameListResponse>(
      buildCollectionGamesUrl(collection, page),
      PORTAL_REVALIDATE_SECONDS,
    ),
    fetchJsonISR<{ items: Category[] }>(`${apiUrl}/api/categories`, PORTAL_REVALIDATE_SECONDS),
  ]);

  return {
    games: gamesRes.items,
    total: gamesRes.total,
    categories: catRes.items,
  };
}
