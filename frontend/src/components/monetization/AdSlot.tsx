'use client';

import { useEffect, useRef } from 'react';
import { useI18n } from '@/components/i18n/LanguageProvider';

interface AdSlotProps {
  clientId?: string;
  enabled?: boolean;
  slot?: string;
  format?: 'auto' | 'horizontal' | 'rectangle';
  className?: string;
  minHeightClass?: string;
}

export function AdSlot({
  clientId,
  enabled = false,
  slot,
  format = 'auto',
  className = '',
  minHeightClass = 'min-h-[96px]',
}: AdSlotProps) {
  const { locale } = useI18n();
  const isZh = locale === 'zh';
  const pushedRef = useRef(false);

  const cleanClient = clientId?.trim() ?? '';
  const cleanSlot = slot?.trim() ?? '';
  const active = Boolean(enabled && cleanClient && cleanSlot);

  useEffect(() => {
    if (!active || pushedRef.current) return;
    pushedRef.current = true;
    try {
      window.adsbygoogle = window.adsbygoogle || [];
      window.adsbygoogle.push({});
    } catch {
      // AdSense script not loaded yet or blocked by client extension
    }
  }, [active, cleanClient, cleanSlot]);

  if (!active) {
    return null;
  }

  return (
    <aside
      aria-label={isZh ? '赞助广告位' : 'Advertisement'}
      className={`my-6 overflow-hidden rounded-2xl border border-border/75 bg-card/65 p-3 ${className}`}
    >
      <div className="mb-2 flex items-center justify-between text-[10px] font-semibold tracking-wider text-muted-foreground/80 uppercase">
        <span className="font-mono">{isZh ? '广告赞助' : 'Advertisement'}</span>
        <span className="font-mono text-[9px] opacity-75">Google AdSense</span>
      </div>
      <div className={`flex w-full items-center justify-center overflow-hidden ${minHeightClass}`}>
        <ins
          className="adsbygoogle block w-full"
          style={{ display: 'block' }}
          data-ad-client={cleanClient}
          data-ad-slot={cleanSlot}
          data-ad-format={format}
          data-full-width-responsive="true"
        />
      </div>
    </aside>
  );
}
