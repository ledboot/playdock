'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  Check,
  Copy,
  KeyRound,
  Loader2,
  RefreshCw,
  Save,
  ShieldCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { useI18n } from '@/components/i18n/LanguageProvider';
import { LoadingButton } from '@/components/spectrumui/loading-button';

function generateRandomHex(bytesLen: number): string {
  const buf = new Uint8Array(bytesLen);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(buf);
  } else {
    for (let i = 0; i < buf.length; i++) {
      buf[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(buf, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function SecuritySettingsPanel({ currentSlug }: { currentSlug: string }) {
  const router = useRouter();
  const { locale } = useI18n();
  const isZh = locale === 'zh';

  const [savedPath, setSavedPath] = useState(currentSlug);
  const [draftPath, setDraftPath] = useState(currentSlug);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getAdminSecuritySettings()
      .then((res) => {
        if (!active) return;
        setSavedPath(res.adminPath);
        setDraftPath(res.adminPath);
        setUpdatedAt(res.updatedAt || null);
      })
      .catch((err) => {
        if (!active) return;
        toast.error(err instanceof Error ? err.message : '读取后台安全配置失败');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://playdock.top';
  const activeUrl = `${origin}/${savedPath}`;
  const cleanDraft = draftPath.trim().replace(/^\/+|\/+$/g, '');
  const previewUrl = `${origin}/${cleanDraft || '...'}`;

  async function handleCopyUrl(targetUrl: string) {
    try {
      await navigator.clipboard.writeText(targetUrl);
      setCopied(true);
      toast.success(isZh ? '后台访问链接已复制到剪贴板' : 'Admin entry URL copied');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error(isZh ? '复制失败，请手动选中复制' : 'Clipboard access blocked');
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!cleanDraft) {
      toast.error(isZh ? '请输入有效的安全入口后缀' : 'Enter a valid admin path slug');
      return;
    }
    if (cleanDraft === savedPath) {
      toast.info(isZh ? '当前入口路径未变化' : 'Admin entry path is unchanged');
      return;
    }

    setSaving(true);
    try {
      const updated = await api.updateAdminSecuritySettings(cleanDraft);
      setSavedPath(updated.adminPath);
      setDraftPath(updated.adminPath);
      setUpdatedAt(updated.updatedAt || null);
      const nextUrl = `${origin}/${updated.adminPath}`;
      try {
        await navigator.clipboard.writeText(nextUrl);
      } catch {
        // Ignore clipboard errors in non-interactive contexts
      }
      toast.success(
        isZh
          ? `后台安全入口已变更为 /${updated.adminPath}（新地址已复制，正在跳转...）`
          : `Admin path updated to /${updated.adminPath}. Redirecting...`,
      );
      router.replace(`/${encodeURIComponent(updated.adminPath)}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '保存后台安全路径失败');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-border bg-card py-16 text-sm text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-primary" />
        <span>{isZh ? '正在读取后台安全入口配置...' : 'Loading security configuration...'}</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Current Active Entry */}
      <section className="rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <h2 className="font-display flex items-center gap-2 text-base font-bold text-foreground">
              <ShieldCheck className="h-4 w-4 text-[#14C8B0]" />
              <span>
                {isZh ? '当前管理后台隐蔽入口地址' : 'Active Secret Admin Entry URL'}
              </span>
            </h2>
            <p className="text-xs text-muted-foreground">
              {isZh
                ? '常规 /admin、/login、/wp-admin 等常见管理路径均直接返回 404，防止自动化扫描器探测与撞库攻击。'
                : 'Predictable paths such as /admin, /login, and /wp-admin strictly return 404 Not Found with zero fingerprinting.'}
            </p>
          </div>
          {updatedAt && (
            <span className="rounded-lg border border-border bg-background px-2.5 py-1 font-mono text-[11px] text-muted-foreground">
              {isZh ? '最近更新' : 'Updated'}: {new Date(updatedAt).toLocaleString()}
            </span>
          )}
        </div>

        <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="flex-1 truncate rounded-xl border border-border bg-background px-3.5 py-2.5 font-mono text-xs font-bold text-[#14C8B0] sm:text-sm">
            {activeUrl}
          </div>
          <button
            type="button"
            onClick={() => handleCopyUrl(activeUrl)}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-4 text-xs font-bold text-foreground transition-colors hover:border-primary hover:text-primary"
          >
            {copied ? (
              <Check className="h-4 w-4 text-emerald-500" />
            ) : (
              <Copy className="h-4 w-4 text-primary" />
            )}
            <span>{isZh ? (copied ? '已复制' : '复制后台链接') : copied ? 'Copied' : 'Copy URL'}</span>
          </button>
        </div>
      </section>

      {/* Modify Entry Slug */}
      <form onSubmit={handleSave} className="rounded-2xl border border-border bg-card p-5 space-y-5">
        <div className="border-b border-border pb-4">
          <h2 className="font-display flex items-center gap-2 text-base font-bold text-foreground">
            <KeyRound className="h-4 w-4 text-primary" />
            <span>{isZh ? '修改或轮换后台路径' : 'Rotate or Customize Admin Entry Path'}</span>
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {isZh
              ? '支持 6–64 位字母、数字、短横线 (-) 或下划线 (_)，不可使用系统保留路径或常见管理词。'
              : 'Must be 6–64 characters using letters, numbers, hyphens (-), or underscores (_). Reserved routes are rejected.'}
          </p>
        </div>

        <div className="space-y-3">
          <label className="block text-xs font-semibold text-foreground" htmlFor="admin-path-input">
            {isZh ? '新入口路径后缀（不含前导斜杠）' : 'New Entry Path Slug'}
          </label>
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <div className="flex flex-1 items-center rounded-xl border border-border bg-background focus-within:border-primary">
              <span className="border-r border-border px-3 font-mono text-xs text-muted-foreground">
                /
              </span>
              <input
                id="admin-path-input"
                type="text"
                value={draftPath}
                onChange={(e) => setDraftPath(e.target.value.replace(/^\/+/, ''))}
                placeholder="2891a0ca"
                className="h-10 w-full bg-transparent px-3 font-mono text-sm text-foreground focus:outline-none"
              />
            </div>

            <div className="flex shrink-0 gap-2">
              <button
                type="button"
                onClick={() => setDraftPath(generateRandomHex(4))}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border bg-background px-3 text-xs font-semibold text-foreground hover:border-primary"
              >
                <RefreshCw className="h-3.5 w-3.5 text-primary" />
                <span>{isZh ? '随机 8 位' : '8-char Random'}</span>
              </button>
              <button
                type="button"
                onClick={() => setDraftPath(generateRandomHex(8))}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border bg-background px-3 text-xs font-semibold text-foreground hover:border-primary"
              >
                <RefreshCw className="h-3.5 w-3.5 text-[#14C8B0]" />
                <span>{isZh ? '随机 16 位' : '16-char Strong'}</span>
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-border/80 bg-background/70 px-3.5 py-2.5 font-mono text-xs text-muted-foreground">
            {isZh ? '生效后访问地址预览：' : 'Preview URL: '}
            <span className="font-bold text-foreground">{previewUrl}</span>
          </div>
        </div>

        <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-700 dark:text-amber-300">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p className="leading-relaxed">
            {isZh
              ? '重要提示：保存后旧路径将立即失效并返回 404，浏览器会自动跳转到新路径（已尝试自动复制新地址到剪贴板，请务必保存书签）。'
              : 'Warning: Once saved, the previous entry path immediately returns 404 Not Found. Your browser will redirect to the new path automatically—remember to update your bookmark.'}
          </p>
        </div>

        <div className="flex justify-end">
          <LoadingButton type="submit" loading={saving} className="gap-2 px-6">
            <Save className="h-4 w-4" />
            <span>{isZh ? '保存并切换到新入口' : 'Save & Switch Entry Path'}</span>
          </LoadingButton>
        </div>
      </form>
    </div>
  );
}
