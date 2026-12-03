'use client';

import { useState, type FormEvent } from 'react';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import type { Category } from '@/lib/types';
import { api } from '@/lib/api';
import { LoadingButton } from '@/components/spectrumui/loading-button';

const ACCENT_PRESETS = ['#1E5EFF', '#FF4D2E', '#0E8A50', '#D97706', '#7C3AED', '#0284C7', '#DB2777'];

interface CategoryManagerProps {
  categories: Category[];
  onRefresh: () => void;
}

export function CategoryManager({ categories, onRefresh }: CategoryManagerProps) {
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [accentColor, setAccentColor] = useState('#1E5EFF');
  const [sortOrder, setSortOrder] = useState(60);
  const [creating, setCreating] = useState(false);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editColor, setEditColor] = useState('#1E5EFF');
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
    <div className="space-y-6">
      <form onSubmit={handleCreate} className="rounded-xl border border-border bg-card p-5">
        <h2 className="font-display text-base font-bold">新增游戏分类</h2>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-12">
          <div className="sm:col-span-3">
            <label htmlFor="new-cat-name" className="mb-1 block text-xs font-semibold text-muted-foreground">
              分类名称 *
            </label>
            <input
              id="new-cat-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="如：双人同屏"
              className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm focus:border-primary"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="new-cat-slug" className="mb-1 block text-xs font-semibold text-muted-foreground">
              英文标识
            </label>
            <input
              id="new-cat-slug"
              type="text"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="two-player"
              className="h-10 w-full rounded-lg border border-border bg-background px-3 font-mono text-xs focus:border-primary"
            />
          </div>
          <div className="sm:col-span-4">
            <label htmlFor="new-cat-desc" className="mb-1 block text-xs font-semibold text-muted-foreground">
              简介
            </label>
            <input
              id="new-cat-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm focus:border-primary"
            />
          </div>
          <div className="sm:col-span-3">
            <span className="mb-1 block text-xs font-semibold text-muted-foreground">主题色标</span>
            <div className="flex h-10 items-center gap-1.5">
              {ACCENT_PRESETS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={`选择颜色 ${hex}`}
                  onClick={() => setAccentColor(hex)}
                  className={`h-6 w-6 rounded-full transition-transform ${
                    accentColor === hex ? 'scale-110 ring-2 ring-foreground ring-offset-2 ring-offset-card' : ''
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>
        </div>
        <div className="mt-4 flex justify-end">
          <LoadingButton type="submit" loading={creating} size="sm" className="gap-1.5">
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>添加分类</span>
          </LoadingButton>
        </div>
      </form>

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-background text-xs font-semibold text-muted-foreground">
                <th className="px-4 py-3">分类名称</th>
                <th className="px-4 py-3">URL 标识</th>
                <th className="px-4 py-3">简介</th>
                <th className="px-4 py-3">已上架 / 总数</th>
                <th className="px-4 py-3">排序</th>
                <th className="px-4 py-3 text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {categories.map((cat) => {
                const isEditing = editingId === cat.id;
                return (
                  <tr key={cat.id} className="hover:bg-background/60">
                    <td className="px-4 py-3 font-semibold">
                      {isEditing ? (
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={editColor}
                            onChange={(e) => setEditColor(e.target.value)}
                            className="h-8 w-8 rounded border border-border"
                          />
                          <input
                            type="text"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            className="h-8 w-32 rounded border border-border bg-background px-2 text-sm"
                          />
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: cat.accentColor }}
                            aria-hidden="true"
                          />
                          {cat.name}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{cat.slug}</td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {isEditing ? (
                        <input
                          type="text"
                          value={editDesc}
                          onChange={(e) => setEditDesc(e.target.value)}
                          className="h-8 w-full rounded border border-border bg-background px-2 text-sm"
                        />
                      ) : (
                        cat.description || '—'
                      )}
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      <strong>{cat.publishedCount}</strong> / {cat.gameCount}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-muted-foreground">
                      {isEditing ? (
                        <input
                          type="number"
                          value={editOrder}
                          onChange={(e) => setEditOrder(Number(e.target.value))}
                          className="h-8 w-16 rounded border border-border bg-background px-2 text-sm"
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
                            className="rounded-md bg-[#0E8A50] p-1.5 text-white"
                          >
                            <Check className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            aria-label="取消"
                            className="rounded-md bg-muted p-1.5 text-foreground"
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
                            className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                          >
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(cat)}
                            aria-label={`删除分类 ${cat.name}`}
                            className="rounded-md p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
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
