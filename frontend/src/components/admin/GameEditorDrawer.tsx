'use client';

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  CheckCircle2,
  Eye,
  FileArchive,
  Gamepad2,
  Globe,
  ImagePlus,
  Keyboard,
  Loader2,
  Mouse,
  Shield,
  Smartphone,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import type {
  Category,
  Game,
  GameInput,
  GameOrientation,
  GameSourceType,
  GameStatus,
  InputMode,
} from '@/lib/types';
import { api } from '@/lib/api';
import { AnimatedSwitch } from '@/components/spectrumui/animated-switch';
import { LoadingButton } from '@/components/spectrumui/loading-button';

interface GameEditorDrawerProps {
  open: boolean;
  editingGame: Game | null;
  categories: Category[];
  sandboxOrigin?: string;
  onClose: () => void;
  onSaved: (game: Game, isNew: boolean) => void;
}

const INPUT_OPTIONS: Array<{ value: InputMode; label: string; icon: typeof Keyboard }> = [
  { value: 'keyboard', label: '键盘', icon: Keyboard },
  { value: 'mouse', label: '鼠标', icon: Mouse },
  { value: 'touch', label: '手机触屏', icon: Smartphone },
  { value: 'gamepad', label: '游戏手柄', icon: Gamepad2 },
];

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
}

