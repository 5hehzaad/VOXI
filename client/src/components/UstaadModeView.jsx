import React, { useState, useRef, useEffect, useCallback } from 'react';

export default function UstaadModeView({
  bays = [],
  dictionary = [],
  activeBayId,
  onSelectBay,
  onResolve,
  onUpdateBay,
  onOpenSmartIntake,
  onOpenBill,
}) {
  const [isListening, setIsListening] = useState(false);
  const [liveSpeechText, setLiveSpeechText] = useState('');
  const [wisprText, setWisprText] = useState('');
  const [banner, setBanner] = useState(null); // { message, bayId, addedCount, prevLabour, prevStatus }

  const recognitionRef = useRef(null);
  const debounceRef = useRef(null);
  const prevLenRef = useRef(0);
  const wisprInputRef = useRef(null);
  const topActionRef = useRef(null);

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch (_e) {
          /* ignore */
        }
      }
    };
  }, []);

  const speakHindi = useCallback((text) => {
    if (!text || !window.speechSynthesis) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'hi-IN';
      utter.rate = 0.98;
      window.speechSynthesis.speak(utter);
    } catch (_e) {
      /* ignore TTS errors */
    }
  }, []);

  const getHindiItemName = useCallback(
    (item) => {
      const dict = dictionary.find((d) => d.sku === item.sku);
      if (dict && dict.hindiLabel) return dict.hindiLabel;
      return item.slangUsed || item.oemName || 'सामान';
    },
    [dictionary]
  );

  const runVoiceWithUndo = useCallback(
    async (transcript, source = 'wispr_flow', overrideBayId = null) => {
      const clean = (transcript || '').trim();
      if (!clean) return;

      const targetBefore = bays.find((b) => b.id === (overrideBayId || activeBayId)) || bays[0];
      const prevCount = targetBefore ? (targetBefore.items || []).length : 0;
      const prevLabour = targetBefore ? targetBefore.labourCharge || 0 : 0;
      const prevStatus = targetBefore ? targetBefore.status : 'Inspecting';

      const res = await onResolve(clean, source, overrideBayId || activeBayId);
      if (!res) return;

      const resolvedItems = res.resolvedItems || [];
      if (resolvedItems.length > 0) {
        const labels = resolvedItems.map((it) => {
          const hName = getHindiItemName(it);
          return `${hName} (₹${(it.mrp || 0) * (it.qty || 1)})`;
        });
        const msg = `✅ जुड़ गया: ${labels.join(' + ')}`;
        setBanner({
          message: msg,
          bayId: res.targetBayId,
          addedCount: resolvedItems.length,
          prevLabour,
          prevStatus,
          prevCount,
        });
      } else if (res.labourCharge > 0) {
        setBanner({
          message: `✅ मज़दूरी अपडेट हुई: ₹${res.labourCharge}`,
          bayId: res.targetBayId,
          addedCount: 0,
          prevLabour,
          prevStatus,
          prevCount,
        });
      } else if (res.hindiConfirmation) {
        setBanner({
          message: res.hindiConfirmation,
          bayId: res.targetBayId,
          addedCount: 0,
          prevLabour,
          prevStatus,
          prevCount,
        });
      }
    },
    [bays, activeBayId, onResolve, getHindiItemName]
  );

  const handleUndoBanner = async () => {
    if (!banner || !banner.bayId) return;
    const bay = bays.find((b) => b.id === banner.bayId);
    if (!bay) {
      setBanner(null);
      return;
    }

    // Remove items added in the last command (from the end)
    const countToRemove = banner.addedCount || 0;
    for (let i = 0; i < countToRemove; i++) {
      const idx = (bay.items || []).length - 1 - i;
      if (idx >= 0) {
        await onUpdateBay(bay.id, { removeItemIndex: idx });
      }
    }
    await onUpdateBay(bay.id, {
      labourCharge: banner.prevLabour,
      status: banner.prevStatus,
    });
    setBanner(null);
    speakHindi('आखिरी सामान हटा दिया गया है।');
  };

  const handleRemoveLastItem = async () => {
    const target = bays.find((b) => b.id === activeBayId) || bays[0];
    if (!target || !(target.items || []).length) {
      speakHindi('इस गाड़ी में अभी कोई सामान नहीं जुड़ा है।');
      return;
    }
    const lastIdx = target.items.length - 1;
    const removed = target.items[lastIdx];
    await onUpdateBay(target.id, { removeItemIndex: lastIdx });
    const hName = getHindiItemName(removed);
    setBanner({
      message: `🗑️ हटाया गया: ${hName}`,
      bayId: null,
      addedCount: 0,
    });
    speakHindi(`${hName} हटा दिया गया।`);
  };

  const startOrStopListening = (overrideBayId = null) => {
    if (isListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (_e) {
        /* ignore */
      }
      setIsListening(false);
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      if (wisprInputRef.current) wisprInputRef.current.focus();
      speakHindi('नीचे वाले बॉक्स में बोलकर या लिखकर जोड़ें।');
      return;
    }

    try {
      const rec = new SpeechRecognition();
      rec.lang = 'hi-IN';
      rec.interimResults = true;
      rec.continuous = false;
      recognitionRef.current = rec;

      rec.onresult = (ev) => {
        let txt = '';
        for (let i = 0; i < ev.results.length; i++) {
          txt += ev.results[i][0].transcript;
        }
        setLiveSpeechText(txt);
        if (ev.results[ev.results.length - 1].isFinal && txt.trim()) {
          runVoiceWithUndo(txt.trim(), 'web_mic', overrideBayId);
        }
      };

      rec.onend = () => {
        setIsListening(false);
        setLiveSpeechText('');
      };

      rec.onerror = () => {
        setIsListening(false);
      };

      rec.start();
      setIsListening(true);
    } catch (_err) {
      setIsListening(false);
    }
  };

  const handleWisprChange = (e) => {
    const val = e.target.value;
    const delta = val.length - prevLenRef.current;
    prevLenRef.current = val.length;
    setWisprText(val);

    if (debounceRef.current) clearTimeout(debounceRef.current);
    // Auto-submit after 750ms silence on Wispr Flow dictation bursts (never cut off slow typing)
    if (delta >= 10 && val.trim().length >= 8) {
      debounceRef.current = setTimeout(() => {
        const text = val.trim();
        setWisprText('');
        prevLenRef.current = 0;
        runVoiceWithUndo(text, 'wispr_flow');
      }, 750);
    }
  };

  const handleWisprSubmit = () => {
    if (!wisprText.trim()) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const text = wisprText.trim();
    setWisprText('');
    prevLenRef.current = 0;
    runVoiceWithUndo(text, 'wispr_flow');
  };

  const handleSpeakBayBill = (bay) => {
    const items = bay.items || [];
    const labour = bay.labourCharge || 0;
    const total = items.reduce((s, it) => s + (it.mrp || 0) * (it.qty || 1), 0) + labour;
    const itemLines = items.map((it) => `${getHindiItemName(it)} ${it.mrp} रुपये`).join(', ');
    const vehicle = bay.vehicle || 'गाड़ी';
    const msg =
      items.length > 0
        ? `${vehicle} का बिल: ${itemLines}, मज़दूरी ${labour} रुपये। कुल बिल ${total} रुपये है।`
        : `${vehicle} का कुल बिल ${total} रुपये है।`;
    speakHindi(msg);
  };

  return (
    <div style={{ maxWidth: 1120, margin: '0 auto', padding: '16px clamp(14px, 3vw, 28px) 64px' }}>
      {/* Friendly Hindi Greeting Bar */}
      <div
        style={{
          background: '#121211',
          color: '#ffffeb',
          borderRadius: 22,
          padding: '18px 22px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 14,
          flexWrap: 'wrap',
          marginBottom: 20,
        }}
      >
        <div>
          <div style={{ fontSize: 'clamp(22px, 3vw, 28px)', fontWeight: 800 }}>
            नमस्ते उस्ताद जी 🙏
          </div>
          <div style={{ fontSize: 16, color: '#f0d7ff', marginTop: 2 }}>
            आसान हिंदी आवाज़ से गाड़ी का बिल और सामान जोड़ें
          </div>
        </div>

        <button
          onClick={() =>
            speakHindi('नमस्ते उस्ताद जी, नीचे हरा बटन दबाकर बोलें या नंबर प्लेट की फोटो खींचें')
          }
          style={{
            background: '#ffbcf2',
            color: '#1a1a1a',
            border: 'none',
            borderRadius: 999,
            padding: '12px 22px',
            fontSize: 17,
            fontWeight: 800,
            cursor: 'pointer',
            fontFamily: 'inherit',
          }}
        >
          🔊 कैसे चलाएं?
        </button>
      </div>

      {/* TWO GIANT PRIMARY ACTION CARDS */}
      <div
        ref={topActionRef}
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: 18,
          marginBottom: 22,
        }}
      >
        {/* 1. Giant Mic Card */}
        <div
          style={{
            background: '#ffffff',
            border: isListening ? '3px solid #ff6c4c' : '2px solid #1a1a1a',
            borderRadius: 24,
            padding: 22,
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
            boxShadow: isListening ? '0 0 0 6px rgba(255, 108, 76, 0.2)' : '0 8px 24px rgba(18,18,17,0.06)',
          }}
        >
          <button
            onClick={() => startOrStopListening()}
            style={{
              width: '100%',
              background: isListening ? '#ff6c4c' : '#034f46',
              color: '#ffffeb',
              border: 'none',
              borderRadius: 20,
              padding: '22px 18px',
              fontSize: 22,
              fontWeight: 800,
              cursor: 'pointer',
              fontFamily: 'inherit',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 12,
            }}
          >
            <span style={{ fontSize: 30 }}>{isListening ? '⏹️' : '🎙️'}</span>
            <span>{isListening ? 'सुन रहे हैं... रोकें' : 'बोलें — सामान जोड़ें'}</span>
          </button>

          {isListening && liveSpeechText && (
            <div
              style={{
                background: '#f6f6e0',
                padding: '10px 14px',
                borderRadius: 12,
                fontSize: 17,
                fontWeight: 700,
                textAlign: 'center',
              }}
            >
              “{liveSpeechText}”
            </div>
          )}

          {/* Sleek inline Wispr Flow बोलकर लिखें box */}
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              ref={wisprInputRef}
              type="text"
              value={wisprText}
              onChange={handleWisprChange}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleWisprSubmit();
                }
              }}
              placeholder="⚡ Wispr Flow बोलकर लिखें (जैसे: एक्टिवा 3402 कटोरी)"
              style={{
                flex: 1,
                minWidth: 0,
                padding: '14px 16px',
                borderRadius: 14,
                border: '2px solid #e4e4d0',
                background: '#f6f6e0',
                color: '#1a1a1a',
                fontSize: 16,
                fontWeight: 600,
                fontFamily: 'inherit',
                outline: 'none',
              }}
            />
            <button
              onClick={handleWisprSubmit}
              style={{
                background: '#121211',
                color: '#ffffeb',
                border: 'none',
                borderRadius: 14,
                padding: '0 18px',
                fontSize: 16,
                fontWeight: 800,
                cursor: 'pointer',
                fontFamily: 'inherit',
              }}
            >
              जोड़ें ↵
            </button>
          </div>

          {/* 3 Ultra-simple Hindi/Hinglish quick-tap demo buttons */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <button
              onClick={() =>
                runVoiceWithUndo('Activa 3402 mein katori aur brake liner daal, labour 250', 'preset')
              }
              style={{
                background: '#f6f6e0',
                border: '1.5px solid #e4e4d0',
                borderRadius: 14,
                padding: '12px 14px',
                fontSize: 16,
                fontWeight: 700,
                color: '#1a1a1a',
                textAlign: 'left',
                cursor: 'pointer',
                fontFamily: 'inherit',
              }}
            >
              ⚡ एक्टिवा 3402 — कटोरी + ब्रेक लाइनर
            </button>

            <button
              onClick={() =>
                runVoiceWithUndo('Splendor 1234 mein clutch tar aur castrol oil daal', 'preset')
              }
              style={{
                background: '#f6f6e0',
                border: '1.5px solid #e4e4d0',
                borderRadius: 14,
                padding: '12px 14px',
                fontSize: 16,
                fontWeight: 700,
                color: '#1a1a1a',
                textAlign: 'left',
                cursor: 'pointer',
                fontFamily: 'inherit',
              }}
            >
              ⚡ स्प्लेंडर 1234 — क्लच तार + ऑयल
            </button>

            <button
              onClick={handleRemoveLastItem}
              style={{
                background: '#fff3f0',
                border: '1.5px solid #ff6c4c',
                borderRadius: 14,
                padding: '12px 14px',
                fontSize: 16,
                fontWeight: 700,
                color: '#1a1a1a',
                textAlign: 'left',
                cursor: 'pointer',
                fontFamily: 'inherit',
              }}
            >
              🗑️ गलती से जुड़ा — आखिरी सामान हटाओ
            </button>
          </div>
        </div>

        {/* 2. Giant Camera Card */}
        <button
          onClick={onOpenSmartIntake}
          style={{
            background: '#f0d7ff',
            color: '#1a1a1a',
            border: '2px solid #1a1a1a',
            borderRadius: 24,
            padding: 28,
            cursor: 'pointer',
            fontFamily: 'inherit',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            gap: 14,
            minHeight: 240,
            boxShadow: '0 8px 24px rgba(18,18,17,0.08)',
          }}
        >
          <span style={{ fontSize: 54 }}>📸</span>
          <span style={{ fontSize: 26, fontWeight: 800, lineHeight: 1.2 }}>
            नई गाड़ी — नंबर प्लेट
          </span>
          <span style={{ fontSize: 18, fontWeight: 600, color: '#4a4a43' }}>
            फोटो खींचें और गाड़ी की समस्या बोलें — नया जॉब कार्ड तैयार!
          </span>
          <span
            style={{
              background: '#121211',
              color: '#ffffeb',
              borderRadius: 999,
              padding: '12px 26px',
              fontSize: 18,
              fontWeight: 800,
              marginTop: 4,
            }}
          >
            कैमरा खोलें →
          </span>
        </button>
      </div>

      {/* Mint Green Confirmation Banner + Giant Undo */}
      {banner && (
        <div
          style={{
            background: '#d1fae5',
            border: '2px solid #034f46',
            borderRadius: 20,
            padding: '16px 20px',
            marginBottom: 22,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 14,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ fontSize: 20, fontWeight: 800, color: '#034f46' }}>{banner.message}</div>
          {banner.bayId && (
            <button
              onClick={handleUndoBanner}
              style={{
                background: '#121211',
                color: '#ffffeb',
                border: 'none',
                borderRadius: 999,
                padding: '12px 22px',
                fontSize: 17,
                fontWeight: 800,
                cursor: 'pointer',
                fontFamily: 'inherit',
              }}
            >
              ↩️ वापस हटाओ (Undo)
            </button>
          )}
        </div>
      )}

      {/* SIMPLE VISUAL VEHICLE CARDS */}
      <h2 style={{ fontSize: 24, fontWeight: 800, marginBottom: 14 }}>
        🏍️ वर्कशॉप में खड़ी गाड़ियाँ ({bays.length})
      </h2>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(330px, 1fr))',
          gap: 18,
        }}
      >
        {bays.map((bay) => {
          const items = bay.items || [];
          const labour = bay.labourCharge || 0;
          const total =
            items.reduce((sum, it) => sum + (it.mrp || 0) * (it.qty || 1), 0) + labour;
          const isReady = bay.status === 'Ready for Delivery';
          const isSelected = bay.id === activeBayId;

          return (
            <div
              key={bay.id}
              onClick={() => onSelectBay(bay.id)}
              style={{
                background: '#ffffff',
                border: isSelected ? '2.5px solid #1a1a1a' : '1.5px solid #e4e4d0',
                borderRadius: 24,
                padding: 22,
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 14,
              }}
            >
              <div>
                {/* Plate + 2-color status toggle */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    marginBottom: 12,
                    flexWrap: 'wrap',
                  }}
                >
                  <span
                    style={{
                      background: '#121211',
                      color: '#ffffeb',
                      padding: '6px 14px',
                      borderRadius: 10,
                      fontSize: 16,
                      fontWeight: 800,
                      fontFamily: 'monospace',
                      letterSpacing: '0.06em',
                    }}
                  >
                    {bay.registration || 'नंबर नहीं'}
                  </span>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onUpdateBay(bay.id, {
                        status: isReady ? 'In Progress' : 'Ready for Delivery',
                      });
                    }}
                    style={{
                      background: isReady ? '#6bd49f' : '#ffa946',
                      color: '#1a1a1a',
                      border: '1.5px solid #1a1a1a',
                      borderRadius: 999,
                      padding: '6px 14px',
                      fontSize: 15,
                      fontWeight: 800,
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                    }}
                  >
                    {isReady ? '🟢 गाड़ी तैयार है' : '🟡 काम चालू है'}
                  </button>
                </div>

                {/* Vehicle Icon + Name */}
                <div style={{ fontSize: 22, fontWeight: 800, marginBottom: 12 }}>
                  {bay.vehicleType === '4W' ? '🚗' : '🏍️'} {bay.vehicle || 'गाड़ी'}
                </div>

                {/* Hindi Items + Labour */}
                <div
                  style={{
                    borderTop: '1.5px solid #e4e4d0',
                    borderBottom: '1.5px solid #e4e4d0',
                    padding: '10px 0',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  {items.length === 0 ? (
                    <div style={{ fontSize: 16, color: '#8c8c80' }}>अभी कोई सामान नहीं जुड़ा है</div>
                  ) : (
                    items.map((item, idx) => (
                      <div
                        key={idx}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 10,
                          fontSize: 18,
                          fontWeight: 700,
                        }}
                      >
                        <span>{getHindiItemName(item)}</span>
                        <span style={{ whiteSpace: 'nowrap' }}>
                          ₹{((item.mrp || 0) * (item.qty || 1)).toLocaleString('en-IN')}
                        </span>
                      </div>
                    ))
                  )}

                  {labour > 0 && (
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: 18,
                        fontWeight: 700,
                        color: '#4a4a43',
                        paddingTop: 4,
                      }}
                    >
                      <span>मज़दूरी</span>
                      <span>₹{labour.toLocaleString('en-IN')}</span>
                    </div>
                  )}
                </div>
              </div>

              <div>
                {/* Giant Total */}
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'baseline',
                    marginBottom: 14,
                  }}
                >
                  <span style={{ fontSize: 20, fontWeight: 800 }}>कुल बिल</span>
                  <span style={{ fontSize: 28, fontWeight: 800, color: '#034f46' }}>
                    ₹{total.toLocaleString('en-IN')}
                  </span>
                </div>

                {/* ONLY 3 Clear Icon + Hindi Action Buttons */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSpeakBayBill(bay);
                    }}
                    style={{
                      background: '#ffbcf2',
                      color: '#1a1a1a',
                      border: '1.5px solid #1a1a1a',
                      borderRadius: 14,
                      padding: '12px 10px',
                      fontSize: 16,
                      fontWeight: 800,
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                    }}
                  >
                    🔊 बिल सुनें
                  </button>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenBill(bay.id);
                    }}
                    style={{
                      background: '#121211',
                      color: '#ffffeb',
                      border: 'none',
                      borderRadius: 14,
                      padding: '12px 10px',
                      fontSize: 16,
                      fontWeight: 800,
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                    }}
                  >
                    📲 WhatsApp बिल
                  </button>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectBay(bay.id);
                      if (topActionRef.current) {
                        topActionRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
                      }
                      startOrStopListening(bay.id);
                    }}
                    style={{
                      gridColumn: 'span 2',
                      background: '#034f46',
                      color: '#ffffeb',
                      border: 'none',
                      borderRadius: 14,
                      padding: '13px 12px',
                      fontSize: 17,
                      fontWeight: 800,
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                    }}
                  >
                    ➕ बोलकर जोड़ें
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
