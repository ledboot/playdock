import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { localizeHref, resolveRouteLocale } from '@/lib/i18n/config';
import { generateCategoryMetadata, renderCategoryPage } from '@/lib/category-page-server';

export const revalidate = 3600;
export const dynamicParams = true;

export function generateStaticParams() {
  return [];
}

function assertValidLocale(raw: string): 'en' | 'zh' {
  if (raw !== 'en' && raw !== 'zh') notFound();
  return resolveRouteLocale(raw);
}

function parsePositivePage(raw: string): number {
  if (!/^\d+$/.test(raw)) notFound();
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n) || n < 1) notFound();
  return n;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string; pageNum: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale, slug, pageNum } = await params;
  const locale = assertValidLocale(rawLocale);
  const page = parsePositivePage(pageNum);
  return generateCategoryMetadata({ locale, slug, page });
}

export default async function CategoryPaginatedPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string; pageNum: string }>;
}) {
  const { locale: rawLocale, slug, pageNum } = await params;
  const locale = assertValidLocale(rawLocale);
  const page = parsePositivePage(pageNum);
  if (page === 1) {
    permanentRedirect(localizeHref(`/category/${encodeURIComponent(slug)}`, locale));
  }
  return renderCategoryPage({ locale, slug, page });
}
