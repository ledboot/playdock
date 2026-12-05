'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ArrowLeft, Lock } from 'lucide-react';
import { api } from '@/lib/api';
import { FloatingLabelInput } from '@/components/spectrumui/floating-label-input';
import { LoadingButton } from '@/components/spectrumui/loading-button';
import { ThemeToggle } from '@/components/portal/ThemeToggle';
import { LanguageToggle } from '@/components/portal/LanguageToggle';
import { useI18n } from '@/components/i18n/LanguageProvider';
import { PlayDockLogoMark } from '@/components/icons/PlayDockIcons';

interface AdminLoginViewProps {
  onLoggedIn: (username: string) => void;
}

export function AdminLoginView({ onLoggedIn }: AdminLoginViewProps) {
  const { locale, dict } = useI18n();
  const isZh = locale === 'zh';
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await api.adminLogin(username, password);
      if (res.authenticated && res.username) {
        onLoggedIn(res.username);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '登录失败，请检查账号密码');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="deck-grid-bg relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-background px-4 py-12 text-foreground">
      {/* Hardware ambient glow (Signal Orange & Glacier Teal — zero purple) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-36 left-1/2 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(255,107,26,0.12),rgba(20,200,176,0.08)_45%,transparent_72%)] blur-2xl"
      />

      <div className="relative z-10 w-full max-w-md">
        <div className="mb-5 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border bg-card/85 px-3 text-xs font-bold text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{dict.nav.backToHall}</span>
          </Link>
          <div className="flex items-center gap-2">
            <LanguageToggle />
            <ThemeToggle />
          </div>
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-border/90 bg-card/95 p-7 shadow-2xl backdrop-blur-md sm:p-8">
          <span
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#FF6B1A] via-[#FFB020] to-[#14C8B0]"
          />

          <div className="mb-4 inline-flex items-center gap-2 rounded-lg border border-border bg-background/85 px-2.5 py-1 font-mono text-[10.5px] font-bold tracking-wider text-muted-foreground">
            <span className="h-2 w-2 rounded-full bg-signal shadow-[0_0_8px_#14C8B0]" />
            <span>RESTRICTED // OPS CONSOLE</span>
          </div>

          <div className="flex items-center gap-3.5">
            <PlayDockLogoMark className="h-12 w-12 shrink-0" />
            <div>
              <h1 className="font-display text-xl font-extrabold tracking-tight text-foreground">
                {dict.admin.loginTitle}
              </h1>
              <p className="mt-0.5 text-xs text-muted-foreground">{dict.admin.loginSubtitle}</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} autoComplete="off" className="mt-6 space-y-5">
            <FloatingLabelInput
              id="admin-username"
              name="pd_operator"
              label={dict.admin.username}
              autoComplete="off"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="bg-background"
            />

            <FloatingLabelInput
              id="admin-password"
              name="pd_credential"
              label={dict.admin.password}
              type="password"
              autoComplete="new-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="bg-background"
            />

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-destructive/35 bg-destructive/10 px-3.5 py-2.5 text-xs font-semibold text-destructive"
              >
                {error}
              </div>
            )}

            <LoadingButton
              type="submit"
              loading={submitting}
              className="h-11 w-full gap-2 rounded-xl border border-primary/80 border-b-2 border-b-[#B83E00] bg-primary text-sm font-extrabold text-primary-foreground shadow-[0_4px_14px_rgba(255,107,26,0.25)] hover:brightness-105"
            >
              <Lock className="h-4 w-4" aria-hidden="true" />
              <span>{submitting ? dict.admin.verifying : dict.admin.signIn}</span>
            </LoadingButton>
          </form>

          <div className="mt-5 border-t border-border/70 pt-3.5 text-center font-mono text-[10.5px] text-muted-foreground">
            {isZh
              ? 'HttpOnly HMAC 会话保护 · 仅限授权管理员访问'
              : 'HttpOnly HMAC Session · Authorized Operators Only'}
          </div>
        </div>
      </div>
    </div>
  );
}
