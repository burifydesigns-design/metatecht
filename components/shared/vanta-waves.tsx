"use client";

import { useEffect, useRef } from "react";

type VantaEffect = {
  destroy: () => void;
};

export function VantaWavesBackground() {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    // Keep the static hero treatment for visitors who prefer reduced motion.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let cancelled = false;
    let effect: VantaEffect | null = null;

    const initialize = async () => {
      try {
        const [wavesModule, THREE] = await Promise.all([
          import("vanta/dist/vanta.waves.min"),
          import("three"),
        ]);
        const importedEffect = wavesModule.default as unknown;
        const WAVES =
          typeof importedEffect === "function"
            ? importedEffect
            : (importedEffect as { default?: unknown } | null)?.default;
        if (typeof WAVES !== "function") {
          throw new Error("The Vanta WAVES module did not expose an effect factory.");
        }

        if (cancelled || !host.isConnected) return;

        effect = WAVES({
          el: host,
          THREE,
          color: 0x6f9c8b,
          shininess: 34,
          waveHeight: 13,
          waveSpeed: 0.65,
          zoom: 0.85,
          backgroundColor: 0x142b26,
          mouseControls: false,
          touchControls: false,
          gyroControls: false,
          minHeight: 220,
          minWidth: 220,
          scale: 1,
          scaleMobile: 0.8,
        });
      } catch (error) {
        // The CSS background remains visible if WebGL is unavailable.
        console.error("Unable to initialize the Vanta WAVES hero background.", error);
      }
    };

    void initialize();

    return () => {
      cancelled = true;
      effect?.destroy();
      effect = null;
    };
  }, []);

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden bg-[#142b26]"
    >
      <svg
        aria-hidden="true"
        className="absolute inset-0 h-full w-full opacity-20"
        viewBox="0 0 1440 700"
        preserveAspectRatio="none"
      >
        <g fill="none" stroke="#a9cbbb" strokeWidth="1.4">
          <path d="M-80 270 C 150 180, 270 390, 500 300 S 850 180, 1080 290 S 1320 390, 1520 250" />
          <path d="M-80 330 C 150 240, 270 450, 500 360 S 850 240, 1080 350 S 1320 450, 1520 310" />
          <path d="M-80 390 C 150 300, 270 510, 500 420 S 850 300, 1080 410 S 1320 510, 1520 370" />
          <path d="M-80 450 C 150 360, 270 570, 500 480 S 850 360, 1080 470 S 1320 570, 1520 430" />
          <path d="M-80 510 C 150 420, 270 630, 500 540 S 850 420, 1080 530 S 1320 630, 1520 490" />
        </g>
      </svg>
    </div>
  );
}
