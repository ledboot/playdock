'use client';

import Link from 'next/link';
import { localizeHref } from '@/lib/i18n/config';
import { useI18n } from '@/components/i18n/LanguageProvider';

export default function PortalNotFound() {
  const { locale, dict } = useI18n();

  return (
    <main
      id="main-content"
      className="deck-grid-bg flex min-h-[100dvh] items-center justify-center px-4 py-12"
    >
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 text-center shadow-2xl">
        <p className="font-mono text-xs font-bold tracking-widest text-primary uppercase">
          404 · Not Found
        </p>
        <h1 className="font-display mt-2 text-2xl font-extrabold text-foreground">
          {dict.detail.notFoundTitle}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">{dict.detail.notFoundDesc}</p>
        <Link
          href={localizeHref('/', locale)}
          className="mt-6 inline-flex h-11 items-center rounded-xl bg-primary px-6 text-sm font-bold text-white transition-opacity hover:opacity-90"
        >
          {dict.detail.backHome}
        </Link>
      </div>
    </main>
  );
}
