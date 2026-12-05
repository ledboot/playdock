const EXACT_PUBLIC_PATHS = new Set([
  '/',
  '/zh',
  '/about',
  '/privacy',
  '/terms',
  '/contact',
]);

const GTM_ID_RE = /^GTM-[A-Z0-9]{4,16}$/;

/** Normalize and validate a Google Tag Manager container ID (returns "" if invalid). */
export function normalizeGtmContainerId(raw: string | null | undefined): string {
  if (!raw) return '';
  const clean = raw.trim().toUpperCase();
  return GTM_ID_RE.test(clean) ? clean : '';
}

export function isPublicPortalPathname(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  const normalized =
    pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
  if (EXACT_PUBLIC_PATHS.has(normalized)) return true;
  return normalized.startsWith('/category/') || normalized.startsWith('/games/');
}
