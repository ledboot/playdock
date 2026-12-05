'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  AlertTriangle,
  Archive,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  ExternalLink,
  FileArchive,
  FileJson,
  Flag,
  FolderKanban,
  Gamepad2,
  Globe,
  KeyRound,
  Loader2,
  LogOut,
  Menu,
  Pencil,
  Plus,
  Search,
  Shield,
  Smartphone,
  Sparkles,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import type {
  AdminSession,
  AdminStats,
  AuditLog,
  Category,
  Game,
  GameReport,
  GameStatus,
  HealthStatus,
} from '@/lib/types';
import { api } from '@/lib/api';
import { AnimatedTabs } from '@/components/ui/animated-tabs';
import { LoadingButton } from '@/components/spectrumui/loading-button';
import { ThemeToggle } from '@/components/portal/ThemeToggle';
import { LanguageToggle } from '@/components/portal/LanguageToggle';
import { useI18n } from '@/components/i18n/LanguageProvider';
import { localizeCategory, localizeGame } from '@/lib/i18n/config';
import { AdminLoginView } from '@/components/admin/AdminLoginView';
import { GameEditorDrawer } from '@/components/admin/GameEditorDrawer';
import { BatchImportModal } from '@/components/admin/BatchImportModal';
import { BrokenReportsPanel } from '@/components/admin/BrokenReportsPanel';
import { CategoryManager } from '@/components/admin/CategoryManager';
import { AuditLogList } from '@/components/admin/AuditLogList';
import { GameDistributionPanel } from '@/components/admin/GameDistributionPanel';
import { GrowthMonetizationPanel } from '@/components/admin/GrowthMonetizationPanel';
import { SecuritySettingsPanel } from '@/components/admin/SecuritySettingsPanel';

type AdminTab = 'games' | 'gamedist' | 'growth' | 'security' | 'reports' | 'categories' | 'logs';

const STATUS_BADGE: Record<GameStatus, { label: string; cls: string }> = {
  published: {
    label: '已上架',
    cls: 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-700/60 dark:bg-emerald-950/50 dark:text-emerald-200',
  },
  draft: {
    label: '草稿',
    cls: 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-700/60 dark:bg-amber-950/50 dark:text-amber-200',
  },
  archived: {
    label: '已下架',
    cls: 'border-border bg-muted text-muted-foreground',
  },
};

const HEALTH_BADGE: Record<HealthStatus, { label: string; cls: string }> = {
  ok: {
    label: '可用正常',
    cls: 'text-emerald-700 bg-emerald-500/10 dark:text-emerald-300',
  },
  blocked: {
    label: '禁止嵌入',
    cls: 'text-amber-700 bg-amber-500/15 dark:text-amber-300',
  },
  error: {
    label: '访问异常',
    cls: 'text-red-700 bg-red-500/15 dark:text-red-300',
  },
  unchecked: {
    label: '未巡检',
    cls: 'text-muted-foreground bg-muted',
  },
};

const ADMIN_PAGE_SIZE = 15;

