'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { useI18n } from '@/components/i18n/LanguageProvider';
import { DockIcon } from '@/components/icons/PlayDockIcons';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { LoadingButton } from '@/components/spectrumui/loading-button';

interface ReportGameDialogProps {
  slug: string;
  title: string;
}

export function ReportGameDialog({ slug, title }: ReportGameDialogProps) {
  const { dict } = useI18n();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState(dict.report.reasons[0]);
  const [detail, setDetail] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setReason(dict.report.reasons[0]);
  }, [dict]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.reportGame(slug, reason, detail.trim());
      toast.success(dict.report.successToast);
      setDetail('');
      setOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : dict.report.failToast);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          aria-label={dict.report.trigger}
          title={dict.report.trigger}
          className="inline-flex h-10 w-10 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/15 active:scale-95 sm:w-auto sm:px-3.5"
        >
          <DockIcon name="report" className="h-4 w-4 text-amber" />
          <span className="hidden sm:inline">{dict.report.trigger}</span>
        </button>
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>{dict.report.title}</DialogTitle>
          <DialogDescription>{dict.report.description(title)}</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold text-foreground">{dict.report.legend}</legend>
            <div className="grid grid-cols-1 gap-2">
              {dict.report.reasons.map((item) => (
                <label
                  key={item}
                  className={`flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2.5 text-sm transition-colors ${
                    reason === item
                      ? 'border-primary bg-primary/10 font-semibold text-foreground'
                      : 'border-border bg-background text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <input
                    type="radio"
                    name="report-reason"
                    value={item}
                    checked={reason === item}
                    onChange={() => setReason(item)}
                    className="h-4 w-4 accent-primary"
                  />
                  <span>{item}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div>
            <label
              htmlFor="report-detail"
              className="mb-1.5 block text-sm font-semibold text-foreground"
            >
              {dict.report.detailLabel}
            </label>
            <textarea
              id="report-detail"
              name="detail"
              rows={3}
              value={detail}
              onChange={(e) => setDetail(e.target.value)}
              placeholder={dict.report.detailPlaceholder}
              className="w-full rounded-xl border border-border bg-background p-3 text-base text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none sm:text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="h-11 rounded-xl border border-border bg-card px-4 text-sm font-semibold text-foreground hover:bg-muted sm:h-10"
            >
              {dict.report.cancel}
            </button>
            <LoadingButton type="submit" loading={submitting} className="h-11 sm:h-10">
              {dict.report.submit}
            </LoadingButton>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
