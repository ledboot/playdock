'use client';

import { useMemo, useState } from 'react';
import { Clock, Search, User } from 'lucide-react';
import type { AuditLog } from '@/lib/types';

function pickActionBadgeClass(action: string): string {
  const lower = action.toLowerCase();
  if (lower.includes('删') || lower.includes('delete') || lower.includes('remove')) {
    return 'border-destructive/35 bg-destructive/12 text-destructive';
  }
  if (
    lower.includes('上架') ||
    lower.includes('发布') ||
    lower.includes('创建') ||
    lower.includes('新增') ||
    lower.includes('同步') ||
    lower.includes('导入')
  ) {
    return 'border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300';
  }
  if (lower.includes('安全') || lower.includes('配置') || lower.includes('初始化')) {
    return 'border-sky-500/35 bg-sky-500/12 text-sky-700 dark:text-sky-300';
  }
  return 'border-amber-500/35 bg-amber-500/12 text-amber-800 dark:text-amber-300';
}

export function AuditLogList({ logs }: { logs: AuditLog[] }) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter(
      (log) =>
        log.action.toLowerCase().includes(q) ||
        log.targetName.toLowerCase().includes(q) ||
        log.actor.toLowerCase().includes(q) ||
        log.detail.toLowerCase().includes(q),
    );
  }, [logs, query]);

  if (logs.length === 0) {
    return (
      <div className="rounded-2xl border border-border bg-card p-12 text-center text-sm text-muted-foreground">
        暂无后台操作记录
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-sidebar/60 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-muted-foreground">
          <span>AUDIT STREAM</span>
          <span className="rounded-md border border-border bg-card px-2 py-0.5 text-[11px] text-foreground tabular-nums">
            {filtered.length} / {logs.length}
          </span>
        </div>

        <div className="relative w-full sm:w-72">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索操作类型、目标名称或管理员..."
            className="h-9 w-full rounded-xl border border-border bg-background pr-3 pl-8 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="p-12 text-center text-sm text-muted-foreground">
          未匹配到符合条件的操作日志
        </div>
      ) : (
        <div className="divide-y divide-border/70">
          {filtered.map((log) => (
            <div
              key={log.id}
              className="flex flex-col justify-between gap-2.5 px-4 py-3.5 transition-colors hover:bg-background/60 sm:flex-row sm:items-center sm:px-5"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-md border px-2 py-0.5 text-xs font-semibold ${pickActionBadgeClass(
                      log.action,
                    )}`}
                  >
                    {log.action}
                  </span>
                  <span className="font-display font-bold text-foreground">{log.targetName}</span>
                </div>
                {log.detail && (
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{log.detail}</p>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-3 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2 py-1 font-mono text-[11px] font-semibold text-foreground">
                  <User className="h-3 w-3 text-primary" aria-hidden="true" />
                  {log.actor}
                </span>
                <span className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  {new Date(log.createdAt).toLocaleString('zh-CN')}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
