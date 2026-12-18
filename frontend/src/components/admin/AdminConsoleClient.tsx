'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import gsap from 'gsap';
import {
  Activity,
  AlertTriangle,
  Archive,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Copy,
  ExternalLink,
  FileArchive,
  FileJson,
  Flag,
  FolderKanban,
  Gamepad2,
  Globe,
  KeyRound,
  LayoutGrid,
  List,
  Loader2,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Shield,
  Smartphone,
  Sparkles,
  Trash2,
  TrendingUp,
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
import { DockIcon, PlayDockLogoMark } from '@/components/icons/PlayDockIcons';
import { AdminLoginView } from '@/components/admin/AdminLoginView';
import { GameEditorDrawer } from '@/components/admin/GameEditorDrawer';
import { BatchImportModal } from '@/components/admin/BatchImportModal';
import { BrokenReportsPanel } from '@/components/admin/BrokenReportsPanel';
import { CategoryManager } from '@/components/admin/CategoryManager';
import { AuditLogList } from '@/components/admin/AuditLogList';
import { GameDistributionPanel } from '@/components/admin/GameDistributionPanel';
import { GrowthMonetizationPanel } from '@/components/admin/GrowthMonetizationPanel';
import { SecuritySettingsPanel } from '@/components/admin/SecuritySettingsPanel';
import { TrendsBannerPanel, resolveGamePreviewUrl } from '@/components/admin/TrendsBannerPanel';

type AdminTab =
  | 'games'
  | 'gamedist'
  | 'growth'
  | 'trends'
  | 'security'
  | 'reports'
  | 'categories'
  | 'logs';
type InventoryViewMode = 'table' | 'grid';

interface NavChannelItem {
  id: AdminTab;
  code: string;
  label: string;
  shortLabel: string;
  icon: typeof Gamepad2;
  accentColor: string;
  badge?: number;
  urgent?: boolean;
}

interface NavChannelGroup {
  id: string;
  label: string;
  items: NavChannelItem[];
}

const STATUS_STYLE: Record<GameStatus, string> = {
  published:
    'border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-300',
  draft:
    'border-amber-500/40 bg-amber-500/12 text-amber-800 dark:border-amber-400/30 dark:bg-amber-500/15 dark:text-amber-300',
  archived: 'border-border bg-secondary text-muted-foreground',
};

const HEALTH_STYLE: Record<HealthStatus, string> = {
  ok: 'border-emerald-500/30 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300',
  blocked: 'border-amber-500/30 bg-amber-500/15 text-amber-800 dark:text-amber-300',
  error: 'border-destructive/35 bg-destructive/12 text-destructive',
  unchecked: 'border-border bg-secondary/70 text-muted-foreground',
};

function ProviderTag({ provider }: { provider: Game['provider'] }) {
  if (provider === 'gamedistribution') {
    return (
      <span className="inline-flex items-center rounded border border-[#14C8B0]/35 bg-[#14C8B0]/12 px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wide text-[#0D9488] dark:text-[#14C8B0]">
        GD
      </span>
    );
  }
  if (provider === 'external') {
    return (
      <span className="inline-flex items-center rounded border border-sky-500/35 bg-sky-500/12 px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wide text-sky-600 dark:text-sky-300">
        EXT
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded border border-primary/35 bg-primary/12 px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wide text-primary">
      HOSTED
    </span>
  );
}

function GamePreviewLink({
  game,
  title,
  isZh,
  className,
  iconClassName,
}: {
  game: Game;
  title: string;
  isZh: boolean;
  className: string;
  iconClassName: string;
}) {
  if (game.status === 'published') {
    return (
      <Link
        href={`/games/${game.slug}`}
        target="_blank"
        aria-label={`Preview ${title}`}
        title={isZh ? '打开公开详情页' : 'Open public game page'}
        className={className}
      >
        <ExternalLink className={iconClassName} aria-hidden="true" />
      </Link>
    );
  }
  const directUrl = resolveGamePreviewUrl(game);
  if (!directUrl) {
    return (
      <span
        aria-disabled="true"
        title={isZh ? '暂无可预览地址' : 'No preview URL available'}
        className={`${className} cursor-not-allowed opacity-40`}
      >
        <ExternalLink className={iconClassName} aria-hidden="true" />
      </span>
    );
  }
  return (
    <a
      href={directUrl}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Preview ${title}`}
      title={isZh ? '未上架：直接打开源地址试玩预览' : 'Unpublished: open direct playable source'}
      className={className}
    >
      <ExternalLink className={iconClassName} aria-hidden="true" />
    </a>
  );
}

export function AdminConsoleClient({ adminSlug }: { adminSlug: string }) {
  const { locale, dict } = useI18n();
  const isZh = locale === 'zh';

  const [session, setSession] = useState<AdminSession | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);

  const [activeTab, setActiveTab] = useState<AdminTab>('games');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [copiedEntry, setCopiedEntry] = useState(false);

  const [stats, setStats] = useState<AdminStats | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [games, setGames] = useState<Game[]>([]);
  const [totalGames, setTotalGames] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<15 | 30 | 60>(15);
  const [viewMode, setViewMode] = useState<InventoryViewMode>('table');
  const [reports, setReports] = useState<GameReport[]>([]);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  // Filters
  const [statusFilter, setStatusFilter] = useState<GameStatus | 'all'>('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState<'' | 'hosted' | 'external'>('');
  const [healthFilter, setHealthFilter] = useState<'all' | HealthStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Batch selection & actions
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [batchCategoryId, setBatchCategoryId] = useState('');
  const [batchBusy, setBatchBusy] = useState(false);

  // Health check states
  const [checkingAll, setCheckingAll] = useState(false);
  const [checkingId, setCheckingId] = useState<number | null>(null);

  // Modals / Drawers
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingGame, setEditingGame] = useState<Game | null>(null);
  const [importOpen, setImportOpen] = useState(false);

  const desktopNavRef = useRef<HTMLDivElement>(null);
  const laserRef = useRef<HTMLSpanElement>(null);
  const headerSearchRef = useRef<HTMLInputElement>(null);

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
          pageSize,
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
    pageSize,
  ]);

  useEffect(() => {
    if (session?.authenticated) {
      const t = window.setTimeout(() => loadDashboard(), searchQuery ? 180 : 0);
      return () => window.clearTimeout(t);
    }
  }, [session?.authenticated, loadDashboard, searchQuery]);

  // Keyboard shortcuts: Cmd/Ctrl+B toggles sidebar; '/' focuses quick search
  useEffect(() => {
    if (!session?.authenticated) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        if (window.innerWidth >= 1024) {
          setSidebarCollapsed((prev) => !prev);
        } else {
          setMobileNavOpen((prev) => !prev);
        }
        return;
      }
      if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        const isEditable =
          tag === 'INPUT' ||
          tag === 'TEXTAREA' ||
          tag === 'SELECT' ||
          Boolean((e.target as HTMLElement | null)?.isContentEditable);
        if (!isEditable && headerSearchRef.current) {
          e.preventDefault();
          headerSearchRef.current.focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [session?.authenticated]);

  // Mobile drawer scroll lock & Escape close
  useEffect(() => {
    if (!mobileNavOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileNavOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileNavOpen]);

  // GSAP sliding active indicator along the desktop tactical dock spine
  useEffect(() => {
    const container = desktopNavRef.current;
    const laser = laserRef.current;
    if (!container || !laser) return;

    const activeEl = container.querySelector<HTMLElement>('[data-admin-active="true"]');
    if (!activeEl) {
      gsap.set(laser, { opacity: 0 });
      return;
    }

    const offsetTop = activeEl.offsetTop + 9;
    const height = Math.max(16, activeEl.offsetHeight - 18);

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      gsap.set(laser, { y: offsetTop, height, opacity: 1 });
    } else {
      gsap.to(laser, {
        y: offsetTop,
        height,
        opacity: 1,
        duration: 0.24,
        ease: 'power3.out',
      });
    }
  }, [activeTab, sidebarCollapsed, stats?.openReports]);

  const navGroups: NavChannelGroup[] = useMemo(
    () => [
      {
        id: 'content',
        label: isZh ? 'CONTENT // 内容与片源' : 'CONTENT // CHANNELS',
        items: [
          {
            id: 'games',
            code: '01',
            label: dict.admin.tabGames,
            shortLabel: isZh ? '游戏库' : 'Games',
            icon: Gamepad2,
            accentColor: '#FF6B1A',
            badge: stats?.totalGames,
          },
          {
            id: 'gamedist',
            code: '02',
            label: isZh ? 'GD 正版片源库' : 'GameDistribution',
            shortLabel: isZh ? 'GD 片源' : 'GD Feed',
            icon: Globe,
            accentColor: '#14C8B0',
            badge: stats?.gameDistCount,
          },
          {
            id: 'categories',
            code: '03',
            label: dict.admin.tabCategories,
            shortLabel: isZh ? '分类' : 'Categories',
            icon: FolderKanban,
            accentColor: '#FFB020',
            badge: stats?.totalCategories,
          },
        ],
      },
      {
        id: 'growth',
        label: isZh ? 'GROWTH // 增长与巡检' : 'GROWTH // TELEMETRY',
        items: [
          {
            id: 'growth',
            code: '04',
            label: isZh ? 'SEO · GEO · 变现' : 'SEO & AdSense',
            shortLabel: 'SEO/Ads',
            icon: TrendingUp,
            accentColor: '#22C55E',
          },
          {
            id: 'trends',
            code: '05',
            label: isZh ? 'Google 趋势 Banner' : 'Trend Banner',
            shortLabel: isZh ? '趋势' : 'Trends',
            icon: Sparkles,
            accentColor: '#FFB020',
          },
          {
            id: 'reports',
            code: '06',
            label: dict.admin.tabReports,
            shortLabel: isZh ? '工单' : 'Reports',
            icon: Flag,
            accentColor: (stats?.openReports ?? 0) > 0 ? '#EF4444' : '#FB923C',
            badge: stats?.openReports,
            urgent: (stats?.openReports ?? 0) > 0,
          },
        ],
      },
      {
        id: 'system',
        label: isZh ? 'SYSTEM // 安全与审计' : 'SYSTEM // SECURITY',
        items: [
          {
            id: 'security',
            code: '07',
            label: isZh ? '后台安全入口' : 'Security & Path',
            shortLabel: isZh ? '安全' : 'Security',
            icon: KeyRound,
            accentColor: '#38BDF8',
          },
          {
            id: 'logs',
            code: '08',
            label: dict.admin.tabLogs,
            shortLabel: isZh ? '审计' : 'Audit',
            icon: ClipboardList,
            accentColor: '#94A0B2',
          },
        ],
      },
    ],
    [dict.admin.tabCategories, dict.admin.tabGames, dict.admin.tabLogs, dict.admin.tabReports, isZh, stats?.gameDistCount, stats?.openReports, stats?.totalCategories, stats?.totalGames],
  );

  const allNavItems = useMemo(() => navGroups.flatMap((g) => g.items), [navGroups]);
  const activeChannel = useMemo(
    () => allNavItems.find((i) => i.id === activeTab) ?? allNavItems[0],
    [allNavItems, activeTab],
  );

  const moduleMeta: Record<AdminTab, { title: string; subtitle: string }> = {
    games: {
      title: dict.admin.titleGames,
      subtitle: isZh
        ? '全量管理托管包、外链游戏与 GD 同步条目，支持批量上架、巡检与封面矩阵预览。'
        : 'Manage hosted bundles, external embeds, and GameDistribution sync entries with batch actions.',
    },
    gamedist: {
      title: isZh ? 'GameDistribution 片源库' : 'GameDistribution Sync',
      subtitle: isZh
        ? '直连 GameDistribution v2.0 目录实时筛选与幂等入库，自动匹配分类与高清封面。'
        : 'Browse live GameDistribution v2.0 catalog and deduplicate imports automatically.',
    },
    categories: {
      title: dict.admin.titleCategories,
      subtitle: isZh
        ? '维护前台侧边栏频道、SEO 聚合枢纽路径及色标视觉标识。'
        : 'Configure storefront channels, category hub slugs, and hardware color badges.',
    },
    growth: {
      title: isZh ? 'SEO · GEO · 变现接入' : 'SEO, GEO & Monetization',
      subtitle: isZh
        ? '统一配置 Search Console、IndexNow、GTM 与 Google AdSense，保存即刻全站生效。'
        : 'Configure Search Console, IndexNow, GTM, and AdSense slots live in PostgreSQL.',
    },
    trends: {
      title: isZh ? 'Google 趋势 Banner 与 H5 新游发现' : 'Google Trends Banner & H5 Discovery',
      subtitle: isZh
        ? '依据 Google 搜索外部热度周期轮换主页 6 席 Banner，并自动发掘合规 Web H5 新游进草稿池。'
        : 'Rotate the 6 homepage banner slots via external Google Trends and auto-discover safe Web H5 games.',
    },
    reports: {
      title: dict.admin.titleReports,
      subtitle: isZh
        ? '快速响应玩家在剧场页提交的黑屏、卡顿或失效反馈，支持一键下架与闭环备注。'
        : 'Triage player bug reports from game pages and archive broken embeds in one click.',
    },
    security: {
      title: isZh ? '后台安全入口设置' : 'Admin Entry Security',
      subtitle: isZh
        ? '轮换隐蔽访问路径并复制入口链接；常规 /admin 与 /login 严格返回 404。'
        : 'Rotate stealth admin route slug; predictable paths strictly return 404.',
    },
    logs: {
      title: dict.admin.titleLogs,
      subtitle: isZh
        ? '追踪最近 60 条管理员上架、修改、批量动作及安全配置变更记录。'
        : 'Audit recent game mutations, bulk imports, health runs, and security updates.',
    },
  };

  async function handleCopyAdminEntry() {
    const targetUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}/${adminSlug}`
        : `https://playdock.top/${adminSlug}`;
    try {
      await navigator.clipboard.writeText(targetUrl);
      setCopiedEntry(true);
      toast.success(isZh ? '已复制当前安全入口链接' : 'Copied stealth admin URL');
      window.setTimeout(() => setCopiedEntry(false), 1800);
    } catch {
      toast.error(isZh ? '剪贴板写入受限，请在「后台安全入口」中复制' : 'Clipboard access blocked');
    }
  }

  async function handleLogout() {
    await api.adminLogout().catch(() => {});
    setSession({ authenticated: false });
    toast.info('已退出管理后台');
  }

  function handleHeaderToggleSidebar() {
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
      setSidebarCollapsed((prev) => !prev);
    } else {
      setMobileNavOpen((prev) => !prev);
    }
  }

  function handleHeaderSearchChange(next: string) {
    setSearchQuery(next);
    setPage(1);
    if (next.trim() && activeTab !== 'games') {
      setActiveTab('games');
    }
  }

  function resetAllFilters() {
    setStatusFilter('all');
    setCategoryFilter('all');
    setSourceFilter('');
    setHealthFilter('all');
    setSearchQuery('');
    setPage(1);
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
      <div className="deck-grid-bg flex min-h-screen flex-col items-center justify-center gap-3 bg-background text-sm text-muted-foreground">
        <PlayDockLogoMark className="h-11 w-11 animate-pulse" />
        <span className="font-mono text-xs uppercase tracking-widest">{dict.admin.checkingSession}</span>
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

  const hasActiveFilters =
    statusFilter !== 'all' ||
    categoryFilter !== 'all' ||
    sourceFilter !== '' ||
    healthFilter !== 'all' ||
    searchQuery.trim() !== '';

  const publishRate = stats && stats.totalGames > 0
    ? Math.round((stats.publishedGames / stats.totalGames) * 100)
    : 0;

  const renderSidebarBody = (forceExpanded: boolean, attachLaser = false) => {
    const isSlim = sidebarCollapsed && !forceExpanded;

    return (
      <div
        className={`no-scrollbar flex h-full flex-col justify-between overflow-y-auto overscroll-contain ${
          forceExpanded ? 'px-3 py-3' : isSlim ? 'px-2 pt-3 pb-4' : 'pt-3 pr-2 pb-4 pl-3'
        }`}
      >
        <div ref={attachLaser ? desktopNavRef : undefined} className="relative space-y-4">
          {attachLaser && (
            <span
              ref={laserRef}
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-0 z-10 w-[3px] rounded-r-full bg-primary opacity-0 shadow-[0_0_10px_rgba(255,107,26,0.75)]"
            />
          )}

          {navGroups.map((group, groupIdx) => (
            <div key={group.id}>
              {!isSlim ? (
                <div className="mb-1.5 px-3 font-mono text-[10px] font-bold tracking-wider text-muted-foreground/80">
                  {group.label}
                </div>
              ) : (
                groupIdx > 0 && <div className="mx-2 my-2 h-px bg-border/60" aria-hidden="true" />
              )}

              <div className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-admin-active={active ? 'true' : undefined}
                      aria-current={active ? 'page' : undefined}
                      aria-label={isSlim ? item.label : undefined}
                      title={isSlim ? `${item.code} ${item.label}` : undefined}
                      onClick={() => {
                        setActiveTab(item.id);
                        setMobileNavOpen(false);
                      }}
                      className={`group relative flex w-full items-center justify-between gap-2 rounded-xl px-3 ${
                        forceExpanded ? 'min-h-11 py-2.5' : 'h-10'
                      } text-[13.5px] font-semibold transition-colors ${
                        active
                          ? 'bg-card text-foreground shadow-xs ring-1 ring-border/85'
                          : 'text-muted-foreground hover:bg-card/65 hover:text-foreground'
                      } ${isSlim ? 'justify-center px-0' : ''}`}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <Icon
                          className="h-[17px] w-[17px] shrink-0 transition-transform duration-150 group-hover:scale-105"
                          style={{ color: active ? '#FF6B1A' : item.accentColor }}
                          aria-hidden="true"
                        />
                        {!isSlim && <span className="truncate">{item.label}</span>}
                      </span>

                      {isSlim && item.urgent && (
                        <span
                          aria-hidden="true"
                          className="absolute top-2 right-2 h-2 w-2 rounded-full bg-[#EF4444] shadow-[0_0_6px_#EF4444]"
                        />
                      )}

                      {!isSlim && item.badge !== undefined && item.badge > 0 && (
                        <span
                          className={`rounded-md px-1.5 py-0.5 font-mono text-[11px] font-bold tabular-nums ${
                            item.urgent
                              ? 'bg-[#EF4444] text-white'
                              : active
                                ? 'bg-primary/15 text-primary'
                                : 'bg-secondary/90 text-muted-foreground'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Bottom Telemetry & Operator Dock */}
        <div className="pb-safe mt-4 space-y-2 border-t border-border/70 pt-3">
          {isSlim ? (
            <>
              <div
                title={
                  stats?.sandboxOrigin
                    ? `${dict.admin.sandboxActive}: ${stats.sandboxOrigin}`
                    : dict.admin.sandboxActive
                }
                className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl border border-border/70 bg-card/70"
              >
                <span className="h-2 w-2 rounded-full bg-signal shadow-[0_0_8px_#14C8B0]" />
              </div>
              <Link
                href="/"
                title={dict.admin.goStorefront}
                aria-label={dict.admin.goStorefront}
                className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl border border-border/70 bg-card/70 text-muted-foreground transition-colors hover:border-primary hover:text-primary"
              >
                <DockIcon name="external" className="h-4 w-4" />
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                title={dict.admin.logout}
                aria-label={dict.admin.logout}
                className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl border border-border/70 bg-card/70 text-muted-foreground transition-colors hover:border-destructive/50 hover:bg-destructive/10 hover:text-destructive"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </button>
            </>
          ) : (
            <>
              <div className="space-y-2 rounded-xl border border-border/80 bg-card/85 p-3 text-xs">
                {stats?.sandboxOrigin && (
                  <div>
                    <div className="flex items-center gap-1.5 font-semibold text-foreground">
                      <span className="h-2 w-2 shrink-0 rounded-full bg-signal shadow-[0_0_6px_#14C8B0]" />
                      <span className="truncate text-[11px]">{dict.admin.sandboxActive}</span>
                    </div>
                    <p className="mt-1 truncate font-mono text-[10.5px] text-muted-foreground">
                      {stats.sandboxOrigin}
                    </p>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-2">
                  <div className="min-w-0">
                    <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                      {isZh ? '隐蔽入口' : 'STEALTH ENTRY'}
                    </div>
                    <div className="truncate font-mono text-[11px] font-bold text-[#14C8B0]">
                      /{adminSlug}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyAdminEntry}
                    aria-label={isZh ? '复制安全入口链接' : 'Copy stealth admin URL'}
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground transition-colors hover:border-primary hover:text-primary"
                  >
                    {copiedEntry ? (
                      <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 rounded-xl border border-border/80 bg-card/85 px-2.5 py-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-primary/35 bg-primary/15 font-mono text-xs font-extrabold text-primary">
                    {session.username?.slice(0, 1).toUpperCase() || 'A'}
                  </span>
                  <div className="min-w-0 leading-tight">
                    <div className="truncate text-xs font-bold text-foreground">
                      {session.username}
                    </div>
                    <div className="font-mono text-[10px] text-muted-foreground">
                      {dict.admin.operator}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <Link
                    href="/"
                    title={dict.admin.goStorefront}
                    aria-label={dict.admin.goStorefront}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground transition-colors hover:border-primary hover:text-primary"
                  >
                    <DockIcon name="external" className="h-3.5 w-3.5" />
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    title={dict.admin.logout}
                    aria-label={dict.admin.logout}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground transition-colors hover:border-destructive/50 hover:bg-destructive/10 hover:text-destructive"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="deck-grid-bg flex min-h-[100dvh] flex-col bg-background text-foreground">
      {/* Full-Width Tactical Command Header */}
      <header className="pt-safe sticky top-0 z-30 w-full border-b border-border/80 bg-sidebar/90 shadow-[0_8px_28px_rgba(0,0,0,0.18)] backdrop-blur-xl">
        <div className="flex h-14 items-center justify-between gap-2 px-3 sm:h-16 sm:gap-4 sm:px-5 lg:px-6">
          {/* Left: Sidebar Toggle + Brand Lockup + Active Module Readout */}
          <div className="flex min-w-0 shrink-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={handleHeaderToggleSidebar}
              aria-expanded={!sidebarCollapsed}
              aria-label={
                sidebarCollapsed
                  ? isZh
                    ? '展开侧边导航'
                    : 'Expand sidebar'
                  : isZh
                    ? '收起侧边导航'
                    : 'Collapse sidebar'
              }
              title={isZh ? '切换侧边栏 (⌘B)' : 'Toggle sidebar (⌘B)'}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border/70 bg-card/80 text-muted-foreground transition-colors hover:border-primary hover:text-foreground active:scale-95"
            >
              <DockIcon
                name="sidebar-toggle"
                className={`h-[19px] w-[19px] transition-colors ${
                  !sidebarCollapsed ? 'lg:text-foreground' : ''
                }`}
              />
            </button>

            <Link
              href="/"
              className="group flex items-center gap-2.5 rounded-xl py-1 pr-1 text-foreground"
            >
              <PlayDockLogoMark className="h-8 w-8 sm:h-9 sm:w-9" />
              <div className="flex items-baseline gap-1.5">
                <span
                  translate="no"
                  className="font-display text-base font-extrabold tracking-tight text-foreground sm:text-lg"
                >
                  PlayDock
                </span>
                <span className="hidden rounded border border-primary/35 bg-primary/12 px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-primary sm:inline-block">
                  {isZh ? '运营中控舱' : 'OPS DECK'}
                </span>
              </div>
            </Link>

            <span className="hidden h-5 w-px bg-border/80 xl:block" aria-hidden="true" />

            <div className="hidden items-center gap-2 font-mono text-xs xl:flex">
              <span className="rounded border border-border bg-card px-1.5 py-0.5 text-[10px] font-bold text-primary">
                {activeChannel.code}
              </span>
              <span className="truncate font-semibold text-muted-foreground">
                {activeChannel.label}
              </span>
            </div>
          </div>

          {/* Center: Widescreen Quick Search Capsule (md+) */}
          <div className="hidden min-w-0 flex-1 items-center justify-center md:flex">
            <div className="relative w-full max-w-md lg:max-w-lg xl:max-w-xl">
              <DockIcon
                name="search"
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              />
              <input
                ref={headerSearchRef}
                type="search"
                aria-label={dict.admin.searchPlaceholder}
                value={searchQuery}
                onChange={(e) => handleHeaderSearchChange(e.target.value)}
                placeholder={
                  isZh
                    ? '搜索游戏标题、Slug、开发者或标签...'
                    : 'Quick search games, slugs, developers...'
                }
                className="h-10 w-full rounded-xl border border-border/80 bg-card/85 pr-16 pl-10 text-sm text-foreground placeholder:text-muted-foreground transition-[border-color,background-color] focus:border-primary focus:bg-card focus:outline-none"
              />
              <div className="absolute top-1/2 right-2 flex -translate-y-1/2 items-center gap-1">
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => handleHeaderSearchChange('')}
                    aria-label={isZh ? '清空搜索' : 'Clear search'}
                    className="inline-flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground"
                  >
                    <DockIcon name="close" className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => headerSearchRef.current?.focus()}
                    aria-label={isZh ? '快捷键聚焦搜索' : 'Focus search'}
                    className="inline-flex h-6 items-center rounded-md border border-b-2 border-border bg-secondary/90 px-2 font-mono text-[11px] font-bold text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
                  >
                    /
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Right: Telemetry Pill + Storefront + Toggles + Operations CTAs */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={handleCopyAdminEntry}
              title={isZh ? '点击复制隐蔽后台地址' : 'Copy stealth admin URL'}
              className="hidden h-10 items-center gap-2 rounded-xl border border-border bg-card/85 px-3 font-mono text-xs font-bold text-foreground transition-colors hover:border-[#14C8B0]/60 2xl:inline-flex"
            >
              <span className="h-2 w-2 rounded-full bg-signal shadow-[0_0_8px_#14C8B0]" />
              <span className="max-w-[120px] truncate text-[#0D9488] dark:text-[#14C8B0]">
                /{adminSlug}
              </span>
              {copiedEntry ? (
                <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
              )}
            </button>

            <Link
              href="/"
              className="hidden h-10 items-center gap-1.5 rounded-xl border border-border bg-card px-3 text-xs font-bold text-foreground transition-colors hover:border-primary hover:text-primary sm:inline-flex"
            >
              <DockIcon name="external" className="h-3.5 w-3.5 text-primary" />
              <span className="hidden xl:inline">{dict.admin.goStorefront}</span>
            </Link>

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
                  className="hidden h-10 gap-1.5 rounded-xl border-border bg-card px-3 text-xs font-bold hover:border-primary sm:inline-flex"
                >
                  <Activity className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span className="hidden lg:inline">{dict.admin.checkAllHealth}</span>
                </LoadingButton>

                <button
                  type="button"
                  onClick={() => setImportOpen(true)}
                  className="hidden h-10 items-center gap-1.5 rounded-xl border border-b-2 border-border bg-card px-3 text-xs font-bold text-foreground transition-colors hover:border-primary md:inline-flex"
                >
                  <FileJson className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span className="hidden xl:inline">{dict.admin.bulkImport}</span>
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
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-primary/80 border-b-2 border-b-[#B83E00] bg-primary px-3.5 text-xs font-extrabold text-primary-foreground shadow-[0_4px_14px_rgba(255,107,26,0.25)] transition-all hover:brightness-105 active:translate-y-px sm:px-4 sm:text-sm"
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden min-[400px]:inline">{dict.admin.addGame}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Widescreen Workspace: Collapsible Dock Rail + Full-Bleed Canvas */}
      <div className="flex w-full flex-1">
        <aside
          aria-label={isZh ? '管理后台频道导航' : 'Admin console navigation'}
          className={`relative hidden shrink-0 border-r border-border/65 bg-sidebar/75 backdrop-blur-md transition-[width] duration-200 ease-out lg:block ${
            sidebarCollapsed ? 'w-[68px]' : 'w-60'
          }`}
        >
          <div className="sticky top-16 h-[calc(100dvh-4rem)]">{renderSidebarBody(false, true)}</div>
        </aside>

        {/* Mobile Slide-Over Drawer */}
        {mobileNavOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={isZh ? '管理后台导航抽屉' : 'Admin navigation drawer'}
            className="fixed inset-0 z-50 flex overscroll-contain bg-black/75 backdrop-blur-xs lg:hidden"
            onClick={(e) => {
              if (e.target === e.currentTarget) setMobileNavOpen(false);
            }}
          >
            <aside className="pt-safe flex h-[100dvh] w-[min(18.5rem,84vw)] flex-col border-r border-border bg-background shadow-2xl">
              <div className="flex h-14 items-center justify-between border-b border-border/70 px-4">
                <div className="flex items-center gap-2.5">
                  <PlayDockLogoMark className="h-8 w-8" />
                  <div className="leading-tight">
                    <div className="font-display text-sm font-extrabold text-foreground">
                      {dict.admin.brand}
                    </div>
                    <div className="font-mono text-[10px] text-primary">OPS DECK</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  aria-label={isZh ? '关闭侧边栏' : 'Close sidebar'}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-muted-foreground hover:bg-card hover:text-foreground active:scale-95"
                >
                  <DockIcon name="close" className="h-4 w-4" />
                </button>
              </div>
              <div className="min-h-0 flex-1">{renderSidebarBody(true, false)}</div>
            </aside>
          </div>
        )}

        <main
          id="main-content"
          className="min-w-0 flex-1 px-4 pt-5 pb-20 sm:px-6 lg:px-7 2xl:px-10"
        >
          {/* Mobile Horizontal Channel Tabs (< lg) */}
          <nav
            aria-label={isZh ? '后台快捷频道切换' : 'Admin quick channels'}
            className="no-scrollbar -mx-4 mb-4 flex snap-x gap-2 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6 lg:hidden"
          >
            {allNavItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`inline-flex h-9 shrink-0 snap-start items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors active:scale-95 ${
                    active
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-card text-foreground'
                  }`}
                >
                  <Icon
                    className="h-3.5 w-3.5"
                    style={{ color: active ? '#FFFFFF' : item.accentColor }}
                    aria-hidden="true"
                  />
                  <span>{item.shortLabel}</span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`rounded px-1 font-mono text-[10px] tabular-nums ${
                        active
                          ? 'bg-white/20 text-white'
                          : item.urgent
                            ? 'bg-[#EF4444] text-white'
                            : 'bg-secondary text-muted-foreground'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Tactical Module Header Strip */}
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-border/75 pb-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2 font-mono text-[11px] font-bold tracking-wider text-muted-foreground">
                <span className="rounded border border-primary/35 bg-primary/10 px-1.5 py-0.5 text-primary">
                  MODULE // {activeChannel.code}
                </span>
                <span className="hidden sm:inline text-border">·</span>
                <span className="hidden sm:inline uppercase">
                  {isZh ? 'PLAYDOCK 3.0 运营控制台' : 'PLAYDOCK 3.0 OPERATIONS CONSOLE'}
                </span>
              </div>
              <h1 className="font-display mt-1.5 text-xl font-extrabold tracking-tight text-foreground sm:text-2xl">
                {moduleMeta[activeTab].title}
              </h1>
              <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
                {moduleMeta[activeTab].subtitle}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {activeTab === 'games' && (
                <div className="flex items-center gap-2 md:hidden">
                  <LoadingButton
                    type="button"
                    variant="outline"
                    size="sm"
                    loading={checkingAll}
                    onClick={handleCheckAllHealth}
                    className="h-9 gap-1.5 rounded-xl bg-card px-2.5 text-xs sm:hidden"
                  >
                    <Activity className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    <span>{isZh ? '巡检' : 'Check'}</span>
                  </LoadingButton>
                  <button
                    type="button"
                    onClick={() => setImportOpen(true)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-card px-2.5 text-xs font-semibold hover:border-primary"
                  >
                    <FileJson className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    <span>{isZh ? '导入' : 'Import'}</span>
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={loadDashboard}
                disabled={loadingData}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-card px-3 text-xs font-bold text-foreground transition-colors hover:border-primary hover:text-primary disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 text-primary ${loadingData ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{isZh ? '刷新数据' : 'Sync Data'}</span>
              </button>
            </div>
          </div>

          {/* 5-Card Widescreen Tactical Telemetry Strip (Games Tab) */}
          {stats && activeTab === 'games' && (
            <section
              aria-label="KPI"
              className="mb-6 grid grid-cols-2 gap-3.5 md:grid-cols-3 xl:grid-cols-5"
            >
              {/* 1. Published */}
              <div className="relative overflow-hidden rounded-2xl border border-border bg-card p-4 shadow-xs">
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0 h-[2px] bg-emerald-500"
                />
                <div className="flex items-center justify-between font-mono text-[10px] font-bold tracking-wider text-muted-foreground">
                  <span>PUBLISHED</span>
                  <span className="tabular-nums text-emerald-600 dark:text-emerald-400">
                    {publishRate}%
                  </span>
                </div>
                <div className="mt-1 text-xs font-semibold text-foreground">
                  {dict.admin.kpiPublished}
                </div>
                <div className="font-display mt-2 flex items-baseline justify-between gap-2">
                  <span className="text-2xl font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">
                    {stats.publishedGames}
                  </span>
                  <span className="truncate text-[11px] text-muted-foreground">
                    {dict.admin.kpiFeaturedCount(stats.featuredGames)}
                  </span>
                </div>
                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-[width] duration-300"
                    style={{ width: `${Math.min(100, publishRate)}%` }}
                  />
                </div>
              </div>

              {/* 2. GD Catalog */}
              <button
                type="button"
                onClick={() => setActiveTab('gamedist')}
                className="group relative overflow-hidden rounded-2xl border border-border bg-card p-4 text-left shadow-xs transition-colors hover:border-[#14C8B0]/60"
              >
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0 h-[2px] bg-[#14C8B0]"
                />
                <div className="flex items-center justify-between font-mono text-[10px] font-bold tracking-wider text-muted-foreground">
                  <span>GD CATALOG</span>
                  <Globe className="h-3.5 w-3.5 text-[#14C8B0]" aria-hidden="true" />
                </div>
                <div className="mt-1 text-xs font-semibold text-foreground">
                  {isZh ? 'GD 正版片源' : 'GameDistribution'}
                </div>
                <div className="font-display mt-2 flex items-baseline justify-between gap-2">
                  <span className="text-2xl font-extrabold tabular-nums text-[#0D9488] dark:text-[#14C8B0]">
                    {stats.gameDistCount}
                  </span>
                  <span className="truncate text-[11px] text-muted-foreground">
                    {isZh ? `本地托管 ${stats.hostedGamesCount} 款` : `${stats.hostedGamesCount} hosted`}
                  </span>
                </div>
                <div className="mt-2.5 font-mono text-[10px] font-semibold text-[#0D9488] group-hover:underline dark:text-[#14C8B0]">
                  {isZh ? '打开片源采集台 →' : 'Open GD Catalog →'}
                </div>
              </button>

              {/* 3. Pipeline / Drafts */}
              <button
                type="button"
                onClick={() => {
                  setStatusFilter((prev) => (prev === 'draft' ? 'all' : 'draft'));
                  setPage(1);
                }}
                className={`relative overflow-hidden rounded-2xl border bg-card p-4 text-left shadow-xs transition-colors ${
                  statusFilter === 'draft'
                    ? 'border-[#FFB020] ring-1 ring-[#FFB020]/40'
                    : 'border-border hover:border-[#FFB020]/60'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0 h-[2px] bg-[#FFB020]"
                />
                <div className="flex items-center justify-between font-mono text-[10px] font-bold tracking-wider text-muted-foreground">
                  <span>PIPELINE</span>
                  <span className="text-[#D97706] dark:text-[#FFB020]">
                    {isZh ? '筛选草稿' : 'FILTER'}
                  </span>
                </div>
                <div className="mt-1 text-xs font-semibold text-foreground">
                  {dict.admin.kpiDraft}
                </div>
                <div className="font-display mt-2 flex items-baseline justify-between gap-2">
                  <span className="text-2xl font-extrabold tabular-nums text-[#D97706] dark:text-[#FFB020]">
                    {stats.draftGames}
                  </span>
                  <span className="truncate text-[11px] text-muted-foreground">
                    {dict.admin.kpiArchivedCount(stats.archivedGames)}
                  </span>
                </div>
                <div className="mt-2.5 font-mono text-[10px] text-muted-foreground">
                  {isZh ? '点击快速定位待审核草稿' : 'Click to filter draft queue'}
                </div>
              </button>

              {/* 4. Health & Issues */}
              <button
                type="button"
                onClick={() => setActiveTab('reports')}
                className="relative overflow-hidden rounded-2xl border border-border bg-card p-4 text-left shadow-xs transition-colors hover:border-primary/60"
              >
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 top-0 h-[2px] ${
                    stats.openReports + stats.unhealthyGames > 0 ? 'bg-[#EF4444]' : 'bg-[#14C8B0]'
                  }`}
                />
                <div className="flex items-center justify-between font-mono text-[10px] font-bold tracking-wider text-muted-foreground">
                  <span>HEALTH &amp; ISSUES</span>
                  <AlertTriangle
                    className={`h-3.5 w-3.5 ${
                      stats.openReports + stats.unhealthyGames > 0
                        ? 'text-[#EF4444]'
                        : 'text-[#14C8B0]'
                    }`}
                    aria-hidden="true"
                  />
                </div>
                <div className="mt-1 text-xs font-semibold text-foreground">
                  {dict.admin.kpiReports}
                </div>
                <div className="font-display mt-2 flex items-baseline justify-between gap-2">
                  <span
                    className={`text-2xl font-extrabold tabular-nums ${
                      stats.openReports > 0
                        ? 'text-[#EF4444]'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {stats.openReports}
                  </span>
                  <span className="truncate text-[11px] text-muted-foreground">
                    {dict.admin.kpiUnhealthy(stats.unhealthyGames)}
                  </span>
                </div>
                <div className="mt-2.5 font-mono text-[10px] text-muted-foreground">
                  {isZh ? '点击进入异常工单队列 →' : 'Open issue queue →'}
                </div>
              </button>

              {/* 5. Total Plays */}
              <div className="relative col-span-2 overflow-hidden rounded-2xl border border-border bg-card p-4 shadow-xs md:col-span-1">
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0 h-[2px] bg-[#FF6B1A]"
                />
                <div className="flex items-center justify-between font-mono text-[10px] font-bold tracking-wider text-muted-foreground">
                  <span>TOTAL PLAYS</span>
                  <Smartphone className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                </div>
                <div className="mt-1 text-xs font-semibold text-foreground">
                  {dict.admin.kpiPlays}
                </div>
                <div className="font-display mt-2 flex items-baseline justify-between gap-2">
                  <span className="text-2xl font-extrabold tabular-nums text-foreground">
                    {stats.totalPlays.toLocaleString(locale === 'zh' ? 'zh-CN' : 'en-US')}
                  </span>
                  <span className="truncate text-[11px] text-muted-foreground">
                    {dict.admin.kpiMobileCount(stats.mobileFriendlyGames)}
                  </span>
                </div>
                <div className="mt-2.5 font-mono text-[10px] text-muted-foreground">
                  {isZh
                    ? `共 ${stats.totalCategories} 个启用分类频道`
                    : `${stats.totalCategories} active category channels`}
                </div>
              </div>
            </section>
          )}

          {/* Tab 1: Widescreen Games Inventory */}
          {activeTab === 'games' && (
            <section aria-label="游戏库列表" className="space-y-4">
              {/* Command Filter & View Bar */}
              <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-3.5 sm:p-4 2xl:flex-row 2xl:items-center 2xl:justify-between">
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
                    {
                      value: 'published',
                      label: dict.admin.statusPublished,
                      count: stats?.publishedGames,
                    },
                    { value: 'draft', label: dict.admin.statusDraft, count: stats?.draftGames },
                    {
                      value: 'archived',
                      label: dict.admin.statusArchived,
                      count: stats?.archivedGames,
                    },
                  ]}
                />

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 sm:w-52 sm:flex-none md:hidden">
                    <DockIcon
                      name="search"
                      className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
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
                      className="h-9 w-full rounded-xl border border-border bg-background pr-3 pl-8 text-xs focus:border-primary focus:outline-none"
                    />
                  </div>

                  <select
                    aria-label={dict.admin.allCategories}
                    value={categoryFilter}
                    onChange={(e) => {
                      setCategoryFilter(e.target.value);
                      setPage(1);
                    }}
                    className="h-9 rounded-xl border border-border bg-background px-2.5 text-xs font-semibold focus:border-primary focus:outline-none"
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
                    className="h-9 rounded-xl border border-border bg-background px-2.5 text-xs font-semibold focus:border-primary focus:outline-none"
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
                    className="h-9 rounded-xl border border-border bg-background px-2.5 text-xs font-semibold focus:border-primary focus:outline-none"
                  >
                    <option value="all">{dict.admin.healthAll}</option>
                    <option value="ok">{dict.admin.healthOk}</option>
                    <option value="blocked">{dict.admin.healthBlocked}</option>
                    <option value="error">{dict.admin.healthError}</option>
                    <option value="unchecked">{dict.admin.healthUnchecked}</option>
                  </select>

                  <select
                    aria-label={isZh ? '每页数量' : 'Page size'}
                    value={pageSize}
                    onChange={(e) => {
                      setPageSize(Number(e.target.value) as 15 | 30 | 60);
                      setPage(1);
                    }}
                    className="h-9 rounded-xl border border-border bg-background px-2.5 font-mono text-xs font-semibold focus:border-primary focus:outline-none"
                  >
                    <option value={15}>{isZh ? '15 条/页' : '15 / page'}</option>
                    <option value={30}>{isZh ? '30 条/页' : '30 / page'}</option>
                    <option value={60}>{isZh ? '60 条/页' : '60 / page'}</option>
                  </select>

                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={resetAllFilters}
                      className="inline-flex h-9 items-center gap-1 rounded-xl border border-border bg-background px-2.5 text-xs font-semibold text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isZh ? '重置' : 'Reset'}</span>
                    </button>
                  )}

                  {/* Dual View Switcher: Table vs Cover Matrix */}
                  <div
                    role="group"
                    aria-label={isZh ? '切换视图模式' : 'Inventory view mode'}
                    className="inline-flex h-9 items-center rounded-xl border border-border bg-background p-0.5"
                  >
                    <button
                      type="button"
                      onClick={() => setViewMode('table')}
                      aria-pressed={viewMode === 'table'}
                      title={isZh ? '列表视图' : 'Table view'}
                      className={`inline-flex h-7 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold transition-colors ${
                        viewMode === 'table'
                          ? 'bg-primary text-primary-foreground'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      <List className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className="hidden sm:inline">{isZh ? '列表' : 'Table'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('grid')}
                      aria-pressed={viewMode === 'grid'}
                      title={isZh ? '封面矩阵视图' : 'Cover matrix view'}
                      className={`inline-flex h-7 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold transition-colors ${
                        viewMode === 'grid'
                          ? 'bg-primary text-primary-foreground'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className="hidden sm:inline">{isZh ? '矩阵' : 'Matrix'}</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Batch Action Toolbar */}
              {selectedIds.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/45 bg-primary/8 px-4 py-3">
                  <div className="flex items-center gap-3 text-sm font-semibold text-foreground">
                    <span>
                      {isZh ? '已勾选' : 'Selected'}{' '}
                      <span className="font-mono font-extrabold tabular-nums text-primary">
                        {selectedIds.length}
                      </span>{' '}
                      {isZh ? '款游戏' : 'games'}
                    </span>
                    <button
                      type="button"
                      onClick={toggleSelectAll}
                      className="text-xs font-semibold text-primary hover:underline"
                    >
                      {selectedIds.length === games.length
                        ? isZh
                          ? '取消全选'
                          : 'Clear'
                        : isZh
                          ? '全选本页'
                          : 'Select page'}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={batchBusy}
                      onClick={() => runBatch('publish')}
                      className="h-8 rounded-lg bg-[#0E8A50] px-3 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"
                    >
                      {dict.admin.batchPublish}
                    </button>
                    <button
                      type="button"
                      disabled={batchBusy}
                      onClick={() => runBatch('archive')}
                      className="h-8 rounded-lg border border-border bg-card px-3 text-xs font-semibold hover:border-amber-500 disabled:opacity-50"
                    >
                      {dict.admin.batchArchive}
                    </button>
                    <button
                      type="button"
                      disabled={batchBusy}
                      onClick={() => runBatch('draft')}
                      className="h-8 rounded-lg border border-border bg-card px-3 text-xs font-semibold hover:border-primary disabled:opacity-50"
                    >
                      {dict.admin.batchDraft}
                    </button>

                    <div className="inline-flex items-center gap-1">
                      <select
                        aria-label={dict.admin.batchCategory}
                        value={batchCategoryId}
                        onChange={(e) => setBatchCategoryId(e.target.value)}
                        className="h-8 rounded-lg border border-border bg-card px-2 text-xs font-semibold"
                      >
                        <option value="">{dict.admin.batchCategory}</option>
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
                        {dict.admin.apply}
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={batchBusy}
                      onClick={() => runBatch('delete')}
                      className="h-8 rounded-lg bg-destructive px-3 text-xs font-semibold text-destructive-foreground hover:opacity-90 disabled:opacity-50"
                    >
                      {dict.admin.batchDelete}
                    </button>
                  </div>
                </div>
              )}

              {/* Inventory Container */}
              {viewMode === 'grid' ? (
                <div className="space-y-4">
                  {loadingData && games.length === 0 ? (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 min-[2050px]:grid-cols-6">
                      {Array.from({ length: 10 }).map((_, idx) => (
                        <div
                          key={idx}
                          className="aspect-video animate-pulse rounded-2xl border border-border bg-card"
                        />
                      ))}
                    </div>
                  ) : games.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-border bg-card px-4 py-16 text-center text-sm text-muted-foreground">
                      {dict.admin.emptyGames}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 min-[2050px]:grid-cols-6">
                      {games.map((game) => {
                        const loc = localizeGame(game, locale);
                        const stCls = STATUS_STYLE[game.status];
                        const hlCls = HEALTH_STYLE[game.healthStatus] ?? HEALTH_STYLE.unchecked;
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
                          <article
                            key={game.id}
                            className={`group flex flex-col overflow-hidden rounded-2xl border bg-card transition-[border-color,box-shadow] ${
                              checked
                                ? 'border-primary ring-2 ring-primary/60'
                                : 'border-border hover:border-primary/60'
                            }`}
                          >
                            <div className="relative aspect-video w-full overflow-hidden bg-stage">
                              <img
                                src={game.coverUrl}
                                alt={loc.title}
                                loading="lazy"
                                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                              />
                              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/45" />

                              <div className="absolute inset-x-0 top-0 flex items-center justify-between gap-2 p-2.5">
                                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-black/60 px-2 py-1 backdrop-blur-xs">
                                  <input
                                    type="checkbox"
                                    aria-label={`Select ${loc.title}`}
                                    checked={checked}
                                    onChange={() => toggleSelectOne(game.id)}
                                    className="h-4 w-4 accent-primary"
                                  />
                                  <ProviderTag provider={game.provider} />
                                </label>

                                <span
                                  className={`rounded-md border px-2 py-0.5 text-[10.5px] font-bold backdrop-blur-xs ${stCls}`}
                                >
                                  {statusLabel}
                                </span>
                              </div>

                              <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 p-2.5">
                                <span
                                  className={`rounded border px-1.5 py-0.5 text-[10px] font-bold backdrop-blur-xs ${hlCls}`}
                                >
                                  {healthLabel}
                                </span>

                                <button
                                  type="button"
                                  onClick={() => handleToggleFeatured(game)}
                                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10.5px] font-bold backdrop-blur-xs transition-colors ${
                                    game.featured
                                      ? 'border-primary bg-primary text-white'
                                      : 'border-white/25 bg-black/55 text-white/85 hover:border-primary'
                                  }`}
                                >
                                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                                  <span>
                                    {game.featured ? dict.admin.featuredOn : dict.admin.featuredOff}
                                  </span>
                                </button>
                              </div>
                            </div>

                            <div className="flex flex-1 flex-col justify-between p-3.5">
                              <div>
                                <div className="flex items-start justify-between gap-2">
                                  <h3 className="line-clamp-1 font-display text-sm font-bold text-foreground">
                                    {loc.title}
                                  </h3>
                                  {game.openReportsCount > 0 && (
                                    <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-[#EF4444] px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                                      <Flag className="h-2.5 w-2.5" aria-hidden="true" />
                                      {game.openReportsCount}
                                    </span>
                                  )}
                                </div>
                                <div className="mt-1 truncate font-mono text-[11px] text-muted-foreground">
                                  /{game.slug} · {game.playCount} {dict.home.playsSuffix}
                                </div>
                                <div className="mt-1.5 flex items-center justify-between text-xs text-muted-foreground">
                                  <span className="truncate">
                                    {loc.categoryName || dict.admin.uncategorized}
                                  </span>
                                  {game.mobileFriendly && (
                                    <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-[#14C8B0]">
                                      <Smartphone className="h-3 w-3" aria-hidden="true" />
                                      <span>Touch</span>
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="mt-3 flex items-center justify-between gap-1.5 border-t border-border/70 pt-2.5">
                                {game.status !== 'published' ? (
                                  <button
                                    type="button"
                                    onClick={() => handleQuickStatus(game, 'published')}
                                    className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#0E8A50] px-2.5 text-xs font-semibold text-white hover:opacity-90"
                                  >
                                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                    <span>{dict.admin.publishAction}</span>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => handleQuickStatus(game, 'archived')}
                                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-background px-2.5 text-xs font-semibold text-muted-foreground hover:border-amber-500 hover:text-amber-500"
                                  >
                                    <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                                    <span>{dict.admin.archiveAction}</span>
                                  </button>
                                )}

                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={checkingId === game.id}
                                    onClick={() => handleCheckOneHealth(game)}
                                    aria-label={`Check health for ${loc.title}`}
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground hover:border-primary hover:text-primary disabled:opacity-50"
                                  >
                                    {checkingId === game.id ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                                    ) : (
                                      <Activity className="h-3.5 w-3.5" aria-hidden="true" />
                                    )}
                                  </button>
                                  <GamePreviewLink
                                    game={game}
                                    title={loc.title}
                                    isZh={isZh}
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground hover:border-primary hover:text-primary"
                                    iconClassName="h-3.5 w-3.5"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingGame(game);
                                      setEditorOpen(true);
                                    }}
                                    aria-label={`Edit ${loc.title}`}
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-background text-foreground hover:border-primary"
                                  >
                                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDelete(game)}
                                    aria-label={`Delete ${loc.title}`}
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground hover:border-destructive/50 hover:bg-destructive/10 hover:text-destructive"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}

                  {/* Grid Pagination */}
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3 text-xs text-muted-foreground">
                    <span className="font-mono tabular-nums">
                      {dict.admin.totalGamesCount(totalGames)}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={page <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-background px-2.5 font-semibold text-foreground disabled:opacity-40"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isZh ? '上一页' : 'Prev'}</span>
                      </button>
                      <span className="font-mono font-bold text-foreground tabular-nums">
                        {page} / {totalPages}
                      </span>
                      <button
                        type="button"
                        disabled={page >= totalPages}
                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-background px-2.5 font-semibold text-foreground disabled:opacity-40"
                      >
                        <span>{isZh ? '下一页' : 'Next'}</span>
                        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
                  {/* Mobile Card List (< md) */}
                  <div className="divide-y divide-border/70 md:hidden">
                    {loadingData && games.length === 0 ? (
                      <div className="px-4 py-10 text-center text-sm text-muted-foreground">
                        {dict.admin.loadingGames}
                      </div>
                    ) : games.length === 0 ? (
                      <div className="px-4 py-10 text-center text-sm text-muted-foreground">
                        {dict.admin.emptyGames}
                      </div>
                    ) : (
                      games.map((game) => {
                        const loc = localizeGame(game, locale);
                        const stCls = STATUS_STYLE[game.status];
                        const hlCls = HEALTH_STYLE[game.healthStatus] ?? HEALTH_STYLE.unchecked;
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
                            className={`p-3.5 ${checked ? 'bg-primary/6' : ''}`}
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
                                width={88}
                                height={50}
                                loading="lazy"
                                className="aspect-video w-22 shrink-0 rounded-lg border border-border bg-stage object-cover"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="truncate text-sm font-bold text-foreground">
                                    {loc.title}
                                  </span>
                                  <span
                                    className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[11px] font-semibold ${stCls}`}
                                  >
                                    {statusLabel}
                                  </span>
                                </div>
                                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                                  <ProviderTag provider={game.provider} />
                                  <span>{loc.categoryName || dict.admin.uncategorized}</span>
                                  <span className="font-mono tabular-nums">
                                    {game.playCount} {dict.home.playsSuffix}
                                  </span>
                                  <span
                                    className={`rounded border px-1.5 py-0.5 text-[10.5px] font-semibold ${hlCls}`}
                                  >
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
                                    ? 'border-primary/50 bg-primary/12 text-primary'
                                    : 'border-border bg-background text-muted-foreground'
                                }`}
                              >
                                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>
                                  {game.featured ? dict.admin.featuredOn : dict.admin.featuredOff}
                                </span>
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

                                <GamePreviewLink
                                  game={game}
                                  title={loc.title}
                                  isZh={isZh}
                                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground"
                                  iconClassName="h-4 w-4"
                                />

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

                  {/* Widescreen Desktop Table (md+) */}
                  <div className="hidden overflow-x-auto md:block">
                    <table className="w-full min-w-[1080px] border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b border-border bg-sidebar/70 font-mono text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                          <th className="w-11 px-4 py-3.5">
                            <input
                              type="checkbox"
                              aria-label="全选当前页游戏"
                              checked={games.length > 0 && selectedIds.length === games.length}
                              onChange={toggleSelectAll}
                              className="h-4 w-4 accent-primary"
                            />
                          </th>
                          <th className="px-3 py-3.5">{dict.admin.colGame}</th>
                          <th className="px-3 py-3.5">{dict.admin.colCatDevice}</th>
                          <th className="px-3 py-3.5">{dict.admin.colHosting}</th>
                          <th className="px-3 py-3.5">{dict.admin.colHealth}</th>
                          <th className="px-3 py-3.5">{dict.admin.colStatus}</th>
                          <th className="px-3 py-3.5">{dict.admin.colFeatured}</th>
                          <th className="px-4 py-3.5 text-right">{dict.admin.colActions}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/70">
                        {loadingData && games.length === 0 ? (
                          <tr>
                            <td colSpan={8} className="px-4 py-14 text-center text-sm text-muted-foreground">
                              {dict.admin.loadingGames}
                            </td>
                          </tr>
                        ) : games.length === 0 ? (
                          <tr>
                            <td colSpan={8} className="px-4 py-14 text-center text-sm text-muted-foreground">
                              {dict.admin.emptyGames}
                            </td>
                          </tr>
                        ) : (
                          games.map((game) => {
                            const loc = localizeGame(game, locale);
                            const stCls = STATUS_STYLE[game.status];
                            const hlCls = HEALTH_STYLE[game.healthStatus] ?? HEALTH_STYLE.unchecked;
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
                                className={`transition-colors hover:bg-background/70 ${
                                  checked ? 'bg-primary/6' : ''
                                }`}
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
                                  <div className="flex items-center gap-3.5">
                                    <img
                                      src={game.coverUrl}
                                      alt=""
                                      loading="lazy"
                                      className="aspect-video w-24 shrink-0 rounded-lg border border-border bg-stage object-cover"
                                    />
                                    <div className="min-w-0">
                                      <div className="flex flex-wrap items-center gap-2 font-display text-sm font-bold text-foreground">
                                        <span className="truncate">{loc.title}</span>
                                        <ProviderTag provider={game.provider} />
                                        {game.openReportsCount > 0 && (
                                          <span className="inline-flex items-center gap-0.5 rounded bg-[#EF4444] px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                                            <Flag className="h-2.5 w-2.5" aria-hidden="true" />
                                            {game.openReportsCount}
                                          </span>
                                        )}
                                      </div>
                                      <div className="mt-1 truncate font-mono text-[11px] text-muted-foreground">
                                        /{game.slug} · v{game.version} · {game.playCount}{' '}
                                        {dict.home.playsSuffix}
                                      </div>
                                    </div>
                                  </div>
                                </td>
                                <td className="px-3 py-3 text-xs">
                                  <div className="font-semibold text-foreground">
                                    {loc.categoryName ? (
                                      <span className="inline-flex items-center gap-1.5">
                                        <span
                                          className="h-2 w-2 rounded-full"
                                          style={{ backgroundColor: game.categoryAccent || '#FF6B1A' }}
                                          aria-hidden="true"
                                        />
                                        {loc.categoryName}
                                      </span>
                                    ) : (
                                      <span className="text-muted-foreground">
                                        {dict.admin.uncategorized}
                                      </span>
                                    )}
                                  </div>
                                  {game.mobileFriendly && (
                                    <div className="mt-1 inline-flex items-center gap-1 font-mono text-[10.5px] font-semibold text-[#0D9488] dark:text-[#14C8B0]">
                                      <Smartphone className="h-3 w-3" aria-hidden="true" />
                                      <span>{dict.home.mobileTag}</span>
                                    </div>
                                  )}
                                </td>
                                <td className="px-3 py-3 text-xs">
                                  {game.sourceType === 'hosted' ? (
                                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1 font-semibold text-foreground">
                                      <FileArchive className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                                      {dict.admin.sourceHosted}
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1 font-semibold text-foreground">
                                      <Globe className="h-3.5 w-3.5 text-[#14C8B0]" aria-hidden="true" />
                                      {dict.admin.sourceExternal}
                                    </span>
                                  )}
                                </td>
                                <td className="px-3 py-3 text-xs">
                                  <div className="flex items-center gap-1.5">
                                    <span
                                      title={game.healthDetail || healthLabel}
                                      className={`inline-flex items-center rounded-md border px-2 py-0.5 font-semibold ${hlCls}`}
                                    >
                                      {healthLabel}
                                    </span>
                                    <button
                                      type="button"
                                      disabled={checkingId === game.id}
                                      onClick={() => handleCheckOneHealth(game)}
                                      aria-label={`Check health for ${loc.title}`}
                                      className="rounded-md p-1 text-muted-foreground hover:bg-secondary hover:text-primary disabled:opacity-50"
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
                                    className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold ${stCls}`}
                                  >
                                    {statusLabel}
                                  </span>
                                </td>
                                <td className="px-3 py-3">
                                  <button
                                    type="button"
                                    onClick={() => handleToggleFeatured(game)}
                                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                                      game.featured
                                        ? 'border-primary/50 bg-primary/12 text-primary'
                                        : 'border-border bg-background text-muted-foreground hover:border-primary hover:text-foreground'
                                    }`}
                                  >
                                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                                    <span>
                                      {game.featured ? dict.admin.featuredOn : dict.admin.featuredOff}
                                    </span>
                                  </button>
                                </td>
                                <td className="px-4 py-3 text-right">
                                  <div className="inline-flex items-center gap-1.5">
                                    {game.status !== 'published' ? (
                                      <button
                                        type="button"
                                        onClick={() => handleQuickStatus(game, 'published')}
                                        className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#0E8A50] px-2.5 text-xs font-semibold text-white hover:opacity-90"
                                      >
                                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                        <span>{dict.admin.publishAction}</span>
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => handleQuickStatus(game, 'archived')}
                                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-background px-2.5 text-xs font-semibold text-muted-foreground hover:border-amber-500 hover:text-amber-500"
                                      >
                                        <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                                        <span>{dict.admin.archiveAction}</span>
                                      </button>
                                    )}

                                    <GamePreviewLink
                                      game={game}
                                      title={loc.title}
                                      isZh={isZh}
                                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground hover:border-primary hover:text-primary"
                                      iconClassName="h-3.5 w-3.5"
                                    />

                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingGame(game);
                                        setEditorOpen(true);
                                      }}
                                      aria-label={`Edit ${loc.title}`}
                                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground hover:border-primary hover:text-foreground"
                                    >
                                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => handleDelete(game)}
                                      aria-label={`Delete ${loc.title}`}
                                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground hover:border-destructive/50 hover:bg-destructive/10 hover:text-destructive"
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

                  {/* Table Pagination */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-sidebar/50 px-4 py-3 text-xs text-muted-foreground">
                    <span className="font-mono tabular-nums">
                      {dict.admin.totalGamesCount(totalGames)}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={page <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-card px-2.5 font-semibold text-foreground disabled:opacity-40"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isZh ? '上一页' : 'Prev'}</span>
                      </button>
                      <span className="font-mono font-bold text-foreground tabular-nums">
                        {page} / {totalPages}
                      </span>
                      <button
                        type="button"
                        disabled={page >= totalPages}
                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-card px-2.5 font-semibold text-foreground disabled:opacity-40"
                      >
                        <span>{isZh ? '下一页' : 'Next'}</span>
                        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </section>
          )}

          {activeTab === 'gamedist' && <GameDistributionPanel onSynced={loadDashboard} />}
          {activeTab === 'growth' && <GrowthMonetizationPanel stats={stats} />}
          {activeTab === 'trends' && <TrendsBannerPanel onUpdated={loadDashboard} />}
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
