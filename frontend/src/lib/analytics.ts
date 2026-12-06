/**
 * GA4 event bridge.
 *
 * Every event is pushed onto the GTM `dataLayer`, so it can be consumed by any
 * GA4 tag configured inside the container — no extra script, no vendor SDK.
 * Nothing is sent when GTM is not mounted (admin console, local dev without a
 * container id) and nothing runs during SSR.
 */

export type AnalyticsEvent =
  | 'game_start'
  | 'game_session_end'
  | 'favorite_add'
  | 'favorite_remove'
  | 'share_click'
  | 'category_filter';

export type AnalyticsParams = Record<string, string | number | boolean | undefined | null>;

function dataLayer(): Record<string, unknown>[] | null {
  if (typeof window === 'undefined') return null;
  const layer = (window as { dataLayer?: unknown }).dataLayer;
  return Array.isArray(layer) ? (layer as Record<string, unknown>[]) : null;
}

/**
 * Push a single GA4 event. Undefined/null/empty params are dropped so GA4 never
 * records the literal string "undefined".
 */
export function trackEvent(event: AnalyticsEvent, params: AnalyticsParams = {}): void {
  const layer = dataLayer();
  if (!layer) return;

  const payload: Record<string, unknown> = { event };
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    payload[key] = value;
  }
  layer.push(payload);
}

/** Milliseconds a visitor actually kept the game stage open, rounded to seconds. */
export function sessionSeconds(startedAt: number | null): number | undefined {
  if (!startedAt) return undefined;
  const ms = Date.now() - startedAt;
  if (!Number.isFinite(ms) || ms < 0) return undefined;
  return Math.max(1, Math.round(ms / 1000));
}
