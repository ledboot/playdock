import type { Category, GameListResponse } from '@/lib/types';
import { getApiInternalUrl } from '@/lib/i18n/server';
import type { CollectionDef } from '@/lib/collections';

export const COLLECTION_PAGE_SIZE = 48;

export interface CollectionPageData {
  games: GameListResponse['items'];
  total: number;
  categories: Category[];
}

const EMPTY_LIST: GameListResponse = {
  items: [],
  total: 0,
  page: 1,
  pageSize: COLLECTION_PAGE_SIZE,
  totalPages: 1,
};

async function fetchJsonSafe<T>(url: string, fallback: T): Promise<T> {
  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return fallback;
    return (await res.json()) as T;
  } catch {
    return fallback;
  }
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
  const res = await fetchJsonSafe<GameListResponse>(buildCollectionCountUrl(collection), EMPTY_LIST);
  return res.total;
}

export async function loadCollectionPageData(
  collection: CollectionDef,
  page = 1,
): Promise<CollectionPageData> {
  const apiUrl = getApiInternalUrl();
  const [gamesRes, catRes] = await Promise.all([
    fetchJsonSafe<GameListResponse>(buildCollectionGamesUrl(collection, page), EMPTY_LIST),
    fetchJsonSafe<{ items: Category[] }>(`${apiUrl}/api/categories`, { items: [] }),
  ]);

  return {
    games: gamesRes.items,
    total: gamesRes.total,
    categories: catRes.items,
  };
}
