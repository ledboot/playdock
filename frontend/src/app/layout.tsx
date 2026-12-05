import type { Metadata, Viewport } from 'next';
import { JetBrains_Mono, Plus_Jakarta_Sans, Space_Grotesk } from 'next/font/google';
import { ThemeProvider } from 'next-themes';
import { Toaster } from 'sonner';
import { getRequestLocale, getRequestPathname, getSiteUrl } from '@/lib/i18n/server';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { fetchSiteSettingsServer } from '@/lib/seo';
import { isPublicPortalPathname, normalizeGtmContainerId } from '@/lib/public-routes';
import { LanguageProvider } from '@/components/i18n/LanguageProvider';
import { ThirdPartyScripts } from '@/components/monetization/ThirdPartyScripts';
import { CookieConsentBanner } from '@/components/portal/CookieConsentBanner';
import './globals.css';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#EEF1F5' },
    { media: '(prefers-color-scheme: dark)', color: '#101317' },
  ],
};

const fontDisplay = Space_Grotesk({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-display',
  display: 'swap',
});

const fontBody = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-body',
  display: 'swap',
});

const fontMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-mono',
  display: 'swap',
});

export async function generateMetadata(): Promise<Metadata> {
  const [locale, siteSettings] = await Promise.all([
    getRequestLocale(),
    fetchSiteSettingsServer(),
  ]);
  const dict = getDictionary(locale);
  const siteUrl = getSiteUrl();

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
      url: siteUrl,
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

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [locale, siteSettings, pathname] = await Promise.all([
    getRequestLocale(),
    fetchSiteSettingsServer(),
    getRequestPathname(),
  ]);
  const gtmId = normalizeGtmContainerId(siteSettings.gtmContainerId);
  const showGtm = isPublicPortalPathname(pathname) && gtmId !== '';

  return (
    <html
      lang={locale === 'zh' ? 'zh-CN' : 'en'}
      suppressHydrationWarning
      className={`${fontDisplay.variable} ${fontBody.variable} ${fontMono.variable}`}
    >
      <head>
        {showGtm && (
          <>
            <script async src={`https://www.googletagmanager.com/gtm.js?id=${gtmId}`} />
            <script
              dangerouslySetInnerHTML={{
                __html: `window.dataLayer = window.dataLayer || [];\nfunction gtag(){dataLayer.push(arguments);}\ngtag('js', new Date());`,
              }}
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
            <ThirdPartyScripts settings={siteSettings} />
            <Toaster position="bottom-right" richColors closeButton />
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
