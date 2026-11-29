import React, { useState, useEffect, useMemo } from 'react';

export default function SlangDictionaryView({ onTestInConsole }) {
  const [dictionary, setDictionary] = useState([]);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch('/api/dictionary')
      .then((res) => res.json())
      .then((data) => {
        if (active) {
          setDictionary(Array.isArray(data) ? data : []);
          setLoading(false);
        }
      })
      .catch((err) => {
        console.error('Dictionary fetch error:', err);
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const categories = useMemo(() => {
    const cats = Array.from(new Set(dictionary.map((d) => d.category).filter(Boolean)));
    return ['All', ...cats];
  }, [dictionary]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return dictionary.filter((item) => {
      const catOk = selectedCategory === 'All' || item.category === selectedCategory;
      if (!catOk) return false;
      if (!q) return true;
      const inOem = (item.oemName || '').toLowerCase().includes(q);
      const inSku = (item.sku || '').toLowerCase().includes(q);
      const inHindi = (item.hindiLabel || '').toLowerCase().includes(q);
      const inSlang = (item.slang || []).some((s) => s.toLowerCase().includes(q));
      return inOem || inSku || inHindi || inSlang;
    });
  }, [dictionary, search, selectedCategory]);

  return (
    <div style={{ maxWidth: 1240, margin: '0 auto', padding: '24px clamp(16px, 3vw, 32px) 64px' }}>
      <div style={{ marginBottom: 24 }}>
        <div className="pill pill-lav" style={{ marginBottom: 10 }}>
          📖 25-SKU Bharat Mechanic Lexicon
        </div>
        <h1 style={{ fontSize: 'clamp(28px, 4vw, 44px)', fontWeight: 800, lineHeight: 1.1 }}>
          Mechanic{' '}
          <em style={{ fontFamily: 'var(--serif-it)', fontStyle: 'italic', fontWeight: 400, color: '#034f46' }}>
            Slang
          </em>{' '}
          Dictionary
        </h1>
        <p style={{ color: '#4a4a43', fontSize: 15, marginTop: 8 }}>
          Street-mechanic Hinglish & Devanagari aliases mapped cleanly to OEM SKUs, MRP, and VOXI B2B wholesale rates.
        </p>
      </div>

      {/* Search + Category Filters */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginBottom: 24 }}>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by slang (katori, chimta, gutka), OEM name, or SKU..."
          style={{
            width: '100%',
            maxWidth: 520,
            padding: '13px 20px',
            border: '1.5px solid #e4e4d0',
            borderRadius: 999,
            fontSize: 15,
            background: '#ffffff',
            color: '#1a1a1a',
            outline: 'none',
            fontFamily: 'inherit',
          }}
        />

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {categories.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                style={{
                  background: active ? '#121211' : '#f6f6e0',
                  color: active ? '#ffffeb' : '#1a1a1a',
                  border: '1px solid #e4e4d0',
                  borderRadius: 999,
                  padding: '6px 15px',
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                }}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {loading ? (
        <div style={{ color: '#8c8c80', fontSize: 15 }}>Loading dictionary...</div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
            gap: 16,
          }}
        >
          {filtered.map((item) => (
            <div
              key={item.id}
              className="voxi-card"
              style={{
                padding: 20,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 14,
              }}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <span
                    style={{
                      background: '#f6f6e0',
                      color: '#4a4a43',
                      fontSize: 11,
                      fontWeight: 700,
                      padding: '3px 10px',
                      borderRadius: 999,
                    }}
                  >
                    {item.category}
                  </span>
                  <span style={{ fontSize: 11, color: '#8c8c80', fontFamily: 'monospace', fontWeight: 600 }}>
                    {item.sku}
                  </span>
                </div>

                <div style={{ fontSize: 17, fontWeight: 800, color: '#1a1a1a', marginBottom: 4 }}>
                  {item.oemName}
                </div>
                <div style={{ fontSize: 13, color: '#4a4a43', marginBottom: 12 }}>
                  {item.hindiLabel}
                </div>

                {/* Slang Aliases */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
                  {(item.slang || []).map((alias, idx) => (
                    <span
                      key={idx}
                      style={{
                        background: '#f0d7ff',
                        color: '#1a1a1a',
                        fontSize: 11,
                        fontWeight: 600,
                        padding: '3px 9px',
                        borderRadius: 999,
                      }}
                    >
                      {alias}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    paddingTop: 10,
                    borderTop: '1px solid #e4e4d0',
                    marginBottom: 12,
                    fontSize: 13,
                  }}
                >
                  <div>
                    <span style={{ color: '#8c8c80' }}>MRP </span>
                    <span style={{ fontWeight: 700 }}>₹{item.mrp}</span>
                    {item.voxiDeliverPrice > 0 && (
                      <>
                        <span style={{ color: '#8c8c80' }}> → VOXI </span>
                        <span style={{ fontWeight: 800, color: '#034f46' }}>₹{item.voxiDeliverPrice}</span>
                      </>
                    )}
                  </div>
                  {item.defaultLabour > 0 && (
                    <span className="pill pill-orange" style={{ fontSize: 11, padding: '2px 8px' }}>
                      Labour ₹{item.defaultLabour}
                    </span>
                  )}
                </div>

                <button
                  onClick={() => onTestInConsole(item.slang[0])}
                  style={{
                    width: '100%',
                    background: '#f6f6e0',
                    color: '#1a1a1a',
                    border: '1.5px solid #e4e4d0',
                    borderRadius: 12,
                    padding: '9px 14px',
                    fontSize: 13,
                    fontWeight: 700,
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                  }}
                >
                  🎙️ Test "{item.slang[0]}" in Voice Console
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
