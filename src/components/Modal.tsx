'use client';

import type { LucideIcon } from 'lucide-react';
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog';
import { DialogHeading, type DialogTone } from '@/components/DialogHeading';
import { cn } from '@/lib/utils';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  icon: LucideIcon;
  description?: React.ReactNode;
  tone?: DialogTone;
  children: React.ReactNode;
  showCloseButton?: boolean;
  footer?: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
}

const MAX_WIDTH_CLASSES = {
  sm: 'sm:max-w-sm',
  md: 'sm:max-w-md',
  lg: 'sm:max-w-lg',
  xl: 'sm:max-w-xl',
  '2xl': 'sm:max-w-2xl',
} as const;

/** App dialog with the shared heading, built on the shadcn Dialog. */
export default function Modal({
  isOpen,
  onClose,
  title,
  icon,
  description,
  tone,
  children,
  showCloseButton = true,
  footer,
  maxWidth = '2xl',
}: ModalProps) {
  const preventClose = (event: Event) => {
    if (!showCloseButton) event.preventDefault();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && showCloseButton && onClose()}>
      <DialogContent
        showCloseButton={showCloseButton}
        onEscapeKeyDown={preventClose}
        onInteractOutside={preventClose}
        className={cn('max-h-[90vh] gap-5 overflow-y-auto', MAX_WIDTH_CLASSES[maxWidth])}
      >
        <DialogHeading icon={icon} title={title} description={description} tone={tone} />
        <div className="text-foreground min-w-0">{children}</div>
        {footer && <DialogFooter>{footer}</DialogFooter>}
      </DialogContent>
    </Dialog>
  );
}
