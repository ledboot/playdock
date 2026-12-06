import * as React from 'react';
import { cn } from '@/lib/utils';

/**
 * Vector reconstruction of the Nano Banana 2 PlayDock brand mark:
 * - Titanium chamfered top arch & U-dock cradle (#F2F5F8 / current dock color)
 * - Signal Blaze Orange (#FF6B1A) "P" Play-Prism cartridge with machined left bevel (#D44D05)
 * - Glacier Teal (#14C8B0) LED power indicator on the dock base
 */
export function PlayDockLogoMark({
  className,
   cartridgeClassName,
  ledClassName,
}: {
  className?: string;
  cartridgeClassName?: string;
  ledClassName?: string;
}) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn('h-9 w-9 shrink-0', className)}
    >
      {/* Machined Gunmetal Backing Plate */}
      <polygon
        points="12,4 52,4 60,12 60,52 52,60 12,60 4,52 4,12"
        fill="#14181E"
        stroke="#2A3340"
        strokeWidth="1.5"
      />

      {/* Top Chamfered Cartridge Arch */}
      <path
        d="M11 28V14L17 8H47L53 14V21L49 18.5V15.5L45.5 12H18.5L15 15.5V28H11Z"
        fill="#EEF2F6"
      />

      {/* Inner Orange Cartridge Body + Right-Piercing Play Prism "P" */}
      <g className={cartridgeClassName}>
        {/* Left Machined Bevel */}
        <polygon points="18,16 22,14 22,45 18,43" fill="#D44D05" />
        {/* Lower Right Cartridge Corner */}
        <polygon points="36,39 46,33 46,44 44,46 36,46" fill="#FF6B1A" />
        {/* Bold Geometric Play-P Prism */}
        <path
          d="M22 14H36L56 26.5L32 41H27V46H22V14ZM28 21.5V33.5L41 26.5L28 21.5Z"
          fill="#FF6B1A"
        />
      </g>

      {/* Bottom Chamfered U-Dock Cradle + Center Latch */}
      <path
        d="M10 33L13.5 30H16V45.5L18.5 48H25L31 42.5V40H39L41 42V45.5L43.5 48H48V32.5L51 30.5L54 33.5V51L48 57H16L10 51V33Z"
        fill="#EEF2F6"
      />

      {/* Glacier Teal Dock Status LED */}
      <circle cx="32" cy="52" r="3.4" fill="#14C8B0" fillOpacity="0.28" className={ledClassName} />
      <circle cx="32" cy="52" r="2" fill="#14C8B0" />
    </svg>
  );
}

export type DockIconName =
  | 'dock-home'
  | 'trending'
  | 'newest'
  | 'mobile'
  | 'gd-globe'
  | 'originals'
  | 'saved'
  | 'clock'
  | 'grid'
  | 'cat-action'
  | 'cat-shooter'
  | 'cat-racing'
  | 'cat-puzzle'
  | 'cat-sports'
  | 'cat-adventure'
  | 'cat-casual'
  | 'cat-reflex'
  | 'cat-brain'
  | 'cat-cards'
  | 'sidebar-toggle'
  | 'search'
  | 'play'
  | 'star'
  | 'fullscreen'
  | 'exit-fullscreen'
  | 'reload'
  | 'external'
  | 'report'
  | 'share'
  | 'trash'
  | 'sort'
  | 'sun'
  | 'moon'
  | 'lang'
  | 'close'
  | 'chevron-left'
  | 'chevron-right'
  | 'keyboard'
  | 'mouse'
  | 'gamepad';

export function pickCategoryDockIcon(slug: string): DockIconName {
  if (slug.includes('arcade') || slug.includes('action')) return 'cat-action';
  if (slug.includes('shoot') || slug.includes('space')) return 'cat-shooter';
  if (slug.includes('puzzle') || slug.includes('strategy')) return 'cat-puzzle';
  if (slug.includes('racing') || slug.includes('driv')) return 'cat-racing';
  if (slug.includes('sport')) return 'cat-sports';
  if (slug.includes('adventure')) return 'cat-adventure';
  if (slug.includes('reflex') || slug.includes('speed')) return 'cat-reflex';
  if (slug.includes('brain') || slug.includes('memory')) return 'cat-brain';
  if (slug.includes('cards') || slug.includes('board')) return 'cat-cards';
  if (slug.includes('casual') || slug.includes('sim')) return 'cat-casual';
  return 'grid';
}

