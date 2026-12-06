'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CloudDownload,
  ExternalLink,
  Globe,
  Layers,
  RefreshCw,
  Smartphone,
} from 'lucide-react';
import { toast } from 'sonner';
import type { GDPreviewItem } from '@/lib/types';
import { api } from '@/lib/api';
import { useI18n } from '@/components/i18n/LanguageProvider';
import { AnimatedSwitch } from '@/components/spectrumui/animated-switch';
import { LoadingButton } from '@/components/spectrumui/loading-button';

const GD_CATEGORIES = [
  'All',
  'Action',
  'Arcade',
  'Adventure',
  'Puzzle',
  'Racing',
  'Shooting',
  'Sports',
  'Casual',
  'Hypercasual',
  'Simulation',
  'Strategy',
  'Cards',
];

interface GameDistributionPanelProps {
  onSynced: () => void;
}

export function GameDistributionPanel({ onSynced }: GameDistributionPanelProps) {
  const { locale } = useI18n();
  const isZh = locale === 'zh';

  const [subType, setSubType] = useState('all');
  const [category, setCategory] = useState('All');
  const [mobile, setMobile] = useState('all');
  const [amount, setAmount] = useState(24);
  const [page, setPage] = useState(1);
  const [autoPublish, setAutoPublish] = useState(true);

  const [items, setItems] = useState<GDPreviewItem[]>([]);
  const [selectedMd5s, setSelectedMd5s] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [bulkSyncing, setBulkSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.browseGameDistribution({
        subType,
        category,
        mobile,
        amount,
        page,
      });
      setItems(res.items);
      setSelectedMd5s([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch GameDistribution catalog');
    } finally {
      setLoading(false);
    }
  }, [subType, category, mobile, amount, page]);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  function toggleSelect(md5: string) {
    setSelectedMd5s((prev) =>
      prev.includes(md5) ? prev.filter((x) => x !== md5) : [...prev, md5],
    );
  }

  function selectAllUnimported() {
    const fresh = items.filter((i) => !i.alreadyImported).map((i) => i.md5);
    if (selectedMd5s.length === fresh.length && fresh.length > 0) {
      setSelectedMd5s([]);
    } else {
      setSelectedMd5s(fresh);
    }
  }

  async function handleSync(onlySelected: boolean) {
    if (onlySelected && selectedMd5s.length === 0) return;
    setSyncing(true);
    try {
      const res = await api.syncGameDistribution({
        subType,
        category,
        mobile,
        amount,
        page,
        selectedMd5s: onlySelected ? selectedMd5s : undefined,
        autoPublish,
        featureCount: page === 1 && !onlySelected ? 2 : 0,
      });
      toast.success(
        isZh
          ? `同步完成：新增入库 ${res.imported} 款，更新 ${res.updated} 款`
          : `Synced: ${res.imported} imported, ${res.updated} updated`,
      );
      onSynced();
      loadCatalog();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Sync failed');
    } finally {
      setSyncing(false);
    }
  }

  async function handleBulkSync() {
    setBulkSyncing(true);
    try {
      const res = await api.bulkSyncGameDistribution({
        pagesPerCategory: 3,
        amountPerPage: 100,
        mobile,
        autoPublish,
        featureCount: 6,
        maxTotal: 600,
      });
      const laneCount = Object.keys(res.byCategory).length;
      toast.success(
        isZh
          ? `全量采集完成：扫描 ${res.fetched} 条，去重后 ${res.total} 款，新增 ${res.imported} 款，更新 ${res.updated} 款，覆盖 ${laneCount} 个分类`
          : `Bulk sync done: ${res.fetched} scanned, ${res.total} unique, ${res.imported} imported, ${res.updated} updated across ${laneCount} lanes`,
      );
      if (res.errors.length > 0) {
        toast.warning(
          isZh
            ? `${res.errors.length} 个分类页拉取失败，可稍后重试`
            : `${res.errors.length} category pages failed; retry later`,
        );
      }
      onSynced();
      loadCatalog();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Bulk sync failed');
    } finally {
      setBulkSyncing(false);
    }
  }

  const unimportedCount = items.filter((i) => !i.alreadyImported).length;

  return (
    <div className="space-y-5">
      {/* Tactical Feed Console */}
      <div className="relative overflow-hidden rounded-2xl border border-border bg-card p-5 shadow-xs">
        <span
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#14C8B0] via-[#FF6B1A] to-transparent"
        />

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Globe className="h-5 w-5 text-[#14C8B0]" aria-hidden="true" />
              <h2 className="font-display text-lg font-extrabold text-foreground">
                {isZh
                  ? 'GameDistribution 官方片源直连采集'
                  : 'GameDistribution Official Catalog Sync'}
              </h2>
              <span className="inline-flex items-center gap-1.5 rounded-md border border-[#14C8B0]/35 bg-[#14C8B0]/12 px-2 py-0.5 font-mono text-[10.5px] font-bold text-[#0D9488] dark:text-[#14C8B0]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#14C8B0]" />
                API v2.0 LIVE
              </span>
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">
              {isZh
                ? '实时对接 catalog.api.gamedistribution.com v2.0 正版 H5/WebGL 游戏库，自动匹配中英文分类、1280x720 高清封面并幂等去重入库。'
                : 'Live-browse catalog.api.gamedistribution.com v2.0, auto-map categories & 1280x720 covers, and import with MD5 deduplication.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex h-10 items-center gap-2.5 rounded-xl border border-border bg-background px-3.5">
              <span className="text-xs font-semibold text-foreground">
                {isZh ? '导入即直接上架' : 'Auto-publish'}
              </span>
              <AnimatedSwitch
                size="sm"
                checked={autoPublish}
                onCheckedChange={setAutoPublish}
                label="Auto-publish imported games"
              />
            </div>

            {selectedMd5s.length > 0 && (
              <LoadingButton
                type="button"
                size="sm"
                loading={syncing}
                onClick={() => handleSync(true)}
                className="h-10 gap-1.5 rounded-xl px-4 font-bold"
              >
                <CloudDownload className="h-4 w-4" aria-hidden="true" />
                <span>
                  {isZh
                    ? `导入已勾选 (${selectedMd5s.length})`
                    : `Import Selected (${selectedMd5s.length})`}
                </span>
              </LoadingButton>
            )}

            <LoadingButton
              type="button"
              size="sm"
              variant={selectedMd5s.length > 0 ? 'outline' : 'default'}
              loading={syncing}
              onClick={() => handleSync(false)}
              className="h-10 gap-1.5 rounded-xl px-4 font-bold"
            >
              <CloudDownload className="h-4 w-4" aria-hidden="true" />
              <span>
                {isZh
                  ? `一键采集本页 (${items.length} 款)`
                  : `Sync Full Page (${items.length})`}
              </span>
            </LoadingButton>

            <LoadingButton
              type="button"
              size="sm"
              variant="outline"
              loading={bulkSyncing}
              onClick={handleBulkSync}
              className="h-10 gap-1.5 rounded-xl border-[#14C8B0]/45 px-4 font-bold text-[#0D9488] dark:text-[#14C8B0]"
            >
              <Layers className="h-4 w-4" aria-hidden="true" />
              <span>{isZh ? '全库批量采集' : 'Bulk Fill Catalog'}</span>
            </LoadingButton>
          </div>
        </div>

        {/* Filters */}
        <div className="mt-4 flex flex-col gap-3 border-t border-border/80 pt-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
            <select
              aria-label="Engine Filter"
              value={subType}
              onChange={(e) => {
                setSubType(e.target.value);
                setPage(1);
              }}
              className="h-10 rounded-xl border border-border bg-background px-3 text-xs font-semibold focus:border-primary focus:outline-none sm:h-9"
            >
              <option value="all">{isZh ? '引擎：全部 HTML5' : 'Engine: All HTML5'}</option>
              <option value="WebGL">{isZh ? '引擎：WebGL 3D' : 'Engine: WebGL 3D'}</option>
              <option value="Javascript">{isZh ? '引擎：JavaScript 2D' : 'Engine: JavaScript 2D'}</option>
              <option value="Construct3">{isZh ? '引擎：Construct 3' : 'Engine: Construct 3'}</option>
              <option value="Unity">{isZh ? '引擎：Unity Web' : 'Engine: Unity Web'}</option>
            </select>

            <select
              aria-label="GD Category"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
              className="h-10 rounded-xl border border-border bg-background px-3 text-xs font-semibold focus:border-primary focus:outline-none sm:h-9"
            >
              {GD_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c === 'All' ? (isZh ? '品类：全部' : 'Category: All') : c}
                </option>
              ))}
            </select>

            <select
              aria-label="Mobile Filter"
              value={mobile}
              onChange={(e) => {
                setMobile(e.target.value);
                setPage(1);
              }}
              className="h-10 rounded-xl border border-border bg-background px-3 text-xs font-semibold focus:border-primary focus:outline-none sm:h-9"
            >
              <option value="all">{isZh ? '设备：全部' : 'Device: All'}</option>
              <option value="true">{isZh ? '设备：仅手机触屏可玩' : 'Mobile Ready Only'}</option>
              <option value="false">{isZh ? '设备：桌面端' : 'Desktop'}</option>
            </select>

            <select
              aria-label="Page Size"
              value={amount}
              onChange={(e) => {
                setAmount(Number(e.target.value));
                setPage(1);
              }}
              className="h-10 rounded-xl border border-border bg-background px-3 font-mono text-xs font-semibold focus:border-primary focus:outline-none sm:h-9"
            >
              <option value={24}>{isZh ? '每页 24 款' : '24 / page'}</option>
              <option value={48}>{isZh ? '每页 48 款' : '48 / page'}</option>
              <option value={72}>{isZh ? '每页 72 款' : '72 / page'}</option>
            </select>

            <button
              type="button"
              onClick={loadCatalog}
              disabled={loading}
              className="col-span-2 inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-3 text-xs font-semibold hover:border-primary sm:h-9"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>{isZh ? '刷新' : 'Refresh'}</span>
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 sm:justify-end">
            {unimportedCount > 0 && (
              <button
                type="button"
                onClick={selectAllUnimported}
                className="text-xs font-semibold text-primary hover:underline"
              >
                {selectedMd5s.length === unimportedCount
                  ? isZh
                    ? '取消全选'
                    : 'Clear selection'
                  : isZh
                    ? `全选未入库 (${unimportedCount})`
                    : `Select unimported (${unimportedCount})`}
              </button>
            )}

            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-background px-2.5 text-xs font-semibold disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <span className="font-mono text-xs font-bold tabular-nums">
              {isZh ? `第 ${page} 页` : `Page ${page}`}
            </span>
            <button
              type="button"
              disabled={loading || items.length < amount}
              onClick={() => setPage((p) => p + 1)}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-background px-2.5 text-xs font-semibold disabled:opacity-40"
            >
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* Ultrawide Visual Catalog Preview Grid */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 min-[440px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 min-[2050px]:grid-cols-7">
          {Array.from({ length: 14 }).map((_, i) => (
            <div key={i} className="aspect-video animate-pulse rounded-2xl bg-card ring-1 ring-border" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 min-[440px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 min-[2050px]:grid-cols-7">
          {items.map((item) => {
            const checked = selectedMd5s.includes(item.md5);
            return (
              <div
                key={item.md5}
                className={`group relative flex flex-col overflow-hidden rounded-2xl border transition-[border-color,box-shadow] ${
                  checked
                    ? 'border-primary ring-2 ring-primary'
                    : 'border-border bg-card hover:border-primary/60'
                }`}
              >
                <label className="relative block aspect-video w-full cursor-pointer overflow-hidden bg-stage">
                  <img
                    src={item.coverUrl}
                    alt={item.title}
                    width={320}
                    height={180}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <span className="absolute inset-x-0 top-0 flex items-center justify-between p-2">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSelect(item.md5)}
                      aria-label={`Select ${item.title}`}
                      className="h-5 w-5 rounded accent-primary shadow-sm"
                    />
                    {item.alreadyImported ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600/90 px-2 py-0.5 text-[10px] font-bold text-white">
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        <span>{isZh ? '已入库' : 'Imported'}</span>
                      </span>
                    ) : item.mobileFriendly ? (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-black/75 px-1.5 py-0.5 text-[10px] font-semibold text-sky-300">
                        <Smartphone className="h-2.5 w-2.5" aria-hidden="true" />
                        <span>Mobile</span>
                      </span>
                    ) : null}
                  </span>
                </label>

                <div className="flex flex-1 flex-col justify-between p-3">
                  <button
                    type="button"
                    onClick={() => toggleSelect(item.md5)}
                    className="text-left"
                  >
                    <div className="line-clamp-1 font-display text-xs font-bold text-foreground">
                      {item.title}
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[11px] text-muted-foreground">
                      <span className="truncate">
                        {isZh ? item.mappedCategoryNameZh : item.mappedCategoryNameEn}
                      </span>
                      <span className="shrink-0 font-mono text-[10.5px]">
                        {item.subType || 'HTML5'}
                      </span>
                    </div>
                  </button>

                  <div className="mt-2.5 flex items-center justify-between border-t border-border/70 pt-2 text-[11px]">
                    <span className="font-mono text-muted-foreground tabular-nums">
                      {item.width}×{item.height}
                    </span>
                    <a
                      href={`${item.playUrl}?gd_sdk_referrer_url=https://example.com`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-7 items-center gap-0.5 px-1 font-semibold text-primary hover:underline"
                    >
                      <span>{isZh ? '试玩' : 'Try'}</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
