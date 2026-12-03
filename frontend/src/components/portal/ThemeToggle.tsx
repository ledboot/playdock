'use client';

import { useEffect, useState } from 'react';
import { useTheme } from 'next-themes';
import { useI18n } from '@/components/i18n/LanguageProvider';
import { DockIcon } from '@/components/icons/PlayDockIcons';

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const { dict } = useI18n();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <span
        aria-hidden="true"
        className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-card"
      />
    );
  }

  const isDark = resolvedTheme === 'dark';

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
      aria-label={isDark ? dict.nav.switchThemeLight : dict.nav.switchThemeDark}
      title={isDark ? dict.nav.switchThemeLight : dict.nav.switchThemeDark}
      className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-card text-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] transition-colors hover:border-primary hover:text-primary active:scale-95"
    >
      <DockIcon name={isDark ? 'sun' : 'moon'} className="h-4 w-4" />
    </button>
  );
}
