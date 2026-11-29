import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Navbar from './components/Navbar';
import NightVoiceConsole from './components/NightVoiceConsole';
import BayCard from './components/BayCard';
import SmartIntakeModal from './components/SmartIntakeModal';
import WhatsAppBillModal from './components/WhatsAppBillModal';
import RestockDashboard from './components/RestockDashboard';
import SlangDictionaryView from './components/SlangDictionaryView';
import UstaadModeView from './components/UstaadModeView';

export default function App() {
  const [uiMode, setUiMode] = useState(() => localStorage.getItem('voxi_ui_mode') || 'erp');
  const [activeView, setActiveView] = useState('workshop');

  const handleSetUiMode = useCallback((mode) => {
    setUiMode(mode);
    localStorage.setItem('voxi_ui_mode', mode);
  }, []);
  const [bays, setBays] = useState([]);
  const [voiceLogs, setVoiceLogs] = useState([]);
  const [dictionary, setDictionary] = useState([]);
  const [activeBayId, setActiveBayId] = useState('bay-1');
  const [highlightedBayId, setHighlightedBayId] = useState(null);
  const [healthStatus, setHealthStatus] = useState(null);
  const [lastResolution, setLastResolution] = useState(null);
  const [isResolving, setIsResolving] = useState(false);
  const [showSmartIntake, setShowSmartIntake] = useState(false);
  const [billModalBayId, setBillModalBayId] = useState(null);

  const fetchHealth = useCallback(async () => {
    try {
      const res = await fetch('/api/health');
      const data = await res.json();
      setHealthStatus(data);
    } catch (err) {
      console.error('Health check failed:', err);
    }
  }, []);

  const refreshBays = useCallback(async () => {
    try {
      const res = await fetch('/api/bays');
      const data = await res.json();
      const loadedBays = data.bays || [];
      setBays(loadedBays);
      setVoiceLogs(data.voiceLogs || []);
      if (loadedBays.length > 0 && !loadedBays.some((b) => b.id === activeBayId)) {
        setActiveBayId(loadedBays[0].id);
      }
    } catch (err) {
      console.error('Failed to fetch bays:', err);
    }
  }, [activeBayId]);

  useEffect(() => {
    fetchHealth();
    refreshBays();
    fetch('/api/dictionary')
      .then((r) => r.json())
      .then((d) => Array.isArray(d) && setDictionary(d))
      .catch(() => {});
  }, [fetchHealth, refreshBays]);

  const handleVoiceResolve = useCallback(
    async (transcript, source = 'text', overrideBayId = null) => {
      if (!transcript || !transcript.trim()) return null;
      setIsResolving(true);
      try {
        const headers = { 'Content-Type': 'application/json' };
        const sessionKey = sessionStorage.getItem('groqApiKey');
        if (sessionKey) {
          headers['x-groq-api-key'] = sessionKey;
        }

        const res = await fetch('/api/voice/resolve', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            transcript,
            activeBayId: overrideBayId || activeBayId,
            source,
          }),
        });
        const data = await res.json();
        setLastResolution(data);

        if (Array.isArray(data.bays)) {
          setBays(data.bays);
        }
        if (Array.isArray(data.voiceLogs)) {
          setVoiceLogs(data.voiceLogs);
        }
        if (data.targetBayId) {
          setActiveBayId(data.targetBayId);
          setHighlightedBayId(data.targetBayId);
          setTimeout(() => setHighlightedBayId(null), 1500);
        }
        if (data.openBill && data.targetBayId) {
          setBillModalBayId(data.targetBayId);
        }
        return data;
      } catch (err) {
        console.error('Voice resolve failed:', err);
        return null;
      } finally {
        setIsResolving(false);
      }
    },
    [activeBayId]
  );

  const handleNewBay = useCallback(
    async (payload) => {
      const res = await fetch('/api/bays', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const created = await res.json();
      await refreshBays();
      if (created?.id) {
        setActiveBayId(created.id);
        setHighlightedBayId(created.id);
        setTimeout(() => setHighlightedBayId(null), 1500);
      }
    },
    [refreshBays]
  );

  const handleUpdateBay = useCallback(
    async (id, patch) => {
      await fetch(`/api/bays/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      await refreshBays();
    },
    [refreshBays]
  );

  const handleDeleteBay = useCallback(
    async (id) => {
      await fetch(`/api/bays/${id}`, { method: 'DELETE' });
      await refreshBays();
    },
    [refreshBays]
  );

  const handleResetDemo = useCallback(async () => {
    await fetch('/api/reset', { method: 'POST' });
    setLastResolution(null);
    await refreshBays();
  }, [refreshBays]);

  const handleSpeakTotal = useCallback((bay) => {
    if (!window.speechSynthesis) return;
    const items = bay.items || [];
    const total =
      items.reduce((sum, it) => sum + (it.mrp || 0) * (it.qty || 1), 0) +
      (bay.labourCharge || 0);
    const vehicle = bay.vehicle || bay.vehicleName || 'Gaadi';
    const msg = `${vehicle} ka total bill ${total} rupaye hai.`;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(msg);
      utter.lang = 'hi-IN';
      window.speechSynthesis.speak(utter);
    } catch (e) {
      /* ignore */
    }
  }, []);

  const handleTestInConsole = useCallback(
    (slangWord) => {
      setActiveView('workshop');
      const targetBay = bays.find((b) => b.id === activeBayId) || bays[0];
      const regDigits = targetBay?.registration?.match(/(\d{3,4})/)?.[1] || '3402';
      const cmd = `Activa ${regDigits} mein ${slangWord} daal de`;
      handleVoiceResolve(cmd, 'preset');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [bays, activeBayId, handleVoiceResolve]
  );

  const activeBay = useMemo(
    () => bays.find((b) => b.id === activeBayId) || bays[0] || null,
    [bays, activeBayId]
  );

  const billModalBay = useMemo(
    () => (billModalBayId ? bays.find((b) => b.id === billModalBayId) || null : null),
    [bays, billModalBayId]
  );

  const kpis = useMemo(() => {
    let totalRevenue = 0;
    let collectedRevenue = 0;
    for (const b of bays) {
      const partSum = (b.items || []).reduce((s, it) => s + (it.mrp || 0) * (it.qty || 1), 0);
      const bayTotal = partSum + (b.labourCharge || 0);
      totalRevenue += bayTotal;
      if (b.paid) collectedRevenue += bayTotal;
    }
    const partsRecovered = bays.reduce(
      (sum, b) => sum + (b.items || []).reduce((s, it) => s + (it.qty || 1), 0),
      0
    );
    return {
      activeBays: bays.length,
      totalRevenue,
      collectedRevenue,
      partsRecovered,
      commandsLogged: voiceLogs.length,
    };
  }, [bays, voiceLogs]);

  return (
    <div style={{ minHeight: '100vh', background: 'var(--cream)', color: 'var(--ink)' }}>
      <Navbar
        uiMode={uiMode}
        setUiMode={handleSetUiMode}
        activeView={activeView}
        setActiveView={setActiveView}
        onOpenSmartIntake={() => setShowSmartIntake(true)}
        onReset={handleResetDemo}
      />

      {uiMode === 'ustaad' ? (
        <UstaadModeView
          bays={bays}
          dictionary={dictionary}
          activeBayId={activeBayId}
          onSelectBay={setActiveBayId}
          onResolve={handleVoiceResolve}
          onUpdateBay={handleUpdateBay}
          onOpenSmartIntake={() => setShowSmartIntake(true)}
          onOpenBill={(bayId) => setBillModalBayId(bayId)}
        />
      ) : (
        <>
          {activeView === 'workshop' && (
        <>
          <NightVoiceConsole
            onResolve={handleVoiceResolve}
            onOpenSmartIntake={() => setShowSmartIntake(true)}
            lastResolution={lastResolution}
            activeBay={activeBay}
            healthStatus={healthStatus}
            isResolving={isResolving}
          />

          <main style={{ maxWidth: 1240, margin: '0 auto', padding: '28px clamp(16px, 3vw, 32px) 24px' }}>
            {/* KPI Summary Strip — clean 4-column row */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
                gap: 14,
                marginBottom: 28,
              }}
            >
              <div className="voxi-card" style={{ padding: '18px 20px', background: '#f6f6e0' }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#8c8c80', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  Active Service Bays
                </div>
                <div style={{ fontSize: 28, fontWeight: 800, marginTop: 4 }}>{kpis.activeBays}</div>
              </div>

              <div className="voxi-card" style={{ padding: '18px 20px', background: '#ffffff' }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#8c8c80', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  Today's Billed Revenue
                </div>
                <div style={{ fontSize: 28, fontWeight: 800, color: '#034f46', marginTop: 4 }}>
                  ₹{kpis.totalRevenue.toLocaleString('en-IN')}
                </div>
                <div style={{ fontSize: 11.5, color: '#4a4a43', marginTop: 2 }}>
                  Collected: <strong>₹{kpis.collectedRevenue.toLocaleString('en-IN')}</strong>
                </div>
              </div>

              <div className="voxi-card" style={{ padding: '18px 20px', background: '#ffffff' }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#8c8c80', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  Small Parts Recovered
                </div>
                <div style={{ fontSize: 28, fontWeight: 800, marginTop: 4 }}>
                  {kpis.partsRecovered}{' '}
                  <span style={{ fontSize: 13, fontWeight: 600, color: '#8c8c80' }}>SKUs</span>
                </div>
              </div>

              <div className="voxi-card" style={{ padding: '18px 20px', background: '#ffffff' }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#8c8c80', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  Voice Commands Logged
                </div>
                <div style={{ fontSize: 28, fontWeight: 800, marginTop: 4 }}>{kpis.commandsLogged}</div>
              </div>
            </div>

            {/* Section Header */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'baseline',
                flexWrap: 'wrap',
                gap: 12,
                marginBottom: 16,
              }}
            >
              <h2 style={{ fontSize: 24, fontWeight: 800 }}>
                Live Workshop{' '}
                <em style={{ fontFamily: 'var(--serif-it)', fontStyle: 'italic', fontWeight: 400 }}>
                  Bays
                </em>
              </h2>
              <span style={{ fontSize: 13, color: '#8c8c80' }}>
                Click any bay card to set fallback target · Voice automatically routes by bike number or model
              </span>
            </div>

            {/* Service Bay Cards Grid */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(330px, 1fr))',
                gap: 18,
              }}
            >
              {bays.map((bay, idx) => (
                <BayCard
                  key={bay.id}
                  bay={bay}
                  bayIndex={idx}
                  dictionary={dictionary}
                  isActive={bay.id === activeBayId}
                  isHighlighted={bay.id === highlightedBayId}
                  onSelect={setActiveBayId}
                  onUpdate={handleUpdateBay}
                  onDelete={handleDeleteBay}
                  onWhatsAppBill={(b) => setBillModalBayId(b.id)}
                  onSpeakTotal={handleSpeakTotal}
                />
              ))}
            </div>
          </main>

          {/* Editorial Angled Ticker / Ribbon Strip */}
          <div className="voxi-ribbon-wrap" style={{ marginBottom: 40 }}>
            <div className="voxi-ribbon-dark">
              <span>⚡ WISPR FLOW READY</span>
              <span>•</span>
              <span>📸 HSRP PLATE SCANNER</span>
              <span>•</span>
              <span>25 STREET-SLANG SKUS</span>
              <span>•</span>
              <span>8 PM B2B RESTOCK</span>
              <span>•</span>
              <span>INSTANT UPI QR BILLS</span>
            </div>
            <div className="voxi-ribbon-lav">
              <span>KATORI → CONE SET</span>
              <span>•</span>
              <span>CHIMTA → SWINGARM</span>
              <span>•</span>
              <span>GUTKA → BRAKE SHOE</span>
              <span>•</span>
              <span>GARARI → CHAIN SPROCKET</span>
              <span>•</span>
              <span>TAPPET → VALVE CALIBRATION</span>
            </div>
          </div>
        </>
      )}

          {activeView === 'restock' && <RestockDashboard />}

          {activeView === 'dictionary' && <SlangDictionaryView onTestInConsole={handleTestInConsole} />}
        </>
      )}

      <SmartIntakeModal
        isOpen={showSmartIntake}
        onClose={() => setShowSmartIntake(false)}
        dictionary={dictionary}
        onCreateBay={handleNewBay}
      />

      <WhatsAppBillModal
        isOpen={!!billModalBay}
        onClose={() => setBillModalBayId(null)}
        bay={billModalBay}
        onUpdate={handleUpdateBay}
      />
    </div>
  );
}
