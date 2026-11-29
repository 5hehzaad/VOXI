import React, { useState, useEffect } from 'react';

function formatINRShort(amount) {
  if (amount >= 10000000) {
    return `₹${(amount / 10000000).toFixed(2)} Cr`;
  }
  if (amount >= 100000) {
    return `₹${(amount / 100000).toFixed(2)} L`;
  }
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

export default function RestockDashboard() {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [approved, setApproved] = useState(false);
  const [garageCount, setGarageCount] = useState(1000);

  useEffect(() => {
    let active = true;
    fetch('/api/restock-summary')
      .then((res) => res.json())
      .then((data) => {
        if (active) {
          setSummary(data);
          setLoading(false);
        }
      })
      .catch((err) => {
        console.error('Restock summary fetch error:', err);
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const items = summary?.items || [];
  const totalQty = items.reduce((sum, i) => sum + i.qty, 0);
  const totalMRP = summary?.totalMRP || 0;
  const totalVoxiDeliver = summary?.totalVoxiDeliver || 0;
  const mechanicSavings = summary?.mechanicSavings || 0;
  const voxiMargin = summary?.voxiMargin || 0;

  // Use live depletion if parts exist, otherwise realistic single-garage daily baseline (₹1,000 GMV, ₹120 savings, ₹150 margin @ 15%)
  const hasLiveDepletion = items.length > 0 && totalVoxiDeliver > 0;
  const dailyGmvPerGarage = hasLiveDepletion ? totalVoxiDeliver : 1000;
  const dailySavingsPerGarage = hasLiveDepletion ? mechanicSavings : 120;
  const dailyMarginPerGarage = hasLiveDepletion ? voxiMargin : 150;

  const monthlyGmv = dailyGmvPerGarage * 30 * garageCount;
  const monthlySavings = dailySavingsPerGarage * 30 * garageCount;
  const monthlyMargin = dailyMarginPerGarage * 30 * garageCount;

  const promptText = hasLiveDepletion
    ? `Ustaad ji, aaj aapne ${totalQty} parts use kiye (MRP ₹${totalMRP.toLocaleString(
        'en-IN'
      )}) — kal subah 8 baje dukaan pe bhijwa dein ₹${mechanicSavings.toLocaleString(
        'en-IN'
      )} saste mein (sirf ₹${totalVoxiDeliver.toLocaleString('en-IN')})?`
    : `Ustaad ji, aaj aapne ye parts use kiye — kal subah 8 baje dukaan pe bhijwa dein ₹120 saste mein? (Add parts in Live Workshop to see live SKU aggregation!)`;

  const waUrl = `https://wa.me/?text=${encodeURIComponent(summary?.whatsappMessage || promptText)}`;

  return (
    <div style={{ maxWidth: 1240, margin: '0 auto', padding: '24px clamp(16px, 3vw, 32px) 64px' }}>
      {/* Section Header */}
      <div style={{ marginBottom: 28 }}>
        <div className="pill pill-mint" style={{ marginBottom: 10 }}>
          📦 8:00 PM Automated B2B Supply Chain
        </div>
        <h1 style={{ fontSize: 'clamp(28px, 4vw, 44px)', fontWeight: 800, lineHeight: 1.1 }}>
          8 PM B2B{' '}
          <em style={{ fontFamily: 'var(--serif-it)', fontStyle: 'italic', fontWeight: 400, color: '#034f46' }}>
            Restock
          </em>{' '}
          Engine
        </h1>
        <p style={{ color: '#4a4a43', fontSize: 15, marginTop: 8 }}>
          Real-time spare parts depletion aggregated across all bays — pooled at 8 PM for wholesale morning delivery.
        </p>
      </div>

      {/* KPI Summary Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: 16,
          marginBottom: 24,
        }}
      >
        <div className="voxi-card" style={{ padding: 20 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: '#8c8c80', textTransform: 'uppercase' }}>
            Total Parts Consumed
          </div>
          <div style={{ fontSize: 30, fontWeight: 800, marginTop: 6 }}>{totalQty}</div>
          <div style={{ fontSize: 12, color: '#4a4a43', marginTop: 4 }}>{items.length} unique SKUs</div>
        </div>

        <div className="voxi-card" style={{ padding: 20 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: '#8c8c80', textTransform: 'uppercase' }}>
            Local Market MRP
          </div>
          <div style={{ fontSize: 30, fontWeight: 800, marginTop: 6 }}>₹{totalMRP.toLocaleString('en-IN')}</div>
          <div style={{ fontSize: 12, color: '#4a4a43', marginTop: 4 }}>Counter retail value</div>
        </div>

        <div className="voxi-card" style={{ padding: 20, background: '#f6f6e0' }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: '#034f46', textTransform: 'uppercase' }}>
            Mechanic Saves (Morning Delivery)
          </div>
          <div style={{ fontSize: 30, fontWeight: 800, color: '#034f46', marginTop: 6 }}>
            ₹{mechanicSavings.toLocaleString('en-IN')}
          </div>
          <div style={{ fontSize: 12, color: '#4a4a43', marginTop: 4 }}>
            VOXI Rate: ₹{totalVoxiDeliver.toLocaleString('en-IN')}
          </div>
        </div>

        <div className="voxi-card" style={{ padding: 20, background: '#121211', color: '#ffffeb', borderColor: '#121211' }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: '#6bd49f', textTransform: 'uppercase' }}>
            VOXI B2B Margin (~15%)
          </div>
          <div style={{ fontSize: 30, fontWeight: 800, color: '#6bd49f', marginTop: 6 }}>
            ₹{voxiMargin.toLocaleString('en-IN')}
          </div>
          <div style={{ fontSize: 12, color: '#c9c9b8', marginTop: 4 }}>Net take-home per garage/day</div>
        </div>
      </div>

      {/* Depletion Table + 8 PM WhatsApp Prompt */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: 20,
          marginBottom: 24,
        }}
      >
        {/* Table */}
        <div className="voxi-card" style={{ overflow: 'hidden', gridColumn: 'span 1' }}>
          <div style={{ padding: '16px 20px', background: '#f6f6e0', borderBottom: '1.5px solid #e4e4d0', fontWeight: 800 }}>
            Daily Depleted Spare Parts Ledger
          </div>

          {loading ? (
            <div style={{ padding: 24, color: '#8c8c80', fontSize: 14 }}>Loading restock summary...</div>
          ) : items.length === 0 ? (
            <div style={{ padding: 32, textAlign: 'center', color: '#8c8c80', fontSize: 14 }}>
              No parts consumed yet today — run a Hinglish voice command in <strong>Live Workshop</strong> to see real-time B2B restock aggregation!
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ background: '#ffffeb', borderBottom: '1px solid #e4e4d0', textAlign: 'left', color: '#4a4a43' }}>
                    <th style={{ padding: '12px 16px' }}>OEM Part & SKU</th>
                    <th style={{ padding: '12px 12px' }}>Qty</th>
                    <th style={{ padding: '12px 12px' }}>Market MRP</th>
                    <th style={{ padding: '12px 12px' }}>VOXI Delivery</th>
                    <th style={{ padding: '12px 16px' }}>B2B Margin</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => {
                    const mrpLine = item.mrp * item.qty;
                    const voxiLine = item.voxiDeliverPrice * item.qty;
                    const marginLine = (item.voxiDeliverPrice - item.wholesalePrice) * item.qty;
                    const savingsLine = mrpLine - voxiLine;
                    return (
                      <tr key={item.sku} style={{ borderBottom: '1px solid #e4e4d0' }}>
                        <td style={{ padding: '12px 16px' }}>
                          <div style={{ fontWeight: 700, color: '#1a1a1a' }}>{item.oemName}</div>
                          <div style={{ fontSize: 11, color: '#8c8c80', fontFamily: 'monospace' }}>{item.sku}</div>
                        </td>
                        <td style={{ padding: '12px 12px', fontWeight: 700 }}>{item.qty}</td>
                        <td style={{ padding: '12px 12px', color: '#8c8c80' }}>₹{mrpLine}</td>
                        <td style={{ padding: '12px 12px', fontWeight: 700, color: '#034f46' }}>
                          ₹{voxiLine}{' '}
                          <span style={{ fontSize: 11, color: '#4a4a43', fontWeight: 500 }}>
                            (-₹{savingsLine})
                          </span>
                        </td>
                        <td style={{ padding: '12px 16px', fontWeight: 700, color: '#1a1a1a' }}>
                          <span className="pill pill-mint">+₹{marginLine}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* 8 PM WhatsApp Restock Prompt Card */}
        <div
          className="voxi-card"
          style={{
            padding: 24,
            background: '#f6f6e0',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: 16,
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <span style={{ fontWeight: 800, fontSize: 16, color: '#034f46' }}>
                📲 8:00 PM Auto-Restock Prompt
              </span>
              <span className={approved ? 'pill pill-mint' : 'pill pill-orange'}>
                {approved ? '✅ Dispatch Scheduled 8 AM' : '⏳ Awaiting Mechanic Reply'}
              </span>
            </div>

            <div
              style={{
                background: '#ffffff',
                border: '1.5px solid #e4e4d0',
                borderRadius: 16,
                padding: 16,
                fontSize: 14,
                lineHeight: 1.55,
                color: '#1a1a1a',
              }}
            >
              “{promptText}”
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button
              onClick={() => setApproved(true)}
              disabled={approved}
              style={{
                flex: 1,
                background: approved ? '#6bd49f' : '#34d399',
                color: '#1a1a1a',
                border: '1.5px solid #1a1a1a',
                borderRadius: 12,
                padding: '12px 18px',
                fontWeight: 800,
                fontSize: 13,
                cursor: approved ? 'default' : 'pointer',
                fontFamily: 'inherit',
              }}
            >
              {approved ? '✅ Order Confirmed! Delivery by 8 AM' : '✅ Simulate Mechanic Approval'}
            </button>

            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                background: '#121211',
                color: '#ffffeb',
                borderRadius: 12,
                padding: '12px 18px',
                fontWeight: 700,
                fontSize: 13,
                textDecoration: 'none',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              Open WhatsApp ↗
            </a>
          </div>
        </div>
      </div>

      {/* Interactive Unit Economics Simulator */}
      <div className="voxi-card" style={{ padding: 28 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
          <div>
            <h2 style={{ fontSize: 22, fontWeight: 800 }}>📊 Unit Economics Simulator</h2>
            <p style={{ fontSize: 13, color: '#8c8c80', marginTop: 4 }}>
              {hasLiveDepletion
                ? `Extrapolating from today's live garage run-rate (₹${dailyGmvPerGarage.toLocaleString('en-IN')}/day × 30 days)`
                : 'Using standard 2W roadside workshop daily baseline (₹1,000/day GMV, ₹120 savings, ₹150 VOXI margin × 30 days)'}
            </p>
          </div>
          <span
            style={{
              background: '#f0d7ff',
              color: '#1a1a1a',
              padding: '8px 18px',
              borderRadius: 999,
              fontSize: 16,
              fontWeight: 800,
            }}
          >
            {garageCount.toLocaleString('en-IN')} Garages
          </span>
        </div>

        <input
          type="range"
          min={10}
          max={10000}
          step={10}
          value={garageCount}
          onChange={(e) => setGarageCount(Number(e.target.value))}
          style={{ width: '100%', accentColor: '#034f46', cursor: 'pointer', marginBottom: 22 }}
        />

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: 16,
          }}
        >
          <div style={{ background: '#f6f6e0', borderRadius: 16, padding: 18, border: '1px solid #e4e4d0' }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: '#4a4a43', textTransform: 'uppercase' }}>
              Projected Monthly GMV
            </div>
            <div style={{ fontSize: 28, fontWeight: 800, color: '#1a1a1a', marginTop: 6 }}>
              {formatINRShort(monthlyGmv)}
            </div>
          </div>

          <div style={{ background: '#f6f6e0', borderRadius: 16, padding: 18, border: '1px solid #e4e4d0' }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: '#034f46', textTransform: 'uppercase' }}>
              Monthly Mechanic Savings
            </div>
            <div style={{ fontSize: 28, fontWeight: 800, color: '#034f46', marginTop: 6 }}>
              {formatINRShort(monthlySavings)}
            </div>
          </div>

          <div style={{ background: '#121211', borderRadius: 16, padding: 18, color: '#ffffeb' }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: '#6bd49f', textTransform: 'uppercase' }}>
              VOXI Monthly Gross Margin
            </div>
            <div style={{ fontSize: 28, fontWeight: 800, color: '#6bd49f', marginTop: 6 }}>
              {formatINRShort(monthlyMargin)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
