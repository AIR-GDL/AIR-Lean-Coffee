'use client';

import { cn } from '@/lib/utils';

interface BrandLoaderProps {
  message?: string;
  className?: string;
}

/**
 * Full-screen loader for blocking actions (sign-in, joining a board).
 * Everything is drawn with `currentColor` on `text-primary`, so it follows
 * the brand color from the global settings. Animations live in globals.css
 * (`brand-loader-*`) and stop under `prefers-reduced-motion`.
 */
export function BrandLoader({ message = 'Loading...', className }: BrandLoaderProps) {
  return (
    <div
      className={cn(
        'brand-loader-overlay bg-background/80 fixed inset-0 z-50 grid place-items-center backdrop-blur-sm',
        className,
      )}
    >
      <output aria-live="polite" className="flex flex-col items-center gap-5">
        <div className="text-primary relative size-20">
          <div aria-hidden="true" className="brand-loader-glow absolute inset-0 rounded-full bg-current opacity-15 blur-xl" />
          <svg viewBox="0 0 80 80" aria-hidden="true" className="relative size-full">
            <circle cx="40" cy="40" r="34" fill="none" stroke="currentColor" strokeOpacity="0.12" strokeWidth="4" />
            <g className="brand-loader-spin">
              <circle
                className="brand-loader-arc"
                cx="40"
                cy="40"
                r="34"
                fill="none"
                stroke="currentColor"
                strokeWidth="4"
                strokeLinecap="round"
              />
            </g>
            <g fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path className="brand-loader-steam" d="M34 29c-1.5-2 1.5-3.5 0-5.5" />
              <path className="brand-loader-steam [animation-delay:0.35s]" d="M40 29c-1.5-2 1.5-3.5 0-5.5" />
              <path className="brand-loader-steam [animation-delay:0.7s]" d="M46 29c-1.5-2 1.5-3.5 0-5.5" />
              <path d="M29 34h22v9a9 9 0 0 1-9 9h-4a9 9 0 0 1-9-9z" />
              <path d="M51 37h2.5a4 4 0 0 1 0 8H51" />
            </g>
          </svg>
        </div>
        {message && <p className="text-muted-foreground text-sm font-medium tracking-tight">{message}</p>}
      </output>
    </div>
  );
}
