import React, { useState } from 'react';

export default function Navbar({
  uiMode,
  setUiMode,
  activeView,
  setActiveView,
  onOpenSmartIntake,
  onReset,
}) {
  const [ctaHover, setCtaHover] = useState(false);

  const navTabs = [
    { id: 'workshop', label: 'Live Workshop' },
    { id: 'restock', label: '8 PM B2B Restock' },
    { id: 'dictionary', label: 'Slang Dictionary' },
  ];

  const isUstaad = uiMode === 'ustaad';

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
          maxWidth: 1280,
          margin: '0 auto',
          background: 'rgba(255, 255, 235, 0.92)',
          backdropFilter: 'blur(14px)',
          WebkitBackdropFilter: 'blur(14px)',
          border: '1.5px solid #e4e4d0',
          borderRadius: 999,
          padding: '8px 10px 8px 18px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          flexWrap: 'wrap',
          boxShadow: '0 8px 28px rgba(18, 18, 17, 0.08)',
          pointerEvents: 'auto',
        }}
      >
        {/* Left: Brand Wordmark + Waveform Mark */}
        <div
          onClick={() => !isUstaad && setActiveView('workshop')}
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
              {isUstaad ? 'उस्ताद आवाज़ ऐप' : 'BHARAT GARAGE ERP'}
            </span>
          </div>
        </div>

        {/* Center: Mode Switcher + ERP Sub-Tabs */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {/* High-Contrast Mode Switcher */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 4,
              background: '#121211',
              padding: 4,
              borderRadius: 999,
            }}
          >
            <button
              onClick={() => setUiMode('ustaad')}
              style={{
                background: isUstaad ? '#6bd49f' : 'transparent',
                color: isUstaad ? '#121211' : '#ffffeb',
                border: 'none',
                borderRadius: 999,
                padding: '7px 14px',
                fontSize: 12.5,
                fontWeight: 800,
                cursor: 'pointer',
                fontFamily: 'inherit',
                transition: 'all 0.2s ease',
              }}
            >
              🔧 उस्ताद मोड (सरल हिंदी)
            </button>
            <button
              onClick={() => setUiMode('erp')}
              style={{
                background: !isUstaad ? '#f0d7ff' : 'transparent',
                color: !isUstaad ? '#121211' : '#ffffeb',
                border: 'none',
                borderRadius: 999,
                padding: '7px 14px',
                fontSize: 12.5,
                fontWeight: 800,
                cursor: 'pointer',
                fontFamily: 'inherit',
                transition: 'all 0.2s ease',
              }}
            >
              📊 Full ERP (Judge View)
            </button>
          </div>

          {/* Full ERP Navigation Tabs */}
          {!isUstaad && (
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
                      padding: '7px 14px',
                      fontSize: 12.5,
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
          )}
        </div>

        {/* Right: Reset + Primary CTA */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <button
            onClick={onReset}
            title="Reset demo data"
            style={{
              background: 'transparent',
              color: '#4a4a43',
              border: '1.5px solid #e4e4d0',
              borderRadius: 999,
              padding: '8px 13px',
              fontSize: 12,
              fontWeight: 700,
              cursor: 'pointer',
              fontFamily: 'inherit',
            }}
          >
            {isUstaad ? '↺ नया शुरू' : '↺ Reset'}
          </button>

          <button
            onClick={onOpenSmartIntake}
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
            {isUstaad ? '📸 नई गाड़ी जोड़ें' : '📸 Scan Plate + Voice Intake'}
          </button>
        </div>
      </nav>
    </header>
  );
}
