import { NextResponse, type NextRequest } from 'next/server';
import { getApiInternalUrl } from '@/lib/i18n/server';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ file: string }> },
) {
  const { file } = await params;
  const cleanFile = file?.trim() || '';
  if (!cleanFile) {
    return new NextResponse('Not Found', { status: 404 });
  }
  try {
    const res = await fetch(
      `${getApiInternalUrl()}/api/seo/verify-google?file=${encodeURIComponent(cleanFile)}`,
      { cache: 'no-store' },
    );
    if (!res.ok) {
      return new NextResponse('Not Found', { status: 404 });
    }
    const text = await res.text();
    return new NextResponse(text, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return new NextResponse('Not Found', { status: 404 });
  }
}
