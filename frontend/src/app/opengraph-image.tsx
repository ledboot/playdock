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
          <div
            style={{
              width: 60,
              height: 60,
              borderRadius: 12,
              background: '#14181E',
              border: '3px solid #EEF2F6',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <div
              style={{
                width: 0,
                height: 0,
                borderTop: '13px solid transparent',
                borderBottom: '13px solid transparent',
                borderLeft: '22px solid #FF6B1A',
                marginLeft: 4,
              }}
            />
          </div>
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
