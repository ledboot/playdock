import { NextResponse } from 'next/server';
import type { Category, Game, GameListResponse } from '@/lib/types';
import { getApiInternalUrl, getSiteUrl } from '@/lib/i18n/server';

export const dynamic = 'force-dynamic';

async function fetchJsonSafe<T>(url: string, fallback: T): Promise<T> {
  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return fallback;
    return (await res.json()) as T;
  } catch {
    return fallback;
  }
}

export async function GET() {
  const siteUrl = getSiteUrl();
  const apiUrl = getApiInternalUrl();

  const catData = await fetchJsonSafe<{ items: Category[] }>(`${apiUrl}/api/categories`, { items: [] });

  const allGames: Game[] = [];
  let page = 1;
  let totalPages = 1;
  while (page <= totalPages && page <= 20) {
    const pageData = await fetchJsonSafe<GameListResponse>(
      `${apiUrl}/api/games?page=${page}&pageSize=100&sort=popular`,
      { items: [], total: 0, page, pageSize: 100, totalPages: 1 },
    );
    totalPages = pageData.totalPages || 1;
    for (const g of pageData.items) {
      if (g.status === 'published') allGames.push(g);
    }
    if (pageData.items.length === 0) break;
    page++;
  }

  const lines: string[] = [
    '# PlayDock (游舱) — Complete Published Catalog & Generative Engine Reference',
    '',
    `> Canonical Domain: ${siteUrl}`,
    `> Bilingual Routes: English default (\`/\`, \`/games/{slug}\`, \`/category/{slug}\`) and Simplified Chinese (\`?lang=zh\`)`,
    `> Total Published Games: ${allGames.length}`,
    '',
    '## Category Hubs',
  ];

  for (const cat of catData.items) {
    if (cat.publishedCount <= 0) continue;
    const nameEn = cat.nameEn?.trim() || cat.name;
    const descEn = cat.descriptionEn?.trim() || cat.description;
    lines.push(
      `### ${nameEn} (${cat.name}) — ${cat.publishedCount} Games`,
      `- URL (EN): ${siteUrl}/category/${encodeURIComponent(cat.slug)}`,
      `- URL (ZH): ${siteUrl}/category/${encodeURIComponent(cat.slug)}?lang=zh`,
      `- Summary (EN): ${descEn}`,
      ...(cat.description && cat.description !== descEn ? [`- Summary (ZH): ${cat.description}`] : []),
      '',
    );
  }

  lines.push('## Published Instant-Play Games');

  for (const g of allGames) {
    const titleEn = g.titleEn?.trim() || g.title;
    const descEn = g.descriptionEn?.trim() || g.description || g.taglineEn?.trim() || g.tagline;
    const controlsEn = g.controlsHintEn?.trim() || g.controlsHint;
    const catEn = g.categoryNameEn?.trim() || g.categoryName || 'General';
    const gameUrl = `${siteUrl}/games/${encodeURIComponent(g.slug)}`;

    lines.push(`### ${titleEn}${g.title && g.title !== titleEn ? ` (${g.title})` : ''}`);
    lines.push(`- URL: ${gameUrl}`);
    lines.push(`- URL (ZH): ${gameUrl}?lang=zh`);
    lines.push(`- Category: ${catEn}`);
    lines.push(`- Developer: ${g.developer}`);
    lines.push(`- Inputs: ${(g.inputModes || []).join(', ') || 'keyboard, mouse'}`);
    lines.push(`- Mobile Touch Ready: ${g.mobileFriendly ? 'Yes' : 'No'} (Orientation: ${g.orientation})`);
    lines.push(`- Hosting: ${g.sourceType === 'hosted' ? 'PlayDock Isolated Sandbox' : `External Embed (${g.provider})`}`);
    if (g.ratingCount > 0) {
      lines.push(`- Rating: ${g.ratingAvg.toFixed(1)}/5 (${g.ratingCount} votes), Plays: ${g.playCount}`);
    }
    if (descEn) {
      lines.push(`- Description (EN): ${descEn.replace(/\s+/g, ' ').trim()}`);
    }
    if (g.description && g.description !== descEn) {
      lines.push(`- Description (ZH): ${g.description.replace(/\s+/g, ' ').trim()}`);
    }
    if (controlsEn) {
      lines.push(`- Controls (EN): ${controlsEn.replace(/\s+/g, ' ').trim()}`);
    }
    if (g.controlsHint && g.controlsHint !== controlsEn) {
      lines.push(`- Controls (ZH): ${g.controlsHint.replace(/\s+/g, ' ').trim()}`);
    }
    lines.push('');
  }

  return new NextResponse(lines.join('\n'), {
    status: 200,
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
    },
  });
}
