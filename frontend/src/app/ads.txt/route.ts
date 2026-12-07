import { NextResponse } from 'next/server';
import { getApiInternalUrl } from '@/lib/i18n/server';
import { PORTAL_REVALIDATE_SECONDS } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const res = await fetch(`${getApiInternalUrl()}/api/seo/ads-txt`, {
      next: { revalidate: PORTAL_REVALIDATE_SECONDS },
    });
    if (res.ok) {
      const text = await res.text();
      return new NextResponse(text, {
        status: 200,
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400',
        },
      });
    }
  } catch {
    // Fallback below
  }

  return new NextResponse('# PlayDock (playdock.top) ads.txt\n', {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=60',
    },
  });
}