export function GameEditorDrawer({
  open,
  editingGame,
  categories,
  sandboxOrigin,
  onClose,
  onSaved,
}: GameEditorDrawerProps) {
  const titleInputRef = useRef<HTMLInputElement>(null);
  const bundleInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [slug, setSlug] = useState('');
  const [tagline, setTagline] = useState('');
  const [taglineEn, setTaglineEn] = useState('');
  const [description, setDescription] = useState('');
  const [descriptionEn, setDescriptionEn] = useState('');
  const [controlsHint, setControlsHint] = useState('');
  const [controlsHintEn, setControlsHintEn] = useState('');
  const [developer, setDeveloper] = useState('');
  const [version, setVersion] = useState('1.0.0');
  const [categoryId, setCategoryId] = useState<string>('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagDraft, setTagDraft] = useState('');

  const [sourceType, setSourceType] = useState<GameSourceType>('hosted');
  const [playUrl, setPlayUrl] = useState('');
  const [previewSandboxUrl, setPreviewSandboxUrl] = useState('');
  const [bundleDir, setBundleDir] = useState<string | null>(null);
  const [bundleMeta, setBundleMeta] = useState<string | null>(null);
  const [coverUrl, setCoverUrl] = useState('');
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '4:3' | '1:1' | 'auto'>('16:9');
  const [inputModes, setInputModes] = useState<InputMode[]>(['keyboard', 'mouse']);
  const [mobileFriendly, setMobileFriendly] = useState(false);
  const [orientation, setOrientation] = useState<GameOrientation>('landscape');
  const [status, setStatus] = useState<GameStatus>('published');
  const [featured, setFeatured] = useState(false);
  const [sortOrder, setSortOrder] = useState(50);

  const [uploadingBundle, setUploadingBundle] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [generatingCover, setGeneratingCover] = useState(false);
  const [showLivePreview, setShowLivePreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setFormError(null);
    setShowLivePreview(false);
    setBundleMeta(null);

    if (editingGame) {
      setTitle(editingGame.title);
      setTitleEn(editingGame.titleEn || '');
      setSlug(editingGame.slug);
      setTagline(editingGame.tagline);
      setTaglineEn(editingGame.taglineEn || '');
      setDescription(editingGame.description);
      setDescriptionEn(editingGame.descriptionEn || '');
      setControlsHint(editingGame.controlsHint);
      setControlsHintEn(editingGame.controlsHintEn || '');
      setDeveloper(editingGame.developer);
      setVersion(editingGame.version);
      setCategoryId(editingGame.categoryId ? String(editingGame.categoryId) : '');
      setTags(editingGame.tags);
      setTagDraft('');
      setSourceType(editingGame.sourceType);
      setPlayUrl(editingGame.playUrl);
      setPreviewSandboxUrl(editingGame.sandboxUrl || editingGame.playUrl);
      setBundleDir(editingGame.bundleDir);
      setCoverUrl(editingGame.coverUrl);
      setAspectRatio(editingGame.aspectRatio);
      setInputModes(editingGame.inputModes.length ? editingGame.inputModes : ['keyboard', 'mouse']);
      setMobileFriendly(editingGame.mobileFriendly);
      setOrientation(editingGame.orientation || 'landscape');
      setStatus(editingGame.status);
      setFeatured(editingGame.featured);
      setSortOrder(editingGame.sortOrder);
    } else {
      setTitle('');
      setTitleEn('');
      setSlug('');
      setTagline('');
      setTaglineEn('');
      setDescription('');
      setDescriptionEn('');
      setControlsHint('');
      setControlsHintEn('');
      setDeveloper('PlayDock 合作工作室');
      setVersion('1.0.0');
      setCategoryId(categories[0] ? String(categories[0].id) : '');
      setTags([]);
      setTagDraft('');
      setSourceType('hosted');
      setPlayUrl('');
      setPreviewSandboxUrl('');
      setBundleDir(null);
      setCoverUrl('');
      setAspectRatio('16:9');
      setInputModes(['keyboard', 'mouse']);
      setMobileFriendly(false);
      setOrientation('landscape');
      setStatus('published');
      setFeatured(false);
      setSortOrder(50);
    }

    const t = window.setTimeout(() => titleInputRef.current?.focus(), 40);
    return () => window.clearTimeout(t);
  }, [open, editingGame, categories]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  function toggleInputMode(mode: InputMode) {
    setInputModes((prev) => {
      const next = prev.includes(mode) ? prev.filter((m) => m !== mode) : [...prev, mode];
      if (mode === 'touch' && !prev.includes('touch')) {
        setMobileFriendly(true);
      }
      return next.length > 0 ? next : prev;
    });
  }

  function addTagFromDraft() {
    const pieces = tagDraft
      .split(/[,，\s]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (!pieces.length) return;
    setTags((prev) => [...new Set([...prev, ...pieces])].slice(0, 10));
    setTagDraft('');
  }

  async function handleBundleFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError(null);
    setUploadingBundle(true);
    try {
      const res = await api.uploadGameBundle(file, slug || title);
      setSourceType('hosted');
      setPlayUrl(res.playUrl);
      setPreviewSandboxUrl(res.sandboxUrl);
      setBundleDir(res.bundleDir);
      setBundleMeta(
        `已安全解压 ${res.fileCount} 个文件（${formatBytes(res.totalBytes)}），独立沙箱入口：${res.entryFile}`,
      );
      toast.success('游戏资源包上传并解压到独立沙箱成功');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '游戏包上传失败';
      setFormError(msg);
      toast.error(msg);
    } finally {
      setUploadingBundle(false);
      if (bundleInputRef.current) bundleInputRef.current.value = '';
    }
  }

  async function handleCoverFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError(null);
    setUploadingCover(true);
    try {
      const res = await api.uploadCover(file);
      setCoverUrl(res.coverUrl);
      toast.success('封面图上传成功');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '封面上传失败';
      setFormError(msg);
      toast.error(msg);
    } finally {
      setUploadingCover(false);
      if (coverInputRef.current) coverInputRef.current.value = '';
    }
  }

  async function handleGenerateCover() {
    const selectedCat = categories.find((c) => String(c.id) === categoryId);
    setGeneratingCover(true);
    setFormError(null);
    try {
      const res = await api.generateCover({
        title: title.trim() || '新上架游戏',
        categoryName: selectedCat?.name || '精选游戏',
        accentColor: selectedCat?.accentColor || '#1E5EFF',
      });
      setCoverUrl(res.coverUrl);
      toast.success('已自动生成匹配分类配色的封面图');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '生成封面失败');
    } finally {
      setGeneratingCover(false);
    }
  }

  const effectivePreviewUrl = (() => {
    if (sourceType !== 'hosted' || !playUrl.startsWith('/hosted-games/')) {
      return playUrl;
    }
    const candidate = previewSandboxUrl || `${sandboxOrigin || 'http://localhost:8096'}${playUrl}`;
    if (typeof window !== 'undefined') {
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
  })();

  async function submitWithStatus(targetStatus: GameStatus) {
    setFormError(null);
    if (!title.trim()) {
      setFormError('请先填写游戏名称');
      titleInputRef.current?.focus();
      return;
    }
    if (!playUrl.trim()) {
      setFormError('请先上传 HTML5 游戏包（.zip / .html），或切换到“外部链接”填写游戏地址');
      return;
    }

    let finalCoverUrl = coverUrl.trim();
    if (!finalCoverUrl) {
      const selectedCat = categories.find((c) => String(c.id) === categoryId);
      try {
        const gen = await api.generateCover({
          title: title.trim(),
          categoryName: selectedCat?.name || '精选游戏',
          accentColor: selectedCat?.accentColor || '#1E5EFF',
        });
        finalCoverUrl = gen.coverUrl;
        setCoverUrl(finalCoverUrl);
      } catch {
        setFormError('请上传封面图或点击“自动生成封面”');
        return;
      }
    }

    const payload: GameInput = {
      title: title.trim(),
      titleEn: titleEn.trim(),
      slug: slug.trim() || undefined,
      tagline: tagline.trim(),
      taglineEn: taglineEn.trim(),
      description: description.trim(),
      descriptionEn: descriptionEn.trim(),
      controlsHint: controlsHint.trim(),
      controlsHintEn: controlsHintEn.trim(),
      developer: developer.trim() || '独立开发者',
      version: version.trim() || '1.0.0',
      categoryId: categoryId ? Number(categoryId) : null,
      tags: tagDraft.trim() ? [...new Set([...tags, tagDraft.trim()])] : tags,
      coverUrl: finalCoverUrl,
      sourceType,
      playUrl: playUrl.trim(),
      bundleDir: sourceType === 'hosted' ? bundleDir : null,
      aspectRatio,
      inputModes,
      mobileFriendly,
      orientation,
      status: targetStatus,
      featured,
      sortOrder: Number(sortOrder) || 0,
    };

    setSaving(true);
    try {
      if (editingGame) {
        const { game } = await api.updateGame(editingGame.id, payload);
        onSaved(game, false);
      } else {
        const { game } = await api.createGame(payload);
        onSaved(game, true);
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : '保存失败，请检查表单内容');
    } finally {
      setSaving(false);
    }
  }

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    submitWithStatus(status);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end overscroll-contain bg-black/70 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="game-editor-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="pt-safe flex h-[100dvh] w-full max-w-3xl flex-col bg-card text-foreground shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-border px-4 py-3.5 sm:items-center sm:px-6 sm:py-4">
          <div className="min-w-0">
            <h2 id="game-editor-title" className="font-display truncate text-base font-bold sm:text-lg">
              {editingGame ? `编辑游戏：${editingGame.title}` : '上架新游戏'}
            </h2>
            <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
              支持上传 HTML5 压缩包至跨源沙箱（自动兼容 Unity WebGL .br/.gz），或嵌入外部游戏链接
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭编辑面板"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form id="game-editor-form" onSubmit={handleFormSubmit} className="flex-1 overflow-y-auto px-6 py-5">
          {formError && (
            <div
              role="alert"
              className="mb-5 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
            >
              {formError}
            </div>
          )}

          {/* Section 1: Game Source */}
          <div className="rounded-xl border border-border bg-background p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-bold text-foreground">第一步：配置游戏运行包或外部链接</span>
              <div className="inline-flex rounded-lg border border-border bg-card p-0.5 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setSourceType('hosted')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 transition-colors ${
                    sourceType === 'hosted'
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <FileArchive className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>上传 HTML5 包</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSourceType('external')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 transition-colors ${
                    sourceType === 'external'
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>外部网页链接</span>
                </button>
              </div>
            </div>

            {sourceType === 'hosted' ? (
              <div className="mt-3 space-y-3">
                <div className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-border bg-card px-4 py-5 text-center">
                  <input
                    ref={bundleInputRef}
                    id="game-bundle-file"
                    type="file"
                    accept=".zip,.html,.htm"
                    onChange={handleBundleFile}
                    className="sr-only"
                  />
                  {uploadingBundle ? (
                    <div className="flex items-center gap-2 text-sm font-semibold text-primary">
                      <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                      <span>正在上传并安全解压至独立沙箱...</span>
                    </div>
                  ) : (
                    <>
                      <Upload className="h-6 w-6 text-primary" aria-hidden="true" />
                      <p className="mt-2 text-sm font-semibold text-foreground">
                        上传 .zip HTML5 游戏包或单文件 .html
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        自动识别 index.html 入口并托管在独立跨源端口（{sandboxOrigin || 'http://localhost:8091'}）
                      </p>
                      <label
                        htmlFor="game-bundle-file"
                        className="mt-3 inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-foreground px-4 text-xs font-semibold text-background hover:opacity-90"
                      >
                        <FileArchive className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{playUrl ? '重新上传游戏包' : '选择本地文件上传'}</span>
                      </label>
                    </>
                  )}
                </div>

                {bundleMeta && (
                  <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{bundleMeta}</span>
                  </div>
                )}

                <div>
                  <label htmlFor="hosted-play-url" className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                    <Shield className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    <span>沙箱托管相对路径</span>
                  </label>
                  <input
                    id="hosted-play-url"
                    type="text"
                    value={playUrl}
                    onChange={(e) => {
                      setPlayUrl(e.target.value);
                      setPreviewSandboxUrl('');
                    }}
                    placeholder="/hosted-games/your-game/index.html"
                    className="h-9 w-full rounded-lg border border-border bg-card px-3 font-mono text-xs text-foreground focus:border-primary"
                  />
                </div>
              </div>
            ) : (
              <div className="mt-3">
                <label htmlFor="external-play-url" className="mb-1 block text-xs font-semibold text-muted-foreground">
                  外部游戏网址（保存后可在表格中一键检测是否允许 iframe 嵌入）
                </label>
                <input
                  id="external-play-url"
                  type="url"
                  value={playUrl}
                  onChange={(e) => setPlayUrl(e.target.value)}
                  placeholder="https://example.com/games/my-game/index.html"
                  className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground focus:border-primary"
                />
              </div>
            )}

            {effectivePreviewUrl.trim() && (
              <div className="mt-3">
                <button
                  type="button"
                  onClick={() => setShowLivePreview((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                >
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{showLivePreview ? '收起沙箱试玩预览' : '展开沙箱试玩预览（检查画面与按键）'}</span>
                </button>
                {showLivePreview && (
                  <div className="mt-2 overflow-hidden rounded-lg border border-border bg-[#0B101D]">
                    <iframe
                      src={effectivePreviewUrl}
                      title="后台试玩预览"
                      className="h-[320px] w-full border-0"
                      sandbox="allow-scripts allow-same-origin allow-pointer-lock allow-forms"
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Section 2: Basic Information */}
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="game-title" className="mb-1.5 block text-sm font-semibold">
                游戏名称 <span className="text-[#FF4D2E]">*</span>
              </label>
              <input
                ref={titleInputRef}
                id="game-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="例如：星际霓虹弹球"
                className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm focus:border-primary"
              />
            </div>

            <div>
              <label htmlFor="game-slug" className="mb-1.5 block text-sm font-semibold">
                URL 访问标识（选填）
              </label>
              <input
                id="game-slug"
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="留空自动生成，如 neon-breaker"
                className="h-10 w-full rounded-lg border border-border bg-card px-3 font-mono text-xs focus:border-primary"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="game-tagline" className="mb-1.5 block text-sm font-semibold">
                一句话卖点简介
              </label>
              <input
                id="game-tagline"
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                placeholder="显示在游戏卡片与首页精选展台的精炼文案"
                className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm focus:border-primary"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="game-desc" className="mb-1.5 block text-sm font-semibold">
                详细介绍
              </label>
              <textarea
                id="game-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-lg border border-border bg-card p-3 text-sm leading-relaxed focus:border-primary"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="game-controls" className="mb-1.5 block text-sm font-semibold">
                操作说明
              </label>
              <input
                id="game-controls"
                type="text"
                value={controlsHint}
                onChange={(e) => setControlsHint(e.target.value)}
                placeholder="例如：方向键 / WASD 移动，触屏滑动转向"
                className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm focus:border-primary"
              />
            </div>

            <div>
              <label htmlFor="game-category" className="mb-1.5 block text-sm font-semibold">
                所属分类
              </label>
              <select
                id="game-category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm focus:border-primary"
              >
                <option value="">未分类</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={String(cat.id)}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="game-developer" className="mb-1.5 block text-sm font-semibold">
                  开发者 / 来源
                </label>
                <input
                  id="game-developer"
                  type="text"
                  value={developer}
                  onChange={(e) => setDeveloper(e.target.value)}
                  className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm focus:border-primary"
                />
              </div>
              <div>
                <label htmlFor="game-version" className="mb-1.5 block text-sm font-semibold">
                  版本号
                </label>
                <input
                  id="game-version"
                  type="text"
                  value={version}
                  onChange={(e) => setVersion(e.target.value)}
                  className="h-10 w-full rounded-lg border border-border bg-card px-3 font-mono text-xs focus:border-primary"
                />
              </div>
            </div>
          </div>

          {/* Section 2b: Optional English localization fields */}
          <details className="mt-5 rounded-xl border border-border bg-background p-4">
            <summary className="text-sm font-bold text-foreground">
              英文多语言内容（选填 — 供英文系统用户与国际化 SEO 展示）
            </summary>
            <div className="mt-3 grid grid-cols-1 gap-3">
              <div>
                <label htmlFor="game-title-en" className="mb-1 block text-xs font-semibold text-muted-foreground">
                  English Title
                </label>
                <input
                  id="game-title-en"
                  type="text"
                  value={titleEn}
                  onChange={(e) => setTitleEn(e.target.value)}
                  placeholder="e.g. Neon Breaker"
                  className="h-9 w-full rounded-lg border border-border bg-card px-3 text-sm focus:border-primary"
                />
              </div>
              <div>
                <label htmlFor="game-tagline-en" className="mb-1 block text-xs font-semibold text-muted-foreground">
                  English Tagline
                </label>
                <input
                  id="game-tagline-en"
                  type="text"
                  value={taglineEn}
                  onChange={(e) => setTaglineEn(e.target.value)}
                  placeholder="Short pitch shown on cards and SEO meta description"
                  className="h-9 w-full rounded-lg border border-border bg-card px-3 text-sm focus:border-primary"
                />
              </div>
              <div>
                <label htmlFor="game-desc-en" className="mb-1 block text-xs font-semibold text-muted-foreground">
                  English Description
                </label>
                <textarea
                  id="game-desc-en"
                  rows={2}
                  value={descriptionEn}
                  onChange={(e) => setDescriptionEn(e.target.value)}
                  className="w-full rounded-lg border border-border bg-card p-2.5 text-sm focus:border-primary"
                />
              </div>
              <div>
                <label htmlFor="game-controls-en" className="mb-1 block text-xs font-semibold text-muted-foreground">
                  English Controls Hint
                </label>
                <input
                  id="game-controls-en"
                  type="text"
                  value={controlsHintEn}
                  onChange={(e) => setControlsHintEn(e.target.value)}
                  placeholder="e.g. WASD / Arrow keys to move, Space to jump"
                  className="h-9 w-full rounded-lg border border-border bg-card px-3 text-sm focus:border-primary"
                />
              </div>
            </div>
          </details>

          {/* Section 3: P0 Device Controls & Mobile Compatibility */}
          <div className="mt-5 rounded-xl border border-border bg-background p-4">
            <h3 className="text-sm font-bold text-foreground">设备操控适配（用于前台手机筛选与卡片角标）</h3>
            <div className="mt-3 flex flex-wrap gap-2">
              {INPUT_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = inputModes.includes(opt.value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => toggleInputMode(opt.value)}
                    className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors ${
                      active
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-card text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex items-center justify-between rounded-lg border border-border bg-card px-3.5 py-2.5">
                <div>
                  <span className="block text-xs font-semibold text-foreground">适配手机触屏游玩</span>
                  <span className="text-[11px] text-muted-foreground">将在前台展示「手机可玩」角标</span>
                </div>
                <AnimatedSwitch
                  size="sm"
                  checked={mobileFriendly}
                  onCheckedChange={setMobileFriendly}
                  label="是否适配手机触屏"
                />
              </div>

              <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card px-3.5 py-2.5">
                <label htmlFor="game-orientation" className="text-xs font-semibold text-foreground">
                  建议屏幕方向
                </label>
                <select
                  id="game-orientation"
                  value={orientation}
                  onChange={(e) => setOrientation(e.target.value as GameOrientation)}
                  className="h-8 rounded-md border border-border bg-background px-2 text-xs font-semibold text-foreground"
                >
                  <option value="landscape">横屏优先</option>
                  <option value="portrait">竖屏优先</option>
                  <option value="any">横竖屏自适应</option>
                </select>
              </div>
            </div>
          </div>

          {/* Section 4: Cover Artwork */}
          <div className="mt-5 rounded-xl border border-border p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-bold">游戏封面图（推荐 16:10）</span>
              <div className="flex items-center gap-2">
                <input
                  ref={coverInputRef}
                  id="game-cover-file"
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
                  onChange={handleCoverFile}
                  className="sr-only"
                />
                <label
                  htmlFor="game-cover-file"
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold hover:border-primary"
                >
                  {uploadingCover ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <ImagePlus className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  )}
                  <span>上传本地封面</span>
                </label>
                <button
                  type="button"
                  disabled={generatingCover}
                  onClick={handleGenerateCover}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-muted px-3 text-xs font-semibold text-foreground hover:opacity-85 disabled:opacity-50"
                >
                  {generatingCover ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5 text-[#FF4D2E]" aria-hidden="true" />
                  )}
                  <span>自动生成封面</span>
                </button>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-12">
              <div className="aspect-[16/10] overflow-hidden rounded-lg border border-border bg-[#0B101D] sm:col-span-5">
                {coverUrl ? (
                  <img src={coverUrl} alt="封面预览" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full items-center justify-center px-3 text-center text-xs text-slate-400">
                    暂未设置封面（保存时自动生成）
                  </div>
                )}
              </div>
              <div className="flex flex-col justify-center sm:col-span-7">
                <label htmlFor="cover-url-input" className="mb-1 block text-xs font-semibold text-muted-foreground">
                  封面图片 URL
                </label>
                <input
                  id="cover-url-input"
                  type="text"
                  value={coverUrl}
                  onChange={(e) => setCoverUrl(e.target.value)}
                  placeholder="/uploads/covers/... 或 https://..."
                  className="h-9 w-full rounded-lg border border-border bg-card px-3 font-mono text-xs focus:border-primary"
                />
              </div>
            </div>
          </div>

          {/* Section 5: Tags & Publishing */}
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="game-tags-input" className="mb-1.5 block text-sm font-semibold">
                标签（输入后按回车或逗号添加）
              </label>
              <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-border bg-card p-2 focus-within:border-primary">
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 rounded-md bg-muted px-2.5 py-1 text-xs font-semibold"
                  >
                    #{tag}
                    <button
                      type="button"
                      aria-label={`移除标签 ${tag}`}
                      onClick={() => setTags((prev) => prev.filter((t) => t !== tag))}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </span>
                ))}
                <input
                  id="game-tags-input"
                  type="text"
                  value={tagDraft}
                  onChange={(e) => setTagDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ',' || e.key === '，') {
                      e.preventDefault();
                      addTagFromDraft();
                    }
                  }}
                  onBlur={addTagFromDraft}
                  placeholder="如：街机、高分、休闲..."
                  className="min-w-[140px] flex-1 bg-transparent px-1.5 py-1 text-sm focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="game-status" className="mb-1.5 block text-sm font-semibold">
                上架状态
              </label>
              <select
                id="game-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as GameStatus)}
                className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm"
              >
                <option value="published">已上架（前台玩家立即可玩）</option>
                <option value="draft">草稿（仅后台可见与预览）</option>
                <option value="archived">已下架（暂停前台展示）</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="game-sort" className="mb-1.5 block text-sm font-semibold">
                  推荐权重
                </label>
                <input
                  id="game-sort"
                  type="number"
                  value={sortOrder}
                  onChange={(e) => setSortOrder(Number(e.target.value))}
                  className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="game-ratio" className="mb-1.5 block text-sm font-semibold">
                  画幅比例
                </label>
                <select
                  id="game-ratio"
                  value={aspectRatio}
                  onChange={(e) => setAspectRatio(e.target.value as Game['aspectRatio'])}
                  className="h-10 w-full rounded-lg border border-border bg-card px-3 text-sm"
                >
                  <option value="16:9">16:9 横屏</option>
                  <option value="4:3">4:3 经典</option>
                  <option value="1:1">1:1 方形</option>
                  <option value="auto">自适应</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-border bg-background px-4 py-3 sm:col-span-2">
              <div>
                <span className="block text-sm font-semibold">设为首页顶部精选推荐</span>
                <span className="text-xs text-muted-foreground">
                  开启后将优先展示在游戏大厅顶部的焦点轮播展台
                </span>
              </div>
              <AnimatedSwitch
                checked={featured}
                onCheckedChange={setFeatured}
                label="是否设为首页精选"
              />
            </div>
          </div>
        </form>

        <div className="pb-safe flex flex-wrap items-center justify-between gap-2.5 border-t border-border bg-background px-4 py-3.5 sm:px-6 sm:py-4">
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-lg border border-border bg-card px-3.5 text-sm font-semibold hover:bg-muted sm:px-4"
          >
            取消
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={saving || uploadingBundle || uploadingCover}
              onClick={() => submitWithStatus('draft')}
              className="h-10 rounded-lg border border-border bg-card px-3.5 text-sm font-semibold hover:border-primary disabled:opacity-50 sm:px-4"
            >
              存为草稿
            </button>
            <LoadingButton
              type="button"
              loading={saving}
              disabled={uploadingBundle || uploadingCover}
              onClick={() => submitWithStatus(editingGame ? status : 'published')}
            >
              {editingGame ? '保存修改' : '保存并发布上架'}
            </LoadingButton>
          </div>
        </div>
      </div>
    </div>
  );
}
