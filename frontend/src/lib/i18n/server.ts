export function getSiteUrl(): string {
  const siteUrlKey = 'NEXT_PUBLIC_SITE_URL';
  return (process.env[siteUrlKey] || 'https://playdock.top').replace(/\/+$/, '');
}

export function getApiInternalUrl(): string {
  return (process.env.API_INTERNAL_URL || 'http://127.0.0.1:8095').replace(/\/+$/, '');
}
