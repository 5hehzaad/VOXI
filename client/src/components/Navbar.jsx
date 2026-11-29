import React, { useState } from 'react';

export default function Navbar({
  activeView,
  setActiveView,
  onNewBay,
  onOpenSmartIntake,
  onReset,
  healthStatus,
}) {
  const [ctaHover, setCtaHover] = useState(false);

  const navTabs = [
    { id: 'workshop', label: 'Live Workshop' },
    { id: 'restock', label: '8 PM B2B Restock' },
    { id: 'dictionary', label: 'Slang Dictionary' },
  ];

  const isKeyMissing = !healthStatus || healthStatus.keyStatus === 'key_not_set';

  return (
    <header
      style={{
        position: 'sticky',
        top: 12,
        zIndex: 100,
        padding: '0 clamp(12px, 3vw, 32px)',
        marginBottom: 12,
        pointerEvents: 'none',
      }}
    >
      <nav
        style={{
          maxWidth: 1240,
          margin: '0 auto',
          background: 'rgba(255, 255, 235, 0.88)',
          backdropFilter: 'blur(14px)',
          WebkitBackdropFilter: 'blur(14px)',
          border: '1.5px solid #e4e4d0',
          borderRadius: 999,
          padding: '8px 10px 8px 18px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
          boxShadow: '0 8px 28px rgba(18, 18, 17, 0.08)',
          pointerEvents: 'auto',
        }}
      >
        {/* Brand Wordmark + Waveform Mark */}
        <div
          onClick={() => setActiveView('workshop')}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            cursor: 'pointer',
            userSelect: 'none',
          }}
        >
          <span
            style={{
              width: 32,
              height: 32,
              borderRadius: '50%',
              background: '#121211',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <rect x="4" y="8" width="2.5" height="8" rx="1.25" fill="#f0d7ff" />
              <rect x="10.75" y="4" width="2.5" height="16" rx="1.25" fill="#34d399" />
              <rect x="17.5" y="7" width="2.5" height="10" rx="1.25" fill="#ffa946" />
            </svg>
          </span>
          <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1 }}>
            <span
              style={{
                fontWeight: 800,
                fontSize: 18,
                letterSpacing: '-0.03em',
                color: '#1a1a1a',
              }}
            >
              VOXI
            </span>
            <span style={{ fontSize: 10, fontWeight: 600, color: '#8c8c80', letterSpacing: '0.04em' }}>
              BHARAT GARAGE ERP
            </span>
          </div>
        </div>

        {/* Center Pill Tabs */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 4,
            background: '#f6f6e0',
            padding: 4,
            borderRadius: 999,
            border: '1px solid #e4e4d0',
            flexWrap: 'wrap',
          }}
        >
          {navTabs.map((tab) => {
            const active = activeView === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveView(tab.id)}
                style={{
                  background: active ? '#121211' : 'transparent',
                  color: active ? '#ffffeb' : '#4a4a43',
                  border: 'none',
                  borderRadius: 999,
                  padding: '8px 16px',
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  transition: 'all 0.25s cubic-bezier(.16, 1, .3, 1)',
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Right Actions + Engine Status Badge */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span
            title={
              isKeyMissing
                ? 'Running 100% offline deterministic Hinglish Slang Engine'
                : 'Groq Cloud LLaMA 3.3 configured'
            }
            style={{
              background: isKeyMissing ? '#f6f6e0' : '#d1fae5',
              color: isKeyMissing ? '#4a4a43' : '#034f46',
              border: '1px solid #e4e4d0',
              borderRadius: 999,
              padding: '6px 12px',
              fontSize: 11,
              fontWeight: 600,
              whiteSpace: 'nowrap',
            }}
          >
            {isKeyMissing
              ? 'Cloud LLM Key Not Set · Running Local Slang Engine'
              : 'Groq Cloud LLaMA 3.3 · Active'}
          </span>

          <button
            onClick={onReset}
            title="Reset bays and voice logs to demo seed data"
            style={{
              background: 'transparent',
              color: '#4a4a43',
              border: '1.5px solid #e4e4d0',
              borderRadius: 999,
              padding: '8px 14px',
              fontSize: 12,
              fontWeight: 700,
              cursor: 'pointer',
              fontFamily: 'inherit',
            }}
          >
            ↺ Reset
          </button>

          <button
            onClick={onOpenSmartIntake}
            style={{
              background: '#f0d7ff',
              color: '#1a1a1a',
              border: '1.5px solid #1a1a1a',
              borderRadius: 999,
              padding: '8px 15px',
              fontSize: 12.5,
              fontWeight: 800,
              cursor: 'pointer',
              fontFamily: 'inherit',
            }}
          >
            📸 Scan Plate + Voice Intake
          </button>

          <button
            onClick={onNewBay}
            onMouseEnter={() => setCtaHover(true)}
            onMouseLeave={() => setCtaHover(false)}
            style={{
              background: ctaHover ? '#0033a3' : '#0041ca',
              color: '#ffffff',
              border: 'none',
              borderRadius: 999,
              padding: '9px 18px',
              fontSize: 13,
              fontWeight: 700,
              cursor: 'pointer',
              fontFamily: 'inherit',
              transition: 'background 0.2s ease, transform 0.2s ease',
              transform: ctaHover ? 'translateY(-1px)' : 'none',
            }}
          >
            + New Bike Bay
          </button>
        </div>
      </nav>
    </header>
  );
}
