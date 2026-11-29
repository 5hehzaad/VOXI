import React, { useState, useRef, useEffect, useCallback } from 'react';
import AudioWaveform from './AudioWaveform';

export default function NightVoiceConsole({
  onResolve,
  onOpenSmartIntake,
  lastResolution,
  activeBay,
  healthStatus,
  isResolving,
}) {
  const [inputMode, setInputMode] = useState('wispr'); // 'wispr' | 'mic'
  const [commandText, setCommandText] = useState('');
  const [flashPill, setFlashPill] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [audioReadback, setAudioReadback] = useState(true);
  const [autoSendDictation, setAutoSendDictation] = useState(true);
  const [dictationPending, setDictationPending] = useState(false);
  const [showKeyInput, setShowKeyInput] = useState(false);
  const [groqKey, setGroqKey] = useState(() => sessionStorage.getItem('groqApiKey') || '');
  const [hoveredChip, setHoveredChip] = useState(null);
  const [hoveredCard, setHoveredCard] = useState(null);
  const [pulseWave, setPulseWave] = useState(false);

  const inputRef = useRef(null);
  const debounceRef = useRef(null);
  const prevLengthRef = useRef(0);
  const recognitionRef = useRef(null);
  const audioCtxRef = useRef(null);
  const analyserRef = useRef(null);
  const streamRef = useRef(null);
  const lastSpokenRef = useRef('');

  useEffect(() => {
    if (inputMode === 'wispr' && inputRef.current) {
      inputRef.current.focus();
    }
  }, [inputMode]);

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch (e) {
          /* ignore */
        }
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (audioCtxRef.current) {
        audioCtxRef.current.close();
      }
    };
  }, []);

  const speakHindi = useCallback((text) => {
    if (!text || !window.speechSynthesis) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'hi-IN';
      utter.rate = 1.02;
      window.speechSynthesis.speak(utter);
    } catch (e) {
      /* ignore TTS errors */
    }
  }, []);

  // Auto-speak & pulse waveform when a new resolution arrives
  useEffect(() => {
    if (!lastResolution) return;
    setPulseWave(true);
    const t = setTimeout(() => setPulseWave(false), 1600);

    const token = `${lastResolution.hindiConfirmation}-${lastResolution.latencyMs}-${lastResolution.grandTotal}`;
    if (audioReadback && lastResolution.hindiConfirmation && lastSpokenRef.current !== token) {
      lastSpokenRef.current = token;
      speakHindi(lastResolution.hindiConfirmation);
    }
    return () => clearTimeout(t);
  }, [lastResolution, audioReadback, speakHindi]);

  const submitCommand = useCallback(
    (text, source = 'wispr_flow') => {
      const clean = (text || '').trim();
      if (!clean) return;
      if (debounceRef.current) clearTimeout(debounceRef.current);
      setDictationPending(false);
      onResolve(clean, source);
      setCommandText('');
      prevLengthRef.current = 0;
      if (source === 'wispr_flow') {
        setFlashPill(true);
        setTimeout(() => setFlashPill(false), 2000);
      }
    },
    [onResolve]
  );

  const handleInputChange = useCallback(
    (e) => {
      const val = e.target.value;
      const delta = val.length - prevLengthRef.current;
      prevLengthRef.current = val.length;
      setCommandText(val);

      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
        debounceRef.current = null;
      }

      // Only auto-submit on large dictation/paste bursts (e.g. Wispr Flow injecting a sentence),
      // NEVER while typing character-by-character so pausing mid-sentence never interrupts you.
      if (autoSendDictation && delta >= 10 && val.trim().length >= 10) {
        setDictationPending(true);
        debounceRef.current = setTimeout(() => {
          setDictationPending(false);
          submitCommand(val, 'wispr_flow');
        }, 1600);
      } else {
        setDictationPending(false);
      }
    },
    [autoSendDictation, submitCommand]
  );

  const handleKeyDown = useCallback(
    (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (debounceRef.current) clearTimeout(debounceRef.current);
        submitCommand(commandText, 'wispr_flow');
      }
    },
    [commandText, submitCommand]
  );

  const startMic = useCallback(async () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert('Web Speech API is not supported in this browser. Try Chrome or Edge, or use Wispr Flow / stress-test chips.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      audioCtxRef.current = audioCtx;
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      analyserRef.current = analyser;

      const recognition = new SpeechRecognition();
      recognition.lang = 'hi-IN';
      recognition.interimResults = true;
      recognition.continuous = false;
      recognitionRef.current = recognition;

      recognition.onresult = (event) => {
        let transcript = '';
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        setLiveTranscript(transcript);
        if (event.results[event.results.length - 1].isFinal && transcript.trim()) {
          onResolve(transcript.trim(), 'web_mic');
        }
      };

      recognition.onend = () => {
        setIsRecording(false);
        setLiveTranscript('');
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((t) => t.stop());
          streamRef.current = null;
        }
        if (audioCtxRef.current) {
          audioCtxRef.current.close();
          audioCtxRef.current = null;
        }
        analyserRef.current = null;
      };

      recognition.onerror = () => {
        setIsRecording(false);
      };

      recognition.start();
      setIsRecording(true);
    } catch (err) {
      console.error('Mic access denied:', err);
    }
  }, [onResolve]);

  const stopMic = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {
        /* ignore */
      }
    }
  }, []);

  const handleGroqKeySave = useCallback((val) => {
    setGroqKey(val);
    if (val.trim()) {
      sessionStorage.setItem('groqApiKey', val.trim());
    } else {
      sessionStorage.removeItem('groqApiKey');
    }
  }, []);

  const stressChips = [
    'Activa 3402 mein katori aur aage ka brake liner daal de, labour 250',
    'Splendor 1234 mein clutch tar, plug cap aur Castrol oil jod do',
    'Bullet 5678 mein piche ka chimta, shocker seal aur disc pad likh, labour 400',
    '3402 ka WhatsApp bill kholo',
  ];

  const pillActive = { background: '#ffffeb', color: '#121211' };
  const pillInactive = { background: 'rgba(255,255,255,0.1)', color: '#c9c9b8' };
  const isKeyMissing = !healthStatus || healthStatus.keyStatus === 'key_not_set';

  const rawActivePlate = activeBay ? (activeBay.registration || activeBay.regNumber || 'UNSCANNED-BAY') : 'NO-BAY';
  const cleanActivePlate = rawActivePlate.length > 16 ? `${rawActivePlate.slice(0, 16)}` : rawActivePlate;

  return (
    <section
      className="wf-night"
      style={{
        padding: 'clamp(28px, 4vw, 44px) clamp(16px, 3vw, 48px) 16px',
        maxWidth: 1320,
        margin: '0 auto',
      }}
    >
      <div style={{ maxWidth: 1180, margin: '0 auto' }}>
        {/* Top Row: Eyebrow + Clean Active Fallback Bay Plate Badge */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
            marginBottom: 14,
          }}
        >
          <span
            style={{
              background: 'rgba(240, 215, 255, 0.14)',
              border: '1px solid rgba(240, 215, 255, 0.28)',
              color: '#f0d7ff',
              borderRadius: 999,
              padding: '5px 14px',
              fontSize: 12,
              fontWeight: 700,
              letterSpacing: '0.03em',
            }}
          >
            🎙️ VOXI Voice-to-SKU Garage Console
          </span>

          {activeBay && (
            <span
              style={{
                background: 'rgba(52, 211, 153, 0.15)',
                border: '1px solid rgba(52, 211, 153, 0.3)',
                color: '#6bd49f',
                borderRadius: 999,
                padding: '5px 14px',
                fontSize: 12,
                fontWeight: 700,
                fontFamily: 'monospace',
              }}
            >
              Active Fallback Bay: {cleanActivePlate}
            </span>
          )}
        </div>

        {/* Editorial Headline */}
        <h1
          style={{
            fontSize: 'clamp(30px, 4.4vw, 52px)',
            fontWeight: 800,
            marginBottom: 8,
            lineHeight: 1.08,
            letterSpacing: '-0.025em',
          }}
        >
          Speak the slang. Bill the{' '}
          <em
            style={{
              fontFamily: 'var(--serif-it)',
              fontStyle: 'italic',
              fontWeight: 400,
              color: '#f0d7ff',
            }}
          >
            truth.
          </em>
        </h1>

        <p style={{ color: '#c9c9b8', fontSize: 15, marginBottom: 22 }}>
          Hinglish street-mechanic slang → OEM SKUs, itemized GST-ready bills, and 8 PM B2B restock in under 15ms.
        </p>

        {/* HERO SINGLE PRIMARY LAUNCHER: Scan Number Plate + Voice Intake */}
        <div
          role="button"
          tabIndex={0}
          onClick={onOpenSmartIntake}
          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onOpenSmartIntake()}
          onMouseEnter={() => setHoveredCard('intake')}
          onMouseLeave={() => setHoveredCard(null)}
          style={{
            cursor: 'pointer',
            borderRadius: 22,
            padding: '20px 24px',
            marginBottom: 22,
            border: '1.5px solid #f0d7ff',
            background:
              'radial-gradient(60% 110% at 12% 20%, rgba(240, 215, 255, 0.16), transparent 65%), radial-gradient(70% 90% at 90% 80%, rgba(3, 79, 70, 0.45), transparent 70%), rgba(255, 255, 255, 0.05)',
            boxShadow:
              hoveredCard === 'intake'
                ? '0 14px 36px rgba(240, 215, 255, 0.18)'
                : '0 6px 20px rgba(0, 0, 0, 0.25)',
            transform: hoveredCard === 'intake' ? 'translateY(-3px)' : 'none',
            transition: 'all 0.3s cubic-bezier(.16, 1, .3, 1)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 18,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, flex: 1, minWidth: 260 }}>
            <div
              style={{
                width: 52,
                height: 52,
                borderRadius: 16,
                background: '#f0d7ff',
                color: '#1a1a1a',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                <circle cx="12" cy="13" r="4" />
              </svg>
            </div>

            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 21, fontWeight: 800, color: '#ffffeb', lineHeight: 1.2 }}>
                  Scan Number Plate + Voice Intake
                </span>
                <span
                  style={{
                    background: 'rgba(240, 215, 255, 0.18)',
                    border: '1px solid rgba(240, 215, 255, 0.4)',
                    color: '#f0d7ff',
                    borderRadius: 999,
                    padding: '3px 10px',
                    fontSize: 10.5,
                    fontWeight: 800,
                    letterSpacing: '0.05em',
                  }}
                >
                  NEW VEHICLE INTAKE
                </span>
              </div>
              <div style={{ fontSize: 13.5, fontWeight: 600, color: '#f0d7ff', marginBottom: 6 }}>
                नई गाड़ी आई? प्लेट की फोटो खींचें और बोलें — गाड़ी नंबर, मॉडल, प्रॉब्लम और पार्ट्स अपने आप भर जाएंगे
              </div>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#c9c9b8' }}>
                📸 Snap Plate <span style={{ color: '#f0d7ff' }}>→</span> 🎙️ Speak Model &amp; Problem{' '}
                <span style={{ color: '#f0d7ff' }}>→</span> ✅ Auto Job Card
              </div>
            </div>
          </div>

          <span
            style={{
              background: '#f0d7ff',
              color: '#1a1a1a',
              borderRadius: 999,
              padding: '12px 22px',
              fontSize: 13.5,
              fontWeight: 800,
              whiteSpace: 'nowrap',
            }}
          >
            Open Camera &amp; Voice Intake →
          </span>
        </div>

        {/* Mode Toggle Pills + Settings Row */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
            marginBottom: 14,
          }}
        >
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              onClick={() => setInputMode('wispr')}
              style={{
                ...(inputMode === 'wispr' ? pillActive : pillInactive),
                borderRadius: 999,
                padding: '8px 18px',
                fontWeight: 700,
                fontSize: 13,
                border: 'none',
                cursor: 'pointer',
                fontFamily: 'inherit',
              }}
            >
              ⚡ Wispr Flow Direct Mode
            </button>
            <button
              onClick={() => setInputMode('mic')}
              style={{
                ...(inputMode === 'mic' ? pillActive : pillInactive),
                borderRadius: 999,
                padding: '8px 18px',
                fontWeight: 700,
                fontSize: 13,
                border: 'none',
                cursor: 'pointer',
                fontFamily: 'inherit',
              }}
            >
              🎙️ Live Web Mic
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button
              onClick={() => setAutoSendDictation(!autoSendDictation)}
              title="Auto-submit when Wispr Flow injects a full dictated sentence (never interrupts manual typing)"
              style={{
                background: 'rgba(255,255,255,0.08)',
                border: '1px solid rgba(255,255,255,0.14)',
                borderRadius: 999,
                padding: '5px 14px',
                color: autoSendDictation ? '#f0d7ff' : '#c9c9b8',
                fontSize: 12,
                fontWeight: 600,
                cursor: 'pointer',
                fontFamily: 'inherit',
              }}
            >
              {autoSendDictation ? '⚡ Auto-Send Dictation: ON' : '⌨️ Manual Enter Only'}
            </button>

            <button
              onClick={() => setAudioReadback(!audioReadback)}
              style={{
                background: 'rgba(255,255,255,0.08)',
                border: '1px solid rgba(255,255,255,0.14)',
                borderRadius: 999,
                padding: '5px 14px',
                color: audioReadback ? '#6bd49f' : '#c9c9b8',
                fontSize: 12,
                fontWeight: 600,
                cursor: 'pointer',
                fontFamily: 'inherit',
              }}
            >
              {audioReadback ? '🔊 Hindi Readback On' : '🔇 Hindi Readback Off'}
            </button>

            <span
              style={{
                background: 'rgba(255,255,255,0.08)',
                borderRadius: 999,
                padding: '5px 12px',
                fontSize: 11,
                color: '#c9c9b8',
              }}
            >
              {groqKey
                ? '☁️ Browser Groq Key Active'
                : isKeyMissing
                ? 'Cloud LLM Key Not Set · Running Local Slang Engine'
                : '☁️ Server Groq Cloud Active'}
            </span>

            <button
              onClick={() => setShowKeyInput(!showKeyInput)}
              title="Optional: Add temporary Groq API key in browser session"
              style={{
                background: 'rgba(255,255,255,0.08)',
                border: '1px solid rgba(255,255,255,0.14)',
                borderRadius: 999,
                color: '#ffffeb',
                cursor: 'pointer',
                fontSize: 12,
                padding: '5px 10px',
                fontFamily: 'inherit',
              }}
            >
              ⚙️ Key
            </button>

            {showKeyInput && (
              <input
                type="password"
                value={groqKey}
                onChange={(e) => handleGroqKeySave(e.target.value)}
                placeholder="Optional Groq key (session only)..."
                style={{
                  padding: '6px 12px',
                  fontSize: 12,
                  background: 'rgba(255,255,255,0.1)',
                  border: '1px solid rgba(255,255,255,0.2)',
                  borderRadius: 999,
                  color: '#ffffeb',
                  outline: 'none',
                  fontFamily: 'inherit',
                  width: 210,
                }}
              />
            )}
          </div>
        </div>

        {/* Command Input Bar */}
        {inputMode === 'wispr' ? (
          <div>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <input
                ref={inputRef}
                type="text"
                value={commandText}
                onChange={handleInputChange}
                onKeyDown={handleKeyDown}
                placeholder='Hold Ctrl+Win for Wispr Flow, or type Hinglish (e.g. "Activa 3402 mein katori daal, labour 200")...'
                style={{
                  flex: 1,
                  minWidth: 260,
                  padding: '16px 20px',
                  fontSize: 16,
                  background: 'rgba(255,255,255,0.08)',
                  border: '1.5px solid rgba(255,255,255,0.18)',
                  borderRadius: 16,
                  color: '#ffffeb',
                  outline: 'none',
                  fontFamily: 'inherit',
                }}
              />
              <button
                onClick={() => {
                  if (debounceRef.current) clearTimeout(debounceRef.current);
                  submitCommand(commandText, 'text');
                }}
                disabled={!commandText.trim() || isResolving}
                style={{
                  background: commandText.trim() ? '#f0d7ff' : 'rgba(255,255,255,0.1)',
                  color: commandText.trim() ? '#1a1a1a' : '#8c8c80',
                  border: 'none',
                  borderRadius: 14,
                  padding: '16px 22px',
                  fontSize: 14,
                  fontWeight: 800,
                  cursor: commandText.trim() ? 'pointer' : 'not-allowed',
                  fontFamily: 'inherit',
                  whiteSpace: 'nowrap',
                }}
              >
                {isResolving ? 'Resolving...' : 'Resolve SKU ↵'}
              </button>
            </div>

            {dictationPending && (
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  marginTop: 10,
                  marginRight: 8,
                  background: '#ffa946',
                  color: '#1a1a1a',
                  borderRadius: 999,
                  padding: '5px 14px',
                  fontSize: 12,
                  fontWeight: 700,
                }}
              >
                <span>⚡ Wispr dictation detected — sending in 1.6s (type to keep editing)</span>
                <button
                  onClick={() => {
                    if (debounceRef.current) clearTimeout(debounceRef.current);
                    setDictationPending(false);
                  }}
                  style={{
                    background: '#121211',
                    color: '#ffffeb',
                    border: 'none',
                    borderRadius: 999,
                    padding: '2px 8px',
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
              </div>
            )}

            {flashPill && (
              <div
                style={{
                  display: 'inline-block',
                  marginTop: 10,
                  background: '#f0d7ff',
                  color: '#1a1a1a',
                  borderRadius: 999,
                  padding: '5px 14px',
                  fontSize: 12,
                  fontWeight: 700,
                }}
              >
                ⚡ Captured via Wispr Flow · Auto-submitted
              </div>
            )}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, padding: '10px 0' }}>
            <button
              onClick={isRecording ? stopMic : startMic}
              style={{
                width: 68,
                height: 68,
                borderRadius: '50%',
                background: isRecording ? '#ff6c4c' : 'rgba(255,255,255,0.12)',
                border: isRecording ? '2px solid #ffffeb' : '1.5px solid rgba(255,255,255,0.22)',
                cursor: 'pointer',
                fontSize: 26,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 0.2s ease',
              }}
            >
              {isRecording ? '⏹️' : '🎙️'}
            </button>
            <span style={{ fontSize: 13, color: isRecording ? '#ff6c4c' : '#c9c9b8', fontWeight: 600 }}>
              {isRecording
                ? liveTranscript || 'Listening in Hindi / Hinglish (hi-IN)... Tap to stop'
                : 'Tap microphone and speak in Hinglish'}
            </span>
          </div>
        )}

        {/* 4 One-Click Hinglish Stress-Test Chips */}
        <div style={{ marginTop: 16 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#8c8c80', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>
            1-Click Hinglish Stress Tests
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {stressChips.map((chip, i) => (
              <button
                key={i}
                onClick={() => onResolve(chip, 'preset')}
                onMouseEnter={() => setHoveredChip(i)}
                onMouseLeave={() => setHoveredChip(null)}
                style={{
                  background: hoveredChip === i ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.06)',
                  border: '1px solid rgba(255,255,255,0.14)',
                  borderRadius: 12,
                  padding: '9px 14px',
                  color: '#ffffeb',
                  fontSize: 12.5,
                  cursor: 'pointer',
                  textAlign: 'left',
                  fontFamily: 'inherit',
                  transition: 'background 0.15s ease',
                }}
              >
                “{chip}”
              </button>
            ))}
          </div>
        </div>

        {/* Live Slang-to-SKU Resolution Strip */}
        {lastResolution && (
          <div
            style={{
              background: 'rgba(255,255,255,0.06)',
              border: '1px solid rgba(255,255,255,0.12)',
              borderRadius: 16,
              padding: 16,
              marginTop: 16,
            }}
          >
            {(lastResolution.resolvedItems || []).length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 10 }}>
                {lastResolution.resolvedItems.map((item, i) => (
                  <div
                    key={i}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      fontSize: 14,
                      flexWrap: 'wrap',
                    }}
                  >
                    <span style={{ color: '#c9c9b8' }}>Spoken</span>
                    <span
                      style={{
                        background: '#f0d7ff',
                        color: '#1a1a1a',
                        padding: '2px 10px',
                        borderRadius: 999,
                        fontWeight: 700,
                        fontSize: 12,
                      }}
                    >
                      "{item.slangUsed}"
                    </span>
                    <span style={{ color: '#34d399', fontWeight: 700 }}>➔</span>
                    <span style={{ color: '#ffffeb', fontWeight: 700 }}>
                      {item.oemName}
                      {item.qty > 1 ? ` ×${item.qty}` : ''}
                    </span>
                    <span style={{ color: '#8c8c80', fontFamily: 'monospace', fontSize: 12 }}>
                      ({item.sku})
                    </span>
                    <span style={{ color: '#6bd49f', fontWeight: 700 }}>· ₹{item.mrp * (item.qty || 1)}</span>
                  </div>
                ))}
              </div>
            )}

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <span
                  style={{
                    background: 'rgba(52,211,153,0.2)',
                    color: '#34d399',
                    borderRadius: 999,
                    padding: '4px 12px',
                    fontSize: 12,
                    fontWeight: 700,
                  }}
                >
                  ⚡ {lastResolution.latencyMs ?? 5}ms ·{' '}
                  {lastResolution.engineUsed === 'groq_llama_3_3' ? 'Groq LLaMA 3.3' : 'Local Engine'}
                </span>

                {lastResolution.hindiConfirmation && (
                  <span style={{ fontSize: 13, color: '#ffffeb' }}>
                    {lastResolution.hindiConfirmation}
                  </span>
                )}
              </div>

              {lastResolution.hindiConfirmation && (
                <button
                  onClick={() => speakHindi(lastResolution.hindiConfirmation)}
                  style={{
                    background: '#ffbcf2',
                    border: 'none',
                    borderRadius: 999,
                    padding: '5px 14px',
                    color: '#1a1a1a',
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                  }}
                >
                  🔊 Replay Hindi
                </button>
              )}
            </div>
          </div>
        )}

        {/* Audio Waveform */}
        <div style={{ marginTop: 18 }}>
          <AudioWaveform
            isActive={isRecording}
            isPulsing={isResolving || pulseWave}
            analyserNode={analyserRef.current}
          />
        </div>
      </div>
    </section>
  );
}
