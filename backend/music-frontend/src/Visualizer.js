import React, { useRef, useEffect } from 'react';

const Visualizer = ({ audioRef, isPlaying }) => {
  const canvasRef = useRef(null);
  const animationRef = useRef(null);
  const analyzerRef = useRef(null);

  useEffect(() => {
    if (!audioRef.current || !canvasRef.current) return;

    const audio = audioRef.current;

    // 1. SETUP SHARED AUDIO CONTEXT (Singleton)
    if (!window._sharedAudioCtx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      window._sharedAudioCtx = new AudioContext();
    }
    const ctx = window._sharedAudioCtx;

    // 2. SETUP ANALYZER WITH LIQUID SMOOTHING
    if (!analyzerRef.current) {
      analyzerRef.current = ctx.createAnalyser();
      analyzerRef.current.fftSize = 512; // Controls bar density
      analyzerRef.current.smoothingTimeConstant = 0.88; // Makes movement wave-like
    }
    const analyzer = analyzerRef.current;

    // 3. PERSISTENT SOURCE REGISTRY (Prevents Audio Node Errors)
    if (!window._audioSourceMap) {
      window._audioSourceMap = new Map();
    }

    let source;
    if (window._audioSourceMap.has(audio)) {
      source = window._audioSourceMap.get(audio);
    } else {
      try {
        source = ctx.createMediaElementSource(audio);
        source.connect(analyzer);
        analyzer.connect(ctx.destination);
        window._audioSourceMap.set(audio, source);
      } catch (err) {
        console.warn("Visualizer: Routing already established.");
      }
    }

    const canvas = canvasRef.current;
    const canvasCtx = canvas.getContext('2d');
    const bufferLength = analyzer.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    const draw = () => {
      // Auto-resume context if browser blocks auto-play
      if (ctx.state === 'suspended') ctx.resume();

      animationRef.current = requestAnimationFrame(draw);
      analyzer.getByteFrequencyData(dataArray);

      // Deep Black Background
      canvasCtx.fillStyle = '#000000';
      canvasCtx.fillRect(0, 0, canvas.width, canvas.height);
      
      // BAR GEOMETRY: Wider and Bold
      // We divide width by a smaller factor to make bars thicker
      const barWidth = (canvas.width / bufferLength) * 2.2; 
      const barSpacing = 3;
      let x = 0;

      for (let i = 0; i < bufferLength; i++) {
        const amplitude = dataArray[i] / 255;
        let barHeight = amplitude * canvas.height * 0.9;

        // Keep a tiny "idle" height so the rainbow line never fully disappears
        if (barHeight < 4) barHeight = 4;

        // RAINBOW LOGIC: Hue shifts across the spectrum (0 to 360)
        const hue = (i / bufferLength) * 360;
        
        // --- PREMIUM STYLING ---
        // Gradient from bottom to top
        const gradient = canvasCtx.createLinearGradient(0, canvas.height, 0, canvas.height - barHeight);
        gradient.addColorStop(0, `hsla(${hue}, 80%, 50%, 0.9)`);    // Vibrant Base
        gradient.addColorStop(1, `hsla(${hue + 30}, 100%, 70%, 1)`); // Glowing Tip (hue shifted)
        
        canvasCtx.fillStyle = gradient;
        
        // NEON GLOW EFFECT
        canvasCtx.shadowBlur = 12;
        canvasCtx.shadowColor = `hsla(${hue}, 80%, 50%, 0.6)`;

        // DRAWING THE BAR (With Rounded Tops)
        // Using a 5px radius for that "pill" or "wave" look
        const barX = x;
        const barY = canvas.height - barHeight;
        const width = barWidth - barSpacing;
        const radius = 5;

        canvasCtx.beginPath();
        if (canvasCtx.roundRect) {
            // Modern browsers support roundRect directly
            canvasCtx.roundRect(barX, barY, width, barHeight, [radius, radius, 0, 0]);
        } else {
            // Fallback for older browsers
            canvasCtx.rect(barX, barY, width, barHeight);
        }
        canvasCtx.fill();
        
        x += barWidth;

        // Stop drawing if we go off-screen
        if (x > canvas.width) break;
      }
    };

    if (isPlaying) {
      draw();
    } else {
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
      // Clean display when paused
      canvasCtx.fillStyle = '#000000';
      canvasCtx.fillRect(0, 0, canvas.width, canvas.height);
    }

    return () => {
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
    };
  }, [isPlaying, audioRef]);

  return (
    <canvas 
      ref={canvasRef} 
      width={1800} // High Resolution internal buffer
      height={100} 
      style={{ 
        width: '100%', 
        height: '40px', // Visible height in the player
        background: '#000000', 
        display: 'block',
        borderTop: '1px solid #282828'
      }} 
    />
  );
};

export default Visualizer;