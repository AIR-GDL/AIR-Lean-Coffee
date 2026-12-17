'use client';

import { CircleAlert, CircleCheck, Info, Loader2, TriangleAlert } from 'lucide-react';
import { Toaster } from 'sonner';

const iconTile = 'flex size-7 items-center justify-center rounded-full';

/**
 * App-wide toasts: a neutral card like the rest of the UI, with the status
 * color kept to the icon so success, error and info read at a glance.
 */
export function AppToaster() {
  return (
    <Toaster
      position="top-right"
      theme="light"
      closeButton
      gap={10}
      icons={{
        success: (
          <span className={`${iconTile} bg-emerald-500/10 text-emerald-600`}>
            <CircleCheck className="size-4" />
          </span>
        ),
        error: (
          <span className={`${iconTile} bg-destructive/10 text-destructive`}>
            <CircleAlert className="size-4" />
          </span>
        ),
        warning: (
          <span className={`${iconTile} bg-amber-500/10 text-amber-600`}>
            <TriangleAlert className="size-4" />
          </span>
        ),
        info: (
          <span className={`${iconTile} bg-primary-blue-light text-primary`}>
            <Info className="size-4" />
          </span>
        ),
        loading: (
          <span className={`${iconTile} bg-muted text-muted-foreground`}>
            <Loader2 className="size-4 animate-spin" />
          </span>
        ),
      }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            'group/toast relative flex w-[var(--width)] items-start gap-3 rounded-xl border bg-popover p-3.5 pr-9 text-popover-foreground font-sans shadow-[0_8px_30px_-12px_rgba(15,23,42,0.25)]',
          icon: 'mt-px shrink-0 [&>svg]:hidden',
          content: 'flex min-w-0 flex-1 flex-col gap-0.5 pt-1',
          title: 'text-sm font-medium leading-snug',
          description: 'text-xs leading-relaxed text-muted-foreground break-words',
          closeButton:
            'absolute top-2.5 right-2.5 flex size-6 items-center justify-center rounded-md text-muted-foreground opacity-0 transition-opacity hover:bg-accent hover:text-foreground group-hover/toast:opacity-100 focus-visible:opacity-100 [&>svg]:size-3.5',
          actionButton:
            'ml-2 shrink-0 self-center rounded-md bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground hover:bg-primary-blue-hover',
          cancelButton: 'ml-2 shrink-0 self-center rounded-md bg-muted px-2.5 py-1 text-xs font-medium',
        },
      }}
    />
  );
}
