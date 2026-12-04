import { NextResponse, type NextRequest } from 'next/server';
import { getApiInternalUrl } from '@/lib/i18n/server';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ key: string }> },
) {
  const { key } = await params;
  const cleanKey = key?.trim() || '';
  if (!cleanKey) {
    return new NextResponse('Not Found', { status: 404 });
  }
  try {
    const res = await fetch(
      `${getApiInternalUrl()}/api/seo/indexnow-key?key=${encodeURIComponent(cleanKey)}`,
      { cache: 'no-store' },
    );
    if (!res.ok) {
      return new NextResponse('Not Found', { status: 404 });
    }
    const text = await res.text();
    return new NextResponse(text, {
      status: 200,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'public, max-age=3600',
      },
    });
  } catch {
    return new NextResponse('Not Found', { status: 404 });
  }
}
