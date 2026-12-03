'use client';

import { Clock, User } from 'lucide-react';
import type { AuditLog } from '@/lib/types';

export function AuditLogList({ logs }: { logs: AuditLog[] }) {
  if (logs.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-card p-10 text-center text-sm text-muted-foreground">
        暂无后台操作记录
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="divide-y divide-border/70">
        {logs.map((log) => (
          <div
            key={log.id}
            className="flex flex-col justify-between gap-2 px-5 py-3.5 sm:flex-row sm:items-center"
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-semibold text-foreground">
                  {log.action}
                </span>
                <span className="font-semibold text-foreground">{log.targetName}</span>
              </div>
              {log.detail && <p className="mt-1 text-xs text-muted-foreground">{log.detail}</p>}
            </div>
            <div className="flex shrink-0 items-center gap-4 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <User className="h-3.5 w-3.5" aria-hidden="true" />
                {log.actor}
              </span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {new Date(log.createdAt).toLocaleString('zh-CN')}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
