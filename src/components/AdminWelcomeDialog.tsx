'use client';

import { Check, Crown, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ADMIN_CAPABILITIES } from '@/components/ParticipantDialogs';

interface AdminWelcomeDialogProps {
  open: boolean;
  onClose: () => void;
  userName: string;
  boardName?: string;
}

export function AdminWelcomeDialog({ open, onClose, userName, boardName }: AdminWelcomeDialogProps) {
  const firstName = userName.trim().split(/\s+/)[0] || userName;

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-md">
        <div className="from-primary-blue-light via-background to-background relative flex flex-col items-center bg-gradient-to-b px-6 pt-8 pb-5 text-center">
          <Sparkles
            aria-hidden="true"
            className="text-primary/40 absolute top-6 left-10 size-4 animate-pulse motion-reduce:animate-none"
          />
          <Sparkles
            aria-hidden="true"
            className="text-primary/30 absolute top-12 right-12 size-3 animate-pulse [animation-delay:400ms] motion-reduce:animate-none"
          />
          <span className="bg-primary text-primary-foreground ring-primary/15 relative flex size-16 items-center justify-center rounded-2xl shadow-lg ring-8">
            <Crown className="size-8" />
          </span>
          <DialogHeader className="mt-5 items-center gap-2 text-center">
            <DialogTitle className="text-xl">You have super powers now, {firstName}</DialogTitle>
            <DialogDescription>
              You were made an admin{boardName ? ` of ${boardName}` : ''}. Here is what you can do:
            </DialogDescription>
          </DialogHeader>
        </div>

        <ul className="flex flex-col gap-2.5 px-6 pb-2">
          {ADMIN_CAPABILITIES.map((capability) => (
            <li key={capability} className="flex items-start gap-2.5 text-sm">
              <span className="bg-primary-blue-light text-primary mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full">
                <Check className="size-3" />
              </span>
              {capability}
            </li>
          ))}
        </ul>

        <DialogFooter className="px-6 pt-4 pb-6">
          <Button className="w-full" onClick={onClose}>
            Got it, let&apos;s go
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
