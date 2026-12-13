'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useI18n } from '@/components/i18n/LanguageProvider';
import { DockIcon } from '@/components/icons/PlayDockIcons';
import { isPublicPortalPathname } from '@/lib/public-routes';
import {
  CONSENT_CHANGE_EVENT,
  CONSENT_STORAGE_KEY,
} from '@/components/monetization/ThirdPartyScripts';

export function CookieConsentBanner() {
  const pathname = usePathname();
  const { locale, localizePath } = useI18n();
  const isZh = locale === 'zh';
  const [visible, setVisible] = useState(false);

  const isPublicRoute = isPublicPortalPathname(pathname);

  useEffect(() => {
    if (!isPublicRoute) {
      setVisible(false);
      return;
    }
    try {
      const existing = window.localStorage.getItem(CONSENT_STORAGE_KEY);
      if (!existing) {
        setVisible(true);
      }
    } catch {
      setVisible(false);
    }
  }, [isPublicRoute]);

  function saveConsent(choice: 'accepted' | 'essential') {
    try {
      window.localStorage.setItem(CONSENT_STORAGE_KEY, choice);
      window.dispatchEvent(new CustomEvent(CONSENT_CHANGE_EVENT, { detail: choice }));
    } catch {
      // Ignore storage errors
    }
    setVisible(false);
  }

  if (!visible || !isPublicRoute) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-label={isZh ? 'Cookie 与隐私偏好' : 'Cookie and privacy preferences'}
      className="fixed right-3 bottom-20 left-3 z-40 mx-auto max-w-2xl rounded-2xl border border-border bg-card/95 p-4 text-xs text-foreground shadow-2xl backdrop-blur-md sm:right-5 sm:bottom-5 sm:left-auto sm:p-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-5">
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 font-display text-xs font-extrabold text-foreground sm:text-sm">
            <DockIcon name="originals" className="h-3.5 w-3.5 text-signal" />
            <span>{isZh ? '隐私与个性化体验说明' : 'Privacy & Cookie Notice'}</span>
          </div>
          <p className="leading-relaxed text-muted-foreground">
            {isZh
              ? '游舱 PlayDock 使用本地存储保存收藏/最近游玩记录，并通过 Cookie 改善统计分析与 AdSense 广告体验。'
              : 'PlayDock uses local storage for your saved favorites and cookies for analytics and Google AdSense support.'}{' '}
            <Link
              href={localizePath('/privacy')}
              className="font-semibold text-primary underline underline-offset-2"
            >
              {isZh ? '查看隐私政策' : 'Privacy Policy'}
            </Link>
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => saveConsent('essential')}
            className="inline-flex h-9 items-center justify-center rounded-xl border border-border bg-secondary px-3 text-xs font-semibold text-foreground transition-colors hover:border-primary active:scale-95"
          >
            {isZh ? '仅必要 Cookie' : 'Essential Only'}
          </button>
          <button
            type="button"
            onClick={() => saveConsent('accepted')}
            className="inline-flex h-9 items-center justify-center rounded-xl bg-primary px-4 text-xs font-extrabold text-primary-foreground shadow-sm transition-colors hover:bg-[#FF7D33] active:scale-95"
          >
            {isZh ? '全部接受' : 'Accept All'}
          </button>
        </div>
      </div>
    </div>
  );
}
