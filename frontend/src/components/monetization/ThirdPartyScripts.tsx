'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import Script from 'next/script';
import type { SiteSettings } from '@/lib/types';
import { isPublicPortalPathname } from '@/lib/public-routes';

export const CONSENT_STORAGE_KEY = 'playdock_consent_v1';
export const CONSENT_CHANGE_EVENT = 'playdock-consent-change';

declare global {
  interface Window {
    adsbygoogle?: unknown[] & { requestNonPersonalizedAds?: number };
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

function syncAdsenseConsentFlag() {
  if (typeof window === 'undefined') return;
  try {
    const consent = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    window.adsbygoogle = window.adsbygoogle || [];
    window.adsbygoogle.requestNonPersonalizedAds = consent === 'essential' ? 1 : 0;
  } catch {
    // Ignore storage access errors
  }
}

export function ThirdPartyScripts({ settings }: { settings: SiteSettings }) {
  const pathname = usePathname();
  const isPublicRoute = isPublicPortalPathname(pathname);

  useEffect(() => {
    if (!isPublicRoute) return;
    syncAdsenseConsentFlag();
    const onChange = () => syncAdsenseConsentFlag();
    window.addEventListener(CONSENT_CHANGE_EVENT, onChange);
    return () => window.removeEventListener(CONSENT_CHANGE_EVENT, onChange);
  }, [isPublicRoute]);

  if (!isPublicRoute) {
    return null;
  }

  const adsenseClient = settings.adsenseEnabled ? settings.adsenseClientId.trim() : '';
  const gaId = settings.gaMeasurementId.trim();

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

      {gaId && (
        <>
          <Script
            id="playdock-ga4-src"
            strategy="afterInteractive"
            src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`}
          />
          <Script id="playdock-ga4-init" strategy="afterInteractive">
            {`
              window.dataLayer = window.dataLayer || [];
              function gtag(){window.dataLayer.push(arguments);}
              window.gtag = gtag;
              gtag('js', new Date());
              gtag('config', '${gaId}', { anonymize_ip: true });
            `}
          </Script>
        </>
      )}
    </>
  );
}