export function AdminConsoleClient({ adminSlug }: { adminSlug: string }) {
  const { locale, dict } = useI18n();
  const [session, setSession] = useState<AdminSession | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);

  const [activeTab, setActiveTab] = useState<AdminTab>('games');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [stats, setStats] = useState<AdminStats | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [games, setGames] = useState<Game[]>([]);
  const [totalGames, setTotalGames] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [reports, setReports] = useState<GameReport[]>([]);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  // Filters
  const [statusFilter, setStatusFilter] = useState<GameStatus | 'all'>('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState<'' | 'hosted' | 'external'>('');
  const [healthFilter, setHealthFilter] = useState<'all' | HealthStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // P0 Batch selection & actions
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [batchCategoryId, setBatchCategoryId] = useState('');
  const [batchBusy, setBatchBusy] = useState(false);

  // P0 Health check states
  const [checkingAll, setCheckingAll] = useState(false);
  const [checkingId, setCheckingId] = useState<number | null>(null);

  // Modals / Drawers
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingGame, setEditingGame] = useState<Game | null>(null);
  const [importOpen, setImportOpen] = useState(false);

  useEffect(() => {
    api
      .getAdminSession()
      .then((res) => setSession(res))
      .catch(() => setSession({ authenticated: false }))
      .finally(() => setCheckingAuth(false));
  }, []);

  const loadDashboard = useCallback(async () => {
    if (!session?.authenticated) return;
    setLoadingData(true);
    try {
      const [statsRes, catsRes, gamesRes, reportsRes, logsRes] = await Promise.all([
        api.getAdminStats(),
        api.listAdminCategories(),
        api.listAdminGames({
          status: statusFilter,
          category: categoryFilter,
          sourceType: sourceFilter,
          healthStatus: healthFilter,
          q: searchQuery.trim() || undefined,
          sort: 'updated',
          page,
          pageSize: ADMIN_PAGE_SIZE,
        }),
        api.listReports('all'),
        api.listAuditLogs(60),
      ]);
      setStats(statsRes);
      setCategories(catsRes.items);
      setGames(gamesRes.items);
      setTotalGames(gamesRes.total);
      setTotalPages(gamesRes.totalPages);
      setReports(reportsRes.items);
      setLogs(logsRes.items);
      setSelectedIds([]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '加载后台数据失败');
    } finally {
      setLoadingData(false);
    }
  }, [
    session?.authenticated,
    statusFilter,
    categoryFilter,
    sourceFilter,
    healthFilter,
    searchQuery,
    page,
  ]);

  useEffect(() => {
    if (session?.authenticated) {
      const t = window.setTimeout(() => loadDashboard(), searchQuery ? 180 : 0);
      return () => window.clearTimeout(t);
    }
  }, [session?.authenticated, loadDashboard, searchQuery]);

  async function handleLogout() {
    await api.adminLogout().catch(() => {});
    setSession({ authenticated: false });
    toast.info('已退出管理后台');
  }

  function toggleSelectAll() {
    if (selectedIds.length === games.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(games.map((g) => g.id));
    }
  }

  function toggleSelectOne(id: number) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  async function runBatch(action: 'publish' | 'archive' | 'draft' | 'set_category' | 'delete') {
    if (selectedIds.length === 0) return;
    if (
      action === 'delete' &&
      !window.confirm(`确认永久删除选中的 ${selectedIds.length} 款游戏吗？本地上传包也会同步清理。`)
    ) {
      return;
    }
    setBatchBusy(true);
    try {
      const res = await api.batchUpdateGames({
        ids: selectedIds,
        action,
        categoryId:
          action === 'set_category'
            ? batchCategoryId
              ? Number(batchCategoryId)
              : null
            : undefined,
      });
      toast.success(`批量操作已完成，共更新 ${res.affected} 款游戏`);
      setBatchCategoryId('');
      loadDashboard();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '批量操作失败');
    } finally {
      setBatchBusy(false);
    }
  }

  async function handleCheckAllHealth() {
    setCheckingAll(true);
    try {
      const res = await api.checkAllGamesHealth();
      toast.success(
        `全量巡检完成：共 ${res.checked} 款，正常 ${res.okCount} 款，异常 ${res.issueCount} 款`,
      );
      loadDashboard();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '巡检失败');
    } finally {
      setCheckingAll(false);
    }
  }

  async function handleCheckOneHealth(game: Game) {
    setCheckingId(game.id);
    try {
      const { result } = await api.checkGameHealth(game.id);
      if (result.healthStatus === 'ok') {
        toast.success(`《${game.title}》巡检正常：${result.healthDetail}`);
      } else {
        toast.warning(`《${game.title}》检测异常：${result.healthDetail}`);
      }
      loadDashboard();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '检测失败');
    } finally {
      setCheckingId(null);
    }
  }

  async function handleQuickStatus(game: Game, next: GameStatus) {
    try {
      await api.updateGameStatus(game.id, next);
      toast.success(
        `《${game.title}》${next === 'published' ? '已发布上架' : next === 'archived' ? '已下架' : '已转为草稿'}`,
      );
      loadDashboard();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '状态切换失败');
    }
  }

  async function handleToggleFeatured(game: Game) {
    try {
      await api.updateGameFeatured(game.id, !game.featured);
      toast.success(
        !game.featured ? `已设为首页精选：${game.title}` : `已取消首页精选：${game.title}`,
      );
      loadDashboard();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '操作失败');
    }
  }

  async function handleDelete(game: Game) {
    if (!window.confirm(`确认永久删除《${game.title}》吗？`)) return;
    try {
      await api.deleteGame(game.id);
      toast.success(`已删除《${game.title}》`);
      loadDashboard();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '删除失败');
    }
  }

  if (checkingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">
        {dict.admin.checkingSession}
      </div>
    );
  }

  if (!session?.authenticated) {
    return (
      <AdminLoginView
        onLoggedIn={(username) => {
          setSession({ authenticated: true, username });
          toast.success(dict.admin.welcomeBack(username));
        }}
      />
    );
  }

  const navItems: Array<{
    id: AdminTab;
    label: string;
    icon: typeof Gamepad2;
    badge?: number;
    urgent?: boolean;
  }> = [
    { id: 'games', label: dict.admin.tabGames, icon: Gamepad2, badge: stats?.totalGames },
    {
      id: 'gamedist',
      label: locale === 'zh' ? 'GD 正版片源库' : 'GameDistribution',
      icon: Globe,
      badge: stats?.gameDistCount,
    },
    {
      id: 'growth',
      label: locale === 'zh' ? 'SEO · GEO · 变现' : 'SEO & AdSense',
      icon: TrendingUp,
    },
    {
      id: 'security',
      label: locale === 'zh' ? '后台安全入口' : 'Security & Path',
      icon: KeyRound,
    },
    {
      id: 'reports',
      label: dict.admin.tabReports,
      icon: Flag,
      badge: stats?.openReports,
      urgent: (stats?.openReports ?? 0) > 0,
    },
    { id: 'categories', label: dict.admin.tabCategories, icon: FolderKanban, badge: stats?.totalCategories },
    { id: 'logs', label: dict.admin.tabLogs, icon: ClipboardList },
  ];

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between">
      <div>
        <div className="flex h-16 items-center gap-2.5 border-b border-border px-5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Gamepad2 className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="leading-none">
            <div className="font-display text-base font-bold">{dict.admin.brand}</div>
            <div className="mt-1 text-[11px] text-muted-foreground">
              {dict.admin.operator}: {session.username}
            </div>
          </div>
        </div>

        <nav className="space-y-1 p-3" aria-label="Admin navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileNavOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors ${
                  active
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-xs tabular-nums ${
                      active
                        ? 'bg-white/20 text-white'
                        : item.urgent
                          ? 'bg-[#FF4D2E] text-white'
                          : 'bg-muted text-muted-foreground'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {stats?.sandboxOrigin && (
          <div className="mx-3 mt-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3 text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-300">
              <Shield className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{dict.admin.sandboxActive}</span>
            </div>
            <p className="mt-1 truncate font-mono text-[11px] text-muted-foreground">
              {stats.sandboxOrigin}
            </p>
          </div>
        )}
      </div>

      <div className="space-y-1.5 border-t border-border p-3">
        <div className="rounded-lg border border-border/70 bg-background/70 px-3 py-1.5 text-[11px] text-muted-foreground">
          <div className="font-semibold text-foreground">
            {locale === 'zh' ? '当前安全入口' : 'Active Entry'}
          </div>
          <div className="mt-0.5 truncate font-mono text-[#14C8B0]">/{adminSlug}</div>
        </div>
        <Link
          href="/"
          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-foreground hover:bg-muted"
        >
          <ExternalLink className="h-4 w-4 text-primary" aria-hidden="true" />
          <span>{dict.admin.goStorefront}</span>
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>{dict.admin.logout}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <aside className="hidden w-64 shrink-0 border-r border-border bg-card lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 flex bg-black/55 lg:hidden"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileNavOpen(false);
          }}
        >
          <aside className="relative h-full w-64 bg-card shadow-xl">
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              aria-label="关闭侧边栏"
              className="absolute top-4 right-3 rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="pt-safe sticky top-0 z-20 flex h-14 items-center justify-between gap-2 border-b border-border bg-card/95 px-3.5 backdrop-blur-sm sm:h-16 sm:gap-3 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="打开菜单"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border lg:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <h1 className="font-display truncate text-base font-bold sm:text-xl">
              {activeTab === 'games'
                ? dict.admin.titleGames
                : activeTab === 'gamedist'
                  ? locale === 'zh'
                    ? 'GameDistribution 片源库'
                    : 'GameDistribution Sync'
                  : activeTab === 'growth'
                    ? locale === 'zh'
                      ? 'SEO · GEO · 变现接入'
                      : 'SEO, GEO & Monetization'
                    : activeTab === 'security'
                      ? locale === 'zh'
                        ? '后台安全入口设置'
                        : 'Admin Entry Security'
                      : activeTab === 'reports'
                    ? dict.admin.titleReports
                    : activeTab === 'categories'
                      ? dict.admin.titleCategories
                      : dict.admin.titleLogs}
            </h1>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <LanguageToggle />
            <ThemeToggle />

            {activeTab === 'games' && (
              <>
                <LoadingButton
                  type="button"
                  variant="outline"
                  size="sm"
                  loading={checkingAll}
                  onClick={handleCheckAllHealth}
                  className="hidden gap-1.5 sm:inline-flex"
                >
                  <Activity className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span>{dict.admin.checkAllHealth}</span>
                </LoadingButton>

                <button
                  type="button"
                  onClick={() => setImportOpen(true)}
                  className="hidden h-10 items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 text-sm font-semibold hover:border-primary md:inline-flex"
                >
                  <FileJson className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span>{dict.admin.bulkImport}</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => {
                setEditingGame(null);
                setEditorOpen(true);
              }}
              aria-label={dict.admin.addGame}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-primary px-3 text-xs font-bold text-primary-foreground hover:opacity-90 sm:rounded-lg sm:px-4 sm:text-sm"
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden min-[400px]:inline">{dict.admin.addGame}</span>
            </button>
          </div>
        </header>

        <main id="main-content" className="mx-auto w-full max-w-[1320px] flex-1 px-3.5 py-5 pb-12 sm:px-6 sm:py-6 lg:px-8">
          {/* Mobile Quick Ops Row (< md) */}
          {activeTab === 'games' && (
            <div className="mb-4 flex items-center gap-2 md:hidden">
              <LoadingButton
                type="button"
                variant="outline"
                size="sm"
                loading={checkingAll}
                onClick={handleCheckAllHealth}
                className="flex-1 gap-1.5 sm:hidden"
              >
                <Activity className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>{dict.admin.checkAllHealth}</span>
              </LoadingButton>
              <button
                type="button"
                onClick={() => setImportOpen(true)}
                className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold hover:border-primary"
              >
                <FileJson className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>{dict.admin.bulkImport}</span>
              </button>
            </div>
          )}
          {/* KPI Strip */}
          {stats && activeTab === 'games' && (
            <section aria-label="KPI" className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
              <div className="rounded-xl border border-border bg-card p-4">
                <div className="text-xs font-semibold text-muted-foreground">{dict.admin.kpiPublished}</div>
                <div className="font-display mt-2 flex items-baseline justify-between">
                  <span className="text-2xl font-bold tabular-nums text-[#0E8A50] dark:text-emerald-400">
                    {stats.publishedGames}
                  </span>
                  <span className="text-xs text-muted-foreground">{dict.admin.kpiFeaturedCount(stats.featuredGames)}</span>
                </div>
              </div>

              <div className="rounded-xl border border-border bg-card p-4">
                <div className="text-xs font-semibold text-muted-foreground">{dict.admin.kpiDraft}</div>
                <div className="font-display mt-2 flex items-baseline justify-between">
                  <span className="text-2xl font-bold tabular-nums text-[#B45309] dark:text-amber-400">
                    {stats.draftGames}
                  </span>
                  <span className="text-xs text-muted-foreground">{dict.admin.kpiArchivedCount(stats.archivedGames)}</span>
                </div>
              </div>

              <div className="rounded-xl border border-border bg-card p-4">
                <div className="text-xs font-semibold text-muted-foreground">{dict.admin.kpiReports}</div>
                <div className="font-display mt-2 flex items-baseline justify-between">
                  <button
                    type="button"
                    onClick={() => setActiveTab('reports')}
                    className="text-2xl font-bold tabular-nums text-[#FF4D2E] hover:underline"
                  >
                    {stats.openReports}
                  </button>
                  <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                    {dict.admin.kpiUnhealthy(stats.unhealthyGames)}
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-border bg-card p-4">
                <div className="text-xs font-semibold text-muted-foreground">{dict.admin.kpiPlays}</div>
                <div className="font-display mt-2 flex items-baseline justify-between">
                  <span className="text-2xl font-bold tabular-nums">
                    {stats.totalPlays.toLocaleString(locale === 'zh' ? 'zh-CN' : 'en-US')}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <Smartphone className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    {dict.admin.kpiMobileCount(stats.mobileFriendlyGames)}
                  </span>
                </div>
              </div>
            </section>
          )}

          {activeTab === 'games' && (
            <section aria-label="游戏库列表" className="space-y-4">
              {/* Filters */}
              <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 xl:flex-row xl:items-center xl:justify-between">
                <AnimatedTabs
                  layoutId="admin-status-tabs"
                  size="sm"
                  value={statusFilter}
                  onChange={(v) => {
                    setStatusFilter(v);
                    setPage(1);
                  }}
                  tabs={[
                    { value: 'all', label: dict.admin.statusAll, count: stats?.totalGames },
                    { value: 'published', label: dict.admin.statusPublished, count: stats?.publishedGames },
                    { value: 'draft', label: dict.admin.statusDraft, count: stats?.draftGames },
                    { value: 'archived', label: dict.admin.statusArchived, count: stats?.archivedGames },
                  ]}
                />

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 sm:w-52 sm:flex-none">
                    <Search
                      className="pointer-events-none absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      aria-label={dict.admin.searchPlaceholder}
                      value={searchQuery}
                      onChange={(e) => {
                        setSearchQuery(e.target.value);
                        setPage(1);
                      }}
                      placeholder={dict.admin.searchPlaceholder}
                      className="h-9 w-full rounded-lg border border-border bg-background pr-3 pl-8 text-xs focus:border-primary"
                    />
                  </div>

                  <select
                    aria-label={dict.admin.allCategories}
                    value={categoryFilter}
                    onChange={(e) => {
                      setCategoryFilter(e.target.value);
                      setPage(1);
                    }}
                    className="h-9 rounded-lg border border-border bg-background px-2.5 text-xs font-semibold"
                  >
                    <option value="all">{dict.admin.allCategories}</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.slug}>
                        {localizeCategory(c, locale).name}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label={dict.admin.sourceAll}
                    value={sourceFilter}
                    onChange={(e) => {
                      setSourceFilter(e.target.value as '' | 'hosted' | 'external');
                      setPage(1);
                    }}
                    className="h-9 rounded-lg border border-border bg-background px-2.5 text-xs font-semibold"
                  >
                    <option value="">{dict.admin.sourceAll}</option>
                    <option value="hosted">{dict.admin.sourceHosted}</option>
                    <option value="external">{dict.admin.sourceExternal}</option>
                  </select>

                  <select
                    aria-label={dict.admin.healthAll}
                    value={healthFilter}
                    onChange={(e) => {
                      setHealthFilter(e.target.value as 'all' | HealthStatus);
                      setPage(1);
                    }}
                    className="h-9 rounded-lg border border-border bg-background px-2.5 text-xs font-semibold"
                  >
                    <option value="all">{dict.admin.healthAll}</option>
                    <option value="ok">{dict.admin.healthOk}</option>
                    <option value="blocked">{dict.admin.healthBlocked}</option>
                    <option value="error">{dict.admin.healthError}</option>
                    <option value="unchecked">{dict.admin.healthUnchecked}</option>
                  </select>
                </div>
              </div>

              {/* P0 Batch Action Toolbar (shown when >= 1 game selected) */}
              {selectedIds.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/40 bg-primary/5 px-4 py-3">
                  <div className="text-sm font-semibold text-foreground">
                    已勾选 <span className="tabular-nums text-primary">{selectedIds.length}</span> 款游戏
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={batchBusy}
                      onClick={() => runBatch('publish')}
                      className="h-8 rounded-lg bg-[#0E8A50] px-3 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"
                    >
                      批量上架
                    </button>
                    <button
                      type="button"
                      disabled={batchBusy}
                      onClick={() => runBatch('archive')}
                      className="h-8 rounded-lg border border-border bg-card px-3 text-xs font-semibold hover:border-amber-500 disabled:opacity-50"
                    >
                      批量下架
                    </button>
                    <button
                      type="button"
                      disabled={batchBusy}
                      onClick={() => runBatch('draft')}
                      className="h-8 rounded-lg border border-border bg-card px-3 text-xs font-semibold hover:border-primary disabled:opacity-50"
                    >
                      批量转草稿
                    </button>

                    <div className="inline-flex items-center gap-1">
                      <select
                        aria-label="批量修改目标分类"
                        value={batchCategoryId}
                        onChange={(e) => setBatchCategoryId(e.target.value)}
                        className="h-8 rounded-lg border border-border bg-card px-2 text-xs font-semibold"
                      >
                        <option value="">改分类...</option>
                        {categories.map((c) => (
                          <option key={c.id} value={String(c.id)}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={batchBusy || !batchCategoryId}
                        onClick={() => runBatch('set_category')}
                        className="h-8 rounded-lg bg-primary px-2.5 text-xs font-semibold text-primary-foreground disabled:opacity-40"
                      >
                        应用
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={batchBusy}
                      onClick={() => runBatch('delete')}
                      className="h-8 rounded-lg bg-destructive px-3 text-xs font-semibold text-destructive-foreground hover:opacity-90 disabled:opacity-50"
                    >
                      批量删除
                    </button>
                  </div>
                </div>
              )}

              {/* Inventory: Mobile Card Stack (< md) + Desktop Table (md+) */}
              <div className="overflow-hidden rounded-xl border border-border bg-card">
                {/* Mobile Card List */}
                <div className="divide-y divide-border/70 md:hidden">
                  {loadingData && games.length === 0 ? (
                    <div className="px-4 py-10 text-center text-sm text-muted-foreground">
                      正在加载游戏库…
                    </div>
                  ) : games.length === 0 ? (
                    <div className="px-4 py-10 text-center text-sm text-muted-foreground">
                      当前条件下暂无游戏，可点击右上角「上架新游戏」。
                    </div>
                  ) : (
                    games.map((game) => {
                      const loc = localizeGame(game, locale);
                      const st = STATUS_BADGE[game.status];
                      const hl = HEALTH_BADGE[game.healthStatus] ?? HEALTH_BADGE.unchecked;
                      const checked = selectedIds.includes(game.id);
                      const statusLabel =
                        game.status === 'published'
                          ? dict.admin.statusPublished
                          : game.status === 'draft'
                            ? dict.admin.statusDraft
                            : dict.admin.statusArchived;
                      const healthLabel =
                        game.healthStatus === 'ok'
                          ? dict.admin.healthOk
                          : game.healthStatus === 'blocked'
                            ? dict.admin.healthBlocked
                            : game.healthStatus === 'error'
                              ? dict.admin.healthError
                              : dict.admin.healthUnchecked;

                      return (
                        <div
                          key={game.id}
                          className={`p-3.5 ${checked ? 'bg-primary/5' : ''}`}
                        >
                          <div className="flex items-start gap-3">
                            <input
                              type="checkbox"
                              aria-label={`Select ${loc.title}`}
                              checked={checked}
                              onChange={() => toggleSelectOne(game.id)}
                              className="mt-1 h-5 w-5 shrink-0 accent-primary"
                            />
                            <img
                              src={game.coverUrl}
                              alt=""
                              width={80}
                              height={52}
                              loading="lazy"
                              className="h-13 w-20 shrink-0 rounded-lg border border-border bg-[#0B101D] object-cover"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="truncate text-sm font-bold text-foreground">
                                  {loc.title}
                                </span>
                                <span
                                  className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[11px] font-semibold ${st.cls}`}
                                >
                                  {statusLabel}
                                </span>
                              </div>
                              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                                <span>{loc.categoryName || dict.admin.uncategorized}</span>
                                <span className="tabular-nums">
                                  {game.playCount} {dict.home.playsSuffix}
                                </span>
                                <span className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${hl.cls}`}>
                                  {healthLabel}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2.5">
                            <button
                              type="button"
                              onClick={() => handleToggleFeatured(game)}
                              className={`inline-flex h-9 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold ${
                                game.featured
                                  ? 'border-[#FF4D2E]/40 bg-[#FF4D2E]/10 text-[#FF4D2E]'
                                  : 'border-border bg-background text-muted-foreground'
                              }`}
                            >
                              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{game.featured ? dict.admin.featuredOn : dict.admin.featuredOff}</span>
                            </button>

                            <div className="flex items-center gap-1.5">
                              {game.status !== 'published' ? (
                                <button
                                  type="button"
                                  onClick={() => handleQuickStatus(game, 'published')}
                                  className="inline-flex h-9 items-center gap-1 rounded-lg bg-[#0E8A50] px-3 text-xs font-semibold text-white"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>{dict.admin.publishAction}</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleQuickStatus(game, 'archived')}
                                  className="inline-flex h-9 items-center gap-1 rounded-lg border border-border bg-background px-2.5 text-xs font-semibold text-muted-foreground"
                                >
                                  <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>{dict.admin.archiveAction}</span>
                                </button>
                              )}

                              <button
                                type="button"
                                disabled={checkingId === game.id}
                                onClick={() => handleCheckOneHealth(game)}
                                aria-label={`Check health for ${loc.title}`}
                                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground"
                              >
                                {checkingId === game.id ? (
                                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                                ) : (
                                  <Activity className="h-4 w-4" aria-hidden="true" />
                                )}
                              </button>

                              <Link
                                href={`/games/${game.slug}`}
                                target="_blank"
                                aria-label={`Preview ${loc.title}`}
                                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground"
                              >
                                <ExternalLink className="h-4 w-4" aria-hidden="true" />
                              </Link>

                              <button
                                type="button"
                                onClick={() => {
                                  setEditingGame(game);
                                  setEditorOpen(true);
                                }}
                                aria-label={`Edit ${loc.title}`}
                                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-background text-foreground"
                              >
                                <Pencil className="h-4 w-4" aria-hidden="true" />
                              </button>

                              <button
                                type="button"
                                onClick={() => handleDelete(game)}
                                aria-label={`Delete ${loc.title}`}
                                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-background text-destructive"
                              >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Desktop Table */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full min-w-[1060px] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-border bg-background text-xs font-semibold text-muted-foreground">
                        <th className="w-10 px-4 py-3">
                          <input
                            type="checkbox"
                            aria-label="全选当前页游戏"
                            checked={games.length > 0 && selectedIds.length === games.length}
                            onChange={toggleSelectAll}
                            className="h-4 w-4 accent-primary"
                          />
                        </th>
                        <th className="px-3 py-3">游戏</th>
                        <th className="px-3 py-3">分类 / 适配</th>
                        <th className="px-3 py-3">托管方式</th>
                        <th className="px-3 py-3">外链 / 沙箱健康</th>
                        <th className="px-3 py-3">状态</th>
                        <th className="px-3 py-3">精选</th>
                        <th className="px-3 py-3 text-right">操作</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/70">
                      {loadingData && games.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="px-4 py-12 text-center text-sm text-muted-foreground">
                            正在加载游戏库...
                          </td>
                        </tr>
                      ) : games.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="px-4 py-12 text-center text-sm text-muted-foreground">
                            当前条件下暂无游戏，可点击右上角「上架新游戏」或「批量导入 JSON」。
                          </td>
                        </tr>
                      ) : (
                        games.map((game) => {
                          const loc = localizeGame(game, locale);
                          const st = STATUS_BADGE[game.status];
                          const hl = HEALTH_BADGE[game.healthStatus] ?? HEALTH_BADGE.unchecked;
                          const checked = selectedIds.includes(game.id);
                          const statusLabel =
                            game.status === 'published'
                              ? dict.admin.statusPublished
                              : game.status === 'draft'
                                ? dict.admin.statusDraft
                                : dict.admin.statusArchived;
                          const healthLabel =
                            game.healthStatus === 'ok'
                              ? dict.admin.healthOk
                              : game.healthStatus === 'blocked'
                                ? dict.admin.healthBlocked
                                : game.healthStatus === 'error'
                                  ? dict.admin.healthError
                                  : dict.admin.healthUnchecked;
                          return (
                            <tr
                              key={game.id}
                              className={`transition-colors hover:bg-background/70 ${checked ? 'bg-primary/5' : ''}`}
                            >
                              <td className="px-4 py-3">
                                <input
                                  type="checkbox"
                                  aria-label={`Select ${loc.title}`}
                                  checked={checked}
                                  onChange={() => toggleSelectOne(game.id)}
                                  className="h-4 w-4 accent-primary"
                                />
                              </td>
                              <td className="px-3 py-3">
                                <div className="flex items-center gap-3">
                                  <img
                                    src={game.coverUrl}
                                    alt=""
                                    className="h-11 w-16 shrink-0 rounded-md border border-border bg-[#0B101D] object-cover"
                                  />
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5 font-semibold text-foreground">
                                      <span>{loc.title}</span>
                                      {game.openReportsCount > 0 && (
                                        <span className="inline-flex items-center gap-0.5 rounded bg-[#FF4D2E] px-1.5 py-0.5 text-[10px] font-bold text-white">
                                          <Flag className="h-2.5 w-2.5" aria-hidden="true" />
                                          {game.openReportsCount}
                                        </span>
                                      )}
                                    </div>
                                    <div className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                                      /{game.slug} · v{game.version} · {game.playCount} {dict.home.playsSuffix}
                                    </div>
                                  </div>
                                </div>
                              </td>
                              <td className="px-3 py-3 text-xs">
                                <div className="font-medium text-foreground">
                                  {loc.categoryName ? (
                                    <span className="inline-flex items-center gap-1.5">
                                      <span
                                        className="h-2 w-2 rounded-full"
                                        style={{ backgroundColor: game.categoryAccent || '#1E5EFF' }}
                                        aria-hidden="true"
                                      />
                                      {loc.categoryName}
                                    </span>
                                  ) : (
                                    <span className="text-muted-foreground">{dict.admin.uncategorized}</span>
                                  )}
                                </div>
                                {game.mobileFriendly && (
                                  <div className="mt-1 inline-flex items-center gap-1 text-[11px] text-primary">
                                    <Smartphone className="h-3 w-3" aria-hidden="true" />
                                    <span>{dict.home.mobileTag}</span>
                                  </div>
                                )}
                              </td>
                              <td className="px-3 py-3 text-xs">
                                {game.sourceType === 'hosted' ? (
                                  <span className="inline-flex items-center gap-1 rounded bg-muted px-2 py-1 font-medium text-foreground">
                                    <FileArchive className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                                    {dict.admin.sourceHosted}
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 rounded bg-muted px-2 py-1 font-medium text-foreground">
                                    <Globe className="h-3.5 w-3.5 text-[#0E8A50]" aria-hidden="true" />
                                    {dict.admin.sourceExternal}
                                  </span>
                                )}
                              </td>
                              <td className="px-3 py-3 text-xs">
                                <div className="flex items-center gap-1.5">
                                  <span
                                    title={game.healthDetail || healthLabel}
                                    className={`inline-flex items-center rounded px-2 py-0.5 font-semibold ${hl.cls}`}
                                  >
                                    {healthLabel}
                                  </span>
                                  <button
                                    type="button"
                                    disabled={checkingId === game.id}
                                    onClick={() => handleCheckOneHealth(game)}
                                    aria-label={`Check health for ${loc.title}`}
                                    className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-primary disabled:opacity-50"
                                  >
                                    {checkingId === game.id ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                                    ) : (
                                      <Activity className="h-3.5 w-3.5" aria-hidden="true" />
                                    )}
                                  </button>
                                </div>
                              </td>
                              <td className="px-3 py-3">
                                <span
                                  className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold ${st.cls}`}
                                >
                                  {statusLabel}
                                </span>
                              </td>
                              <td className="px-3 py-3">
                                <button
                                  type="button"
                                  onClick={() => handleToggleFeatured(game)}
                                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-semibold transition-colors ${
                                    game.featured
                                      ? 'border-[#FF4D2E]/40 bg-[#FF4D2E]/10 text-[#FF4D2E]'
                                      : 'border-border bg-background text-muted-foreground hover:border-primary hover:text-foreground'
                                  }`}
                                >
                                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                                  <span>{game.featured ? dict.admin.featuredOn : dict.admin.featuredOff}</span>
                                </button>
                              </td>
                              <td className="px-3 py-3 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  {game.status !== 'published' ? (
                                    <button
                                      type="button"
                                      onClick={() => handleQuickStatus(game, 'published')}
                                      className="inline-flex h-8 items-center gap-1 rounded-md bg-[#0E8A50] px-2.5 text-xs font-semibold text-white hover:opacity-90"
                                    >
                                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                      <span>{dict.admin.publishAction}</span>
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => handleQuickStatus(game, 'archived')}
                                      className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-background px-2.5 text-xs font-semibold text-muted-foreground hover:border-amber-400 hover:text-amber-600"
                                    >
                                      <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                                      <span>{dict.admin.archiveAction}</span>
                                    </button>
                                  )}

                                  <Link
                                    href={`/games/${game.slug}`}
                                    target="_blank"
                                    aria-label={`Preview ${loc.title}`}
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-background text-muted-foreground hover:border-primary hover:text-primary"
                                  >
                                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                                  </Link>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingGame(game);
                                      setEditorOpen(true);
                                    }}
                                    aria-label={`Edit ${loc.title}`}
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-background text-muted-foreground hover:border-primary hover:text-foreground"
                                  >
                                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handleDelete(game)}
                                    aria-label={`Delete ${loc.title}`}
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-background text-muted-foreground hover:border-destructive/50 hover:bg-destructive/10 hover:text-destructive"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Admin Pagination */}
                <div className="flex items-center justify-between border-t border-border bg-background/60 px-4 py-3 text-xs text-muted-foreground">
                  <span className="tabular-nums">共 {totalGames} 款游戏</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-card px-2.5 font-semibold text-foreground disabled:opacity-40"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>上一页</span>
                    </button>
                    <span className="tabular-nums font-semibold text-foreground">
                      {page} / {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-card px-2.5 font-semibold text-foreground disabled:opacity-40"
                    >
                      <span>下一页</span>
                      <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            </section>
          )}

          {activeTab === 'gamedist' && (
            <GameDistributionPanel onSynced={loadDashboard} />
          )}

          {activeTab === 'growth' && <GrowthMonetizationPanel stats={stats} />}

          {activeTab === 'security' && <SecuritySettingsPanel currentSlug={adminSlug} />}

          {activeTab === 'reports' && (
            <BrokenReportsPanel reports={reports} onRefresh={loadDashboard} />
          )}

          {activeTab === 'categories' && (
            <CategoryManager categories={categories} onRefresh={loadDashboard} />
          )}

          {activeTab === 'logs' && <AuditLogList logs={logs} />}
        </main>
      </div>

      <GameEditorDrawer
        open={editorOpen}
        editingGame={editingGame}
        categories={categories}
        sandboxOrigin={stats?.sandboxOrigin}
        onClose={() => setEditorOpen(false)}
        onSaved={(saved, isNew) => {
          setEditorOpen(false);
          toast.success(
            isNew
              ? saved.status === 'published'
                ? `《${saved.title}》已发布上架`
                : `《${saved.title}》已保存草稿`
              : `《${saved.title}》修改已保存`,
          );
          loadDashboard();
        }}
      />

      <BatchImportModal
        open={importOpen}
        onOpenChange={setImportOpen}
        onImported={loadDashboard}
      />
    </div>
  );
}
