'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Clock,
  Database,
  ExternalLink,
  Eye,
  Globe,
  KeyRound,
  Loader2,
  Pin,
  PinOff,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import type { Game, TrendOverview, TrendSettings } from '@/lib/types';
import { api } from '@/lib/api';
import { useI18n } from '@/components/i18n/LanguageProvider';
import { LoadingButton } from '@/components/spectrumui/loading-button';
import { AnimatedSwitch } from '@/components/spectrumui/animated-switch';

const DEFAULT_TREND_SETTINGS: TrendSettings = {
  enabled: true,
  intervalHours: 24,
  geos: ['US', 'GB'],
  enableGoogleRss: true,
  enableGoogleAutocomplete: true,
  enableBigQuery: false,
  bigqueryProjectId: '',
  bigqueryCredentialsJson: '',
  hasBigQueryCredentials: false,
  enableSerpApi: false,
  serpApiKey: '',
  hasSerpApiKey: false,
  autoDiscoverMode: 'draft',
  maxDiscoverPerRun: 2,
  maxPublishedCap: 180,
  minOriginalsInBanner: 1,
  maxPerCategoryInBanner: 1,
  cooldownDays: 5,
};

function formatDateTime(raw?: string | null): string {
  if (!raw) return '—';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleString();
}

export function resolveGamePreviewUrl(
  game: Pick<Game, 'sourceType' | 'playUrl' | 'sandboxUrl'>,
): string {
  const playUrl = (game.playUrl || '').trim();
  const sandboxUrl = (game.sandboxUrl || '').trim();
  if (game.sourceType !== 'hosted' || !playUrl.startsWith('/hosted-games/')) {
    return sandboxUrl || playUrl;
  }
  const candidate = sandboxUrl || playUrl;
  if (typeof window !== 'undefined' && sandboxUrl) {
    try {
      const parsed = new URL(candidate, window.location.origin);
      const isSandboxLocal =
        parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
      const isBrowserLocal =
        window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
      if (isSandboxLocal && !isBrowserLocal) {
        return playUrl;
      }
    } catch {
      return playUrl;
    }
  }
  return candidate;
}

