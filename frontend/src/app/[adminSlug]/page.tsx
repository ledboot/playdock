import { cache } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getApiInternalUrl } from '@/lib/i18n/server';
import { AdminConsoleClient } from '@/components/admin/AdminConsoleClient';

export const dynamic = 'force-dynamic';

const verifyAdminSlugServer = cache(async (slug: string): Promise<boolean> => {
  const clean = slug.trim();
  if (!clean || clean.length < 6 || clean.length > 64) {
    return false;
  }
  try {
    const res = await fetch(
      `${getApiInternalUrl()}/internal/verify-admin-slug?slug=${encodeURIComponent(clean)}`,
      { cache: 'no-store' },
    );
    if (!res.ok) return false;
    const data = (await res.json()) as { valid?: boolean };
    return Boolean(data?.valid);
  } catch {
    return false;
  }
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ adminSlug: string }>;
}): Promise<Metadata> {
  const { adminSlug } = await params;
  const valid = await verifyAdminSlugServer(adminSlug);
  if (!valid) {
    return {
      title: '404',
      robots: { index: false, follow: false },
    };
  }

  return {
    title: {
      absolute: 'PlayDock Admin Console',
    },
    description: 'Internal game publishing console',
    robots: {
      index: false,
      follow: false,
      nocache: true,
      googleBot: {
        index: false,
        follow: false,
        noimageindex: true,
        'max-snippet': 0,
      },
    },
  };
}

export default async function AdminDynamicPage({
  params,
}: {
  params: Promise<{ adminSlug: string }>;
}) {
  const { adminSlug } = await params;
  const valid = await verifyAdminSlugServer(adminSlug);
  if (!valid) {
    notFound();
  }

  return <AdminConsoleClient adminSlug={adminSlug} />;
}
