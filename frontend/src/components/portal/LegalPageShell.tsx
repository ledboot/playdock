'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import type { Category } from '@/lib/types';
import { usePlayerStore } from '@/lib/player-store';
import { useI18n } from '@/components/i18n/LanguageProvider';
import { DockIcon } from '@/components/icons/PlayDockIcons';
import { PortalHeader } from '@/components/portal/PortalHeader';
import { CrazySidebar } from '@/components/portal/CrazySidebar';
import { MobileBottomNav } from '@/components/portal/MobileBottomNav';
import { PortalFooter } from '@/components/portal/PortalFooter';

interface LegalPageShellProps {
  categories: Category[];
  breadcrumbLabel: string;
  badgeText: string;
  title: string;
  subtitle: string;
  children: ReactNode;
}

export function LegalPageShell({
  categories,
  breadcrumbLabel,
  badgeText,
  title,
  subtitle,
  children,
}: LegalPageShellProps) {
  const { dict, localizePath } = useI18n();
  const { hydrated, favorites } = usePlayerStore();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  function handleToggleSidebar() {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setMobileSidebarOpen((v) => !v);
    } else {
      setSidebarCollapsed((v) => !v);
    }
  }

  return (
    <div className="deck-grid-bg min-h-[100dvh] bg-background text-foreground">
      <PortalHeader
        sidebarCollapsed={sidebarCollapsed}
        onToggleSidebar={handleToggleSidebar}
      />

      <div className="flex w-full">
        <CrazySidebar
          categories={categories}
          collapsed={sidebarCollapsed}
          mobileOpen={mobileSidebarOpen}
          onCloseMobile={() => setMobileSidebarOpen(false)}
          activeCategory="all"
        />

        <main
          id="main-content"
          className="min-w-0 flex-1 px-3.5 pt-3 pb-24 sm:px-5 lg:pt-3 lg:pr-7 lg:pb-16 lg:pl-5 2xl:pr-9"
        >
          <div className="mx-auto max-w-4xl">
            <nav
              aria-label="Breadcrumb"
              className="mb-4 flex items-center gap-1.5 text-xs text-muted-foreground"
            >
              <Link href={localizePath('/')} className="font-semibold text-foreground hover:text-primary">
                {dict.nav.home}
              </Link>
              <DockIcon name="chevron-right" className="h-3 w-3 opacity-60" />
              <span className="font-semibold text-foreground">{breadcrumbLabel}</span>
            </nav>

            <article className="rounded-2xl border border-border bg-card/90 p-5 shadow-lg sm:p-8">
              <div className="border-b border-border pb-5">
                <span className="inline-flex items-center gap-1.5 rounded-md bg-primary/15 px-2.5 py-1 font-mono text-[11px] font-bold text-primary">
                  <DockIcon name="originals" className="h-3.5 w-3.5" />
                  <span>{badgeText}</span>
                </span>
                <h1 className="font-display mt-3 text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
                  {title}
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{subtitle}</p>
              </div>

              <div className="mt-6 space-y-6 text-sm leading-relaxed text-muted-foreground">
                {children}
              </div>
            </article>

            <PortalFooter categories={categories} />
          </div>
        </main>
      </div>

      <MobileBottomNav
        savedCount={hydrated ? favorites.length : 0}
        onOpenCategories={() => setMobileSidebarOpen(true)}
      />
    </div>
  );
}
