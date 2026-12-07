import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { resolveRouteLocale } from '@/lib/i18n/config';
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

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale, slug } = await params;
  return generateCategoryMetadata({
    locale: assertValidLocale(rawLocale),
    slug,
    page: 1,
  });
}

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale: rawLocale, slug } = await params;
  return renderCategoryPage({
    locale: assertValidLocale(rawLocale),
    slug,
    page: 1,
  });
}
