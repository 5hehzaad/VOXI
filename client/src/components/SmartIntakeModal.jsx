import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createWorker } from 'tesseract.js';

const SAMPLE_PLATES = [
  { plate: 'MP 04 CJ 8821', formatted: 'MP-04-CJ-8821', city: 'Bhopal, MP', type: '2W' },
  { plate: 'MH 12 DE 4590', formatted: 'MH-12-DE-4590', city: 'Pune, MH', type: '4W' },
  { plate: 'KA 01 MJ 2219', formatted: 'KA-01-MJ-2219', city: 'Bengaluru, KA', type: '2W' },
];

const INTAKE_PRESETS = [
  'Honda Activa 6G hai, aage ka brake kam lag raha hai aur handle jam hai, brake liner aur katori daalna hai',
  'Maruti Swift car hai, pickup kam ho gaya hai aur engine se awaaz aa rahi hai, clutch plate aur Castrol oil check karna hai',
  'Royal Enfield Classic 350 hai, piche ka shocker leak kar raha hai aur chain dhili hai, shocker seal aur chain kit badalna hai',
];

function drawSamplePlateCanvas(plateText) {
  const canvas = document.createElement('canvas');
  canvas.width = 420;
  canvas.height = 110;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 420, 110);
  ctx.strokeStyle = '#121211';
  ctx.lineWidth = 5;
  ctx.strokeRect(4, 4, 412, 102);
  ctx.fillStyle = '#0041ca';
  ctx.fillRect(8, 8, 48, 94);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('IND', 32, 66);
  ctx.fillStyle = '#121211';
  ctx.font = 'bold 38px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(plateText, 238, 68);
  return canvas.toDataURL('image/png');
}

function preprocessImageForOcr(sourceImgOrVideo, isVideo) {
  const canvas = document.createElement('canvas');
  const w = isVideo ? sourceImgOrVideo.videoWidth || 640 : sourceImgOrVideo.naturalWidth || 640;
  const h = isVideo ? sourceImgOrVideo.videoHeight || 360 : sourceImgOrVideo.naturalHeight || 360;
  const targetW = Math.min(800, w);
  const targetH = Math.round((targetW / w) * h);
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  ctx.filter = 'grayscale(100%) contrast(150%)';
  ctx.drawImage(sourceImgOrVideo, 0, 0, targetW, targetH);
  return canvas.toDataURL('image/jpeg', 0.85);
}

async function runOcrWithTimeout(dataUrl, timeoutMs = 4000) {
  let worker = null;
  const ocrPromise = (async () => {
    worker = await createWorker('eng');
    const { data } = await worker.recognize(dataUrl);
    return data?.text || '';
  })();

  const timeoutPromise = new Promise((_, reject) =>
    setTimeout(() => reject(new Error('OCR timeout')), timeoutMs)
  );

  try {
    return await Promise.race([ocrPromise, timeoutPromise]);
  } finally {
    if (worker) {
      try {
        await worker.terminate();
      } catch (_e) {
        /* ignore */
      }
    }
  }
}