export function pickCategoryHardwareColor(slug: string): string {
  if (slug.includes('arcade') || slug.includes('action')) return '#FF6B1A';
  if (slug.includes('shoot') || slug.includes('space')) return '#38BDF8';
  if (slug.includes('racing') || slug.includes('driv')) return '#FFB020';
  if (slug.includes('puzzle') || slug.includes('strategy')) return '#14C8B0';
  if (slug.includes('sport')) return '#22C55E';
  if (slug.includes('adventure')) return '#FB7185';
  if (slug.includes('reflex') || slug.includes('speed')) return '#FACC15';
  if (slug.includes('brain') || slug.includes('memory')) return '#2DD4BF';
  if (slug.includes('cards') || slug.includes('board')) return '#F97316';
  return '#14C8B0';
}

interface DockIconProps extends React.SVGProps<SVGSVGElement> {
  name: DockIconName;
  filled?: boolean;
}

/**
 * Unified PlayDock 3.0 Chamfered Geometric Icon Family (24x24 grid, 1.9px crisp industrial strokes, 45° chamfers).
 */
export function DockIcon({ name, filled = false, className, ...props }: DockIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="square"
      strokeLinejoin="miter"
      aria-hidden="true"
      className={cn('h-[18px] w-[18px] shrink-0', className)}
      {...props}
    >
      {renderGlyph(name, filled)}
    </svg>
  );
}

