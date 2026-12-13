import { stripLocalePrefix } from '@/lib/i18n/config';

export const CONSENT_STORAGE_KEY = 'playdock_consent_v1';
export const CONSENT_CHANGE_EVENT = 'playdock-consent-change';

const EXACT_PUBLIC_PATHS = new Set([
  '/',
  '/christmas-games',
  '/about',
  '/privacy',
  '/terms',
  '/contact',
]);

const GTM_ID_RE = /^GTM-[A-Z0-9]{4,16}$/;

/**
 * Shared bot/headless user-agent pattern (zero backslashes so it can be safely
 * embedded both in JS RegExp constructors and in the inline GTM bootstrap script).
 */
export const AUTOMATED_BOT_UA_SOURCE =
  'HeadlessChrome|PhantomJS|Playwright|Puppeteer|Selenium|Cloudflare-AI-Search|Cloudflare-AgentReadiness|GoogleAdSense|Mediapartners-Google|AdsBot-Google|Googlebot|Bingbot|BingPreview|Yandex|Baiduspider|Bytespider|PetalBot|SemrushBot|AhrefsBot|MJ12bot|DotBot|GPTBot|OAI-SearchBot|ChatGPT-User|ClaudeBot|PerplexityBot|Applebot|facebookexternalhit|Twitterbot|Slackbot|Discordbot|WhatsApp|Lighthouse|Chrome-Lighthouse|PageSpeed|PTST|(?:^|[^a-z])bot(?:$|[^a-z])|crawler|spider';

const AUTOMATED_BOT_UA_RE = new RegExp(AUTOMATED_BOT_UA_SOURCE, 'i');

/** Detect automated headless/crawler clients that should not pollute analytics or play counts. */
export function isAutomatedBotClient(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  if (navigator.webdriver) return true;
  const ua = (navigator.userAgent || '').trim();
  if (!ua || ua === 'Mozilla/5.0') return true;
  return AUTOMATED_BOT_UA_RE.test(ua);
}

/** Normalize and validate a Google Tag Manager container ID (returns "" if invalid). */
export function normalizeGtmContainerId(raw: string | null | undefined): string {
  if (!raw) return '';
  const clean = raw.trim().toUpperCase();
  return GTM_ID_RE.test(clean) ? clean : '';
}

export function isPublicPortalPathname(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  const cleanPath = stripLocalePrefix(pathname);
  const normalized =
    cleanPath.length > 1 && cleanPath.endsWith('/') ? cleanPath.slice(0, -1) : cleanPath;
  if (EXACT_PUBLIC_PATHS.has(normalized)) return true;
  return (
    normalized.startsWith('/category/') ||
    normalized.startsWith('/games/') ||
    normalized.startsWith('/collections/')
  );
}
