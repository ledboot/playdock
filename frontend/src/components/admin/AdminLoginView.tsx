'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ArrowLeft, Gamepad2, Lock } from 'lucide-react';
import { api } from '@/lib/api';
import { FloatingLabelInput } from '@/components/spectrumui/floating-label-input';
import { LoadingButton } from '@/components/spectrumui/loading-button';
import { ThemeToggle } from '@/components/portal/ThemeToggle';
import { LanguageToggle } from '@/components/portal/LanguageToggle';
import { useI18n } from '@/components/i18n/LanguageProvider';

interface AdminLoginViewProps {
  onLoggedIn: (username: string) => void;
}

export function AdminLoginView({ onLoggedIn }: AdminLoginViewProps) {
  const { dict } = useI18n();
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
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-12 text-foreground">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>{dict.nav.backToHall}</span>
          </Link>
          <div className="flex items-center gap-2">
            <LanguageToggle />
            <ThemeToggle />
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-7 sm:p-8">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Gamepad2 className="h-6 w-6" aria-hidden="true" />
            </span>
            <div>
              <h1 className="font-display text-xl font-bold text-foreground">
                {dict.admin.loginTitle}
              </h1>
              <p className="text-xs text-muted-foreground">{dict.admin.loginSubtitle}</p>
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
            />

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive"
              >
                {error}
              </div>
            )}

            <LoadingButton type="submit" loading={submitting} className="h-11 w-full gap-2">
              <Lock className="h-4 w-4" aria-hidden="true" />
              <span>{submitting ? dict.admin.verifying : dict.admin.signIn}</span>
            </LoadingButton>
          </form>
        </div>
      </div>
    </div>
  );
}
