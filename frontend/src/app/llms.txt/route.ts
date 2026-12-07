import { NextResponse } from 'next/server';
import type { Category, Game, GameListResponse } from '@/lib/types';
import { getApiInternalUrl, getSiteUrl } from '@/lib/i18n/server';
import { PORTAL_REVALIDATE_SECONDS } from '@/lib/seo';

export const dynamic = 'force-dynamic';

async function fetchJsonSafe<T>(url: string, fallback: T): Promise<T> {
  try {
    const res = await fetch(url, { next: { revalidate: PORTAL_REVALIDATE_SECONDS } });
    if (!res.ok) return fallback;
    return (await res.json()) as T;
  } catch {
    return fallback;
  }
}

export async function GET() {
  const siteUrl = getSiteUrl();
  const apiUrl = getApiInternalUrl();

  const [catData, featuredData, gamesData] = await Promise.all([
    fetchJsonSafe<{ items: Category[] }>(`${apiUrl}/api/categories`, { items: [] }),
    fetchJsonSafe<{ items: Game[] }>(`${apiUrl}/api/games/featured`, { items: [] }),
    fetchJsonSafe<GameListResponse>(`${apiUrl}/api/games?page=1&pageSize=30&sort=popular`, {
      items: [],
      total: 0,
      page: 1,
      pageSize: 30,
      totalPages: 1,
    }),
  ]);

  const seenSlugs = new Set<string>();
  const showcaseGames: Game[] = [];
  for (const g of [...featuredData.items, ...gamesData.items]) {
    if (g.status === 'published' && !seenSlugs.has(g.slug)) {
      seenSlugs.add(g.slug);
      showcaseGames.push(g);
    }
    if (showcaseGames.length >= 25) break;
  }

  const lines: string[] = [
    '# PlayDock (游舱) — Free Instant HTML5 & WebGL Browser Games Portal',
    '',
    `> PlayDock (${siteUrl}) is a bilingual (English & Simplified Chinese) instant-play HTML5 and WebGL browser game portal featuring zero-download arcade originals and licensed GameDistribution titles inside a cross-origin isolated sandbox.`,
    '',
    '## Key Platform Capabilities',
    '- Zero-install instant play directly in modern desktop & mobile browsers (Chrome, Safari, Edge, Firefox)',
    '- Cross-origin sandbox origin isolation for PlayDock Originals and verified HTML5 embeds',
    '- Native support for keyboard, mouse, touchscreen, and gamepad input modes',
    '- Bilingual English (default) and Simplified Chinese (`/zh`) catalog with structured specs and control guides',
    `- Total live published games: ${gamesData.total || showcaseGames.length}`,
    '',
    '## Official Documentation & Policies',
    `- [Home Arcade Portal](${siteUrl}/): Main catalog, featured bento grid, and instant search`,
    `- [Full Game Catalog for LLMs](${siteUrl}/llms-full.txt): Complete Markdown index of all published games, controls, and descriptions`,
    `- [XML Sitemap](${siteUrl}/sitemap.xml): Canonical URLs and bilingual hreflang alternates`,
    `- [About PlayDock](${siteUrl}/about): Architecture, curation pipeline, and cross-origin sandbox security`,
    `- [Privacy Policy](${siteUrl}/privacy): Cookie, analytics, and Google AdSense privacy disclosure`,
    `- [Terms of Service](${siteUrl}/terms): Acceptable use and intellectual property terms`,
    `- [Contact & DMCA](${siteUrl}/contact): Developer submissions, bug escalation, and DMCA takedown policy`,
    '',
    '## Game Genre Hubs',
  ];

  const activeCats = catData.items.filter((c) => c.publishedCount > 0);
  if (activeCats.length === 0) {
    lines.push(`- [All Browser Games](${siteUrl}/): Instant-play HTML5 and WebGL catalog`);
  } else {
    for (const cat of activeCats) {
      const nameEn = cat.nameEn?.trim() || cat.name;
      const descEn = cat.descriptionEn?.trim() || cat.description || 'Free instant-play browser games.';
      lines.push(
        `- [${nameEn} (${cat.name})](${siteUrl}/category/${encodeURIComponent(cat.slug)}): ${cat.publishedCount} playable games — ${descEn}`,
      );
    }
  }

  lines.push('', '## Featured & Popular Instant-Play Games');
  for (const g of showcaseGames) {
    const titleEn = g.titleEn?.trim() || g.title;
    const catName = g.categoryNameEn?.trim() || g.categoryName || 'Browser Game';
    const tagline = g.taglineEn?.trim() || g.tagline || g.descriptionEn?.trim() || g.description;
    const mobileNote = g.mobileFriendly ? 'Mobile Touch + Desktop' : 'Desktop Keyboard/Mouse';
    const zhSuffix = g.title && g.title !== titleEn ? ` / ${g.title}` : '';
    lines.push(
      `- [${titleEn}${zhSuffix}](${siteUrl}/games/${encodeURIComponent(g.slug)}): [${catName} · ${mobileNote}] ${tagline}`,
    );
  }

  lines.push('');

  return new NextResponse(lines.join('\n'), {
    status: 200,
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Cache-Control': 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400',
    },
  });
}
