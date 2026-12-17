'use client';

import Image from 'next/image';
import { Lightbulb, MessagesSquare, ThumbsUp } from 'lucide-react';
import { AuroraBackground } from '@/components/AuroraBackground';
import { Card, CardContent } from '@/components/ui/card';
import { APP_VERSION } from '@/lib/version';
import { cn } from '@/lib/utils';

interface AuthShellProps {
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}

const LEAN_COFFEE_STEPS = [
  { icon: Lightbulb, label: 'Propose topics', description: 'Everyone adds what they want to talk about.' },
  { icon: ThumbsUp, label: 'Vote together', description: 'Three votes each set the order of the agenda.' },
  { icon: MessagesSquare, label: 'Discuss on time', description: 'Timeboxed rounds keep every topic focused.' },
] as const;

function AuthPanel() {
  return (
    <div className="bg-latte relative hidden overflow-hidden md:block">
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_0%,var(--color-latte-deep),transparent_70%)]"
      />
      <div className="relative flex h-full flex-col items-center justify-center gap-10 px-10 py-12">
        <div className="flex flex-col items-center gap-3 text-center">
          <Image
            src="/lean_coffee_logo_small.svg"
            alt=""
            width={198}
            height={115}
            className="h-auto w-40 drop-shadow-sm"
          />
          <p className="text-espresso/70 text-sm text-balance">
            Better conversations, one cup at a time.
          </p>
        </div>
        <div className="w-full max-w-xs">
          <p className="text-caramel mb-4 text-xs font-semibold tracking-[0.14em] uppercase">
            How it works
          </p>
          <ol className="relative flex flex-col gap-5">
            <span
              aria-hidden="true"
              className="bg-espresso/10 absolute top-4 bottom-4 left-4 w-px"
            />
            {LEAN_COFFEE_STEPS.map(({ icon: Icon, label, description }) => (
              <li key={label} className="relative flex items-start gap-3">
                <span className="bg-background text-caramel ring-espresso/10 flex size-8 shrink-0 items-center justify-center rounded-full shadow-xs ring-1">
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <div className="flex flex-col gap-0.5 pt-0.5">
                  <span className="text-espresso text-sm font-medium">{label}</span>
                  <span className="text-espresso/60 text-xs leading-snug">{description}</span>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}

// Shared card chrome for every auth screen: form column on the left, latte info panel on the right.
export function AuthShell({ title, description, children, className }: AuthShellProps) {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-6 p-6 md:p-10">
      <div className={cn('flex w-full max-w-4xl flex-col gap-6', className)}>
        <AuroraBackground />
        <Card className="overflow-hidden p-0 shadow-xl shadow-primary/5">
          <CardContent className="grid p-0 md:grid-cols-2">
            <div className="flex flex-col justify-center gap-6 p-6 md:p-10">
              <div className="flex flex-col items-center gap-2 text-center">
                <Image
                  src="/lean_coffee_logo_long.svg"
                  alt="Lean Coffee"
                  width={200}
                  height={60}
                  priority
                  loading="eager"
                  className="mb-2 h-auto w-36 md:hidden"
                />
                <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
                {description && (
                  <p className="text-muted-foreground text-balance">{description}</p>
                )}
              </div>
              {children}
            </div>
            <AuthPanel />
          </CardContent>
        </Card>
        <p className="text-muted-foreground text-center text-xs">
          Lean Coffee v{APP_VERSION} · by{' '}
          <a
            href="https://github.com/cardiadev"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-primary underline underline-offset-4 transition-colors"
          >
            @cardiadev
          </a>
        </p>
      </div>
    </div>
  );
}
