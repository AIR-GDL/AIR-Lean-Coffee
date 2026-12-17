'use client';

import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Animates a number from 0 to `value` once it mounts. */
export function CountUp({
  value,
  durationMs = 1600,
  delayMs = 0,
  format = (n: number) => Math.round(n).toLocaleString(),
  className,
}: {
  value: number;
  durationMs?: number;
  delayMs?: number;
  format?: (n: number) => string;
  className?: string;
}) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    let frame = 0;
    let startedAt: number | null = null;
    const isReduced = prefersReducedMotion();
    const tick = (now: number) => {
      if (startedAt === null) startedAt = now + delayMs;
      const elapsed = now - startedAt;
      if (isReduced) {
        setDisplay(value);
        return;
      }
      if (elapsed < 0) {
        frame = requestAnimationFrame(tick);
        return;
      }
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 4);
      setDisplay(value * eased);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, durationMs, delayMs]);

  return <span className={cn('tabular-nums', className)}>{format(display)}</span>;
}

/** Wraps children in an entrance animation with a delay in milliseconds. */
export function Reveal({
  children,
  delay = 0,
  variant = 'rise',
  className,
  style,
}: {
  children: ReactNode;
  delay?: number;
  variant?: 'rise' | 'pop' | 'slide-in';
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <div className={cn(`wrapped-${variant}`, className)} style={{ animationDelay: `${delay}ms`, ...style }}>
      {children}
    </div>
  );
}

export function Kicker({ children, delay = 0 }: { children: ReactNode; delay?: number }) {
  return (
    <Reveal delay={delay}>
      <p className="text-sm font-semibold tracking-[0.25em] text-white/70 uppercase sm:text-base">{children}</p>
    </Reveal>
  );
}

export function Headline({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  return (
    <Reveal delay={delay}>
      <h2
        className={cn(
          'text-[clamp(2.25rem,7vw,5.5rem)] leading-[0.95] font-black tracking-tighter text-balance text-white',
          className,
        )}
      >
        {children}
      </h2>
    </Reveal>
  );
}

export function Giant({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  return (
    <Reveal delay={delay} variant="pop">
      <p
        className={cn(
          'text-[clamp(4.5rem,18vw,13rem)] leading-[0.85] font-black tracking-tighter text-white drop-shadow-[0_10px_40px_rgba(0,0,0,0.25)]',
          className,
        )}
      >
        {children}
      </p>
    </Reveal>
  );
}

export function Caption({ children, delay = 0 }: { children: ReactNode; delay?: number }) {
  return (
    <Reveal delay={delay}>
      <p className="max-w-xl text-lg leading-snug text-pretty text-white/80 sm:text-2xl">{children}</p>
    </Reveal>
  );
}

/** Soft, slowly moving color blobs behind a slide. */
export function Blobs({ colors }: { colors: [string, string, string] }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <div
        className="wrapped-float absolute -top-1/4 -left-1/4 size-[70vmax] rounded-full opacity-50 blur-3xl"
        style={{ background: colors[0] }}
      />
      <div
        className="wrapped-float absolute -right-1/4 -bottom-1/3 size-[60vmax] rounded-full opacity-40 blur-3xl"
        style={{ background: colors[1], animationDelay: '-5s' }}
      />
      <div
        className="wrapped-float absolute top-1/3 left-1/3 size-[35vmax] rounded-full opacity-30 blur-3xl"
        style={{ background: colors[2], animationDelay: '-9s' }}
      />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_40%,rgba(0,0,0,0.35))]" />
    </div>
  );
}

export function formatDuration(seconds: number) {
  if (seconds >= 3600) {
    const hours = seconds / 3600;
    return { value: Math.round(hours * 10) / 10, unit: hours >= 1.05 ? 'hours' : 'hour', decimals: 1 };
  }
  const minutes = Math.max(1, Math.round(seconds / 60));
  return { value: minutes, unit: minutes === 1 ? 'minute' : 'minutes', decimals: 0 };
}
