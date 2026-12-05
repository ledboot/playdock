'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Check, ExternalLink, FolderKanban, Pencil, Plus, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import type { Category } from '@/lib/types';
import { api } from '@/lib/api';
import { LoadingButton } from '@/components/spectrumui/loading-button';

// PlayDock 3.0 Hardware Accents (zero purple/violet)
const ACCENT_PRESETS = ['#FF6B1A', '#14C8B0', '#FFB020', '#38BDF8', '#22C55E', '#FB7185', '#E05200'];

interface CategoryManagerProps {
  categories: Category[];
  onRefresh: () => void;
}

export function CategoryManager({ categories, onRefresh }: CategoryManagerProps) {
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [accentColor, setAccentColor] = useState('#FF6B1A');
  const [sortOrder, setSortOrder] = useState(60);
  const [creating, setCreating] = useState(false);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editColor, setEditColor] = useState('#FF6B1A');
  const [editOrder, setEditOrder] = useState(50);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    try {
      await api.createCategory({
        name: name.trim(),
        slug: slug.trim() || undefined,
        description: description.trim(),
        accentColor,
        sortOrder,
      });
      setName('');
      setSlug('');
      setDescription('');
      setSortOrder((prev) => prev + 10);
      toast.success('新分类已创建');
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '创建分类失败');
    } finally {
      setCreating(false);
    }
  }

  function startEdit(cat: Category) {
    setEditingId(cat.id);
    setEditName(cat.name);
    setEditDesc(cat.description);
    setEditColor(cat.accentColor);
    setEditOrder(cat.sortOrder);
  }

  async function saveEdit(id: number) {
    try {
      await api.updateCategory(id, {
        name: editName.trim(),
        description: editDesc.trim(),
        accentColor: editColor,
        sortOrder: editOrder,
      });
      setEditingId(null);
      toast.success('分类已更新');
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '更新分类失败');
    }
  }

  async function handleDelete(cat: Category) {
    if (!window.confirm(`确认删除分类「${cat.name}」？该分类下的游戏将转为未分类。`)) return;
    try {
      await api.deleteCategory(cat.id);
      toast.success(`已删除分类「${cat.name}」`);
      onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '删除分类失败');
    }
  }

  return (
    <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
      {/* Left Sticky Form: Create Genre Channel */}
      <form
        onSubmit={handleCreate}
        className="relative space-y-4 overflow-hidden rounded-2xl border border-border bg-card p-5 shadow-xs xl:sticky xl:top-20 xl:col-span-4"
      >
        <span
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-[2px] bg-[#FFB020]"
        />

        <div className="border-b border-border pb-3.5">
          <h2 className="font-display flex items-center gap-2 text-base font-extrabold text-foreground">
            <FolderKanban className="h-4 w-4 text-[#FFB020]" aria-hidden="true" />
            <span>新增游戏频道分类</span>
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            对应前台左侧边栏频道及独立 SEO 聚合路径 <span className="font-mono">/category/slug</span>。
          </p>
        </div>

        <div>
          <label htmlFor="new-cat-name" className="mb-1.5 block text-xs font-semibold text-foreground">
            分类名称 *
          </label>
          <input
            id="new-cat-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="如：双人同屏"
            className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground focus:border-primary focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="new-cat-slug" className="mb-1.5 block text-xs font-semibold text-foreground">
              英文标识
            </label>
            <input
              id="new-cat-slug"
              type="text"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="two-player"
              className="h-10 w-full rounded-xl border border-border bg-background px-3 font-mono text-xs text-foreground focus:border-primary focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="new-cat-order" className="mb-1.5 block text-xs font-semibold text-foreground">
              排序权重
            </label>
            <input
              id="new-cat-order"
              type="number"
              value={sortOrder}
              onChange={(e) => setSortOrder(Number(e.target.value))}
              className="h-10 w-full rounded-xl border border-border bg-background px-3 font-mono text-xs text-foreground focus:border-primary focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="new-cat-desc" className="mb-1.5 block text-xs font-semibold text-foreground">
            简介
          </label>
          <input
            id="new-cat-desc"
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="用于分类详情页展示与 SEO 描述"
            className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground focus:border-primary focus:outline-none"
          />
        </div>

        <div>
          <span className="mb-2 block text-xs font-semibold text-foreground">硬件主题色标</span>
          <div className="flex flex-wrap items-center gap-2">
            {ACCENT_PRESETS.map((hex) => (
              <button
                key={hex}
                type="button"
                aria-label={`选择颜色 ${hex}`}
                onClick={() => setAccentColor(hex)}
                className={`h-7 w-7 rounded-lg transition-transform ${
                  accentColor === hex
                    ? 'scale-110 ring-2 ring-foreground ring-offset-2 ring-offset-card'
                    : 'opacity-85 hover:opacity-100'
                }`}
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
        </div>

        <LoadingButton
          type="submit"
          loading={creating}
          className="h-10 w-full gap-1.5 rounded-xl border border-primary/80 border-b-2 border-b-[#B83E00] font-extrabold"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>添加分类</span>
        </LoadingButton>
      </form>

      {/* Right Matrix Table */}
      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs xl:col-span-8">
        <div className="flex items-center justify-between border-b border-border bg-sidebar/60 px-4 py-3">
          <span className="font-mono text-xs font-bold uppercase tracking-wider text-muted-foreground">
            CHANNEL MATRIX // 共 {categories.length} 个分类
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-sidebar/70 font-mono text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                <th className="px-4 py-3">分类名称</th>
                <th className="px-4 py-3">聚合路由</th>
                <th className="px-4 py-3">简介</th>
                <th className="px-4 py-3">上架覆盖</th>
                <th className="px-4 py-3">排序</th>
                <th className="px-4 py-3 text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {categories.map((cat) => {
                const isEditing = editingId === cat.id;
                const ratio =
                  cat.gameCount > 0 ? Math.round((cat.publishedCount / cat.gameCount) * 100) : 0;

                return (
                  <tr key={cat.id} className="transition-colors hover:bg-background/65">
                    <td className="px-4 py-3 font-semibold">
                      {isEditing ? (
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={editColor}
                            onChange={(e) => setEditColor(e.target.value)}
                            className="h-8 w-8 rounded-lg border border-border bg-background"
                          />
                          <input
                            type="text"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            className="h-8 w-32 rounded-lg border border-border bg-background px-2 text-sm"
                          />
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-2 font-display font-bold text-foreground">
                          <span
                            className="h-2.5 w-2.5 rounded-sm"
                            style={{ backgroundColor: cat.accentColor }}
                            aria-hidden="true"
                          />
                          {cat.name}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">
                      <Link
                        href={`/category/${encodeURIComponent(cat.slug)}`}
                        target="_blank"
                        className="inline-flex items-center gap-1 text-primary hover:underline"
                      >
                        <span>/category/{cat.slug}</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {isEditing ? (
                        <input
                          type="text"
                          value={editDesc}
                          onChange={(e) => setEditDesc(e.target.value)}
                          className="h-8 w-full rounded-lg border border-border bg-background px-2 text-sm"
                        />
                      ) : (
                        cat.description || '—'
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2 font-mono text-xs tabular-nums">
                        <span className="font-bold text-foreground">
                          {cat.publishedCount}/{cat.gameCount}
                        </span>
                        <div className="h-1.5 w-14 overflow-hidden rounded-full bg-secondary">
                          <div
                            className="h-full rounded-full bg-[#14C8B0]"
                            style={{ width: `${Math.min(100, ratio)}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs tabular-nums text-muted-foreground">
                      {isEditing ? (
                        <input
                          type="number"
                          value={editOrder}
                          onChange={(e) => setEditOrder(Number(e.target.value))}
                          className="h-8 w-16 rounded-lg border border-border bg-background px-2 text-sm"
                        />
                      ) : (
                        cat.sortOrder
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {isEditing ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => saveEdit(cat.id)}
                            aria-label="保存"
                            className="rounded-lg bg-[#0E8A50] p-1.5 text-white"
                          >
                            <Check className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            aria-label="取消"
                            className="rounded-lg bg-secondary p-1.5 text-foreground"
                          >
                            <X className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => startEdit(cat)}
                            aria-label={`编辑分类 ${cat.name}`}
                            className="rounded-lg border border-border bg-background p-1.5 text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(cat)}
                            aria-label={`删除分类 ${cat.name}`}
                            className="rounded-lg border border-border bg-background p-1.5 text-muted-foreground transition-colors hover:border-destructive/50 hover:bg-destructive/10 hover:text-destructive"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
