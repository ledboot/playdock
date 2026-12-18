export type GameStatus = 'draft' | 'published' | 'archived';
export type GameSourceType = 'hosted' | 'external';
export type GameOrientation = 'landscape' | 'portrait' | 'any';
export type HealthStatus = 'unchecked' | 'ok' | 'blocked' | 'error';
export type InputMode = 'keyboard' | 'mouse' | 'touch' | 'gamepad';
export type ReportStatus = 'open' | 'resolved' | 'dismissed';

export interface Category {
  id: number;
  name: string;
  nameEn: string;
  slug: string;
  description: string;
  descriptionEn: string;
  accentColor: string;
  sortOrder: number;
  gameCount: number;
  publishedCount: number;
  createdAt: string;
}

export interface CategoryInput {
  name: string;
  nameEn?: string;
  slug?: string;
  description?: string;
  descriptionEn?: string;
  accentColor?: string;
  sortOrder?: number;
}

export interface Game {
  id: number;
  title: string;
  titleEn: string;
  slug: string;
  tagline: string;
  taglineEn: string;
  description: string;
  descriptionEn: string;
  controlsHint: string;
  controlsHintEn: string;
  developer: string;
  version: string;
  categoryId: number | null;
  categoryName: string | null;
  categoryNameEn: string | null;
  categorySlug: string | null;
  categoryAccent: string | null;
  tags: string[];
  tagsEn: string[];
  coverUrl: string;
  sourceType: GameSourceType;
  provider: 'local' | 'external' | 'gamedistribution';
  externalId: string;
  playUrl: string;
  sandboxUrl: string;
  bundleDir: string | null;
  aspectRatio: '16:9' | '4:3' | '1:1' | 'auto';
  inputModes: InputMode[];
  mobileFriendly: boolean;
  orientation: GameOrientation;
  status: GameStatus;
  featured: boolean;
  sortOrder: number;
  playCount: number;
  ratingAvg: number;
  ratingCount: number;
  healthStatus: HealthStatus;
  healthDetail: string;
  lastCheckedAt: string | null;
  openReportsCount: number;
  trendKeywords?: string[];
  externalTrendScore?: number;
  trendReason?: string;
  trendPinned?: boolean;
  bannerRank?: number;
  bannerLastShownAt?: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface GameInput {
  title: string;
  titleEn?: string;
  slug?: string;
  tagline: string;
  taglineEn?: string;
  description: string;
  descriptionEn?: string;
  controlsHint?: string;
  controlsHintEn?: string;
  developer?: string;
  version?: string;
  categoryId?: number | null;
  categorySlug?: string;
  tags: string[];
  tagsEn?: string[];
  coverUrl: string;
  sourceType: GameSourceType;
  provider?: 'local' | 'external' | 'gamedistribution';
  externalId?: string;
  playUrl: string;
  bundleDir?: string | null;
  aspectRatio?: '16:9' | '4:3' | '1:1' | 'auto';
  inputModes?: InputMode[];
  mobileFriendly?: boolean;
  orientation?: GameOrientation;
  status: GameStatus;
  featured?: boolean;
  sortOrder?: number;
}

export interface GameListResponse {
  items: Game[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface BatchActionInput {
  ids: number[];
  action: 'publish' | 'archive' | 'draft' | 'set_category' | 'delete';
  categoryId?: number | null;
}

export interface BatchImportResult {
  imported: number;
  failed: number;
  games: Game[];
  errors: Array<{ index: number; title: string; error: string }>;
}

export interface GameReport {
  id: number;
  gameId: number;
  gameTitle: string;
  gameSlug: string;
  reason: string;
  detail: string;
  reporterUa: string;
  status: ReportStatus;
  adminNote: string;
  createdAt: string;
  resolvedAt: string | null;
}

export interface HealthCheckResult {
  gameId: number;
  healthStatus: HealthStatus;
  healthDetail: string;
  checkedAt: string;
}

export interface AdminStats {
  totalGames: number;
  publishedGames: number;
  draftGames: number;
  archivedGames: number;
  featuredGames: number;
  totalPlays: number;
  totalCategories: number;
  hostedGamesCount: number;
  gameDistCount: number;
  mobileFriendlyGames: number;
  openReports: number;
  unhealthyGames: number;
  sandboxOrigin: string;
}

export interface GDPreviewItem {
  md5: string;
  title: string;
  description: string;
  instructions: string;
  subType: string;
  mobileFriendly: boolean;
  width: number;
  height: number;
  aspectRatio: string;
  orientation: string;
  coverUrl: string;
  playUrl: string;
  categories: string[];
  mappedCategorySlug: string;
  mappedCategoryNameZh: string;
  mappedCategoryNameEn: string;
  tags: string[];
  alreadyImported: boolean;
}

export interface GDSyncRequest {
  collection?: string;
  category?: string;
  subType?: string;
  tag?: string;
  mobile?: string;
  amount?: number;
  page?: number;
  selectedMd5s?: string[];
  autoPublish: boolean;
  featureCount?: number;
}

export interface GDSyncResult {
  fetched: number;
  imported: number;
  updated: number;
  games: Game[];
}

export interface GDBulkSyncRequest {
  categories?: string[];
  pagesPerCategory?: number;
  amountPerPage?: number;
  mobile?: string;
  autoPublish: boolean;
  featureCount?: number;
  maxTotal?: number;
}

export interface GDBulkSyncResult {
  categories: string[];
  requests: number;
  fetched: number;
  total: number;
  written: number;
  imported: number;
  updated: number;
  byCategory: Record<string, number>;
  errors: string[];
}

export interface AuditLog {
  id: number;
  actor: string;
  action: string;
  targetType: string;
  targetName: string;
  detail: string;
  createdAt: string;
}

export interface AdminSession {
  authenticated: boolean;
  username?: string;
}

export interface AdminSecuritySettings {
  adminPath: string;
  updatedAt?: string;
}

export interface UploadBundleResponse {
  playUrl: string;
  sandboxUrl: string;
  bundleDir: string;
  entryFile: string;
  fileCount: number;
  totalBytes: number;
}

export interface UploadCoverResponse {
  coverUrl: string;
  filename: string;
  sizeBytes: number;
}

export interface SiteSettings {
  gscVerificationCode: string;
  gscHtmlFileName: string;
  gscHtmlFileContent: string;
  bingVerificationCode: string;
  indexNowKey: string;
  gtmContainerId: string;
  adsenseClientId: string;
  adsenseEnabled: boolean;
  adsenseAutoAds: boolean;
  adsenseSlotHomeTop: string;
  adsenseSlotCategoryTop: string;
  adsenseSlotGameBottom: string;
  adsenseSlotGameSidebar: string;
  adsTxtCustomLines: string;
  contactEmail: string;
  updatedAt?: string;
}

export interface IndexNowPingResult {
  submittedCount: number;
  endpoint: string;
  statusCode: number;
  message: string;
}

export interface TrendSettings {
  enabled: boolean;
  intervalHours: number;
  geos: string[];
  enableGoogleRss: boolean;
  enableGoogleAutocomplete: boolean;
  enableBigQuery: boolean;
  bigqueryProjectId: string;
  bigqueryCredentialsJson?: string;
  hasBigQueryCredentials: boolean;
  clearBigQueryCredentials?: boolean;
  enableSerpApi: boolean;
  serpApiKey?: string;
  hasSerpApiKey: boolean;
  clearSerpApiKey?: boolean;
  autoDiscoverMode: 'off' | 'draft' | 'publish';
  maxDiscoverPerRun: number;
  maxPublishedCap: number;
  minOriginalsInBanner: number;
  maxPerCategoryInBanner: number;
  cooldownDays: number;
  updatedAt?: string;
}

export interface TrendSignal {
  term: string;
  displayTerm: string;
  source: string;
  score: number;
  velocity: number;
  traffic?: string;
  geo?: string;
  observedAt: string;
}

export interface TrendBannerPick {
  rank: number;
  gameId: number;
  slug: string;
  title: string;
  titleEn: string;
  categorySlug: string;
  sourceType: string;
  pinned: boolean;
  score: number;
  reason: string;
}

export interface TrendDiscoveredItem {
  gameId: number;
  slug: string;
  title: string;
  categorySlug: string;
  action: 'reactivated_draft' | 'reactivated_published' | 'imported_draft' | 'imported_published';
  matchedTerm: string;
  source: 'archive' | 'gamedistribution';
}

export interface TrendRunDetails {
  topSignals: TrendSignal[];
  bannerPicks: TrendBannerPick[];
  discovered: TrendDiscoveredItem[];
  providerErrors?: Record<string, string>;
}

export interface TrendRun {
  id: number;
  triggerType: string;
  actor: string;
  status: string;
  providersUsed: string[];
  signalCount: number;
  bannerUpdated: number;
  discoveredCount: number;
  summary: string;
  details: TrendRunDetails;
  startedAt: string;
  finishedAt: string;
}

export interface TrendOverview {
  settings: TrendSettings;
  bannerGames: Game[];
  draftCandidates: Game[];
  recentRuns: TrendRun[];
  isRunning: boolean;
  nextScheduledAt: string | null;
}
