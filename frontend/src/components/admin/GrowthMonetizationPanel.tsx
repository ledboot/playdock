'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Globe,
  Loader2,
  Megaphone,
  RefreshCw,
  Save,
  SearchCheck,
  Send,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import type { AdminStats, SiteSettings } from '@/lib/types';
import { api } from '@/lib/api';
import { useI18n } from '@/components/i18n/LanguageProvider';
import { LoadingButton } from '@/components/spectrumui/loading-button';
import { AnimatedSwitch } from '@/components/spectrumui/animated-switch';

const EMPTY_SETTINGS: SiteSettings = {
  gscVerificationCode: '',
  gscHtmlFileName: '',
  gscHtmlFileContent: '',
  bingVerificationCode: '',
  indexNowKey: '',
  gtmContainerId: '',
  adsenseClientId: '',
  adsenseEnabled: false,
  adsenseAutoAds: true,
  adsenseSlotHomeTop: '',
  adsenseSlotCategoryTop: '',
  adsenseSlotGameBottom: '',
  adsenseSlotGameSidebar: '',
  adsTxtCustomLines: '',
  contactEmail: 'support@playdock.top',
};

export function GrowthMonetizationPanel({ stats }: { stats: AdminStats | null }) {
  const { locale } = useI18n();
  const isZh = locale === 'zh';

  const [settings, setSettings] = useState<SiteSettings>(EMPTY_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [pinging, setPinging] = useState(false);

  async function loadSettings() {
    setLoading(true);
    try {
      const res = await api.getAdminSiteSettings();
      setSettings(res);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '加载 SEO 与变现配置失败');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadSettings();
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await api.updateAdminSiteSettings(settings);
      setSettings(updated);
      toast.success(
        isZh
          ? 'SEO / GSC / AdSense 配置已保存，全站即时生效（无需重启容器）'
          : 'SEO, Search Console & AdSense settings saved and applied live.',
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '保存配置失败');
    } finally {
      setSaving(false);
    }
  }

  async function handlePingIndexNow() {
    setPinging(true);
    try {
      const res = await api.pingIndexNow();
      toast.success(res.message);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'IndexNow 推送失败');
    } finally {
      setPinging(false);
    }
  }

  const adsTxtPreview = useMemo(() => {
    const lines: string[] = [];
    const client = settings.adsenseClientId.trim().toLowerCase();
    const pub = client.startsWith('ca-pub-') ? client.slice(3) : client.startsWith('pub-') ? client : '';
    if (pub) {
      lines.push(`google.com, ${pub}, DIRECT, f08c47fec0942fa0`);
    } else {
      lines.push('# PlayDock (playdock.top) ads.txt - Configure AdSense Publisher ID');
    }
    if (settings.adsTxtCustomLines.trim()) {
      for (const raw of settings.adsTxtCustomLines.split('\n')) {
        const line = raw.trim();
        if (line && !lines.some((existing) => existing.toLowerCase() === line.toLowerCase())) {
          lines.push(line);
        }
      }
    }
    return lines.join('\n');
  }, [settings.adsenseClientId, settings.adsTxtCustomLines]);

  const publishedGames = stats?.publishedGames ?? 0;
  const gscConfigured = Boolean(settings.gscVerificationCode.trim() || settings.gscHtmlFileName.trim());
  const adsenseReady = Boolean(settings.adsenseClientId.trim());

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-border bg-card py-16 text-sm text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-primary" />
        <span>{isZh ? '正在读取站点 SEO 与 AdSense 配置...' : 'Loading SEO & AdSense settings...'}</span>
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {/* 1. Readiness & Pre-Approval Audit */}
      <section className="relative overflow-hidden rounded-2xl border border-border bg-card p-5 shadow-xs">
        <span
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-emerald-500 via-[#14C8B0] to-[#FF6B1A]"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display flex items-center gap-2 text-base font-extrabold text-foreground">
              <ShieldCheck className="h-4 w-4 text-primary" />
              <span>
                {isZh
                  ? 'Google Search Console · GEO · AdSense 审核就绪度体检'
                  : 'Search Console, GEO & AdSense Readiness Audit'}
              </span>
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {isZh
                ? '所有参数均持久化至 PostgreSQL，保存后无需重建镜像即可在前台 <head>、/ads.txt 与验证文件实时生效。'
                : 'Settings persist in PostgreSQL and go live immediately across <head>, /ads.txt, /llms.txt, and verification routes.'}
            </p>
          </div>
          <button
            type="button"
            onClick={loadSettings}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-background px-3 text-xs font-semibold text-foreground hover:border-primary"
          >
            <RefreshCw className="h-3.5 w-3.5 text-primary" />
            <span>{isZh ? '刷新状态' : 'Refresh'}</span>
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
          <div className="relative overflow-hidden rounded-xl border border-border bg-background/80 p-4 text-xs">
            <span aria-hidden="true" className="absolute inset-x-0 top-0 h-[2px] bg-emerald-500" />
            <div className="flex items-center justify-between">
              <span className="font-semibold text-foreground">Sitemap &amp; Robots</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            </div>
            <p className="mt-1.5 text-muted-foreground">
              {isZh ? '已包含分类频道与双语 hreflang' : 'Includes category hubs & hreflang'}
            </p>
            <div className="mt-3 flex gap-3 font-mono text-[11px]">
              <a
                href="/robots.txt"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-primary hover:underline"
              >
                robots.txt <ExternalLink className="h-3 w-3" />
              </a>
              <a
                href="/sitemap.xml"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-primary hover:underline"
              >
                sitemap.xml <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>

          <div className="relative overflow-hidden rounded-xl border border-border bg-background/80 p-4 text-xs">
            <span aria-hidden="true" className="absolute inset-x-0 top-0 h-[2px] bg-[#14C8B0]" />
            <div className="flex items-center justify-between">
              <span className="font-semibold text-foreground">GEO AI 索引 (LLMs.txt)</span>
              <Sparkles className="h-4 w-4 text-[#14C8B0]" />
            </div>
            <p className="mt-1.5 text-muted-foreground">
              {isZh ? '允许 GPTBot / Perplexity / Claude 引用' : 'Open to ChatGPT, Perplexity & Claude'}
            </p>
            <div className="mt-3 flex gap-3 font-mono text-[11px]">
              <a
                href="/llms.txt"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-primary hover:underline"
              >
                llms.txt <ExternalLink className="h-3 w-3" />
              </a>
              <a
                href="/llms-full.txt"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-primary hover:underline"
              >
                llms-full.txt <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>

          <div className="relative overflow-hidden rounded-xl border border-border bg-background/80 p-4 text-xs">
            <span
              aria-hidden="true"
              className={`absolute inset-x-0 top-0 h-[2px] ${
                gscConfigured && adsenseReady ? 'bg-emerald-500' : 'bg-[#FFB020]'
              }`}
            />
            <div className="flex items-center justify-between">
              <span className="font-semibold text-foreground">GSC &amp; ads.txt</span>
              <span
                className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                  gscConfigured && adsenseReady
                    ? 'bg-emerald-500/15 text-emerald-500'
                    : 'bg-amber-500/15 text-amber-500'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    gscConfigured && adsenseReady ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                />
                {gscConfigured && adsenseReady
                  ? isZh
                    ? '已就绪'
                    : 'Ready'
                  : isZh
                    ? '待填入 Token'
                    : 'Pending'}
              </span>
            </div>
            <p className="mt-1.5 truncate text-muted-foreground">
              {adsenseReady
                ? settings.adsenseClientId
                : isZh
                  ? '等待填写 ca-pub-...'
                  : 'Add ca-pub-... below'}
            </p>
            <div className="mt-3 flex gap-3 font-mono text-[11px]">
              <a
                href="/ads.txt"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-primary hover:underline"
              >
                ads.txt <ExternalLink className="h-3 w-3" />
              </a>
              {settings.indexNowKey && (
                <a
                  href={`/${settings.indexNowKey}.txt`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-primary hover:underline"
                >
                  IndexNow Key <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          </div>

          <div className="relative overflow-hidden rounded-xl border border-border bg-background/80 p-4 text-xs">
            <span
              aria-hidden="true"
              className={`absolute inset-x-0 top-0 h-[2px] ${
                publishedGames >= 50 ? 'bg-emerald-500' : 'bg-[#FF6B1A]'
              }`}
            />
            <div className="flex items-center justify-between">
              <span className="font-semibold text-foreground">
                {isZh ? 'AdSense 内容深度' : 'Catalog & Legal Depth'}
              </span>
              <span
                className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                  publishedGames >= 50
                    ? 'bg-emerald-500/15 text-emerald-500'
                    : 'bg-amber-500/15 text-amber-500'
                }`}
              >
                {publishedGames} / 50
              </span>
            </div>
            <p className="mt-1.5 text-muted-foreground">
              {isZh
                ? '送审 AdSense 前建议用 GD 片源库同步至 50–80 款游戏'
                : 'Target 50+ published games before AdSense submission'}
            </p>
            <div className="mt-3 flex flex-wrap gap-2 font-mono text-[11px]">
              <a href="/about" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                /about
              </a>
              <a href="/privacy" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                /privacy
              </a>
              <a href="/terms" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                /terms
              </a>
              <a href="/contact" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                /contact
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Widescreen 12-Column Split Configuration Grid */}
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
        {/* 2. Left Column: Search Console, Bing, IndexNow & DMCA Contact */}
        <section className="rounded-2xl border border-border bg-card p-5 shadow-xs xl:col-span-5">
          <div className="border-b border-border pb-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-display flex items-center gap-2 text-base font-extrabold text-foreground">
                  <SearchCheck className="h-4 w-4 text-primary" />
                  <span>
                    {isZh
                      ? 'Search Console / Bing / IndexNow'
                      : 'Google Search Console, Bing & IndexNow'}
                  </span>
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  {isZh
                    ? '支持直接粘贴 Google 提供的完整 <meta name="google-site-verification" ...> 标签或纯验证码字符串。'
                    : 'Paste either the bare verification token or the full <meta name="google-site-verification"> tag.'}
                </p>
              </div>
              <LoadingButton
                type="button"
                variant="outline"
                size="sm"
                loading={pinging}
                onClick={handlePingIndexNow}
                className="h-9 gap-1.5 rounded-xl bg-background text-xs font-semibold hover:border-[#14C8B0]"
              >
                <Send className="h-3.5 w-3.5 text-[#14C8B0]" />
                <span>{isZh ? '推送全站 URL 至 IndexNow' : 'Push All via IndexNow'}</span>
              </LoadingButton>
            </div>
          </div>

          <div className="mt-4 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-foreground">
                {isZh ? 'Google Search Console HTML 标记 (Meta Token)' : 'Google Site Verification Token / Meta Tag'}
              </label>
              <input
                type="text"
                value={settings.gscVerificationCode}
                onChange={(e) => setSettings((p) => ({ ...p, gscVerificationCode: e.target.value }))}
                placeholder='<meta name="google-site-verification" content="..." />'
                className="h-10 w-full rounded-xl border border-border bg-background px-3 font-mono text-xs text-foreground focus:border-primary focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-foreground">
                {isZh ? 'Bing Webmaster 验证码 (msvalidate.01)' : 'Bing Webmaster Verification (msvalidate.01)'}
              </label>
              <input
                type="text"
                value={settings.bingVerificationCode}
                onChange={(e) => setSettings((p) => ({ ...p, bingVerificationCode: e.target.value }))}
                placeholder="32-char hex or <meta name='msvalidate.01' ...>"
                className="h-10 w-full rounded-xl border border-border bg-background px-3 font-mono text-xs text-foreground focus:border-primary focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-foreground">
                {isZh ? '（可选）GSC HTML 验证文件名' : '(Optional) GSC HTML Verification Filename'}
              </label>
              <input
                type="text"
                value={settings.gscHtmlFileName}
                onChange={(e) => setSettings((p) => ({ ...p, gscHtmlFileName: e.target.value }))}
                placeholder="google1234abcd5678ef.html"
                className="h-10 w-full rounded-xl border border-border bg-background px-3 font-mono text-xs text-foreground focus:border-primary focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-foreground">
                {isZh ? 'IndexNow Key（用于 Bing & ChatGPT Search）' : 'IndexNow Key (Bing & ChatGPT Search)'}
              </label>
              <input
                type="text"
                value={settings.indexNowKey}
                onChange={(e) => setSettings((p) => ({ ...p, indexNowKey: e.target.value }))}
                placeholder="32-character lowercase hex"
                className="h-10 w-full rounded-xl border border-border bg-background px-3 font-mono text-xs text-foreground focus:border-primary focus:outline-none"
              />
            </div>

            <div className="border-t border-border/70 pt-4">
              <label className="mb-1.5 block text-xs font-semibold text-foreground">
                {isZh ? '公开联系 / DMCA 邮箱' : 'Public Contact / DMCA Email'}
              </label>
              <input
                type="email"
                value={settings.contactEmail}
                onChange={(e) => setSettings((p) => ({ ...p, contactEmail: e.target.value }))}
                placeholder="support@playdock.top"
                className="h-10 w-full rounded-xl border border-border bg-background px-3 font-mono text-xs text-foreground focus:border-primary focus:outline-none"
              />
            </div>
          </div>
        </section>

        {/* 3. Right Column: Google AdSense, ads.txt & GTM */}
        <section className="rounded-2xl border border-border bg-card p-5 shadow-xs xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div>
              <h2 className="font-display flex items-center gap-2 text-base font-extrabold text-foreground">
                <Megaphone className="h-4 w-4 text-primary" />
                <span>
                  {isZh
                    ? 'Google AdSense、ads.txt 与 Google Tag Manager 接入'
                    : 'Google AdSense, ads.txt & Google Tag Manager'}
                </span>
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                {isZh
                  ? '管理后台永不加载广告或跟踪脚本；游戏剧场全屏模式下自动隐藏广告位以防误触违规。GA4 请直接在 GTM 容器内配置。'
                  : 'AdSense and GTM never load in the admin console; configure GA4 directly inside your GTM container.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-foreground">
                <AnimatedSwitch
                  size="sm"
                  checked={settings.adsenseEnabled}
                  onCheckedChange={(checked) => setSettings((p) => ({ ...p, adsenseEnabled: checked }))}
                  label="Enable AdSense"
                />
                <span>{isZh ? '启用 AdSense' : 'Enable AdSense'}</span>
              </div>

              <div className="inline-flex items-center gap-2 text-xs font-semibold text-foreground">
                <AnimatedSwitch
                  size="sm"
                  checked={settings.adsenseAutoAds}
                  onCheckedChange={(checked) => setSettings((p) => ({ ...p, adsenseAutoAds: checked }))}
                  label="Auto Ads"
                />
                <span>{isZh ? '自动广告 (Auto Ads)' : 'Auto Ads'}</span>
              </div>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-foreground">
                {isZh ? 'AdSense 发布商 ID (Publisher ID)' : 'AdSense Publisher ID'}
              </label>
              <input
                type="text"
                value={settings.adsenseClientId}
                onChange={(e) => setSettings((p) => ({ ...p, adsenseClientId: e.target.value }))}
                placeholder="ca-pub-1234567890123456"
                className="h-10 w-full rounded-xl border border-border bg-background px-3 font-mono text-xs text-foreground focus:border-primary focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-foreground">
                {isZh ? 'Google Tag Manager 容器 ID' : 'Google Tag Manager Container ID'}
              </label>
              <input
                type="text"
                value={settings.gtmContainerId}
                onChange={(e) => setSettings((p) => ({ ...p, gtmContainerId: e.target.value }))}
                placeholder="GTM-XXXXXXX"
                className="h-10 w-full rounded-xl border border-border bg-background px-3 font-mono text-xs text-foreground focus:border-primary focus:outline-none"
              />
              <p className="mt-1 text-[11px] text-muted-foreground">
                {isZh
                  ? '支持填写 GTM-XXXXXXX 或粘贴完整 GTM <script> 代码；GA4 请在 GTM 内关联。'
                  : 'Enter GTM-XXXXXXX or paste the full GTM <script> snippet; manage GA4 inside GTM.'}
              </p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                {isZh ? '首页横幅 Slot ID（选填）' : 'Home Banner Slot ID'}
              </label>
              <input
                type="text"
                value={settings.adsenseSlotHomeTop}
                onChange={(e) => setSettings((p) => ({ ...p, adsenseSlotHomeTop: e.target.value }))}
                placeholder="1234567890"
                className="h-9 w-full rounded-xl border border-border bg-background px-3 font-mono text-xs text-foreground focus:border-primary focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                {isZh ? '分类频道 Slot ID（选填）' : 'Category Hub Slot ID'}
              </label>
              <input
                type="text"
                value={settings.adsenseSlotCategoryTop}
                onChange={(e) => setSettings((p) => ({ ...p, adsenseSlotCategoryTop: e.target.value }))}
                placeholder="1234567890"
                className="h-9 w-full rounded-xl border border-border bg-background px-3 font-mono text-xs text-foreground focus:border-primary focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                {isZh ? '游戏详情底部 Slot ID（选填）' : 'Game Bottom Slot ID'}
              </label>
              <input
                type="text"
                value={settings.adsenseSlotGameBottom}
                onChange={(e) => setSettings((p) => ({ ...p, adsenseSlotGameBottom: e.target.value }))}
                placeholder="1234567890"
                className="h-9 w-full rounded-xl border border-border bg-background px-3 font-mono text-xs text-foreground focus:border-primary focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                {isZh ? '游戏右侧栏矩形 Slot ID（选填）' : 'Game Sidebar 300x250 Slot'}
              </label>
              <input
                type="text"
                value={settings.adsenseSlotGameSidebar}
                onChange={(e) => setSettings((p) => ({ ...p, adsenseSlotGameSidebar: e.target.value }))}
                placeholder="1234567890"
                className="h-9 w-full rounded-xl border border-border bg-background px-3 font-mono text-xs text-foreground focus:border-primary focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-foreground">
                {isZh ? '附加 ads.txt 记录（例如 GameDistribution 合作行）' : 'Extra ads.txt Lines (e.g. GameDistribution)'}
              </label>
              <textarea
                rows={4}
                value={settings.adsTxtCustomLines}
                onChange={(e) => setSettings((p) => ({ ...p, adsTxtCustomLines: e.target.value }))}
                placeholder="# Paste GameDistribution or partner ads.txt lines here"
                className="w-full rounded-xl border border-border bg-background p-3 font-mono text-xs text-foreground focus:border-primary focus:outline-none"
              />
            </div>
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <Globe className="h-3.5 w-3.5 text-[#14C8B0]" />
                  <span>{isZh ? '实时 /ads.txt 输出预览' : 'Live /ads.txt Preview'}</span>
                </span>
                <a
                  href="/ads.txt"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline"
                >
                  <span>{isZh ? '打开线上文件' : 'Open live'}</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
              <pre className="h-[106px] overflow-auto rounded-xl border border-border bg-background/85 p-3 font-mono text-[11px] leading-relaxed text-muted-foreground">
                {adsTxtPreview}
              </pre>
            </div>
          </div>
        </section>
      </div>

      {/* Bottom Sticky Tactical Save Strip */}
      <div className="sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/90 bg-card/95 px-5 py-3.5 shadow-xl backdrop-blur-md">
        <div className="flex items-center gap-2 font-mono text-xs text-muted-foreground">
          <span className="h-2 w-2 rounded-full bg-[#14C8B0] shadow-[0_0_6px_#14C8B0]" />
          <span>
            {isZh
              ? 'PostgreSQL 实时配置 · 保存后无需重启容器'
              : 'Live PostgreSQL config · Zero restart required'}
          </span>
        </div>

        <LoadingButton
          type="submit"
          loading={saving}
          className="h-10 gap-2 rounded-xl border border-primary/80 border-b-2 border-b-[#B83E00] px-6 font-extrabold"
        >
          <Save className="h-4 w-4" />
          <span>{isZh ? '保存 SEO · GEO · AdSense 配置' : 'Save SEO, GEO & AdSense Settings'}</span>
        </LoadingButton>
      </div>
    </form>
  );
}
