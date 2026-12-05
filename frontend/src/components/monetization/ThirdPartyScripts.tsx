'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import Script from 'next/script';
import type { SiteSettings } from '@/lib/types';
import { isPublicPortalPathname } from '@/lib/public-routes';

export const CONSENT_STORAGE_KEY = 'playdock_consent_v1';
export const CONSENT_CHANGE_EVENT = 'playdock-consent-change';

const GTM_ID_RE = /^GTM-[A-Z0-9]{4,16}$/;

declare global {
  interface Window {
    adsbygoogle?: unknown[] & { requestNonPersonalizedAds?: number };
    dataLayer?: unknown[];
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
  const rawGtm = settings.gtmContainerId.trim().toUpperCase();
  const gtmId = GTM_ID_RE.test(rawGtm) ? rawGtm : '';

  useEffect(() => {
    if (!isPublicRoute) return;
    const pushConsent = () => {
      const mode = syncAdsenseConsentFlag();
      if (gtmId) {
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
    if (!isPublicRoute || !gtmId || !pathname) return;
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

      {gtmId && (
        <>
          <Script id="playdock-gtm" strategy="afterInteractive">
            {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${gtmId}');`}
          </Script>
          <noscript>
            <iframe
              src={`https://www.googletagmanager.com/ns.html?id=${encodeURIComponent(gtmId)}`}
              height="0"
              width="0"
              style={{ display: 'none', visibility: 'hidden' }}
              title="Google Tag Manager"
            />
          </noscript>
        </>
      )}
    </>
  );
}
