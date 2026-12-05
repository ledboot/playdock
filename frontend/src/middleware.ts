import { NextResponse, type NextRequest } from 'next/server';

const GSC_HTML_FILE_RE = /^\/(google[a-z0-9]{6,64}\.html)$/i;
const INDEXNOW_KEY_RE = /^\/([a-f0-9]{32})\.txt$/i;

export function middleware(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;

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

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-playdock-pathname', pathname);

  if (pathname === '/zh' || pathname === '/zh/') {
    requestHeaders.set('x-playdock-lang', 'zh');
    const rewriteUrl = request.nextUrl.clone();
    rewriteUrl.pathname = '/';
    rewriteUrl.search = '?lang=zh';
    return NextResponse.rewrite(rewriteUrl, {
      request: {
        headers: requestHeaders,
      },
    });
  }

  const langParam = searchParams.get('lang')?.trim().toLowerCase();
  if (langParam === 'zh' || langParam === 'zh-cn' || langParam === 'en' || langParam === 'en-us') {
    requestHeaders.set('x-playdock-lang', langParam.startsWith('zh') ? 'zh' : 'en');
    return NextResponse.next({
      request: {
        headers: requestHeaders,
      },
    });
  }

  return NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|api/|seo-verify/|uploads/|covers/|hosted-games/|brand/|favicon\\.ico|icon\\.svg|apple-icon\\.png).*)',
  ],
};