export default function SmartIntakeModal({ isOpen, onClose, dictionary = [], onCreateBay }) {
  // Step 1: Plate state
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [ocrStatus, setOcrStatus] = useState('');
  const [plateSnapshot, setPlateSnapshot] = useState('');
  const [plateNumber, setPlateNumber] = useState('');
  const [rtoLocation, setRtoLocation] = useState('');
  const [plateConfidence, setPlateConfidence] = useState(null);

  // Step 2: Voice / Transcript state
  const [transcript, setTranscript] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [dictationNotice, setDictationNotice] = useState(false);

  // Step 3: Review & Edit Draft state
  const [draft, setDraft] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const recognitionRef = useRef(null);
  const debounceRef = useRef(null);
  const prevLenRef = useRef(0);
  const plateSourceRef = useRef('none');

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  const stopMic = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (_e) {
        /* ignore */
      }
      recognitionRef.current = null;
    }
    setIsRecording(false);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      stopMic();
      if (debounceRef.current) clearTimeout(debounceRef.current);
      setCameraError('');
      setOcrStatus('');
      setPlateSnapshot('');
      setPlateNumber('');
      setRtoLocation('');
      setPlateConfidence(null);
      setTranscript('');
      setDraft(null);
      setIsParsing(false);
      setIsSaving(false);
      setDictationNotice(false);
      prevLenRef.current = 0;
      plateSourceRef.current = 'none';
    }
  }, [isOpen, stopCamera, stopMic]);

  useEffect(() => {
    return () => {
      stopCamera();
      stopMic();
    };
  }, [stopCamera, stopMic]);

  const sendOcrToBackend = useCallback(async (imageBase64, rawOcrText) => {
    const headers = { 'Content-Type': 'application/json' };
    const sessionKey = sessionStorage.getItem('groqApiKey');
    if (sessionKey) headers['x-groq-api-key'] = sessionKey;

    const res = await fetch('/api/intake/ocr-plate', {
      method: 'POST',
      headers,
      body: JSON.stringify({ imageBase64, rawOcrText }),
    });
    const data = await res.json();
    if (data.plateNumber && data.plateNumber !== 'UNSCANNED-BAY') {
      setPlateNumber(data.plateNumber);
      plateSourceRef.current = 'ocr';
    }
    if (data.rtoLocation) setRtoLocation(data.rtoLocation);
    if (data.confidence) setPlateConfidence(data.confidence);
    return data;
  }, []);

  const startCamera = async () => {
    setCameraError('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Camera not available in this browser — use Sample Plates or Upload Photo below.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 50);
    } catch (_err) {
      setCameraError('No webcam permission/device found — use the 3 Zero-Webcam Test Plates or Upload Photo.');
    }
  };

  const handleCapturePlate = async () => {
    if (!videoRef.current) return;
    setOcrStatus('Running plate OCR (4s max)...');
    const dataUrl = preprocessImageForOcr(videoRef.current, true);
    setPlateSnapshot(dataUrl);
    stopCamera();

    let rawText = '';
    try {
      rawText = await runOcrWithTimeout(dataUrl, 4000);
    } catch (_err) {
      rawText = '';
    }
    const result = await sendOcrToBackend(dataUrl, rawText);
    setOcrStatus(
      result.plateNumber
        ? `Detected ${result.plateNumber} (${result.method})`
        : 'Snapshot saved — type/verify plate digits in the HSRP box.'
    );
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setOcrStatus('Scanning uploaded plate photo...');
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = async () => {
        const dataUrl = preprocessImageForOcr(img, false);
        setPlateSnapshot(dataUrl);
        stopCamera();
        let rawText = '';
        try {
          rawText = await runOcrWithTimeout(dataUrl, 4000);
        } catch (_err) {
          rawText = '';
        }
        const result = await sendOcrToBackend(dataUrl, rawText);
        setOcrStatus(
          result.plateNumber
            ? `Detected ${result.plateNumber}`
            : 'Photo loaded — verify plate number below.'
        );
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const handleSamplePlate = async (sample) => {
    stopCamera();
    const snap = drawSamplePlateCanvas(sample.plate);
    setPlateSnapshot(snap);
    setOcrStatus(`Simulated scan: ${sample.formatted} (${sample.city})`);
    await sendOcrToBackend('', sample.plate);
  };

  const handleExtractDetails = useCallback(
    async (textOverride, source = 'wispr_flow') => {
      const textToParse = (textOverride !== undefined ? textOverride : transcript).trim();
      if (!textToParse && !plateNumber.trim()) return;
      setIsParsing(true);
      setDictationNotice(false);
      try {
        const headers = { 'Content-Type': 'application/json' };
        const sessionKey = sessionStorage.getItem('groqApiKey');
        if (sessionKey) headers['x-groq-api-key'] = sessionKey;

        const manualOrScannedPlate =
          plateSourceRef.current === 'manual' || plateSourceRef.current === 'ocr'
            ? plateNumber.trim()
            : '';

        const res = await fetch('/api/intake/parse', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            plateNumber: manualOrScannedPlate,
            transcript: textToParse,
            source,
          }),
        });
        const data = await res.json();
        setDraft({
          registrationNumber: data.registrationNumber || plateNumber || 'UNSCANNED-BAY',
          rtoLocation: data.rtoLocation || rtoLocation || '',
          vehicleModel: data.vehicleModel || 'Two-Wheeler',
          vehicleType: data.vehicleType || '2W',
          customerName: data.customerName || '',
          customerPhone: data.customerPhone || '',
          reportedProblem: data.reportedProblem || '',
          suggestedParts: (data.suggestedParts || []).map((p) => ({ ...p, included: true })),
          estimatedLabour: data.estimatedLabour || 0,
          confidence: data.confidence || { plate: 95, model: 90, problem: 90 },
          hindiConfirmation: data.hindiConfirmation || '',
          engineUsed: data.engineUsed || 'local_deterministic',
        });
        if (
          data.registrationNumber &&
          data.registrationNumber !== 'UNSCANNED-BAY' &&
          plateSourceRef.current !== 'manual' &&
          plateSourceRef.current !== 'ocr'
        ) {
          plateSourceRef.current = 'transcript';
          setPlateNumber(data.registrationNumber);
          if (data.rtoLocation) setRtoLocation(data.rtoLocation);
          if (data.confidence?.plate) setPlateConfidence(data.confidence.plate);
        }
      } catch (err) {
        console.error('Intake parse error:', err);
      } finally {
        setIsParsing(false);
      }
    },
    [transcript, plateNumber, rtoLocation]
  );

  const handleTranscriptChange = (e) => {
    const val = e.target.value;
    const delta = val.length - prevLenRef.current;
    prevLenRef.current = val.length;
    setTranscript(val);

    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }

    // Auto-extract after Wispr Flow / paste dictation bursts (>= 12 chars at once)
    if (delta >= 12 && val.trim().length >= 12) {
      setDictationNotice(true);
      debounceRef.current = setTimeout(() => {
        handleExtractDetails(val, 'wispr_flow');
      }, 800);
    } else {
      setDictationNotice(false);
    }
  };

  const toggleMic = () => {
    if (isRecording) {
      stopMic();
      return;
    }
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert('Speech recognition is unavailable in this browser. Use Wispr Flow, text, or presets.');
      return;
    }
    const rec = new SpeechRecognition();
    rec.lang = 'hi-IN';
    rec.interimResults = true;
    rec.continuous = false;
    recognitionRef.current = rec;
    rec.onresult = (ev) => {
      let text = '';
      for (let i = 0; i < ev.results.length; i++) {
        text += ev.results[i][0].transcript;
      }
      setTranscript(text);
      prevLenRef.current = text.length;
      if (ev.results[ev.results.length - 1].isFinal && text.trim()) {
        handleExtractDetails(text.trim(), 'web_mic');
      }
    };
    rec.onend = () => setIsRecording(false);
    rec.onerror = () => setIsRecording(false);
    rec.start();
    setIsRecording(true);
  };

  const handleConfirmBay = async () => {
    if (!draft) return;
    setIsSaving(true);
    try {
      const selectedItems = (draft.suggestedParts || [])
        .filter((p) => p.included)
        .map((p) => ({
          sku: p.sku,
          oemName: p.oemName,
          slangUsed: p.slangUsed,
          mrp: Number(p.mrp) || 0,
          qty: Number(p.qty) || 1,
        }));

      await onCreateBay({
        registration: draft.registrationNumber.trim().toUpperCase(),
        vehicle: draft.vehicleModel.trim(),
        vehicleType: draft.vehicleType,
        rtoLocation: draft.rtoLocation,
        reportedProblem: draft.reportedProblem.trim(),
        plateSnapshot,
        customerName: draft.customerName.trim() || 'Walk-in Customer',
        customerPhone: draft.customerPhone.trim(),
        items: selectedItems,
        labourCharge: Math.max(0, Number(draft.estimatedLabour) || 0),
      });

      if (window.speechSynthesis) {
        try {
          window.speechSynthesis.cancel();
          const msg = `Naya job card khul gaya: ${draft.registrationNumber}, ${draft.vehicleModel}.`;
          const utter = new SpeechSynthesisUtterance(msg);
          utter.lang = 'hi-IN';
          window.speechSynthesis.speak(utter);
        } catch (_e) {
          /* ignore TTS errors */
        }
      }
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-card"
        onClick={(e) => e.stopPropagation()}
        style={{
          background: '#ffffeb',
          border: '2px solid #1a1a1a',
          borderRadius: 26,
          width: 'min(920px, 95vw)',
          maxHeight: '92vh',
          overflowY: 'auto',
          padding: '24px 26px',
          boxShadow: '0 28px 80px rgba(18, 18, 17, 0.35)',
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: 12,
            marginBottom: 18,
          }}
        >
          <div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 6, flexWrap: 'wrap' }}>
              <span className="pill pill-lav">📸 Smart Gate Intake</span>
              <span className="pill pill-mint">Zero-Key Ready</span>
            </div>
            <h2 style={{ fontSize: 26, fontWeight: 800, color: '#1a1a1a', lineHeight: 1.1 }}>
              Scan Plate +{' '}
              <em style={{ fontFamily: 'var(--serif-it)', fontStyle: 'italic', fontWeight: 400, color: '#034f46' }}>
                Voice
              </em>{' '}
              Intake
            </h2>
            <p style={{ fontSize: 13, color: '#4a4a43', marginTop: 4 }}>
              Capture HSRP number plate, speak the bike/car model & problem in Hinglish, review & open bay in 10 seconds.
            </p>
          </div>

          <button
            onClick={onClose}
            style={{
              background: '#f6f6e0',
              border: '1.5px solid #e4e4d0',
              borderRadius: '50%',
              width: 34,
              height: 34,
              cursor: 'pointer',
              fontSize: 18,
              fontWeight: 700,
              color: '#1a1a1a',
              flexShrink: 0,
            }}
          >
            ×
          </button>
        </div>

        {/* STEP 1: PLATE CAPTURE */}
        <div
          style={{
            background: '#ffffff',
            border: '1.5px solid #e4e4d0',
            borderRadius: 20,
            padding: 18,
            marginBottom: 16,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
            <span style={{ fontSize: 13, fontWeight: 800, letterSpacing: '0.04em', textTransform: 'uppercase' }}>
              Step 1 · Number Plate Capture
            </span>
            {rtoLocation && <span className="pill pill-mint">📍 {rtoLocation}</span>}
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: 16,
              alignItems: 'center',
            }}
          >
            {/* Dark Viewfinder */}
            <div
              className="wf-night"
              style={{
                borderRadius: 16,
                padding: 14,
                minHeight: 170,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              {cameraActive ? (
                <div style={{ position: 'relative', borderRadius: 12, overflow: 'hidden', background: '#000' }}>
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    style={{ width: '100%', maxHeight: 190, objectFit: 'cover', display: 'block' }}
                  />
                  {/* HSRP Alignment Overlay */}
                  <div
                    style={{
                      position: 'absolute',
                      inset: '26% 12%',
                      border: '2px dashed #34d399',
                      borderRadius: 8,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      pointerEvents: 'none',
                      background: 'rgba(18, 18, 17, 0.25)',
                    }}
                  >
                    <span style={{ fontSize: 11, fontWeight: 700, color: '#ffffeb', letterSpacing: '0.08em' }}>
                      IND | MP 04 CJ 8821
                    </span>
                  </div>
                </div>
              ) : plateSnapshot ? (
                <div style={{ textAlign: 'center' }}>
                  <img
                    src={plateSnapshot}
                    alt="Plate snapshot"
                    style={{
                      maxWidth: '100%',
                      maxHeight: 110,
                      borderRadius: 10,
                      border: '1.5px solid rgba(255,255,255,0.2)',
                    }}
                  />
                </div>
              ) : (
                <div
                  style={{
                    border: '1.5px dashed rgba(240, 215, 255, 0.35)',
                    borderRadius: 12,
                    padding: '22px 12px',
                    textAlign: 'center',
                    color: '#c9c9b8',
                    fontSize: 12.5,
                  }}
                >
                  Align Indian HSRP plate inside guide (or pick a Zero-Webcam sample plate)
                </div>
              )}

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {cameraActive ? (
                  <>
                    <button
                      onClick={handleCapturePlate}
                      style={{
                        flex: 1,
                        background: '#34d399',
                        color: '#121211',
                        border: 'none',
                        borderRadius: 999,
                        padding: '8px 14px',
                        fontSize: 12.5,
                        fontWeight: 800,
                        cursor: 'pointer',
                        fontFamily: 'inherit',
                      }}
                    >
                      📸 Capture Plate
                    </button>
                    <button
                      onClick={stopCamera}
                      style={{
                        background: 'rgba(255,255,255,0.12)',
                        color: '#ffffeb',
                        border: 'none',
                        borderRadius: 999,
                        padding: '8px 14px',
                        fontSize: 12,
                        fontWeight: 600,
                        cursor: 'pointer',
                        fontFamily: 'inherit',
                      }}
                    >
                      Stop
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      onClick={startCamera}
                      style={{
                        flex: 1,
                        background: '#f0d7ff',
                        color: '#121211',
                        border: 'none',
                        borderRadius: 999,
                        padding: '8px 14px',
                        fontSize: 12.5,
                        fontWeight: 800,
                        cursor: 'pointer',
                        fontFamily: 'inherit',
                      }}
                    >
                      📷 Open Camera
                    </button>
                    <label
                      style={{
                        background: 'rgba(255,255,255,0.12)',
                        color: '#ffffeb',
                        borderRadius: 999,
                        padding: '8px 14px',
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      📁 Upload Photo
                      <input type="file" accept="image/*" onChange={handleFileUpload} style={{ display: 'none' }} />
                    </label>
                  </>
                )}
              </div>

              {(cameraError || ocrStatus) && (
                <div style={{ fontSize: 11.5, color: cameraError ? '#ffa946' : '#6bd49f' }}>
                  {cameraError || ocrStatus}
                </div>
              )}
            </div>

            {/* HSRP Plate Preview + 3 Zero-Webcam Test Plates */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#4a4a43', marginBottom: 6 }}>
                  Editable HSRP Plate Number
                </div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'stretch',
                    border: '2px solid #121211',
                    borderRadius: 12,
                    overflow: 'hidden',
                    background: '#ffffff',
                  }}
                >
                  <div
                    style={{
                      background: '#0041ca',
                      color: '#ffffff',
                      padding: '10px 12px',
                      fontSize: 12,
                      fontWeight: 800,
                      display: 'flex',
                      alignItems: 'center',
                    }}
                  >
                    IND
                  </div>
                  <input
                    type="text"
                    value={plateNumber}
                    onChange={(e) => {
                      const val = e.target.value.toUpperCase();
                      plateSourceRef.current = val.trim() ? 'manual' : 'none';
                      setPlateNumber(val);
                    }}
                    placeholder="MP-04-CJ-8821"
                    style={{
                      flex: 1,
                      border: 'none',
                      outline: 'none',
                      padding: '10px 14px',
                      fontSize: 18,
                      fontWeight: 800,
                      fontFamily: 'monospace',
                      letterSpacing: '0.08em',
                      color: '#121211',
                      background: 'transparent',
                    }}
                  />
                  {plateConfidence && (
                    <span
                      style={{
                        alignSelf: 'center',
                        marginRight: 10,
                        background: '#6bd49f',
                        color: '#121211',
                        fontSize: 11,
                        fontWeight: 800,
                        padding: '3px 8px',
                        borderRadius: 999,
                      }}
                    >
                      {plateConfidence}% OCR
                    </span>
                  )}
                </div>
              </div>

              <div>
                <div style={{ fontSize: 11.5, fontWeight: 700, color: '#8c8c80', marginBottom: 6 }}>
                  Zero-Webcam Test Plates (1-Click Simulate):
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {SAMPLE_PLATES.map((sp) => (
                    <button
                      key={sp.formatted}
                      onClick={() => handleSamplePlate(sp)}
                      style={{
                        background: '#f6f6e0',
                        border: '1.5px solid #e4e4d0',
                        borderRadius: 10,
                        padding: '6px 10px',
                        fontSize: 11.5,
                        fontWeight: 800,
                        fontFamily: 'monospace',
                        color: '#1a1a1a',
                        cursor: 'pointer',
                      }}
                    >
                      IND | {sp.plate} ({sp.type})
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* STEP 2: VOICE MODEL + PROBLEM EXTRACTION */}
        <div
          className="wf-night"
          style={{
            borderRadius: 20,
            padding: 18,
            marginBottom: 16,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
            <span style={{ fontSize: 13, fontWeight: 800, color: '#f0d7ff', letterSpacing: '0.04em', textTransform: 'uppercase' }}>
              Step 2 · Speak Model, Problem & Needed Parts
            </span>
            <button
              onClick={toggleMic}
              style={{
                background: isRecording ? '#ff6c4c' : 'rgba(255,255,255,0.14)',
                color: '#ffffeb',
                border: 'none',
                borderRadius: 999,
                padding: '6px 14px',
                fontSize: 12,
                fontWeight: 700,
                cursor: 'pointer',
                fontFamily: 'inherit',
              }}
            >
              {isRecording ? '⏹️ Listening (hi-IN)... Tap to Stop' : '🎙️ Live Web Mic'}
            </button>
          </div>

          <div style={{ display: 'flex', gap: 10, alignItems: 'stretch', flexWrap: 'wrap' }}>
            <textarea
              rows={2}
              value={transcript}
              onChange={handleTranscriptChange}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleExtractDetails(transcript, 'text');
                }
              }}
              placeholder='Wispr Flow (Ctrl+Win) or type Hinglish: "Honda Activa 6G hai, aage ka brake kam lag raha hai aur handle jam hai, brake liner aur katori daalna hai"'
              style={{
                flex: 1,
                minWidth: 240,
                padding: '12px 14px',
                borderRadius: 14,
                border: '1.5px solid rgba(255,255,255,0.2)',
                background: 'rgba(255,255,255,0.08)',
                color: '#ffffeb',
                fontSize: 14,
                fontFamily: 'inherit',
                resize: 'vertical',
                outline: 'none',
              }}
            />
            <button
              onClick={() => handleExtractDetails(transcript, 'text')}
              disabled={isParsing || (!transcript.trim() && !plateNumber.trim())}
              style={{
                background: '#f0d7ff',
                color: '#121211',
                border: 'none',
                borderRadius: 14,
                padding: '12px 18px',
                fontSize: 13.5,
                fontWeight: 800,
                cursor: 'pointer',
                fontFamily: 'inherit',
                whiteSpace: 'nowrap',
              }}
            >
              {isParsing ? 'Extracting...' : '✨ Extract Details'}
            </button>
          </div>

          {dictationNotice && (
            <div style={{ fontSize: 11.5, color: '#ffa946', marginTop: 6, fontWeight: 700 }}>
              ⚡ Wispr dictation detected — extracting details automatically...
            </div>
          )}

          {/* 3 One-Click Intake Presets */}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
            {INTAKE_PRESETS.map((preset, idx) => (
              <button
                key={idx}
                onClick={() => {
                  setTranscript(preset);
                  prevLenRef.current = preset.length;
                  handleExtractDetails(preset, 'preset');
                }}
                style={{
                  background: 'rgba(255,255,255,0.08)',
                  border: '1px solid rgba(255,255,255,0.16)',
                  borderRadius: 10,
                  padding: '7px 11px',
                  color: '#ffffeb',
                  fontSize: 11.5,
                  textAlign: 'left',
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                }}
              >
                {idx === 1 ? '🚗 ' : '🏍️ '}“{preset}”
              </button>
            ))}
          </div>
        </div>

        {/* STEP 3: SMART REVIEW & INLINE EDIT CARD */}
        {draft && (
          <div
            style={{
              background: '#ffffff',
              border: '2px solid #1a1a1a',
              borderRadius: 20,
              padding: 20,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 13, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Step 3 · Review & Edit Before Opening Bay
                </span>
                <span className="pill pill-lav">
                  {draft.engineUsed === 'groq_llama_3_3' ? 'Groq LLaMA 3.3 Parsed' : 'Local AI Parsed'}
                </span>
                <span className="pill pill-mint">{draft.confidence?.model || 95}% Match</span>
              </div>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                gap: 14,
                marginBottom: 14,
              }}
            >
              <div>
                <label style={{ fontSize: 12, fontWeight: 700, color: '#4a4a43', display: 'block', marginBottom: 4 }}>
                  Registration Number {draft.rtoLocation ? `(${draft.rtoLocation})` : ''}
                </label>
                <input
                  type="text"
                  value={draft.registrationNumber}
                  onChange={(e) => setDraft({ ...draft, registrationNumber: e.target.value.toUpperCase() })}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    border: '1.5px solid #e4e4d0',
                    borderRadius: 10,
                    background: '#f6f6e0',
                    fontFamily: 'monospace',
                    fontWeight: 700,
                    fontSize: 14,
                  }}
                />
              </div>

              <div>
                <label style={{ fontSize: 12, fontWeight: 700, color: '#4a4a43', display: 'block', marginBottom: 4 }}>
                  Vehicle Model &amp; Type
                </label>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center', minWidth: 0 }}>
                  <input
                    type="text"
                    value={draft.vehicleModel}
                    onChange={(e) => setDraft({ ...draft, vehicleModel: e.target.value })}
                    style={{
                      flex: 1,
                      minWidth: 0,
                      padding: '10px 12px',
                      border: '1.5px solid #e4e4d0',
                      borderRadius: 10,
                      background: '#f6f6e0',
                      fontWeight: 700,
                      fontSize: 14,
                      fontFamily: 'inherit',
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setDraft({ ...draft, vehicleType: '2W' })}
                    style={{
                      padding: '9px 10px',
                      borderRadius: 10,
                      border: '1.5px solid #1a1a1a',
                      background: draft.vehicleType === '2W' ? '#121211' : '#ffffff',
                      color: draft.vehicleType === '2W' ? '#ffffeb' : '#1a1a1a',
                      fontWeight: 700,
                      fontSize: 12,
                      cursor: 'pointer',
                      flexShrink: 0,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    🏍️ 2W
                  </button>
                  <button
                    type="button"
                    onClick={() => setDraft({ ...draft, vehicleType: '4W' })}
                    style={{
                      padding: '9px 10px',
                      borderRadius: 10,
                      border: '1.5px solid #1a1a1a',
                      background: draft.vehicleType === '4W' ? '#121211' : '#ffffff',
                      color: draft.vehicleType === '4W' ? '#ffffeb' : '#1a1a1a',
                      fontWeight: 700,
                      fontSize: 12,
                      cursor: 'pointer',
                      flexShrink: 0,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    🚗 4W
                  </button>
                </div>
              </div>

              <div>
                <label style={{ fontSize: 12, fontWeight: 700, color: '#4a4a43', display: 'block', marginBottom: 4 }}>
                  Customer Name (Optional)
                </label>
                <input
                  type="text"
                  value={draft.customerName}
                  onChange={(e) => setDraft({ ...draft, customerName: e.target.value })}
                  placeholder="Walk-in Customer"
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    border: '1.5px solid #e4e4d0',
                    borderRadius: 10,
                    background: '#f6f6e0',
                    fontSize: 14,
                    fontFamily: 'inherit',
                  }}
                />
              </div>

              <div>
                <label style={{ fontSize: 12, fontWeight: 700, color: '#4a4a43', display: 'block', marginBottom: 4 }}>
                  Customer Phone (Optional)
                </label>
                <input
                  type="tel"
                  value={draft.customerPhone}
                  onChange={(e) => setDraft({ ...draft, customerPhone: e.target.value })}
                  placeholder="9876543210"
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    border: '1.5px solid #e4e4d0',
                    borderRadius: 10,
                    background: '#f6f6e0',
                    fontSize: 14,
                    fontFamily: 'inherit',
                  }}
                />
              </div>
            </div>

            {/* Reported Problem */}
            <div style={{ marginBottom: 14 }}>
              <label style={{ fontSize: 12, fontWeight: 700, color: '#4a4a43', display: 'block', marginBottom: 4 }}>
                🔧 Reported Problem / Complaint (Editable)
              </label>
              <textarea
                rows={2}
                value={draft.reportedProblem}
                onChange={(e) => setDraft({ ...draft, reportedProblem: e.target.value })}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  border: '1.5px solid #ffa946',
                  borderRadius: 12,
                  background: '#fff7e6',
                  fontSize: 14,
                  fontWeight: 600,
                  color: '#1a1a1a',
                  fontFamily: 'inherit',
                }}
              />
            </div>

            {/* Auto-Detected Repair Parts & Estimated Labour */}
            <div style={{ marginBottom: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, flexWrap: 'wrap', gap: 8 }}>
                <span style={{ fontSize: 12.5, fontWeight: 800, color: '#1a1a1a' }}>
                  Auto-Detected Repair Parts ({draft.suggestedParts.filter((p) => p.included).length})
                </span>
                {dictionary.length > 0 && (
                  <select
                    value=""
                    onChange={(e) => {
                      if (!e.target.value) return;
                      const entry = dictionary.find((d) => d.sku === e.target.value);
                      if (!entry) return;
                      setDraft({
                        ...draft,
                        suggestedParts: [
                          ...draft.suggestedParts,
                          {
                            sku: entry.sku,
                            oemName: entry.oemName,
                            slangUsed: entry.slang?.[0] || 'manual',
                            mrp: entry.mrp,
                            qty: 1,
                            matchSource: 'spoken_part',
                            included: true,
                          },
                        ],
                      });
                    }}
                    style={{
                      padding: '5px 10px',
                      borderRadius: 999,
                      border: '1.5px solid #e4e4d0',
                      background: '#f6f6e0',
                      fontSize: 12,
                      fontWeight: 700,
                      fontFamily: 'inherit',
                    }}
                  >
                    <option value="">+ Add Part from Dictionary</option>
                    {dictionary.map((d) => (
                      <option key={d.sku} value={d.sku}>
                        {d.slang?.[0]} → {d.oemName} (₹{d.mrp})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {draft.suggestedParts.map((part, idx) => (
                  <div
                    key={`${part.sku}-${idx}`}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      padding: '8px 12px',
                      borderRadius: 12,
                      border: '1px solid #e4e4d0',
                      background: part.included ? '#ffffeb' : '#f5f5f0',
                      opacity: part.included ? 1 : 0.55,
                      flexWrap: 'wrap',
                    }}
                  >
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', flex: 1 }}>
                      <input
                        type="checkbox"
                        checked={part.included}
                        onChange={(e) => {
                          const updated = [...draft.suggestedParts];
                          updated[idx] = { ...updated[idx], included: e.target.checked };
                          setDraft({ ...draft, suggestedParts: updated });
                        }}
                      />
                      <span style={{ fontWeight: 700, fontSize: 13.5 }}>{part.oemName}</span>
                      <span
                        className={part.matchSource === 'symptom_inferred' ? 'pill pill-pink' : 'pill pill-lav'}
                        style={{ fontSize: 10.5, padding: '2px 8px' }}
                      >
                        {part.matchSource === 'symptom_inferred' ? 'Symptom Suggested' : `Spoken "${part.slangUsed}"`}
                      </span>
                    </label>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ fontSize: 12, color: '#8c8c80' }}>₹</span>
                      <input
                        type="number"
                        min={0}
                        value={part.mrp}
                        onChange={(e) => {
                          const updated = [...draft.suggestedParts];
                          updated[idx] = { ...updated[idx], mrp: Number(e.target.value) || 0 };
                          setDraft({ ...draft, suggestedParts: updated });
                        }}
                        style={{
                          width: 72,
                          padding: '4px 8px',
                          borderRadius: 8,
                          border: '1px solid #e4e4d0',
                          fontWeight: 700,
                          fontSize: 13,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Footer: Estimated Labour + Confirm CTA */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', paddingTop: 12, borderTop: '1px solid #e4e4d0' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 13, fontWeight: 700, color: '#4a4a43' }}>Estimated Labour ₹</span>
                <input
                  type="number"
                  min={0}
                  value={draft.estimatedLabour}
                  onChange={(e) => setDraft({ ...draft, estimatedLabour: Number(e.target.value) || 0 })}
                  style={{
                    width: 90,
                    padding: '7px 10px',
                    borderRadius: 10,
                    border: '1.5px solid #e4e4d0',
                    background: '#ffa946',
                    fontWeight: 800,
                    fontSize: 14,
                    color: '#1a1a1a',
                  }}
                />
              </div>

              <button
                onClick={handleConfirmBay}
                disabled={isSaving}
                style={{
                  background: '#0041ca',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: 999,
                  padding: '12px 26px',
                  fontSize: 14.5,
                  fontWeight: 800,
                  cursor: isSaving ? 'not-allowed' : 'pointer',
                  fontFamily: 'inherit',
                }}
              >
                {isSaving ? 'Opening Service Bay...' : '✅ Confirm & Open Service Bay'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
