'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import gsap from 'gsap';
import { toast } from 'sonner';
import type { Game, InputMode } from '@/lib/types';
import { localizeGame } from '@/lib/i18n/config';
import { useI18n } from '@/components/i18n/LanguageProvider';
import { DockIcon, type DockIconName } from '@/components/icons/PlayDockIcons';

export const INPUT_MODE_ICON: Record<InputMode, DockIconName> = {
  keyboard: 'keyboard',
  mouse: 'mouse',
  touch: 'mobile',
  gamepad: 'gamepad',
};

interface GameCardProps {
  game: Game;
  favorited?: boolean;
  rank?: number;
  onToggleFavorite?: (slug: string) => boolean;
}

/**
 * PlayDock 3.0 cover-first 16:9 cartridge card with 60fps GSAP quickTo hover lift,
 * elastic favorite pop, custom chamfered DockIcons, and zero-CLS dimensions.
 */
export function GameCard({ game, favorited = false, rank, onToggleFavorite }: GameCardProps) {
  const { locale, dict, localizePath } = useI18n();
  const loc = localizeGame(game, locale);

  const cardRef = useRef<HTMLAnchorElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const playBadgeRef = useRef<HTMLSpanElement>(null);
  const favIconRef = useRef<HTMLSpanElement>(null);
  const yToRef = useRef<gsap.QuickToFunc | null>(null);
  const scaleToRef = useRef<gsap.QuickToFunc | null>(null);

  useEffect(() => {
    const card = cardRef.current;
    const img = imgRef.current;
    if (!card || !img) return;

    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference) and (pointer: fine)', () => {
      yToRef.current = gsap.quickTo(card, 'y', { duration: 0.24, ease: 'power2.out' });
      scaleToRef.current = gsap.quickTo(img, 'scale', { duration: 0.34, ease: 'power2.out' });
    });

    return () => {
      yToRef.current = null;
      scaleToRef.current = null;
      mm.revert();
    };
  }, []);

  function handlePointerEnter() {
    yToRef.current?.(-4);
    scaleToRef.current?.(1.055);
    if (playBadgeRef.current && yToRef.current) {
      gsap.to(playBadgeRef.current, {
        opacity: 1,
        x: 0,
        duration: 0.2,
        ease: 'power2.out',
      });
    }
  }

  function handlePointerLeave() {
    yToRef.current?.(0);
    scaleToRef.current?.(1);
    if (playBadgeRef.current && yToRef.current) {
      gsap.to(playBadgeRef.current, {
        opacity: 0,
        x: 6,
        duration: 0.18,
        ease: 'power2.inOut',
      });
    }
  }

  function handleFavClick(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!onToggleFavorite) return;
    const added = onToggleFavorite(game.slug);

    if (favIconRef.current && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      gsap.fromTo(
        favIconRef.current,
        { scale: 0.6 },
        { scale: 1, duration: 0.4, ease: 'back.out(2.6)' },
      );
    }

    toast.success(
      added ? dict.shelf.favoriteAdded(loc.title) : dict.shelf.favoriteRemoved(loc.title),
    );
  }

  return (
    <Link
      ref={cardRef}
      href={localizePath(`/games/${game.slug}`)}
      data-game-tile="true"
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      className="group relative block aspect-video w-full overflow-hidden rounded-xl bg-card ring-1 ring-border/85 transition-[box-shadow] duration-200 hover:ring-2 hover:ring-primary focus-visible:ring-2 focus-visible:ring-primary active:scale-[0.98]"
    >
      <img
        ref={imgRef}
        src={game.coverUrl}
        alt={loc.title}
        width={640}
        height={360}
        loading="lazy"
        decoding="async"
        className="h-full w-full object-cover will-change-transform"
      />

      {/* Top hardware badges */}
      <div className="absolute inset-x-0 top-0 flex items-start justify-between p-2">
        <div className="flex items-center gap-1">
          {rank !== undefined && (
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-sm bg-primary px-1.5 font-display text-[11px] font-extrabold tabular-nums text-white shadow-sm sm:h-6 sm:min-w-6 sm:text-xs">
              #{rank}
            </span>
          )}
          {game.mobileFriendly && (
            <span
              title={dict.home.touchSupported}
              className="inline-flex items-center gap-1 rounded-sm bg-[#0E1218]/80 px-1.5 py-0.5 text-[10px] font-bold text-white ring-1 ring-white/10 backdrop-blur-xs"
            >
              <DockIcon name="mobile" className="h-2.5 w-2.5 text-signal" />
              <span className="hidden min-[380px]:inline">{dict.home.mobileTag}</span>
            </span>
          )}
        </div>

        {onToggleFavorite && (
          <button
            type="button"
            onClick={handleFavClick}
            aria-pressed={favorited}
            aria-label={
              favorited ? `${dict.detail.favorited} ${loc.title}` : `${dict.detail.favorite} ${loc.title}`
            }
            className={`-m-1.5 inline-flex h-11 w-11 items-center justify-center transition-opacity ${
              favorited
                ? 'opacity-100'
                : 'opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-visible:opacity-100'
            }`}
          >
            <span
              ref={favIconRef}
              className={`inline-flex h-7 w-7 items-center justify-center rounded-lg backdrop-blur-xs transition-colors ${
                favorited
                  ? 'bg-primary text-white shadow-sm'
                  : 'bg-[#0E1218]/70 text-white/90 ring-1 ring-white/15 hover:bg-[#0E1218]'
              }`}
            >
              <DockIcon name="saved" filled={favorited} className="h-3.5 w-3.5" />
            </span>
          </button>
        )}
      </div>

      {/* Bottom title & Signal Orange play prism */}
      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-[#090B0E]/95 via-[#090B0E]/60 to-transparent px-2.5 pt-8 pb-2 sm:px-3 sm:pb-2.5">
        <div className="min-w-0 flex-1">
          <h3 className="font-display truncate text-xs font-bold text-white drop-shadow-xs sm:text-sm">
            {loc.title}
          </h3>
          <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-300">
            {loc.categoryName && <span className="truncate">{loc.categoryName}</span>}
            {game.ratingCount > 0 && (
              <span className="inline-flex shrink-0 items-center gap-0.5 font-semibold text-amber tabular-nums">
                <DockIcon name="star" filled className="h-2.5 w-2.5" />
                {game.ratingAvg.toFixed(1)}
              </span>
            )}
          </div>
        </div>

        <span
          ref={playBadgeRef}
          className="hidden h-7 w-7 translate-x-1.5 shrink-0 items-center justify-center rounded-lg bg-primary text-white opacity-0 shadow-md sm:inline-flex"
        >
          <DockIcon name="play" filled className="ml-0.5 h-3 w-3" />
        </span>
      </div>
    </Link>
  );
}
