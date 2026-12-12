'use client';

import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { cn } from '@/lib/utils';

export type DialogTone = 'default' | 'destructive' | 'warning';

const TONE_CLASSES: Record<DialogTone, string> = {
  default: 'bg-primary-blue-light text-primary',
  destructive: 'bg-destructive/10 text-destructive',
  warning: 'bg-amber-500/10 text-amber-700',
};

interface DialogHeadingProps {
  icon: LucideIcon;
  title: ReactNode;
  description?: ReactNode;
  tone?: DialogTone;
  /** Use inside an AlertDialog so the title and description wire up correctly. */
  isAlert?: boolean;
  /** Extra context under the description, such as the topic a dialog acts on. */
  children?: ReactNode;
  className?: string;
}

/** Shared header for every dialog: icon tile, title, description. */
export function DialogHeading({
  icon: Icon,
  title,
  description,
  tone = 'default',
  isAlert = false,
  children,
  className,
}: DialogHeadingProps) {
  const Header = isAlert ? AlertDialogHeader : DialogHeader;
  const Title = isAlert ? AlertDialogTitle : DialogTitle;
  const Description = isAlert ? AlertDialogDescription : DialogDescription;

  return (
    <Header className={cn('flex flex-col items-stretch gap-3 text-left sm:text-left', className)}>
      <div className="flex items-center gap-3 pr-6">
        <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-lg', TONE_CLASSES[tone])}>
          <Icon className="size-[18px]" />
        </span>
        <Title className="text-lg leading-tight">{title}</Title>
      </div>
      {description && <Description>{description}</Description>}
      {children}
    </Header>
  );
}

/** Small capsule naming the item a dialog acts on, for example a topic. */
export function DialogSubject({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: ReactNode }) {
  return (
    <div className="bg-muted/50 flex min-w-0 items-center gap-2 rounded-lg border px-3 py-2 text-sm">
      <Icon className="text-muted-foreground size-4 shrink-0" />
      <span className="text-muted-foreground shrink-0">{label}</span>
      <span className="text-foreground truncate font-medium">{value}</span>
    </div>
  );
}
