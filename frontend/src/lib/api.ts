import type {
  AdminSecuritySettings,
  AdminSession,
  AdminStats,
  AuditLog,
  BatchActionInput,
  BatchImportResult,
  Category,
  CategoryInput,
  GDPreviewItem,
  GDBulkSyncRequest,
  GDBulkSyncResult,
  GDSyncRequest,
  GDSyncResult,
  Game,
  GameInput,
  GameListResponse,
  GameReport,
  GameStatus,
  HealthCheckResult,
  HealthStatus,
  IndexNowPingResult,
  ReportStatus,
  SiteSettings,
  TrendOverview,
  TrendRun,
  TrendSettings,
  UploadBundleResponse,
  UploadCoverResponse,
} from './types';

export class ApiError extends Error {
  public readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    ...init,
    headers: {
      ...(init?.body && !(init.body instanceof FormData)
        ? { 'Content-Type': 'application/json' }
        : {}),
      ...(init?.headers ?? {}),
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(
      typeof data?.error === 'string' ? data.error : `请求失败 (${res.status})`,
      res.status,
    );
  }
  return data as T;
}

export const api = {
  // Public
  getCategories(): Promise<{ items: Category[] }> {
    return request('/api/categories');
  },

  getFeaturedGames(): Promise<{ items: Game[] }> {
    return request('/api/games/featured');
  },

  getGamesBySlugs(slugs: string[]): Promise<{ items: Game[] }> {
    if (slugs.length === 0) return Promise.resolve({ items: [] });
    return request(`/api/games/by-slugs?slugs=${encodeURIComponent(slugs.join(','))}`);
  },

  listPublicGames(params: {
    q?: string;
    category?: string;
    tag?: string;
    provider?: string;
    mobileOnly?: boolean;
    inputMode?: string;
    sort?: 'popular' | 'newest' | 'rating' | 'plays';
    page?: number;
    pageSize?: number;
  }): Promise<GameListResponse> {
    const sp = new URLSearchParams();
    if (params.q) sp.set('q', params.q);
    if (params.category && params.category !== 'all') sp.set('category', params.category);
    if (params.tag) sp.set('tag', params.tag);
    if (params.provider && params.provider !== 'all') sp.set('provider', params.provider);
    if (params.mobileOnly) sp.set('mobileOnly', 'true');
    if (params.inputMode) sp.set('inputMode', params.inputMode);
    if (params.sort) sp.set('sort', params.sort);
    if (params.page) sp.set('page', String(params.page));
    if (params.pageSize) sp.set('pageSize', String(params.pageSize));
    const qs = sp.toString();
    return request(`/api/games${qs ? `?${qs}` : ''}`);
  },

  getGameDetail(slug: string): Promise<{ game: Game; related: Game[] }> {
    return request(`/api/games/${encodeURIComponent(slug)}`);
  },

  recordPlay(slug: string): Promise<{ playCount: number }> {
    return request(`/api/games/${encodeURIComponent(slug)}/play`, { method: 'POST' });
  },

  rateGame(slug: string, score: number): Promise<{ ratingAvg: number; ratingCount: number }> {
    return request(`/api/games/${encodeURIComponent(slug)}/rate`, {
      method: 'POST',
      body: JSON.stringify({ score }),
    });
  },

  reportGame(slug: string, reason: string, detail: string): Promise<{ report: GameReport }> {
    return request(`/api/games/${encodeURIComponent(slug)}/reports`, {
      method: 'POST',
      body: JSON.stringify({ reason, detail }),
    });
  },

  // Admin Auth
  getAdminSession(): Promise<AdminSession> {
    return request('/api/admin/session');
  },

  adminLogin(username: string, password: string): Promise<AdminSession> {
    return request('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
  },

  adminLogout(): Promise<{ ok: boolean }> {
    return request('/api/admin/logout', { method: 'POST' });
  },

  // Admin Core
  getAdminStats(): Promise<AdminStats> {
    return request('/api/admin/stats');
  },

  listAdminGames(params: {
    status?: GameStatus | 'all';
    category?: string;
    sourceType?: 'hosted' | 'external' | '';
    provider?: string;
    healthStatus?: HealthStatus | 'all';
    mobileOnly?: boolean;
    q?: string;
    sort?: 'updated' | 'popular' | 'newest' | 'plays';
    page?: number;
    pageSize?: number;
  }): Promise<GameListResponse> {
    const sp = new URLSearchParams();
    if (params.status && params.status !== 'all') sp.set('status', params.status);
    if (params.category && params.category !== 'all') sp.set('category', params.category);
    if (params.sourceType) sp.set('sourceType', params.sourceType);
    if (params.provider && params.provider !== 'all') sp.set('provider', params.provider);
    if (params.healthStatus && params.healthStatus !== 'all') sp.set('healthStatus', params.healthStatus);
    if (params.mobileOnly) sp.set('mobileOnly', 'true');
    if (params.q) sp.set('q', params.q);
    if (params.sort) sp.set('sort', params.sort);
    if (params.page) sp.set('page', String(params.page));
    if (params.pageSize) sp.set('pageSize', String(params.pageSize));
    const qs = sp.toString();
    return request(`/api/admin/games${qs ? `?${qs}` : ''}`);
  },

  // GameDistribution Catalog & Sync
  browseGameDistribution(params: {
    collection?: string;
    category?: string;
    subType?: string;
    mobile?: string;
    tag?: string;
    amount?: number;
    page?: number;
  }): Promise<{ items: GDPreviewItem[] }> {
    const sp = new URLSearchParams();
    if (params.collection) sp.set('collection', params.collection);
    if (params.category) sp.set('category', params.category);
    if (params.subType) sp.set('subType', params.subType);
    if (params.mobile) sp.set('mobile', params.mobile);
    if (params.tag) sp.set('tag', params.tag);
    if (params.amount) sp.set('amount', String(params.amount));
    if (params.page) sp.set('page', String(params.page));
    return request(`/api/admin/gamedistribution/catalog?${sp.toString()}`);
  },

  syncGameDistribution(payload: GDSyncRequest): Promise<GDSyncResult> {
    return request('/api/admin/gamedistribution/sync', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  bulkSyncGameDistribution(payload: GDBulkSyncRequest): Promise<GDBulkSyncResult> {
    return request('/api/admin/gamedistribution/bulk-sync', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  createGame(payload: GameInput): Promise<{ game: Game }> {
    return request('/api/admin/games', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateGame(id: number, payload: GameInput): Promise<{ game: Game }> {
    return request(`/api/admin/games/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  updateGameStatus(id: number, status: GameStatus): Promise<{ game: Game }> {
    return request(`/api/admin/games/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  },

  updateGameFeatured(id: number, featured: boolean): Promise<{ game: Game }> {
    return request(`/api/admin/games/${id}/featured`, {
      method: 'PATCH',
      body: JSON.stringify({ featured }),
    });
  },

  deleteGame(id: number): Promise<{ ok: boolean; deletedId: number }> {
    return request(`/api/admin/games/${id}`, { method: 'DELETE' });
  },

  // P0 Batch & Bulk Import
  batchUpdateGames(payload: BatchActionInput): Promise<{ ok: boolean; affected: number }> {
    return request('/api/admin/games/batch', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  batchImportGames(items: GameInput[]): Promise<BatchImportResult> {
    return request('/api/admin/games/batch-import', {
      method: 'POST',
      body: JSON.stringify({ items }),
    });
  },

  // P0 Health Check
  checkGameHealth(id: number): Promise<{ result: HealthCheckResult }> {
    return request(`/api/admin/games/${id}/check-health`, { method: 'POST' });
  },

  checkAllGamesHealth(): Promise<{
    checked: number;
    okCount: number;
    issueCount: number;
    results: HealthCheckResult[];
  }> {
    return request('/api/admin/games/check-health-all', { method: 'POST' });
  },

  // P0 Broken Reports Queue
  listReports(status?: ReportStatus | 'all'): Promise<{ items: GameReport[] }> {
    const qs = status && status !== 'all' ? `?status=${status}` : '';
    return request(`/api/admin/reports${qs}`);
  },

  updateReport(
    id: number,
    payload: { status: ReportStatus; adminNote: string },
  ): Promise<{ report: GameReport }> {
    return request(`/api/admin/reports/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  // Uploads
  uploadGameBundle(file: File, slug?: string): Promise<UploadBundleResponse> {
    const form = new FormData();
    form.append('bundle', file);
    if (slug) form.append('slug', slug);
    return request('/api/admin/upload/game-bundle', {
      method: 'POST',
      body: form,
    });
  },

  uploadCover(file: File): Promise<UploadCoverResponse> {
    const form = new FormData();
    form.append('cover', file);
    return request('/api/admin/upload/cover', {
      method: 'POST',
      body: form,
    });
  },

  generateCover(payload: {
    title: string;
    categoryName: string;
    accentColor: string;
  }): Promise<UploadCoverResponse> {
    return request('/api/admin/generate-cover', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  // Categories & Logs
  listAdminCategories(): Promise<{ items: Category[] }> {
    return request('/api/admin/categories');
  },

  createCategory(payload: CategoryInput): Promise<{ category: Category }> {
    return request('/api/admin/categories', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateCategory(id: number, payload: CategoryInput): Promise<{ category: Category }> {
    return request(`/api/admin/categories/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  deleteCategory(id: number): Promise<{ ok: boolean }> {
    return request(`/api/admin/categories/${id}`, { method: 'DELETE' });
  },

  listAuditLogs(limit = 60): Promise<{ items: AuditLog[] }> {
    return request(`/api/admin/audit-logs?limit=${limit}`);
  },

  // SEO, GEO & AdSense Settings
  getSiteSettings(): Promise<SiteSettings> {
    return request('/api/site-settings');
  },

  getAdminSiteSettings(): Promise<SiteSettings> {
    return request('/api/admin/site-settings');
  },

  updateAdminSiteSettings(payload: SiteSettings): Promise<SiteSettings> {
    return request('/api/admin/site-settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  pingIndexNow(): Promise<IndexNowPingResult> {
    return request('/api/admin/seo/indexnow-ping', {
      method: 'POST',
    });
  },

  // Admin Security Entry Path
  getAdminSecuritySettings(): Promise<AdminSecuritySettings> {
    return request('/api/admin/security-settings');
  },

  updateAdminSecuritySettings(adminPath: string): Promise<AdminSecuritySettings> {
    return request('/api/admin/security-settings', {
      method: 'PUT',
      body: JSON.stringify({ adminPath }),
    });
  },

  // Google Trends Banner & Auto-Discovery
  getAdminTrendsOverview(): Promise<TrendOverview> {
    return request('/api/admin/trends/overview');
  },

  updateAdminTrendSettings(payload: TrendSettings): Promise<TrendSettings> {
    return request('/api/admin/trends/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  runAdminTrendsNow(): Promise<{ run: TrendRun }> {
    return request('/api/admin/trends/run', {
      method: 'POST',
    });
  },

  updateGameTrendPin(id: number, pinned: boolean): Promise<{ game: Game }> {
    return request(`/api/admin/games/${id}/trend-pin`, {
      method: 'PATCH',
      body: JSON.stringify({ pinned }),
    });
  },
};
