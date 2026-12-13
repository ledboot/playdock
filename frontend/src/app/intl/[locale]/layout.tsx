import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import { ThemeProvider } from 'next-themes';
import { Toaster } from 'sonner';
import { fontBody, fontDisplay, fontMono } from '@/lib/fonts';
import { getSiteUrl } from '@/lib/i18n/server';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { fetchSiteSettingsServer, slimSiteSettingsForClient } from '@/lib/seo';
import {
  AUTOMATED_BOT_UA_SOURCE,
  CONSENT_STORAGE_KEY,
  normalizeGtmContainerId,
} from '@/lib/public-routes';
import { LanguageProvider } from '@/components/i18n/LanguageProvider';
import { ThirdPartyScripts } from '@/components/monetization/ThirdPartyScripts';
import { CookieConsentBanner } from '@/components/portal/CookieConsentBanner';
import '@/app/globals.css';

export const revalidate = 3600;
export const dynamicParams = true;

export function generateStaticParams() {
  return [];
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#EEF1F5' },
    { media: '(prefers-color-scheme: dark)', color: '#101317' },
  ],
};

function parseLocaleOrNotFound(raw: string): 'en' | 'zh' {
  if (raw === 'en' || raw === 'zh') return raw;
  notFound();
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = parseLocaleOrNotFound(rawLocale);
  const dict = getDictionary(locale);
  const siteUrl = getSiteUrl();
  const siteSettings = await fetchSiteSettingsServer();

  const verificationOther: Record<string, string> = {};
  if (siteSettings.bingVerificationCode) {
    verificationOther['msvalidate.01'] = siteSettings.bingVerificationCode;
  }
  if (siteSettings.adsenseClientId) {
    verificationOther['google-adsense-account'] = siteSettings.adsenseClientId;
  }

  const hasVerification =
    Boolean(siteSettings.gscVerificationCode) || Object.keys(verificationOther).length > 0;

  return {
    metadataBase: new URL(siteUrl),
    title: {
      default: dict.seo.siteTitle,
      template: dict.seo.siteTitleTemplate,
    },
    description: dict.seo.siteDescription,
    keywords: dict.seo.keywords,
    applicationName: dict.brandName,
    authors: [{ name: 'PlayDock Studio' }],
    creator: 'PlayDock',
    publisher: 'PlayDock',
    ...(hasVerification
      ? {
          verification: {
            ...(siteSettings.gscVerificationCode
              ? { google: siteSettings.gscVerificationCode }
              : {}),
            ...(Object.keys(verificationOther).length > 0 ? { other: verificationOther } : {}),
          },
        }
      : {}),
    openGraph: {
      type: 'website',
      url: locale === 'zh' ? `${siteUrl}/zh` : siteUrl,
      siteName: dict.brandName,
      title: dict.seo.siteTitle,
      description: dict.seo.siteDescription,
      locale: locale === 'zh' ? 'zh_CN' : 'en_US',
      alternateLocale: [locale === 'zh' ? 'en_US' : 'zh_CN'],
    },
    twitter: {
      card: 'summary_large_image',
      title: dict.seo.siteTitle,
      description: dict.seo.siteDescription,
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        'max-image-preview': 'large',
        'max-snippet': -1,
        'max-video-preview': -1,
      },
    },
  };
}

export default async function PortalLocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = parseLocaleOrNotFound(rawLocale);
  const siteSettings = await fetchSiteSettingsServer();
  const gtmId = normalizeGtmContainerId(siteSettings.gtmContainerId);
  const showGtm = gtmId !== '';
  const adsenseClient = siteSettings.adsenseEnabled ? siteSettings.adsenseClientId.trim() : '';

  return (
    <html
      lang={locale === 'zh' ? 'zh-CN' : 'en'}
      suppressHydrationWarning
      className={`${fontDisplay.variable} ${fontBody.variable} ${fontMono.variable}`}
    >
      <head>
        {showGtm && (
          <script
            dangerouslySetInnerHTML={{
              __html: `(function(w,d,s,l,i){w[l]=w[l]||[];w.gtag=w.gtag||function(){w[l].push(arguments);};w.gtag('js',new Date());var n=w.navigator||{},ua=(n.userAgent||'').trim();if(n.webdriver||!ua||ua==='Mozilla/5.0'||/${AUTOMATED_BOT_UA_SOURCE}/i.test(ua)){w.__playdockIsBot=true;return;}w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s);j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${gtmId}');`,
            }}
          />
        )}
        {adsenseClient && (
          <>
            <script
              dangerouslySetInnerHTML={{
                __html: `(function(w){try{w.adsbygoogle=w.adsbygoogle||[];if(w.localStorage.getItem('${CONSENT_STORAGE_KEY}')==='essential'){w.adsbygoogle.requestNonPersonalizedAds=1;}}catch(e){}})(window);`,
              }}
            />
            <script
              async
              src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(adsenseClient)}`}
              crossOrigin="anonymous"
            />
          </>
        )}
        <link rel="preconnect" href="https://img.gamedistribution.com" crossOrigin="anonymous" />
        <link rel="preconnect" href="https://html5.gamedistribution.com" crossOrigin="anonymous" />
      </head>
      <body className="min-h-[100dvh] overflow-x-clip bg-background text-foreground antialiased">
        {showGtm && (
          <noscript>
            <iframe
              src={`https://www.googletagmanager.com/ns.html?id=${gtmId}`}
              height="0"
              width="0"
              style={{ display: 'none', visibility: 'hidden' }}
              title="Google Tag Manager"
            />
          </noscript>
        )}
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-xs focus:font-bold focus:text-primary-foreground focus:shadow-lg"
        >
          {locale === 'zh' ? '跳转到主要内容' : 'Skip to main content'}
        </a>
        <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false}>
          <LanguageProvider initialLocale={locale}>
            {children}
            <CookieConsentBanner />
            <ThirdPartyScripts settings={slimSiteSettingsForClient(siteSettings)} />
            <Toaster position="bottom-right" richColors closeButton />
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
