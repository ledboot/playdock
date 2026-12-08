'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import Script from 'next/script';
import type { SiteSettings } from '@/lib/types';
import {
  isAutomatedBotClient,
  isPublicPortalPathname,
  normalizeGtmContainerId,
} from '@/lib/public-routes';

export const CONSENT_STORAGE_KEY = 'playdock_consent_v1';
export const CONSENT_CHANGE_EVENT = 'playdock-consent-change';

declare global {
  interface Window {
    adsbygoogle?: unknown[] & { requestNonPersonalizedAds?: number };
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

function syncAdsenseConsentFlag(): string {
  if (typeof window === 'undefined') return 'unset';
  try {
    const consent = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    window.adsbygoogle = window.adsbygoogle || [];
    window.adsbygoogle.requestNonPersonalizedAds = consent === 'essential' ? 1 : 0;
    return consent || 'unset';
  } catch {
    return 'unset';
  }
}

export function ThirdPartyScripts({ settings }: { settings: SiteSettings }) {
  const pathname = usePathname();
  const isPublicRoute = isPublicPortalPathname(pathname);
  const prevPathRef = useRef<string | null>(null);

  const adsenseClient = settings.adsenseEnabled ? settings.adsenseClientId.trim() : '';
  const gtmId = normalizeGtmContainerId(settings.gtmContainerId);

  useEffect(() => {
    if (!isPublicRoute) return;
    const pushConsent = () => {
      const mode = syncAdsenseConsentFlag();
      if (gtmId && !isAutomatedBotClient()) {
        window.dataLayer = window.dataLayer || [];
        window.dataLayer.push({
          event: 'playdock_consent_update',
          consent_mode: mode,
        });
      }
    };

    pushConsent();
    window.addEventListener(CONSENT_CHANGE_EVENT, pushConsent);
    return () => window.removeEventListener(CONSENT_CHANGE_EVENT, pushConsent);
  }, [isPublicRoute, gtmId]);

  useEffect(() => {
    if (!isPublicRoute || !gtmId || !pathname || isAutomatedBotClient()) return;
    if (prevPathRef.current === null) {
      prevPathRef.current = pathname;
      return;
    }
    if (prevPathRef.current !== pathname) {
      prevPathRef.current = pathname;
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({
        event: 'playdock_virtual_pageview',
        page_path: pathname,
      });
    }
  }, [isPublicRoute, gtmId, pathname]);

  if (!isPublicRoute) {
    return null;
  }

  return (
    <>
      {adsenseClient && (
        <Script
          id="playdock-adsense"
          async
          strategy="afterInteractive"
          src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(adsenseClient)}`}
          crossOrigin="anonymous"
        />
      )}
    </>
  );
}
