import React, { useRef, useEffect } from 'react';

export default function AudioWaveform({ isActive, isPulsing, analyserNode }) {
  const canvasRef = useRef(null);
  const animFrameRef = useRef(null);
  const idlePhaseRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const barWidth = 2.5;
    const gap = 4;

    const draw = () => {
      const rect = canvas.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;
      ctx.clearRect(0, 0, w, h);

      const barCount = Math.floor(w / (barWidth + gap));

      if (isActive && analyserNode) {
        const dataArray = new Uint8Array(analyserNode.frequencyBinCount);
        analyserNode.getByteFrequencyData(dataArray);

        for (let i = 0; i < barCount; i++) {
          const dataIndex = Math.floor((i / barCount) * dataArray.length);
          const value = dataArray[dataIndex] / 255;
          const barHeight = Math.max(3, value * h * 0.85);

          const x = i * (barWidth + gap);
          const y = (h - barHeight) / 2;

          const gradient = ctx.createLinearGradient(x, y + barHeight, x, y);
          gradient.addColorStop(0, 'rgba(255,255,255,0.35)');
          gradient.addColorStop(1, 'rgba(52,211,153,0.85)');

          ctx.fillStyle = gradient;
          ctx.beginPath();
          ctx.roundRect(x, y, barWidth, barHeight, 1.5);
          ctx.fill();
        }
      } else if (isPulsing) {
        idlePhaseRef.current += 0.14;
        for (let i = 0; i < barCount; i++) {
          const wave1 = Math.sin((i / barCount) * Math.PI * 8 + idlePhaseRef.current);
          const wave2 = Math.cos((i / barCount) * Math.PI * 3 - idlePhaseRef.current * 0.8);
          const norm = ((wave1 + wave2) * 0.25 + 0.5);
          const barHeight = Math.max(4, norm * h * 0.72);

          const x = i * (barWidth + gap);
          const y = (h - barHeight) / 2;

          const gradient = ctx.createLinearGradient(x, y + barHeight, x, y);
          gradient.addColorStop(0, 'rgba(240,215,255,0.45)');
          gradient.addColorStop(1, 'rgba(52,211,153,0.75)');

          ctx.fillStyle = gradient;
          ctx.beginPath();
          ctx.roundRect(x, y, barWidth, barHeight, 1.5);
          ctx.fill();
        }
      } else {
        idlePhaseRef.current += 0.02;
        for (let i = 0; i < barCount; i++) {
          const sine = Math.sin((i / barCount) * Math.PI * 4 + idlePhaseRef.current) * 0.5 + 0.5;
          const barHeight = Math.max(2, sine * h * 0.22);

          const x = i * (barWidth + gap);
          const y = (h - barHeight) / 2;

          ctx.fillStyle = 'rgba(255,255,255,0.14)';
          ctx.beginPath();
          ctx.roundRect(x, y, barWidth, barHeight, 1.5);
          ctx.fill();
        }
      }

      animFrameRef.current = requestAnimationFrame(draw);
    };

    animFrameRef.current = requestAnimationFrame(draw);

    return () => {
      window.removeEventListener('resize', resize);
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
      }
    };
  }, [isActive, isPulsing, analyserNode]);

  return (
    <canvas
      ref={canvasRef}
      style={{
        width: '100%',
        height: '58px',
        display: 'block',
        background: 'transparent',
      }}
    />
  );
}
