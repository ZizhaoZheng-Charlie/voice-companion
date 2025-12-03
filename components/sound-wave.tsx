"use client";

import { useEffect, useRef, useState } from "react";
import { SoundWaveProps } from "@/type/type";

export function SoundWave({
  amplitude = 0,
  color,
  lineCount = 120,
  className = "",
  height = 256,
  waveSpeed = 0.5,
  minAmplitude = 0,
  maxAmplitude = 100,
}: SoundWaveProps) {
  const [isDark, setIsDark] = useState(false);

  // Detect dark mode
  useEffect(() => {
    const checkDarkMode = () => {
      setIsDark(
        document.documentElement.classList.contains("dark") ||
          window.matchMedia("(prefers-color-scheme: dark)").matches
      );
    };
    checkDarkMode();
    const observer = new MutationObserver(checkDarkMode);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => observer.disconnect();
  }, []);

  // Default colors based on theme
  const defaultColor =
    color || (isDark ? "rgb(96, 165, 250)" : "rgb(59, 130, 246)");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationFrameRef = useRef<number | undefined>(undefined);
  const timeRef = useRef(0);
  const amplitudeRef = useRef(amplitude);

  // Update amplitude ref on every render
  amplitudeRef.current = amplitude;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const resize = () => {
      const container = canvas.parentElement;
      if (container) {
        canvas.width = container.clientWidth;
        canvas.height = height;
      }
    };

    resize();
    window.addEventListener("resize", resize);

    let animationId: number;

    const draw = (t: number) => {
      if (!ctx) return;

      const width = canvas.width;
      const h = canvas.height;
      timeRef.current = t * 0.001;

      // Clear canvas
      ctx.clearRect(0, 0, width, h);

      // Set style
      ctx.strokeStyle = defaultColor;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      const centerY = h / 2;
      const spacing = width / (lineCount + 1);
      const currentAmplitude = amplitudeRef.current;

      // Draw waves
      for (let i = 0; i < lineCount; i++) {
        const x = spacing * (i + 1);
        const progress = i / lineCount;

        // Calculate wave properties
        const baseAmplitude =
          minAmplitude + currentAmplitude * (maxAmplitude - minAmplitude);
        const frequency = 2 + progress * 3;
        const phase = timeRef.current * waveSpeed + progress * 2;
        const waveAmplitude =
          baseAmplitude *
          (0.3 + 0.7 * Math.sin(progress * Math.PI)) *
          (1 - progress * 0.3);

        // Calculate y position with wave effect
        const wave = Math.sin(phase * frequency) * waveAmplitude;
        const y = centerY + wave;

        // Line width based on position and amplitude (thinner for more threads)
        const lineWidth =
          1 + (2 - progress * 1.5) * (0.3 + currentAmplitude * 0.4);

        ctx.lineWidth = lineWidth;
        ctx.globalAlpha =
          0.4 + (1 - progress) * 0.6 * (0.4 + currentAmplitude * 0.6);

        // Draw line
        ctx.beginPath();
        ctx.moveTo(x, centerY);
        ctx.lineTo(x, y);
        ctx.stroke();
      }

      animationId = requestAnimationFrame(draw);
      animationFrameRef.current = animationId;
    };

    animationId = requestAnimationFrame(draw);
    animationFrameRef.current = animationId;

    return () => {
      window.removeEventListener("resize", resize);
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [defaultColor, lineCount, height, waveSpeed, minAmplitude, maxAmplitude]);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      style={{ width: "100%", height: `${height}px`, display: "block" }}
    />
  );
}
