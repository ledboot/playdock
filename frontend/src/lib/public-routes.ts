const EXACT_PUBLIC_PATHS = new Set([
  '/',
  '/zh',
  '/about',
  '/privacy',
  '/terms',
  '/contact',
]);

export function isPublicPortalPathname(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  const normalized =
    pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
  if (EXACT_PUBLIC_PATHS.has(normalized)) return true;
  return normalized.startsWith('/category/') || normalized.startsWith('/games/');
}
