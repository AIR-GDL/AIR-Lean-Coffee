'use client';

import { useState } from 'react';
import { Check, Loader2, ShieldCheck, ShieldMinus, ShieldPlus, X } from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

export interface ParticipantSummary {
  _id: string;
  name: string;
  email: string;
}

const MAX_NAME_LENGTH = 60;

export function getInitials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

function ParticipantIdentity({ participant }: { participant: ParticipantSummary }) {
  return (
    <div className="bg-muted/40 flex items-center gap-3 rounded-lg border px-3 py-2.5">
      <Avatar className="size-9">
        <AvatarFallback className="bg-primary-blue-light text-primary text-xs font-semibold">
          {getInitials(participant.name)}
        </AvatarFallback>
      </Avatar>
      <div className="flex min-w-0 flex-col">
        <span className="truncate text-sm font-medium">{participant.name}</span>
        <span className="text-muted-foreground truncate text-xs">{participant.email}</span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Edit name                                                           */
/* ------------------------------------------------------------------ */

export function EditParticipantNameDialog({
  participant,
  isSelf,
  onOpenChange,
  onSave,
}: {
  participant: ParticipantSummary | null;
  isSelf: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (userId: string, name: string) => Promise<boolean>;
}) {
  return (
    <Dialog open={Boolean(participant)} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {participant && (
          <EditNameForm
            key={participant._id}
            participant={participant}
            isSelf={isSelf}
            onCancel={() => onOpenChange(false)}
            onSave={onSave}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function EditNameForm({
  participant,
  isSelf,
  onCancel,
  onSave,
}: {
  participant: ParticipantSummary;
  isSelf: boolean;
  onCancel: () => void;
  onSave: (userId: string, name: string) => Promise<boolean>;
}) {
  const [name, setName] = useState(participant.name);
  const [isSaving, setIsSaving] = useState(false);
  const trimmed = name.trim().replace(/\s+/g, ' ');
  const isValid = trimmed.length > 0 && trimmed.length <= MAX_NAME_LENGTH;
  const hasChanged = trimmed !== participant.name;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!isValid || !hasChanged || isSaving) return;
    setIsSaving(true);
    const isSaved = await onSave(participant._id, trimmed);
    setIsSaving(false);
    if (isSaved) onCancel();
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <DialogHeader>
        <DialogTitle>{isSelf ? 'Edit your name' : 'Edit participant name'}</DialogTitle>
        <DialogDescription>
          {isSelf
            ? 'This is how other participants see you on every board.'
            : 'The new name shows for this participant on every board.'}
        </DialogDescription>
      </DialogHeader>

      <ParticipantIdentity participant={participant} />

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <Label htmlFor="participant-name">Name</Label>
          <span className="text-muted-foreground text-xs tabular-nums">
            {trimmed.length}/{MAX_NAME_LENGTH}
          </span>
        </div>
        <Input
          id="participant-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={MAX_NAME_LENGTH + 10}
          aria-invalid={!isValid}
          autoComplete="name"
        />
        {!isValid && (
          <p className="text-destructive text-xs">
            {trimmed.length === 0 ? 'Enter a name.' : `Use ${MAX_NAME_LENGTH} characters or fewer.`}
          </p>
        )}
        <p className="text-muted-foreground text-xs">Topics already created keep the name they were created with.</p>
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel} disabled={isSaving}>
          Cancel
        </Button>
        <Button type="submit" disabled={!isValid || !hasChanged || isSaving}>
          {isSaving && <Loader2 className="animate-spin" />}
          Save name
        </Button>
      </DialogFooter>
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* Promote / remove admin                                              */
/* ------------------------------------------------------------------ */

export const ADMIN_CAPABILITIES = [
  'Start, pause and finish discussions',
  'Decide when the timebox ends',
  'Change the discussion duration and board settings',
  'Rename and remove participants, and manage admins',
];

export function RoleChangeDialog({
  participant,
  newRole,
  onOpenChange,
  onConfirm,
}: {
  participant: ParticipantSummary | null;
  newRole: 'admin' | 'user';
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}) {
  const isPromotion = newRole === 'admin';
  const Icon = isPromotion ? ShieldPlus : ShieldMinus;

  return (
    <Dialog open={Boolean(participant)} onOpenChange={onOpenChange}>
      <DialogContent className="gap-5 sm:max-w-md">
        <DialogHeader className="gap-3">
          <div className="flex items-center gap-3 pr-6">
            <span
              className={cn(
                'flex size-9 shrink-0 items-center justify-center rounded-lg',
                isPromotion ? 'bg-primary-blue-light text-primary' : 'bg-destructive/10 text-destructive',
              )}
            >
              <Icon className="size-[18px]" />
            </span>
            <DialogTitle className="text-lg">{isPromotion ? 'Make admin' : 'Remove admin access'}</DialogTitle>
          </div>
          <DialogDescription>
            {isPromotion
              ? 'Admins facilitate the session. You can remove this access at any time.'
              : 'They stay on the board as a participant and can still propose and vote on topics.'}
          </DialogDescription>
        </DialogHeader>

        {participant && <ParticipantIdentity participant={participant} />}

        <div className="flex flex-col gap-2">
          <span className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
            {isPromotion ? 'They will be able to' : 'They will no longer be able to'}
          </span>
          <ul className="flex flex-col gap-1.5">
            {ADMIN_CAPABILITIES.map((capability) => (
              <li key={capability} className="flex items-start gap-2 text-sm">
                {isPromotion ? (
                  <Check className="text-primary mt-0.5 size-4 shrink-0" />
                ) : (
                  <X className="text-destructive mt-0.5 size-4 shrink-0" />
                )}
                {capability}
              </li>
            ))}
          </ul>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant={isPromotion ? 'default' : 'destructive'} onClick={onConfirm}>
            {isPromotion ? <ShieldCheck /> : <ShieldMinus />}
            {isPromotion ? 'Make admin' : 'Remove admin'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