function renderGlyph(name: DockIconName, filled: boolean) {
  switch (name) {
    case 'dock-home':
      return (
        <>
          <path d="M4 13V18L6.5 20.5H17.5L20 18V13" />
          <polygon
            points="9,4.5 17.5,9.5 9,14.5"
            fill={filled ? 'currentColor' : 'none'}
          />
          <circle cx="12" cy="17.5" r="1" fill="currentColor" stroke="none" />
        </>
      );

    case 'trending':
      return (
        <>
          <path
            d="M13.5 3L6 13H12L10.5 21L18.5 10.5H12.5L13.5 3Z"
            fill={filled ? 'currentColor' : 'none'}
          />
        </>
      );

    case 'newest':
      return (
        <>
          <polygon
            points="12,3 14.5,9.5 21,12 14.5,14.5 12,21 9.5,14.5 3,12 9.5,9.5"
            fill={filled ? 'currentColor' : 'none'}
          />
        </>
      );

    case 'mobile':
      return (
        <>
          <polygon points="7,2.5 17,2.5 18.5,4 18.5,20 17,21.5 7,21.5 5.5,20 5.5,4" />
          <line x1="10" y1="5.5" x2="14" y2="5.5" />
          <circle cx="12" cy="18" r="1.1" fill="currentColor" stroke="none" />
        </>
      );

    case 'gd-globe':
      return (
        <>
          <polygon points="8,3 16,3 21,8 21,16 16,21 8,21 3,16 3,8" />
          <line x1="3.5" y1="12" x2="20.5" y2="12" />
          <path d="M12 3L9 8.5V15.5L12 21L15 15.5V8.5L12 3Z" />
        </>
      );

    case 'originals':
      return (
        <>
          <polygon points="6,3 18,3 20,5 20,19 18,21 6,21 4,19 4,5" />
          <line x1="8" y1="21" x2="8" y2="18" />
          <line x1="12" y1="21" x2="12" y2="18" />
          <line x1="16" y1="21" x2="16" y2="18" />
          <polygon points="10,8 15.5,11.5 10,15" fill="currentColor" stroke="none" />
        </>
      );

    case 'saved':
      return (
        <polygon
          points="12,20.5 4,12.5 4,7.5 7,4.5 10.5,4.5 12,6.5 13.5,4.5 17,4.5 20,7.5 20,12.5"
          fill={filled ? 'currentColor' : 'none'}
        />
      );

    case 'clock':
      return (
        <>
          <polygon points="8,3 16,3 21,8 21,16 16,21 8,21 3,16 3,8" />
          <polyline points="12,7 12,12.5 15.5,14.5" />
        </>
      );

    case 'grid':
      return (
        <>
          <rect x="3.5" y="3.5" width="7" height="7" />
          <rect x="13.5" y="3.5" width="7" height="7" />
          <rect x="3.5" y="13.5" width="7" height="7" />
          <polygon points="13.5,13.5 20.5,13.5 20.5,18.5 18.5,20.5 13.5,20.5" />
        </>
      );

    case 'cat-action':
      return (
        <>
          <polyline points="4,19 19,4 19,9" />
          <line x1="14" y1="4" x2="19" y2="4" />
          <line x1="6" y1="13" x2="11" y2="18" />
          <polyline points="20,19 5,4 10,4" />
        </>
      );

    case 'cat-shooter':
      return (
        <>
          <polygon points="8.5,3.5 15.5,3.5 20.5,8.5 20.5,15.5 15.5,20.5 8.5,20.5 3.5,15.5 3.5,8.5" />
          <line x1="12" y1="2" x2="12" y2="6.5" />
          <line x1="12" y1="17.5" x2="12" y2="22" />
          <line x1="2" y1="12" x2="6.5" y2="12" />
          <line x1="17.5" y1="12" x2="22" y2="12" />
          <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
        </>
      );

    case 'cat-racing':
      return (
        <>
          <polygon points="8,3 16,3 21,8 21,16 16,21 8,21 3,16 3,8" />
          <line x1="3.8" y1="10.5" x2="20.2" y2="10.5" />
          <line x1="12" y1="13.5" x2="12" y2="20.5" />
          <rect x="9.5" y="10.5" width="5" height="3" fill="currentColor" stroke="none" />
        </>
      );

    case 'cat-puzzle':
      return (
        <>
          <polygon points="12,3 20,7.5 20,16.5 12,21 4,16.5 4,7.5" />
          <polyline points="4,7.5 12,12 20,7.5" />
          <line x1="12" y1="12" x2="12" y2="21" />
        </>
      );

    case 'cat-sports':
      return (
        <>
          <path d="M7 4H17V10.5L14 13.5H10L7 10.5V4Z" />
          <path d="M7 6H4V9.5L7 11" />
          <path d="M17 6H20V9.5L17 11" />
          <line x1="12" y1="13.5" x2="12" y2="19" />
          <line x1="8" y1="19.5" x2="16" y2="19.5" />
        </>
      );

    case 'cat-adventure':
      return (
        <>
          <polygon points="8,3 16,3 21,8 21,16 16,21 8,21 3,16 3,8" />
          <polygon points="15.5,8.5 13.5,13.5 8.5,15.5 10.5,10.5" />
        </>
      );

    case 'cat-casual':
      return (
        <>
          <path d="M9.5 4H14.5V9.5H20V14.5H14.5V20H9.5V14.5H4V9.5H9.5V4Z" />
        </>
      );

    case 'cat-reflex':
      return (
        <>
          <polyline points="13,2.5 5.5,13 12,13 11,21.5 18.5,11 12,11 13,2.5" />
        </>
      );

    case 'cat-brain':
      return (
        <>
          <rect x="6" y="6" width="12" height="12" />
          <rect x="9.5" y="9.5" width="5" height="5" fill="currentColor" stroke="none" />
          <line x1="9" y1="3" x2="9" y2="6" />
          <line x1="15" y1="3" x2="15" y2="6" />
          <line x1="9" y1="18" x2="9" y2="21" />
          <line x1="15" y1="18" x2="15" y2="21" />
          <line x1="3" y1="9" x2="6" y2="9" />
          <line x1="3" y1="15" x2="6" y2="15" />
          <line x1="18" y1="9" x2="21" y2="9" />
          <line x1="18" y1="15" x2="21" y2="15" />
        </>
      );

    case 'cat-cards':
      return (
        <>
          <polygon points="5,5 14,5 15.5,6.5 15.5,19.5 5,19.5" />
          <polyline points="15.5,8 19,8 19,21 9,21 9,19.5" />
          <polygon points="10.2,10 12.4,12.2 10.2,14.4 8,12.2" fill="currentColor" stroke="none" />
        </>
      );

    case 'sidebar-toggle':
      return (
        <>
          <polygon points="3.5,5.5 5.5,3.5 18.5,3.5 20.5,5.5 20.5,18.5 18.5,20.5 5.5,20.5 3.5,18.5" />
          <line x1="9" y1="4" x2="9" y2="20" />
          <line x1="12.5" y1="9.5" x2="17" y2="9.5" />
          <line x1="12.5" y1="14.5" x2="16" y2="14.5" />
        </>
      );

    case 'search':
      return (
        <>
          <polygon points="7.5,3.5 13.5,3.5 17.5,7.5 17.5,13.5 13.5,17.5 7.5,17.5 3.5,13.5 3.5,7.5" />
          <line x1="15.8" y1="15.8" x2="20.5" y2="20.5" />
        </>
      );

    case 'play':
      return (
        <polygon
          points="7,4.5 19.5,12 7,19.5"
          fill={filled ? 'currentColor' : 'none'}
        />
      );

    case 'star':
      return (
        <polygon
          points="12,3 14.8,8.8 21,9.6 16.5,14 17.6,20.3 12,17.3 6.4,20.3 7.5,14 3,9.6 9.2,8.8"
          fill={filled ? 'currentColor' : 'none'}
        />
      );

    case 'fullscreen':
      return (
        <>
          <polyline points="4,9 4,4 9,4" />
          <polyline points="15,4 20,4 20,9" />
          <polyline points="20,15 20,20 15,20" />
          <polyline points="9,20 4,20 4,15" />
        </>
      );

    case 'exit-fullscreen':
      return (
        <>
          <polyline points="9,4 9,9 4,9" />
          <polyline points="15,4 15,9 20,9" />
          <polyline points="20,15 15,15 15,20" />
          <polyline points="4,15 9,15 9,20" />
        </>
      );

    case 'reload':
      return (
        <>
          <polyline points="19.5,8.5 16.5,4.5 7.5,4.5 4,8.5 4,13" />
          <polyline points="19.5,4.5 19.5,9 15,9" />
          <polyline points="4.5,15.5 7.5,19.5 16.5,19.5 20,15.5 20,11" />
          <polyline points="4.5,19.5 4.5,15 9,15" />
        </>
      );

    case 'external':
      return (
        <>
          <polyline points="14,4 20,4 20,10" />
          <line x1="10" y1="14" x2="19.5" y2="4.5" />
          <polyline points="19,14 19,19.5 4.5,19.5 4.5,5 10,5" />
        </>
      );

    case 'report':
      return (
        <>
          <line x1="5" y1="3.5" x2="5" y2="21" />
          <polygon points="5,4.5 18.5,4.5 16,9 18.5,13.5 5,13.5" />
        </>
      );

    case 'trash':
      return (
        <>
          <line x1="4" y1="6" x2="20" y2="6" />
          <polyline points="9,6 9,3.5 15,3.5 15,6" />
          <polygon points="6.5,6 17.5,6 16.5,20.5 7.5,20.5" />
        </>
      );

    case 'share':
      return (
        <>
          <circle cx="18" cy="5.5" r="2.6" />
          <circle cx="6" cy="12" r="2.6" />
          <circle cx="18" cy="18.5" r="2.6" />
          <line x1="8.3" y1="10.8" x2="15.7" y2="6.7" />
          <line x1="8.3" y1="13.2" x2="15.7" y2="17.3" />
        </>
      );

    case 'sort':
      return (
        <>
          <polyline points="7,17 7,4" />
          <polyline points="3.5,7.5 7,4 10.5,7.5" />
          <polyline points="17,7 17,20" />
          <polyline points="13.5,16.5 17,20 20.5,16.5" />
        </>
      );

    case 'sun':
      return (
        <>
          <polygon points="9.5,7.5 14.5,7.5 16.5,9.5 16.5,14.5 14.5,16.5 9.5,16.5 7.5,14.5 7.5,9.5" />
          <line x1="12" y1="2.5" x2="12" y2="5" />
          <line x1="12" y1="19" x2="12" y2="21.5" />
          <line x1="2.5" y1="12" x2="5" y2="12" />
          <line x1="19" y1="12" x2="21.5" y2="12" />
        </>
      );

    case 'moon':
      return (
        <path d="M19.5 14.5L15 19.5H8.5L4.5 15.5V9L9.5 4C8.5 7 9 11 11.5 13.5C14 16 17 16 19.5 14.5Z" />
      );

    case 'lang':
      return (
        <>
          <line x1="3" y1="6" x2="14" y2="6" />
          <line x1="8.5" y1="3.5" x2="8.5" y2="6" />
          <path d="M5.5 6C6 10 8.5 13 12.5 15" />
          <path d="M11.5 6C10.5 10 8 13 4 15" />
          <polyline points="12.5,20.5 16.5,10.5 20.5,20.5" />
          <line x1="14" y1="17.5" x2="19" y2="17.5" />
        </>
      );

    case 'close':
      return (
        <>
          <line x1="5.5" y1="5.5" x2="18.5" y2="18.5" />
          <line x1="18.5" y1="5.5" x2="5.5" y2="18.5" />
        </>
      );

    case 'chevron-left':
      return <polyline points="14.5,5.5 8,12 14.5,18.5" />;

    case 'chevron-right':
      return <polyline points="9.5,5.5 16,12 9.5,18.5" />;

    case 'keyboard':
      return (
        <>
          <polygon points="3,6 21,6 21,18 3,18" />
          <line x1="6.5" y1="10" x2="8.5" y2="10" />
          <line x1="11" y1="10" x2="13" y2="10" />
          <line x1="15.5" y1="10" x2="17.5" y2="10" />
          <line x1="8" y1="14.5" x2="16" y2="14.5" />
        </>
      );

    case 'mouse':
      return (
        <>
          <polygon points="8.5,3.5 15.5,3.5 17.5,5.5 17.5,18.5 15.5,20.5 8.5,20.5 6.5,18.5 6.5,5.5" />
          <line x1="12" y1="3.5" x2="12" y2="10" />
        </>
      );

    case 'gamepad':
      return (
        <>
          <polygon points="5,6.5 19,6.5 21.5,10 20,18 16.5,18 14.5,15 9.5,15 7.5,18 4,18 2.5,10" />
          <line x1="6.5" y1="11" x2="9.5" y2="11" />
          <line x1="8" y1="9.5" x2="8" y2="12.5" />
          <circle cx="15.5" cy="10.2" r="1" fill="currentColor" stroke="none" />
          <circle cx="17.5" cy="12" r="1" fill="currentColor" stroke="none" />
        </>
      );
  }
}
