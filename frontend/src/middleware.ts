import { NextResponse, type NextRequest } from 'next/server';

const GSC_HTML_FILE_RE = /^\/(google[a-z0-9]{6,64}\.html)$/i;
const INDEXNOW_KEY_RE = /^\/([a-f0-9]{32})\.txt$/i;
const SINGLE_SEGMENT_ADMIN_RE = /^\/[a-zA-Z0-9_-]{6,64}$/;
const CATEGORY_ROOT_RE = /^\/category\/([^/]+)$/;

const EXACT_PORTAL_PATHS = new Set([
  '/',
  '/christmas-games',
  '/about',
  '/privacy',
  '/terms',
  '/contact',
]);

const GAME_PATH_RE = /^\/games\/[^/]+$/;
const CATEGORY_PATH_RE = /^\/category\/[^/]+(?:\/page\/[^/]+)?$/;
const COLLECTION_PATH_RE = /^\/collections\/[^/]+$/;

function isPortalUnprefixedPath(p: string): boolean {
  if (EXACT_PORTAL_PATHS.has(p)) return true;
  return (
    GAME_PATH_RE.test(p) ||
    CATEGORY_PATH_RE.test(p) ||
    COLLECTION_PATH_RE.test(p)
  );
}

export function middleware(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;

  if (pathname === '/intl' || pathname.startsWith('/intl/')) {
    const blockedUrl = request.nextUrl.clone();
    blockedUrl.pathname = '/intl/en/__not_found__';
    blockedUrl.search = '';
    return NextResponse.rewrite(blockedUrl);
  }

  const gscMatch = GSC_HTML_FILE_RE.exec(pathname);
  if (gscMatch) {
    const rewriteUrl = request.nextUrl.clone();
    rewriteUrl.pathname = `/seo-verify/google/${encodeURIComponent(gscMatch[1])}`;
    rewriteUrl.search = '';
    return NextResponse.rewrite(rewriteUrl);
  }

  const indexNowMatch = INDEXNOW_KEY_RE.exec(pathname);
  if (indexNowMatch) {
    const rewriteUrl = request.nextUrl.clone();
    rewriteUrl.pathname = `/seo-verify/indexnow/${encodeURIComponent(indexNowMatch[1])}`;
    rewriteUrl.search = '';
    return NextResponse.rewrite(rewriteUrl);
  }

  const cleanPath =
    pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
  const isZhPrefix = cleanPath === '/zh' || cleanPath.startsWith('/zh/');
  const unprefixedPath = isZhPrefix
    ? cleanPath === '/zh'
      ? '/'
      : cleanPath.slice(3) || '/'
    : cleanPath;

  if (!isPortalUnprefixedPath(unprefixedPath)) {
    if (!isZhPrefix && SINGLE_SEGMENT_ADMIN_RE.test(cleanPath)) {
      return NextResponse.next();
    }
    const notFoundUrl = request.nextUrl.clone();
    notFoundUrl.pathname = `/intl/${isZhPrefix ? 'zh' : 'en'}/__not_found__`;
    notFoundUrl.search = '';
    return NextResponse.rewrite(notFoundUrl);
  }

  // Canonicalize legacy `?lang=zh|en` and `?page=N` query params into path-based URLs via 301
  const rawLang = searchParams.get('lang')?.trim().toLowerCase();
  const parsedExplicitLang =
    rawLang === 'zh' || rawLang?.startsWith('zh-')
      ? 'zh'
      : rawLang === 'en' || rawLang?.startsWith('en-')
        ? 'en'
        : null;

  const catMatch = CATEGORY_ROOT_RE.exec(unprefixedPath);
  const hasLegacyPage = Boolean(catMatch && searchParams.has('page'));
  const parsedPage = hasLegacyPage
    ? Number.parseInt(searchParams.get('page') || '', 10)
    : Number.NaN;

  if (parsedExplicitLang !== null || hasLegacyPage) {
    const targetLocale = parsedExplicitLang ?? (isZhPrefix ? 'zh' : 'en');
    const targetBase = hasLegacyPage && catMatch
      ? parsedPage >= 2
        ? `/category/${catMatch[1]}/page/${parsedPage}`
        : `/category/${catMatch[1]}`
      : unprefixedPath;

    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname =
      targetLocale === 'zh'
        ? targetBase === '/'
          ? '/zh'
          : `/zh${targetBase}`
        : targetBase;

    const nextParams = new URLSearchParams(searchParams.toString());
    if (parsedExplicitLang !== null) nextParams.delete('lang');
    if (hasLegacyPage) nextParams.delete('page');
    const qs = nextParams.toString();
    redirectUrl.search = qs ? `?${qs}` : '';
    return NextResponse.redirect(redirectUrl, 301);
  }

  // Public portal paths are rewritten cleanly via `next.config.ts` `beforeFiles`
  // so Next.js `AppPageRouteModule` matches `prerenderManifest.dynamicRoutes` and serves ISR.
  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|api/|seo-verify/|uploads/|covers/|hosted-games/|brand/|favicon\\.ico|icon\\.svg|apple-icon\\.png|manifest\\.webmanifest|robots\\.txt|sitemap\\.xml|ads\\.txt|llms\\.txt|llms-full\\.txt|opengraph-image).*)',
  ],
};
