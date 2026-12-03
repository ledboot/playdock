'use client';

import { useState, type ChangeEvent } from 'react';
import { FileJson, Upload, CheckCircle2, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import type { BatchImportResult, GameInput } from '@/lib/types';
import { api } from '@/lib/api';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { LoadingButton } from '@/components/spectrumui/loading-button';

const SAMPLE_JSON = JSON.stringify(
  [
    {
      title: '星轨弹球·极限版',
      tagline: '高难度无尽关卡弹球，适合快速导入演示',
      description: '通过批量 JSON 导入上架的示例游戏条目，自动生成矢量封面。',
      categorySlug: 'arcade-action',
      tags: ['街机', '批量导入'],
      sourceType: 'hosted',
      playUrl: '/hosted-games/neon-breaker/index.html',
      inputModes: ['mouse', 'keyboard', 'touch'],
      mobileFriendly: true,
      orientation: 'landscape',
      status: 'draft',
    },
    {
      title: '深空数独 2048·挑战服',
      tagline: '支持手机触屏滑动的益智数字合体',
      description: '自动匹配策略益智分类与默认封面。',
      categorySlug: 'puzzle-strategy',
      tags: ['益智', '2048'],
      sourceType: 'hosted',
      playUrl: '/hosted-games/pulse-2048/index.html',
      inputModes: ['keyboard', 'touch'],
      mobileFriendly: true,
      orientation: 'any',
      status: 'published',
    },
  ],
  null,
  2,
);

interface BatchImportModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImported: () => void;
}

export function BatchImportModal({ open, onOpenChange, onImported }: BatchImportModalProps) {
  const [rawText, setRawText] = useState('');
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<BatchImportResult | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);

  function handleFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    file.text().then((txt) => {
      setRawText(txt);
      setParseError(null);
      setResult(null);
    });
  }

  async function handleImport() {
    setParseError(null);
    setResult(null);

    let items: GameInput[];
    try {
      const parsed = JSON.parse(rawText);
      items = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.items) ? parsed.items : [];
      if (items.length === 0) {
        setParseError('JSON 中没有可导入的游戏数组（请提供数组或 { "items": [...] }）');
        return;
      }
    } catch {
      setParseError('JSON 语法解析失败，请检查引号和逗号格式');
      return;
    }

    setImporting(true);
    try {
      const res = await api.batchImportGames(items);
      setResult(res);
      if (res.imported > 0) {
        toast.success(`批量导入完成：成功 ${res.imported} 款${res.failed > 0 ? `，失败 ${res.failed} 款` : ''}`);
        onImported();
      } else {
        toast.error('未能导入任何游戏，请查看下方错误详情');
      }
    } catch (err) {
      setParseError(err instanceof Error ? err.message : '批量导入失败');
    } finally {
      setImporting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileJson className="h-5 w-5 text-primary" aria-hidden="true" />
            <span>JSON 批量导入游戏（单次最多 100 款）</span>
          </DialogTitle>
          <DialogDescription>
            上传 .json 文件或粘贴游戏数组；未填写 coverUrl 时系统会自动生成匹配分类色调的矢量封面。
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-background px-3 text-xs font-semibold hover:border-primary">
              <Upload className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>选择本地 JSON 文件</span>
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleFileUpload}
                className="sr-only"
              />
            </label>
            <button
              type="button"
              onClick={() => {
                setRawText(SAMPLE_JSON);
                setParseError(null);
                setResult(null);
              }}
              className="text-xs font-semibold text-primary hover:underline"
            >
              填入 2 款示例模板
            </button>
          </div>

          <textarea
            rows={10}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder='粘贴 JSON 数组，例如：[{"title":"游戏名","playUrl":"https://...","status":"published"}]'
            className="w-full rounded-xl border border-border bg-background p-3 font-mono text-xs leading-relaxed text-foreground focus:border-primary focus:outline-none"
          />

          {parseError && (
            <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{parseError}</span>
            </div>
          )}

          {result && (
            <div className="space-y-2 rounded-xl border border-border bg-background p-3 text-xs">
              <div className="flex items-center gap-2 font-semibold text-foreground">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                <span>
                  成功导入 {result.imported} 款，失败 {result.failed} 款
                </span>
              </div>
              {result.errors.length > 0 && (
                <ul className="space-y-1 pl-6 text-destructive">
                  {result.errors.map((er) => (
                    <li key={er.index}>
                      第 {er.index + 1} 条（{er.title || '无标题'}）：{er.error}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="h-10 rounded-lg border border-border bg-card px-4 text-sm font-semibold hover:bg-muted"
            >
              关闭
            </button>
            <LoadingButton
              type="button"
              loading={importing}
              disabled={!rawText.trim()}
              onClick={handleImport}
            >
              开始批量导入
            </LoadingButton>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
