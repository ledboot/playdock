'use client';

import { useI18n } from '@/components/i18n/LanguageProvider';
import { DockIcon } from '@/components/icons/PlayDockIcons';

export function LanguageToggle() {
  const { locale, dict, toggleLocale } = useI18n();

  return (
    <button
      type="button"
      onClick={toggleLocale}
      aria-label={dict.nav.switchLangLabel}
      title={dict.nav.switchLangLabel}
      className="inline-flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-2.5 text-xs font-bold text-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] transition-colors hover:border-primary hover:text-primary active:scale-95 sm:px-3"
    >
      <DockIcon name="lang" className="h-4 w-4 text-primary" />
      <span translate="no">{locale === 'zh' ? 'EN' : '中文'}</span>
    </button>
  );
}
