import { ImageResponse } from 'next/og';

export const alt = 'PlayDock — Tactical Instant HTML5 & WebGL Games Deck';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '64px 72px',
          background: '#101317',
          color: '#F2F5F8',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
          <svg width="60" height="60" viewBox="2 2 60 60" fill="none">
            <polygon
              points="12,4 52,4 60,12 60,52 52,60 12,60 4,52 4,12"
              fill="#14181E"
              stroke="#2A3340"
              strokeWidth="1.5"
            />
            <path
              d="M11 28V14L17 8H47L53 14V21L49 18.5V15.5L45.5 12H18.5L15 15.5V28H11Z"
              fill="#EEF2F6"
            />
            <polygon points="18,16 22,14 22,45 18,43" fill="#D44D05" />
            <polygon points="36,39 46,33 46,44 44,46 36,46" fill="#FF6B1A" />
            <path
              d="M22 14H36L56 26.5L32 41H27V46H22V14ZM28 21.5V33.5L41 26.5L28 21.5Z"
              fill="#FF6B1A"
            />
            <path
              d="M10 33L13.5 30H16V45.5L18.5 48H25L31 42.5V40H39L41 42V45.5L43.5 48H48V32.5L51 30.5L54 33.5V51L48 57H16L10 51V33Z"
              fill="#EEF2F6"
            />
            <circle cx="32" cy="52" r="3.4" fill="#14C8B0" fillOpacity="0.28" />
            <circle cx="32" cy="52" r="2" fill="#14C8B0" />
          </svg>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: 30, fontWeight: 800, letterSpacing: '-0.02em', color: '#F2F5F8' }}>
              PLAYDOCK
            </span>
            <span style={{ fontSize: 16, fontWeight: 600, color: '#14C8B0' }}>
              TACTICAL HTML5 &amp; WEBGL DECK
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ fontSize: 66, fontWeight: 800, lineHeight: 1.1, letterSpacing: '-0.025em' }}>
            Instant Browser Games Deck
          </div>
          <div style={{ fontSize: 28, color: '#94A0B2', lineHeight: 1.4 }}>
            Zero Downloads · Cross-Origin Sandbox · Desktop &amp; Touch Ready
          </div>
        </div>

        <div style={{ display: 'flex', gap: 14 }}>
          {['Action & Arcade', 'Racing 3D', 'Shooting', 'Puzzle', 'GameDistribution'].map((tag, i) => (
            <div
              key={tag}
              style={{
                padding: '10px 22px',
                borderRadius: 8,
                background: i === 0 ? '#FF6B1A' : '#191E26',
                border: i === 0 ? '1px solid #FF6B1A' : '1px solid #28313E',
                fontSize: 20,
                fontWeight: 700,
                color: i === 0 ? '#FFFFFF' : '#F2F5F8',
              }}
            >
              {tag}
            </div>
          ))}
        </div>
      </div>
    ),
    { ...size },
  );
}
