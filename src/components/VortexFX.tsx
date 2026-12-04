import { useEffect, useState, type CSSProperties } from 'react';

/** Venice AI–style ambient background: drifting gradient orbs + grid. */
export function VortexBackground() {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden -z-10">
      <div className="absolute inset-0 bg-[#06080f]" />
      <div className="orb orb-cyan" />
      <div className="orb orb-emerald" />
      <div className="orb orb-blue" />
      <div className="absolute inset-0 bg-grid opacity-[0.06]" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_0%,#06080f_75%)]" />
    </div>
  );
}

/** Animated Vortex AI logo mark. */
export function VortexLogo({ size = 36 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      className="vortex-logo"
      aria-label="Vortex AI"
    >
      <defs>
        <linearGradient id="vortexGrad" x1="0" y1="0" x2="48" y2="48">
          <stop offset="0%" stopColor="#22d3ee" />
          <stop offset="50%" stopColor="#34d399" />
          <stop offset="100%" stopColor="#0ea5e9" />
        </linearGradient>
      </defs>
      <circle cx="24" cy="24" r="21" stroke="url(#vortexGrad)" strokeWidth="2.5" className="vortex-ring" />
      <path
        d="M24 6c8 4 12 10 12 18s-4 14-12 18c6-5 8-10 8-18s-2-13-8-18z"
        fill="url(#vortexGrad)"
        className="vortex-swoosh"
      />
      <path
        d="M24 6c-8 4-12 10-12 18s4 14 12 18c-6-5-8-10-8-18s2-13 8-18z"
        fill="url(#vortexGrad)"
        opacity="0.55"
        className="vortex-swoosh-2"
      />
      <circle cx="24" cy="24" r="4" fill="url(#vortexGrad)" className="vortex-core" />
    </svg>
  );
}

/** Rotating gradient border wrapper used on cards / modals. */
export function GlowCard({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`glow-card ${className}`}>{children}</div>;
}

/** Small pulsing dot used for "live" indicators. */
export function PulseDot({ color = '#34d399' }: { color?: string }) {
  return (
    <span className="relative inline-flex h-2 w-2">
      <span
        className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-60"
        style={{ backgroundColor: color }}
      />
      <span
        className="relative inline-flex h-2 w-2 rounded-full"
        style={{ backgroundColor: color }}
      />
    </span>
  );
}

/** Cycle through words with a fade/slide animation (hero text). */
export function useTypewriter(words: string[], speed = 90, pause = 1600) {
  const [text, setText] = useState('');
  const [wordIndex, setWordIndex] = useState(0);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const word = words[wordIndex % words.length];
    let t: ReturnType<typeof setTimeout>;
    if (!deleting && text === word) {
      t = setTimeout(() => setDeleting(true), pause);
    } else if (deleting && text === '') {
      setDeleting(false);
      setWordIndex((i) => (i + 1) % words.length);
    } else {
      t = setTimeout(
        () => {
          setText(word.slice(0, text.length + (deleting ? -1 : 1)));
        },
        deleting ? speed / 2 : speed,
      );
    }
    return () => clearTimeout(t);
  }, [text, deleting, wordIndex, words, speed, pause]);

  return text;
}

export const glowStyle = (color: string): CSSProperties => ({
  boxShadow: `0 0 24px ${color}33, 0 0 48px ${color}18`,
});
