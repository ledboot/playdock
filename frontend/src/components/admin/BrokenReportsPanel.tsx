'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Archive, CheckCircle2, ExternalLink, Flag, Search, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import type { GameReport, ReportStatus } from '@/lib/types';
import { api } from '@/lib/api';
import { AnimatedTabs } from '@/components/ui/animated-tabs';

interface BrokenReportsPanelProps {
  reports: GameReport[];
  onRefresh: () => void;
}

const STATUS_STYLE: Record<ReportStatus, { label: string; cls: string; bar: string }> = {
  open: {
    label: '待处理',
    cls: 'border-amber-500/40 bg-amber-500/12 text-amber-800 dark:border-amber-400/35 dark:bg-amber-500/15 dark:text-amber-300',
    bar: 'bg-[#FFB020]',
  },
  resolved: {
    label: '已解决',
    cls: 'border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:border-emerald-400/35 dark:bg-emerald-500/15 dark:text-emerald-300',
    bar: 'bg-emerald-500',
  },
  dismissed: {
    label: '已忽略',
    cls: 'border-border bg-secondary text-muted-foreground',
    bar: 'bg-border',
  },
};

export function BrokenReportsPanel({ reports, onRefresh }: BrokenReportsPanelProps) {
  const [filter, setFilter] = useState<'all' | ReportStatus>('open');
  const [query, setQuery] = useState('');
  const [notes, setNotes] = useState<Record<number, string>>({});

  const openCount = reports.filter((r) => r.status === 'open').length;

  const visible = useMemo(() => {
    const byStatus = filter === 'all' ? reports : reports.filter((r) => r.status === filter);
    const q = query.trim().toLowerCase();
    if (!q) return byStatus;
    return byStatus.filter(
      (r) =>
        `#${r.id}`.includes(q) ||
        r.gameTitle.toLowerCase().includes(q) ||
        r.gameSlug.toLowerCase().includes(q) ||
        r.reason.toLowerCase().includes(q) ||
        r.detail.toLowerCase().includes(q),
    );
  }, [reports, filter, query]);

  async function handleResolve(report: GameReport, nextStatus: ReportStatus) {
    try {
      await api.updateReport(report.id, {
        status: nextStatus,
        adminNote: notes[report.id] ?? report.adminNote ?? '',
      });
      toast.success(
        nextStatus === 'resolved'
          ? `工单 #${report.id} 已标记解决`
          : `工单 #${report.id} 已忽略`,
      );
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '更新工单失败');
    }
  }

  async function handleArchiveGame(report: GameReport) {
    try {
      await api.updateGameStatus(report.gameId, 'archived');
      await api.updateReport(report.id, {
        status: 'resolved',
        adminNote: notes[report.id] || '已临时下架等待修复',
      });
      toast.success(`已下架《${report.gameTitle}》并关闭工单`);
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '操作失败');
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-3.5 sm:p-4">
        <AnimatedTabs
          layoutId="reports-status-tabs"
          size="sm"
          value={filter}
          onChange={setFilter}
          tabs={[
            { value: 'open', label: '待处理', count: openCount },
            { value: 'resolved', label: '已解决' },
            { value: 'dismissed', label: '已忽略' },
            { value: 'all', label: '全部工单', count: reports.length },
          ]}
        />

        <div className="relative w-full sm:w-72">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索游戏名称、原因或 #ID..."
            className="h-9 w-full rounded-xl border border-border bg-background pr-3 pl-8 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
          />
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card py-16 text-center">
          <Flag className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
          <p className="mt-3 text-sm font-semibold text-foreground">当前没有匹配的异常反馈工单</p>
          <p className="mt-1 text-xs text-muted-foreground">
            玩家在游戏剧场点击「报错反馈」后，工单会自动流转到这里。
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {visible.map((rep) => {
            const st = STATUS_STYLE[rep.status];
            return (
              <div
                key={rep.id}
                className="relative flex flex-col justify-between overflow-hidden rounded-2xl border border-border bg-card p-5 shadow-xs"
              >
                <span aria-hidden="true" className={`absolute inset-x-0 top-0 h-[2px] ${st.bar}`} />

                <div>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[11px] font-bold text-muted-foreground">
                        #{rep.id}
                      </span>
                      <span className={`rounded-md border px-2 py-0.5 text-xs font-semibold ${st.cls}`}>
                        {st.label}
                      </span>
                      <Link
                        href={`/games/${rep.gameSlug}`}
                        target="_blank"
                        className="inline-flex items-center gap-1 font-display text-base font-extrabold text-foreground hover:text-primary"
                      >
                        <span>{rep.gameTitle}</span>
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>

                  <p className="mt-2.5 text-sm font-semibold text-foreground">{rep.reason}</p>
                  {rep.detail && (
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{rep.detail}</p>
                  )}
                  <p className="mt-2.5 truncate font-mono text-[11px] text-muted-foreground">
                    提交时间：{new Date(rep.createdAt).toLocaleString('zh-CN')} · UA：{rep.reporterUa.slice(0, 72)}
                  </p>
                </div>

                <div className="mt-4 space-y-3 border-t border-border/70 pt-3">
                  {rep.status === 'open' ? (
                    <>
                      <input
                        type="text"
                        value={notes[rep.id] ?? ''}
                        onChange={(e) => setNotes((prev) => ({ ...prev, [rep.id]: e.target.value }))}
                        placeholder="填写处理备注（选填，例如：已替换新 ZIP 包）"
                        className="h-9 w-full rounded-xl border border-border bg-background px-3 text-xs text-foreground focus:border-primary focus:outline-none"
                      />
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => handleArchiveGame(rep)}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-amber-500/45 bg-amber-500/10 px-2.5 text-xs font-semibold text-amber-800 hover:bg-amber-500/20 dark:text-amber-300"
                        >
                          <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>下架并关闭</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleResolve(rep, 'resolved')}
                          className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#0E8A50] px-3 text-xs font-semibold text-white hover:opacity-90"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>标记已解决</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleResolve(rep, 'dismissed')}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-background px-2.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
                        >
                          <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>忽略</span>
                        </button>
                      </div>
                    </>
                  ) : (
                    rep.adminNote && (
                      <div className="rounded-xl border border-border/70 bg-background/80 px-3 py-2 text-xs text-muted-foreground">
                        管理员备注：{rep.adminNote}
                      </div>
                    )
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