export function TrendsBannerPanel({ onUpdated }: { onUpdated?: () => void }) {
  const { locale } = useI18n();
  const isZh = locale === 'zh';

  const [overview, setOverview] = useState<TrendOverview | null>(null);
  const [settings, setSettings] = useState<TrendSettings>(DEFAULT_TREND_SETTINGS);
  const [geosText, setGeosText] = useState('US, GB');
  const [bqJsonDraft, setBqJsonDraft] = useState('');
  const [serpKeyDraft, setSerpKeyDraft] = useState('');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState(false);
  const [busyGameId, setBusyGameId] = useState<number | null>(null);
  const [previewGame, setPreviewGame] = useState<Game | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getAdminTrendsOverview();
      setOverview(res);
      setSettings(res.settings);
      setGeosText((res.settings.geos || ['US', 'GB']).join(', '));
      setBqJsonDraft('');
      setSerpKeyDraft('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '加载 Google 趋势配置失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (!previewGame) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPreviewGame(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewGame]);

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const parsedGeos = geosText
        .split(/[\s,;]+/)
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean);

      const payload: TrendSettings = {
        ...settings,
        geos: parsedGeos.length > 0 ? parsedGeos : ['US', 'GB'],
        ...(bqJsonDraft.trim() ? { bigqueryCredentialsJson: bqJsonDraft.trim() } : {}),
        ...(serpKeyDraft.trim() ? { serpApiKey: serpKeyDraft.trim() } : {}),
      };

      const saved = await api.updateAdminTrendSettings(payload);
      setSettings(saved);
      setGeosText((saved.geos || []).join(', '));
      setBqJsonDraft('');
      setSerpKeyDraft('');
      toast.success(
        isZh
          ? 'Google 趋势与 Banner 调度配置已保存'
          : 'Google Trends & banner rotation settings saved.',
      );
      await loadOverview();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '保存配置失败');
    } finally {
      setSaving(false);
    }
  }

  async function handleClearSecret(target: 'bigquery' | 'serpapi') {
    setSaving(true);
    try {
      const payload: TrendSettings = {
        ...settings,
        clearBigQueryCredentials: target === 'bigquery',
        clearSerpApiKey: target === 'serpapi',
      };
      const saved = await api.updateAdminTrendSettings(payload);
      setSettings(saved);
      toast.success(
        target === 'bigquery'
          ? isZh
            ? '已清除 BigQuery 凭证'
            : 'BigQuery credentials cleared'
          : isZh
            ? '已清除 SerpApi Key'
            : 'SerpApi key cleared',
      );
      await loadOverview();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '清除凭证失败');
    } finally {
      setSaving(false);
    }
  }

  async function handleRunNow() {
    setRunning(true);
    try {
      const { run } = await api.runAdminTrendsNow();
      toast.success(run.summary || (isZh ? '趋势同步完成' : 'Trend sync completed'));
      await loadOverview();
      onUpdated?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '执行趋势同步失败');
    } finally {
      setRunning(false);
    }
  }

  async function handleTogglePin(game: Game) {
    setBusyGameId(game.id);
    try {
      await api.updateGameTrendPin(game.id, !game.trendPinned);
      toast.success(
        !game.trendPinned
          ? isZh
            ? `已锁定首页 Banner：${game.title}`
            : `Pinned ${game.titleEn || game.title} to Banner`
          : isZh
            ? `已取消锁位：${game.title}`
            : `Unpinned ${game.titleEn || game.title}`,
      );
      await loadOverview();
      onUpdated?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '更新锁位失败');
    } finally {
      setBusyGameId(null);
    }
  }

  async function handleDraftDecision(game: Game, nextStatus: 'published' | 'archived') {
    setBusyGameId(game.id);
    try {
      await api.updateGameStatus(game.id, nextStatus);
      toast.success(
        nextStatus === 'published'
          ? isZh
            ? `已上架发布：${game.title}`
            : `Published ${game.titleEn || game.title}`
          : isZh
            ? `已归档忽略：${game.title}`
            : `Archived ${game.titleEn || game.title}`,
      );
      setPreviewGame((current) => (current?.id === game.id ? null : current));
      await loadOverview();
      onUpdated?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '状态更新失败');
    } finally {
      setBusyGameId(null);
    }
  }

  if (loading && !overview) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-border bg-card py-16 text-sm text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-primary" />
        <span>{isZh ? '正在读取 Google 趋势引擎状态...' : 'Loading Google Trends engine...'}</span>
      </div>
    );
  }

  const latestRun = overview?.recentRuns?.[0] ?? null;
  const bannerGames = overview?.bannerGames ?? [];
  const draftCandidates = overview?.draftCandidates ?? [];
  const recentRuns = overview?.recentRuns ?? [];

  return (
    <div className="space-y-6">
      {/* 1. Header & Immediate Trigger */}
      <section className="relative overflow-hidden rounded-2xl border border-border bg-card p-5 shadow-xs">
        <span aria-hidden="true" className="absolute inset-x-0 top-0 h-[2px] bg-[#FFB020]" />
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-md bg-[#FFB020]/15 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#D97706] dark:text-[#FFB020]">
                <Sparkles className="h-3.5 w-3.5" />
                <span>{isZh ? '可插拔外部趋势引擎' : 'PLUGGABLE GOOGLE TRENDS ENGINE'}</span>
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold ${
                  settings.enabled
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'bg-secondary text-muted-foreground'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    settings.enabled ? 'bg-emerald-500' : 'bg-muted-foreground'
                  }`}
                />
                <span>
                  {settings.enabled
                    ? isZh
                      ? `自动调度每 ${settings.intervalHours}h`
                      : `Auto every ${settings.intervalHours}h`
                    : isZh
                      ? '自动调度已暂停'
                      : 'Scheduler paused'}
                </span>
              </span>
            </div>

            <h2 className="font-display text-lg font-extrabold text-foreground">
              {isZh
                ? 'Google 搜索热度驱动 · 主页 6 席 Banner 与 Web H5 新游发现'
                : 'External Google Search Trends · 6-Slot Banner & Web H5 Discovery'}
            </h2>
            <p className="max-w-3xl text-xs leading-relaxed text-muted-foreground">
              {isZh
                ? '完全基于外部 Google 搜索信号（免费 RSS + Autocomplete，可随时插拔 BigQuery 公共表或 SerpApi）对站内可玩游戏重新打分轮换，并支持从归档与 GameDistribution 官方 HTML5 目录自动发现浏览器免安装新游。'
                : 'Ranks homepage banner games purely from external Google search signals (free RSS & Autocomplete, with optional BigQuery & SerpApi plugins) instead of internal play counts, with gated Web H5 discovery.'}
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-1 font-mono text-[11px] text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 text-primary" />
                <span>
                  {isZh ? '上次同步：' : 'Last run: '}
                  {formatDateTime(latestRun?.startedAt)}
                </span>
              </span>
              <span className="inline-flex items-center gap-1">
                <RefreshCw className="h-3.5 w-3.5 text-[#14C8B0]" />
                <span>
                  {isZh ? '下次计划：' : 'Next scheduled: '}
                  {formatDateTime(overview?.nextScheduledAt)}
                </span>
              </span>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            <LoadingButton
              type="button"
              loading={running || Boolean(overview?.isRunning)}
              onClick={handleRunNow}
              className="h-10 rounded-xl bg-primary px-4 text-xs font-extrabold text-primary-foreground shadow-sm hover:bg-[#FF7D33]"
            >
              <TrendingUp className="mr-1.5 h-3.5 w-3.5" />
              <span>
                {isZh ? '立即拉取 Google 趋势并刷新 Banner' : 'Run Trend Sync Now'}
              </span>
            </LoadingButton>
          </div>
        </div>
      </section>

      {/* 2. Current 6-Slot Banner & Auto-Discovered Draft Queue */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Current 6-Slot Banner */}
        <section className="rounded-2xl border border-border bg-card p-5 shadow-xs xl:col-span-7">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display flex items-center gap-2 text-base font-extrabold text-foreground">
                <Sparkles className="h-4 w-4 text-primary" />
                <span>
                  {isZh ? '当前主页滚动 Banner 推荐（Top 6）' : 'Live Homepage Banner Queue (Top 6)'}
                </span>
              </h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {isZh
                  ? '至少保留 1 席 PlayDock 原创与同品类防撞车；可点击图钉临时锁定席位。'
                  : 'Reserves hosted original slots and category diversity; pin any title to lock its slot.'}
              </p>
            </div>
            <span className="rounded-lg border border-border bg-background px-2.5 py-1 font-mono text-xs font-bold text-foreground">
              {bannerGames.length} / 6
            </span>
          </div>

          {bannerGames.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-background/60 p-8 text-center text-xs text-muted-foreground">
              {isZh
                ? '尚无 Banner 排名数据，点击右上角按钮即可立即执行首次趋势同步。'
                : 'No banner ranking recorded yet. Run Trend Sync Now to populate slots.'}
            </div>
          ) : (
            <div className="space-y-2.5">
              {bannerGames.map((g, idx) => (
                <div
                  key={g.id}
                  className="flex flex-col gap-3 rounded-xl border border-border bg-background/70 p-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/15 font-mono text-xs font-extrabold text-primary">
                      #{g.bannerRank || idx + 1}
                    </span>
                    <img
                      src={g.coverUrl}
                      alt={g.titleEn || g.title}
                      width={64}
                      height={36}
                      className="h-10 w-16 shrink-0 rounded-lg object-cover ring-1 ring-border"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate font-display text-sm font-bold text-foreground">
                          {isZh ? g.title : g.titleEn || g.title}
                        </span>
                        <span className="rounded border border-border bg-card px-1.5 py-0.5 font-mono text-[10px] font-semibold text-muted-foreground">
                          {g.sourceType === 'hosted' ? 'HOSTED' : 'WEB H5'}
                        </span>
                        {g.categorySlug && (
                          <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-semibold text-foreground">
                            {g.categorySlug}
                          </span>
                        )}
                        {g.trendPinned && (
                          <span className="inline-flex items-center gap-1 rounded bg-[#FFB020]/20 px-1.5 py-0.5 text-[10px] font-bold text-[#D97706] dark:text-[#FFB020]">
                            <Pin className="h-2.5 w-2.5" />
                            <span>{isZh ? '已锁位' : 'Pinned'}</span>
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {g.trendReason ||
                          (isZh ? 'PlayDock 默认推荐位' : 'Default featured slot')}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center justify-between gap-2 sm:justify-end">
                    <span className="rounded-lg border border-border bg-card px-2 py-1 font-mono text-[11px] font-bold text-foreground tabular-nums">
                      {isZh ? '趋势分' : 'Score'} {(g.externalTrendScore ?? 0).toFixed(1)}
                    </span>
                    <button
                      type="button"
                      disabled={busyGameId === g.id}
                      onClick={() => handleTogglePin(g)}
                      className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-bold transition-colors disabled:opacity-50 ${
                        g.trendPinned
                          ? 'border-[#FFB020]/45 bg-[#FFB020]/15 text-[#D97706] hover:bg-[#FFB020]/25 dark:text-[#FFB020]'
                          : 'border-border bg-card text-muted-foreground hover:border-primary hover:text-primary'
                      }`}
                    >
                      {g.trendPinned ? (
                        <>
                          <PinOff className="h-3.5 w-3.5" />
                          <span>{isZh ? '解锁' : 'Unpin'}</span>
                        </>
                      ) : (
                        <>
                          <Pin className="h-3.5 w-3.5" />
                          <span>{isZh ? '锁位' : 'Pin'}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Auto-Discovered Web H5 Draft Queue */}
        <section className="rounded-2xl border border-border bg-card p-5 shadow-xs xl:col-span-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display flex items-center gap-2 text-base font-extrabold text-foreground">
                <ShieldCheck className="h-4 w-4 text-[#14C8B0]" />
                <span>
                  {isZh ? '自动发现 Web H5 待审草稿池' : 'Discovered Web H5 Draft Queue'}
                </span>
              </h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {isZh
                  ? '已自动过滤 3A/违规词并通过嵌入体检，确认后一键发布上架。'
                  : 'Filtered for AdSense safety and live embed reachability; publish in 1 click.'}
              </p>
            </div>
            <span className="rounded-lg border border-border bg-background px-2.5 py-1 font-mono text-xs font-bold text-foreground">
              {draftCandidates.length}
            </span>
          </div>

          {draftCandidates.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-background/60 p-8 text-center text-xs text-muted-foreground">
              {isZh
                ? '当前没有待审趋势草稿；当 Google 发现站内缺口的 H5 玩法并匹配到正版新游时会出现在这里。'
                : 'No pending trend drafts right now. New H5 gaps matched via Google Trends appear here.'}
            </div>
          ) : (
            <div className="max-h-[430px] space-y-2.5 overflow-y-auto pr-1">
              {draftCandidates.map((g) => (
                <div
                  key={g.id}
                  className="rounded-xl border border-border bg-background/70 p-3 text-xs"
                >
                  <div className="flex items-start gap-3">
                    <img
                      src={g.coverUrl}
                      alt={g.titleEn || g.title}
                      width={56}
                      height={32}
                      className="h-9 w-14 shrink-0 rounded-md object-cover ring-1 ring-border"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-display text-sm font-bold text-foreground">
                          {isZh ? g.title || g.titleEn : g.titleEn || g.title}
                        </span>
                        <button
                          type="button"
                          onClick={() => setPreviewGame(g)}
                          className="inline-flex shrink-0 items-center gap-1 rounded-md border border-primary/30 bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary transition-colors hover:bg-primary/20"
                        >
                          <Eye className="h-3 w-3" />
                          <span>{isZh ? '预览' : 'Preview'}</span>
                        </button>
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                        {g.trendReason}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-[10px] text-muted-foreground">
                          {g.categorySlug || 'casual-sim'} · Score{' '}
                          {(g.externalTrendScore ?? 0).toFixed(1)}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busyGameId === g.id}
                            onClick={() => handleDraftDecision(g, 'archived')}
                            className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-card px-2 text-[11px] font-semibold text-muted-foreground hover:border-destructive hover:text-destructive disabled:opacity-50"
                          >
                            <Archive className="h-3 w-3" />
                            <span>{isZh ? '忽略' : 'Archive'}</span>
                          </button>
                          <button
                            type="button"
                            disabled={busyGameId === g.id}
                            onClick={() => handleDraftDecision(g, 'published')}
                            className="inline-flex h-7 items-center gap-1 rounded-md bg-emerald-600 px-2.5 text-[11px] font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            <span>{isZh ? '通过上架' : 'Publish'}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* 3. Pluggable Providers & Guardrail Settings Form */}
      <form
        onSubmit={handleSaveSettings}
        className="rounded-2xl border border-border bg-card p-5 shadow-xs space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div>
            <h3 className="font-display text-base font-extrabold text-foreground">
              {isZh ? '可插拔趋势数据源与上架护栏配置' : 'Pluggable Trend Sources & Guardrails'}
            </h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {isZh
                ? '默认已启用零成本免费源（RSS + Autocomplete），随时可填入 BigQuery 凭证或 SerpApi Key 升级。'
                : 'Free Google RSS + Autocomplete active by default; plug in BigQuery or SerpApi anytime.'}
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-semibold text-foreground">
              {isZh ? '启用定时更新' : 'Enable Scheduler'}
            </span>
            <AnimatedSwitch
              size="sm"
              checked={settings.enabled}
              onCheckedChange={(checked) => setSettings((prev) => ({ ...prev, enabled: checked }))}
              label={isZh ? '启用定时更新' : 'Enable Scheduler'}
            />
          </div>
        </div>

        {/* Basic Schedule + Free Providers */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-foreground">
              {isZh ? '更新周期（小时）' : 'Interval (Hours)'}
            </label>
            <select
              value={settings.intervalHours}
              onChange={(e) =>
                setSettings((prev) => ({ ...prev, intervalHours: Number(e.target.value) || 24 }))
              }
              className="h-10 w-full rounded-xl border border-border bg-background px-3 text-xs font-semibold text-foreground"
            >
              <option value={12}>12h</option>
              <option value={24}>{isZh ? '24h（推荐每日一次）' : '24h (Daily Recommended)'}</option>
              <option value={48}>48h</option>
              <option value={72}>72h</option>
              <option value={168}>168h (Weekly)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-foreground">
              {isZh ? '目标国家地区 (Geo)' : 'Target Geos'}
            </label>
            <input
              type="text"
              value={geosText}
              onChange={(e) => setGeosText(e.target.value)}
              placeholder="US, GB, CA"
              className="h-10 w-full rounded-xl border border-border bg-background px-3 font-mono text-xs text-foreground"
            />
          </div>

          <div className="flex items-center justify-between rounded-xl border border-border bg-background px-3.5 py-2.5">
            <div>
              <div className="text-xs font-bold text-foreground">Google Trends RSS</div>
              <div className="text-[11px] text-muted-foreground">
                {isZh ? '免费近实时热搜飙升词' : 'Free near-realtime hot spikes'}
              </div>
            </div>
            <AnimatedSwitch
              size="sm"
              checked={settings.enableGoogleRss}
              onCheckedChange={(checked) =>
                setSettings((prev) => ({ ...prev, enableGoogleRss: checked }))
              }
              label="Google Trends RSS"
            />
          </div>

          <div className="flex items-center justify-between rounded-xl border border-border bg-background px-3.5 py-2.5">
            <div>
              <div className="text-xs font-bold text-foreground">Google Autocomplete</div>
              <div className="text-[11px] text-muted-foreground">
                {isZh ? '免费探测 H5 在线游戏意图词' : 'Free Web H5 intent probing'}
              </div>
            </div>
            <AnimatedSwitch
              size="sm"
              checked={settings.enableGoogleAutocomplete}
              onCheckedChange={(checked) =>
                setSettings((prev) => ({ ...prev, enableGoogleAutocomplete: checked }))
              }
              label="Google Autocomplete"
            />
          </div>
        </div>

        {/* Discovery & Banner Guardrails */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3 xl:grid-cols-6">
          <div className="space-y-1.5 xl:col-span-2">
            <label className="text-xs font-bold text-foreground">
              {isZh ? 'Web H5 新游自动发现模式' : 'Web H5 Auto-Discovery Mode'}
            </label>
            <select
              value={settings.autoDiscoverMode}
              onChange={(e) =>
                setSettings((prev) => ({
                  ...prev,
                  autoDiscoverMode: e.target.value as TrendSettings['autoDiscoverMode'],
                }))
              }
              className="h-10 w-full rounded-xl border border-border bg-background px-3 text-xs font-semibold text-foreground"
            >
              <option value="draft">
                {isZh
                  ? 'Auto-Draft（自动入草稿箱，人工一键发布 · AdSense 推荐）'
                  : 'Auto-Draft (Review before publish · AdSense safe)'}
              </option>
              <option value="publish">
                {isZh
                  ? 'Auto-Publish（通过 5 道安全门禁后直接上架）'
                  : 'Auto-Publish (Direct publish after safety gates)'}
              </option>
              <option value="off">
                {isZh ? 'Off（仅轮换站内已有游戏 Banner）' : 'Off (Rank existing catalog only)'}
              </option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-foreground">
              {isZh ? '单次最多新发现' : 'Max Discover / Run'}
            </label>
            <input
              type="number"
              min={0}
              max={10}
              value={settings.maxDiscoverPerRun}
              onChange={(e) =>
                setSettings((prev) => ({
                  ...prev,
                  maxDiscoverPerRun: Number(e.target.value) || 0,
                }))
              }
              className="h-10 w-full rounded-xl border border-border bg-background px-3 font-mono text-xs text-foreground"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-foreground">
              {isZh ? '在架总数上限' : 'Published Cap'}
            </label>
            <input
              type="number"
              min={30}
              max={5000}
              value={settings.maxPublishedCap}
              onChange={(e) =>
                setSettings((prev) => ({
                  ...prev,
                  maxPublishedCap: Number(e.target.value) || 180,
                }))
              }
              className="h-10 w-full rounded-xl border border-border bg-background px-3 font-mono text-xs text-foreground"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-foreground">
              {isZh ? '保底自研原创席位' : 'Min Originals'}
            </label>
            <input
              type="number"
              min={0}
              max={6}
              value={settings.minOriginalsInBanner}
              onChange={(e) =>
                setSettings((prev) => ({
                  ...prev,
                  minOriginalsInBanner: Number(e.target.value) || 0,
                }))
              }
              className="h-10 w-full rounded-xl border border-border bg-background px-3 font-mono text-xs text-foreground"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-foreground">
              {isZh ? '同品类上限 / 冷却天数' : 'Max/Cat & Cooldown'}
            </label>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min={1}
                max={6}
                title={isZh ? 'Banner 同品类最多款数' : 'Max games per category in Banner'}
                value={settings.maxPerCategoryInBanner}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    maxPerCategoryInBanner: Number(e.target.value) || 1,
                  }))
                }
                className="h-10 w-full rounded-xl border border-border bg-background px-2.5 font-mono text-xs text-foreground"
              />
              <input
                type="number"
                min={0}
                max={30}
                title={isZh ? 'Banner 轮换冷却天数' : 'Banner cooldown days'}
                value={settings.cooldownDays}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    cooldownDays: Number(e.target.value) || 0,
                  }))
                }
                className="h-10 w-full rounded-xl border border-border bg-background px-2.5 font-mono text-xs text-foreground"
              />
            </div>
          </div>
        </div>

        {/* Optional Paid/GCP Plugins */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* BigQuery Plugin */}
          <div className="rounded-xl border border-border bg-background/60 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Database className="h-4 w-4 text-[#14C8B0]" />
                <div>
                  <div className="text-xs font-bold text-foreground">
                    BigQuery `google_trends` {isZh ? '公共表插件' : 'Public Dataset Plugin'}
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    {isZh
                      ? '免费 1TB/月额度，抓取多国 1-2 天周期飙升热词与 percent_gain'
                      : 'Free 1TB/mo tier; reads top_rising_terms partitioned by refresh_date'}
                  </div>
                </div>
              </div>
              <AnimatedSwitch
                size="sm"
                checked={settings.enableBigQuery}
                onCheckedChange={(checked) =>
                  setSettings((prev) => ({ ...prev, enableBigQuery: checked }))
                }
                label="Enable BigQuery"
              />
            </div>

            <div className="space-y-2">
              <input
                type="text"
                value={settings.bigqueryProjectId}
                onChange={(e) =>
                  setSettings((prev) => ({ ...prev, bigqueryProjectId: e.target.value }))
                }
                placeholder="GCP Project ID (e.g. playdock-trends-123)"
                className="h-9 w-full rounded-lg border border-border bg-card px-3 font-mono text-xs text-foreground"
              />
              <textarea
                rows={3}
                value={bqJsonDraft}
                onChange={(e) => setBqJsonDraft(e.target.value)}
                placeholder={
                  settings.hasBigQueryCredentials
                    ? isZh
                      ? '已安全保存 Service Account JSON（留空保留原凭证，粘贴新 JSON 可覆盖）'
                      : 'Service Account JSON saved (leave blank to keep existing)'
                    : 'Paste GCP Service Account JSON (bigquery.jobUser + read)...'
                }
                className="w-full rounded-lg border border-border bg-card p-2.5 font-mono text-[11px] text-foreground"
              />
              {settings.hasBigQueryCredentials && (
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                    {isZh ? '● 已配置 BigQuery 凭证' : '● BigQuery credentials configured'}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleClearSecret('bigquery')}
                    className="inline-flex items-center gap-1 text-destructive hover:underline"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>{isZh ? '清除凭证' : 'Clear'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* SerpApi Plugin */}
          <div className="rounded-xl border border-border bg-background/60 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-primary" />
                <div>
                  <div className="text-xs font-bold text-foreground">
                    SerpApi `cat=8 (Games)` {isZh ? '高精度插件' : 'Precision Plugin'}
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    {isZh
                      ? '按 Google Games 类目对比 7d/30d 真实增速与 Breakout 飙升词'
                      : 'Compares 7d vs 30d category=8 curves & Breakout queries'}
                  </div>
                </div>
              </div>
              <AnimatedSwitch
                size="sm"
                checked={settings.enableSerpApi}
                onCheckedChange={(checked) =>
                  setSettings((prev) => ({ ...prev, enableSerpApi: checked }))
                }
                label="Enable SerpApi"
              />
            </div>

            <div className="space-y-2">
              <input
                type="password"
                value={serpKeyDraft}
                onChange={(e) => setSerpKeyDraft(e.target.value)}
                placeholder={
                  settings.hasSerpApiKey
                    ? isZh
                      ? '••••••••••••••••（已配置 SerpApi Key，留空保留原密钥）'
                      : '•••••••• (SerpApi key saved; leave blank to keep)'
                    : 'Paste SerpApi private API key...'
                }
                className="h-9 w-full rounded-lg border border-border bg-card px-3 font-mono text-xs text-foreground"
              />
              {settings.hasSerpApiKey && (
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                    {isZh ? '● 已配置 SerpApi Key' : '● SerpApi key configured'}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleClearSecret('serpapi')}
                    className="inline-flex items-center gap-1 text-destructive hover:underline"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>{isZh ? '清除密钥' : 'Clear'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <LoadingButton
            type="submit"
            loading={saving}
            className="h-10 rounded-xl bg-primary px-5 text-xs font-extrabold text-primary-foreground hover:bg-[#FF7D33]"
          >
            <Save className="mr-1.5 h-3.5 w-3.5" />
            <span>{isZh ? '保存趋势与调度配置' : 'Save Trend Settings'}</span>
          </LoadingButton>
        </div>
      </form>

      {/* 4. Recent Trend Signals & Execution History */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <section className="rounded-2xl border border-border bg-card p-5 shadow-xs xl:col-span-5">
          <h3 className="font-display mb-3 flex items-center gap-2 text-sm font-extrabold text-foreground">
            <Globe className="h-4 w-4 text-primary" />
            <span>{isZh ? '最近一次捕捉到的 Google 热词' : 'Latest Google Trend Signals'}</span>
          </h3>
          {!latestRun || !(latestRun.details?.topSignals?.length) ? (
            <p className="text-xs text-muted-foreground">
              {isZh ? '暂无信号记录' : 'No signal snapshot yet.'}
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {latestRun.details.topSignals.slice(0, 20).map((sig) => (
                <span
                  key={`${sig.term}-${sig.source}`}
                  title={`source=${sig.source} score=${sig.score.toFixed(1)} vel=${sig.velocity.toFixed(2)}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1 text-xs"
                >
                  <span className="font-semibold text-foreground">{sig.term}</span>
                  <span className="font-mono text-[10px] text-primary">
                    {Math.round(sig.score * sig.velocity)}
                  </span>
                </span>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-border bg-card p-5 shadow-xs xl:col-span-7">
          <h3 className="font-display mb-3 flex items-center gap-2 text-sm font-extrabold text-foreground">
            <Clock className="h-4 w-4 text-[#14C8B0]" />
            <span>{isZh ? '最近趋势调度执行记录' : 'Recent Trend Sync History'}</span>
          </h3>
          {recentRuns.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              {isZh ? '暂无调度执行记录。' : 'No trend sync runs logged yet.'}
            </p>
          ) : (
            <div className="space-y-2">
              {recentRuns.slice(0, 8).map((run) => (
                <div
                  key={run.id}
                  className="flex flex-col gap-1.5 rounded-xl border border-border bg-background/70 px-3.5 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase ${
                          run.status === 'ok'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : run.status === 'partial'
                              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                              : 'bg-destructive/15 text-destructive'
                        }`}
                      >
                        {run.status === 'ok' ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : (
                          <AlertTriangle className="h-3 w-3" />
                        )}
                        <span>{run.status}</span>
                      </span>
                      <span className="font-semibold text-foreground">{run.summary}</span>
                    </div>
                    <div className="font-mono text-[10px] text-muted-foreground">
                      {run.triggerType} ({run.actor}) · {(run.providersUsed || []).join(', ') || 'seasonal'}
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                    {formatDateTime(run.startedAt)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Draft Game Inline Playtest Preview Modal */}
      {previewGame &&
        (() => {
          const previewUrl = resolveGamePreviewUrl(previewGame);
          const previewTitle = isZh
            ? previewGame.title || previewGame.titleEn
            : previewGame.titleEn || previewGame.title;
          const previewDescription = isZh
            ? previewGame.description || previewGame.descriptionEn
            : previewGame.descriptionEn || previewGame.description;
          const previewTags = isZh
            ? previewGame.tags?.length
              ? previewGame.tags
              : previewGame.tagsEn
            : previewGame.tagsEn?.length
              ? previewGame.tagsEn
              : previewGame.tags;

          return (
            <div
              role="dialog"
              aria-modal="true"
              aria-label={previewTitle}
              onClick={() => setPreviewGame(null)}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
              >
                <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3.5">
                  <div className="flex min-w-0 items-center gap-3">
                    <img
                      src={previewGame.coverUrl}
                      alt={previewTitle}
                      width={56}
                      height={32}
                      className="h-9 w-14 shrink-0 rounded-lg object-cover ring-1 ring-border"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h4 className="truncate font-display text-base font-extrabold text-foreground">
                          {previewTitle}
                        </h4>
                        <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-amber-600 dark:text-amber-300">
                          {previewGame.status || 'draft'}
                        </span>
                        {previewGame.categorySlug && (
                          <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-semibold text-foreground">
                            {previewGame.categorySlug}
                          </span>
                        )}
                        <span className="rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] font-bold text-foreground tabular-nums">
                          Score {(previewGame.externalTrendScore ?? 0).toFixed(1)}
                        </span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPreviewGame(null)}
                    aria-label={isZh ? '关闭预览' : 'Close preview'}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground hover:border-primary hover:text-foreground"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
                  <div className="aspect-video w-full overflow-hidden rounded-xl border border-border bg-[#0B101D]">
                    {previewUrl ? (
                      <iframe
                        key={previewGame.id}
                        src={previewUrl}
                        title={previewTitle}
                        className="h-full w-full border-0"
                        sandbox="allow-scripts allow-same-origin allow-pointer-lock allow-forms"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                        {isZh ? '暂无可试玩源地址' : 'No playable source URL available'}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2 rounded-xl border border-border bg-background/70 p-3.5 text-xs">
                    {previewGame.trendReason && (
                      <p className="font-semibold text-primary">
                        {isZh ? '趋势来源：' : 'Trend signal: '}
                        <span className="font-normal text-foreground">
                          {previewGame.trendReason}
                        </span>
                      </p>
                    )}
                    {previewDescription && (
                      <p className="leading-relaxed text-muted-foreground">{previewDescription}</p>
                    )}
                    {previewTags && previewTags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {previewTags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded border border-border bg-card px-2 py-0.5 font-mono text-[10px] text-muted-foreground"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                    )}
                    {previewUrl && (
                      <p className="break-all font-mono text-[10px] text-muted-foreground">
                        Source: {previewUrl}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-background/60 px-5 py-3.5">
                  {previewUrl ? (
                    <a
                      href={previewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-muted-foreground hover:border-primary hover:text-primary"
                    >
                      <span>{isZh ? '新标签打开源地址' : 'Open Source URL'}</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  ) : (
                    <span />
                  )}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busyGameId === previewGame.id}
                      onClick={() => handleDraftDecision(previewGame, 'archived')}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-muted-foreground hover:border-destructive hover:text-destructive disabled:opacity-50"
                    >
                      <Archive className="h-3.5 w-3.5" />
                      <span>{isZh ? '忽略' : 'Archive'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyGameId === previewGame.id}
                      onClick={() => handleDraftDecision(previewGame, 'published')}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>{isZh ? '通过上架' : 'Publish'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}
    </div>
  );
}
