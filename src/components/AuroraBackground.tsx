'use client';

import { Component, useSyncExternalStore, type ReactNode } from 'react';
import Aurora from '@/components/Aurora';

// Aurora needs hex or CSS color strings, so the palette is read from the
// --aurora-* tokens at runtime. The fallback is used when the tokens are
// unavailable or during server rendering. This is the only place where
// literal colors may appear.
const AURORA_COLOR_STOPS = {
  tokens: ['--aurora-1', '--aurora-2', '--aurora-3', '--aurora-4', '--aurora-5'],
  fallback: ['#b4d8f2', '#6fa6d8', '#cfd0f4', '#bfe6e6', '#ffffff'],
};

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

let cachedColorStops: string[] | null = null;
let cachedHasWebGl2: boolean | null = null;

const readAuroraColorStops = (): string[] => {
  const styles = getComputedStyle(document.documentElement);
  const stops = AURORA_COLOR_STOPS.tokens.map((token) => styles.getPropertyValue(token).trim());
  return stops.every(Boolean) ? stops : AURORA_COLOR_STOPS.fallback;
};

const getColorStopsSnapshot = (): string[] => {
  cachedColorStops ??= readAuroraColorStops();
  return cachedColorStops;
};

const detectWebGl2 = (): boolean => {
  try {
    const context = document.createElement('canvas').getContext('webgl2');
    context?.getExtension('WEBGL_lose_context')?.loseContext();
    return context !== null;
  } catch {
    return false;
  }
};

const getWebGl2Snapshot = (): boolean => {
  cachedHasWebGl2 ??= detectWebGl2();
  return cachedHasWebGl2;
};

const subscribeToReducedMotion = (onChange: () => void) => {
  const motionQuery = window.matchMedia(REDUCED_MOTION_QUERY);
  motionQuery.addEventListener('change', onChange);
  return () => motionQuery.removeEventListener('change', onChange);
};

const getReducedMotionSnapshot = (): boolean =>
  window.matchMedia(REDUCED_MOTION_QUERY).matches;

const subscribeToNothing = () => () => {};

class AuroraErrorBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

const TokenGradientFallback = () => (
  <div className="h-full w-full bg-linear-to-br from-primary-blue-light via-background to-background" />
);

export function AuroraBackground() {
  const colorStops = useSyncExternalStore(
    subscribeToNothing,
    getColorStopsSnapshot,
    () => AURORA_COLOR_STOPS.fallback,
  );
  const hasWebGl2 = useSyncExternalStore(subscribeToNothing, getWebGl2Snapshot, () => false);
  const isReducedMotion = useSyncExternalStore(
    subscribeToReducedMotion,
    getReducedMotionSnapshot,
    () => false,
  );

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10">
      {hasWebGl2 ? (
        <AuroraErrorBoundary fallback={<TokenGradientFallback />}>
          <Aurora colorStops={colorStops} lightMode paused={isReducedMotion} opacity={0.45} className="h-full w-full" />
        </AuroraErrorBoundary>
      ) : (
        <TokenGradientFallback />
      )}
    </div>
  );
}
