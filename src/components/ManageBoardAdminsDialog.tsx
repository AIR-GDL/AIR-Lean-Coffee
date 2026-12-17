'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import useSWR from 'swr';
import { ChevronsUpDown, Copy, Crown, KeyRound, Loader2, Mail, Shield, UserMinus, UserPlus } from 'lucide-react';
import { DialogHeading } from '@/components/DialogHeading';
import { PasswordInput } from '@/components/auth/PasswordInput';
import { BoardLinkField } from '@/components/BoardLinkField';
import { getBoardSlugBlockReason, useBoardSlugAvailability } from '@/hooks/useBoardSlugAvailability';
import { Board, BoardAdminSummary, User } from '@/types';
import { addBoardAdmin, fetchBoardAdmins, removeBoardAdmin, updateBoardSettings } from '@/lib/api';
import { normalizeBoardSlug } from '@/lib/boardSlug';
import { renameBoardUsage } from '@/lib/boardUsage';
import { toast } from '@/lib/toast';
import { EmailDomainsField } from '@/components/EmailDomainsField';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogFooter } from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
} from '@/components/ui/dialog';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Skeleton } from '@/components/ui/skeleton';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

interface ManageBoardAdminsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  board: Board;
  currentUser: User;
  onUpdated: () => void;
}

const getInitials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || '?';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function JoinRestrictionSection({ board, onUpdated }: { board: Board; onUpdated: () => void }) {
  const savedDomains = board.allowedEmailDomains ?? [];
  const [domains, setDomains] = useState<string[]>(savedDomains);
  const [isSaving, setIsSaving] = useState(false);
  const isDirty = JSON.stringify(domains) !== JSON.stringify(savedDomains);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await updateBoardSettings(board.slug, { allowedEmailDomains: domains });
      toast.success('Join rules saved');
      onUpdated();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save join rules');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section aria-label="Who can join" className="flex flex-col gap-2">
      <EmailDomainsField
        id="board-join-domains"
        label="Who can join"
        description="Only people with these email domains can join. Leave empty to allow anyone."
        value={domains}
        onChange={setDomains}
      />
      {isDirty && (
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setDomains(savedDomains)} disabled={isSaving}>
            Discard
          </Button>
          <Button onClick={handleSave} disabled={isSaving}>
            {isSaving && <Loader2 className="animate-spin" />}
            Save join rules
          </Button>
        </div>
      )}
    </section>
  );
}

function BoardLinkSection({ board, onUpdated }: { board: Board; onUpdated: () => void }) {
  const router = useRouter();
  // Local copy: the dialog's board prop is a snapshot that the board list does not refresh.
  const [currentSlug, setCurrentSlug] = useState(board.slug);
  const [value, setValue] = useState(board.slug);
  const [isSaving, setIsSaving] = useState(false);
  const status = useBoardSlugAvailability(value, board._id);
  const isDirty = normalizeBoardSlug(value) !== currentSlug;
  const blockReason = isDirty ? getBoardSlugBlockReason(status) : null;

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!isDirty || blockReason || status.state !== 'available') return;

    const previousSlug = currentSlug;
    setIsSaving(true);
    try {
      const updated = await updateBoardSettings(currentSlug, { slug: status.slug });
      setCurrentSlug(updated.slug);
      setValue(updated.slug);
      renameBoardUsage(previousSlug, updated.slug);
      toast.success('Board link updated', { description: `/${updated.slug}` });
      if (window.location.pathname === `/${previousSlug}`) {
        router.replace(`/${updated.slug}`);
      }
      onUpdated();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update the board link');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCopyLink = () => {
    const url = `${window.location.origin}/${currentSlug}`;
    navigator.clipboard
      .writeText(url)
      .then(() => toast.success('Board link copied', { description: url }))
      .catch(() => toast.error('Could not copy the link.'));
  };

  return (
    <section aria-label="Board link" className="flex flex-col gap-2">
      <form onSubmit={handleSave} noValidate className="flex flex-col gap-2">
        <BoardLinkField
          id="board-custom-link-settings"
          label="Board link"
          value={value}
          onChange={setValue}
          status={status}
          currentSlug={currentSlug}
          idleHint="Enter a link to change it."
          disabled={isSaving}
        />
        <p className="text-muted-foreground text-xs">
          The old links keep working and redirect to this one.
        </p>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={handleCopyLink} disabled={isSaving}>
            <Copy aria-hidden="true" />
            Copy link
          </Button>
          {isDirty && (
            <>
              <Button type="button" variant="ghost" onClick={() => setValue(currentSlug)} disabled={isSaving}>
                Discard
              </Button>
              <Button type="submit" disabled={isSaving || Boolean(blockReason) || status.state !== 'available'}>
                {isSaving && <Loader2 className="animate-spin" aria-hidden="true" />}
                {isSaving ? 'Saving...' : 'Save link'}
              </Button>
            </>
          )}
        </div>
      </form>
    </section>
  );
}

const MIN_BOARD_PASSWORD_LENGTH = 3;
const MAX_BOARD_PASSWORD_LENGTH = 100;

function BoardPasswordSection({ board, onUpdated }: { board: Board; onUpdated: () => void }) {
  // Local copy: the dialog's board prop is a snapshot that the board list does not refresh.
  const [hasPassword, setHasPassword] = useState(board.hasPassword);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);
  const [isRemoveConfirmOpen, setIsRemoveConfirmOpen] = useState(false);

  const handlePasswordChange = (value: string) => {
    setPassword(value);
    setError('');
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmedPassword = password.trim();
    if (trimmedPassword.length < MIN_BOARD_PASSWORD_LENGTH) {
      setError(`Password must be at least ${MIN_BOARD_PASSWORD_LENGTH} characters`);
      return;
    }

    setIsSaving(true);
    try {
      await updateBoardSettings(board.slug, { password: trimmedPassword });
      toast.success('Board password updated');
      setHasPassword(true);
      setPassword('');
      onUpdated();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update the board password');
    } finally {
      setIsSaving(false);
    }
  };

  const handleRemove = async () => {
    setIsRemoving(true);
    try {
      await updateBoardSettings(board.slug, { password: null });
      toast.success('Board password removed');
      setHasPassword(false);
      setPassword('');
      setIsRemoveConfirmOpen(false);
      onUpdated();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to remove the board password');
    } finally {
      setIsRemoving(false);
    }
  };

  const actionLabel = hasPassword ? 'Change password' : 'Set password';

  return (
    <section aria-label="Board password" className="flex flex-col gap-2">
      <form onSubmit={handleSave} noValidate className="flex flex-col gap-2">
        <Field data-invalid={Boolean(error) || undefined}>
          <FieldLabel htmlFor="board-password">Board password</FieldLabel>
          <FieldDescription>
            {hasPassword ? 'This board asks for a password to join.' : 'Anyone with the link can join.'}
          </FieldDescription>
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <PasswordInput
                id="board-password"
                autoComplete="new-password"
                value={password}
                onChange={(event) => handlePasswordChange(event.target.value)}
                aria-invalid={Boolean(error)}
                maxLength={MAX_BOARD_PASSWORD_LENGTH}
                placeholder={hasPassword ? 'New password' : 'Enter a password'}
                disabled={isSaving || isRemoving}
              />
            </div>
            <Button type="submit" variant="outline" disabled={isSaving || isRemoving}>
              {isSaving && <Loader2 className="animate-spin" aria-hidden="true" />}
              {isSaving ? 'Saving...' : actionLabel}
            </Button>
          </div>
          {error && <FieldError>{error}</FieldError>}
          <FieldDescription>Members who already joined are not asked again.</FieldDescription>
        </Field>
      </form>

      {hasPassword && (
        <div className="flex justify-end">
          <Button
            variant="ghost"
            className="text-destructive hover:text-destructive"
            onClick={() => setIsRemoveConfirmOpen(true)}
            disabled={isSaving || isRemoving}
          >
            Remove password
          </Button>
        </div>
      )}

      <AlertDialog open={isRemoveConfirmOpen} onOpenChange={setIsRemoveConfirmOpen}>
        <AlertDialogContent className="gap-5 sm:max-w-md">
          <DialogHeading
            isAlert
            icon={KeyRound}
            tone="destructive"
            title="Remove board password?"
            description="Anyone with the link will be able to join this board without a password. Members who already joined keep access."
          />
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isRemoving}>Cancel</AlertDialogCancel>
            <Button variant="destructive" onClick={handleRemove} disabled={isRemoving}>
              {isRemoving && <Loader2 className="animate-spin" />}
              {isRemoving ? 'Removing...' : 'Remove password'}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

export default function ManageBoardAdminsDialog({
  open,
  onOpenChange,
  board,
  currentUser,
  onUpdated,
}: ManageBoardAdminsDialogProps) {
  const [query, setQuery] = useState('');
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [removingEmail, setRemovingEmail] = useState<string | null>(null);

  const isCurrentUserAdmin = board.admins?.some((adminId) => adminId === currentUser._id);

  const {
    data,
    isLoading: isLoadingAdmins,
    mutate: reloadAdmins,
  } = useSWR(
    open && isCurrentUserAdmin ? ['board-admins', board.slug] : null,
    ([, slug]) => fetchBoardAdmins(slug),
    {
      revalidateOnFocus: false,
      onError: (err) => toast.error(err instanceof Error ? err.message : 'Failed to load admins'),
    },
  );

  const admins = data?.admins ?? [];
  const candidates = data?.candidates ?? [];
  const trimmedQuery = query.trim().toLowerCase();
  const isEmailQuery = EMAIL_PATTERN.test(trimmedQuery);
  const isKnownEmail =
    candidates.some((candidate) => candidate.email.toLowerCase() === trimmedQuery) ||
    admins.some((admin) => admin.email.toLowerCase() === trimmedQuery);
  const canAddByEmail = isEmailQuery && !isKnownEmail;

  const handleAddAdmin = async (adminEmail: string) => {
    setIsPickerOpen(false);
    setIsSubmitting(true);
    setError('');
    try {
      const result = await addBoardAdmin(board.slug, adminEmail);
      toast.success(result.message);
      setQuery('');
      await reloadAdmins();
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add admin');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRemoveAdmin = async (admin: BoardAdminSummary) => {
    setRemovingEmail(admin.email);
    try {
      const result = await removeBoardAdmin(board.slug, admin.email);
      toast.success(result.message);
      onUpdated();
      if (admin._id === currentUser._id) {
        onOpenChange(false);
        return;
      }
      await reloadAdmins();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to remove admin');
    } finally {
      setRemovingEmail(null);
    }
  };

  if (!isCurrentUserAdmin) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeading
          icon={Shield}
          title="Manage admins"
          description={
            <>
              Admins of <span className="text-foreground font-medium">{board.name}</span> can manage settings,
              topics and other admins.
            </>
          }
        />

        <div className="flex flex-col gap-6">
          <section aria-labelledby="current-admins-heading" className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <h3 id="current-admins-heading" className="text-sm font-medium">
                Current admins
              </h3>
              {!isLoadingAdmins && (
                <span className="text-muted-foreground text-xs tabular-nums">{admins.length}</span>
              )}
            </div>

            <ul className="divide-y rounded-lg border">
              {isLoadingAdmins
                ? [0, 1].map((item) => (
                    <li key={item} className="flex items-center gap-3 p-3">
                      <Skeleton className="size-9 rounded-full" />
                      <div className="flex flex-1 flex-col gap-1.5">
                        <Skeleton className="h-4 w-32" />
                        <Skeleton className="h-3 w-44" />
                      </div>
                    </li>
                  ))
                : admins.map((admin) => {
                    const isYou = admin._id === currentUser._id;
                    const isRemoving = removingEmail === admin.email;
                    return (
                      <li key={admin._id} className="flex items-center gap-3 p-3">
                        <Avatar className="size-9">
                          <AvatarFallback
                            className={
                              admin.isCreator
                                ? 'bg-latte text-caramel ring-latte-deep text-xs font-semibold ring-1'
                                : 'bg-primary-blue-light text-primary text-xs font-semibold'
                            }
                          >
                            {getInitials(admin.name)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-sm font-medium">{admin.name}</span>
                            {isYou && <span className="text-muted-foreground text-xs">(you)</span>}
                          </div>
                          <p className="text-muted-foreground truncate text-xs">{admin.email}</p>
                        </div>
                        {admin.isCreator ? (
                          <Badge className="bg-latte text-caramel border-latte-deep gap-1">
                            <Crown />
                            Creator
                          </Badge>
                        ) : (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="text-muted-foreground hover:text-destructive size-8"
                                onClick={() => handleRemoveAdmin(admin)}
                                disabled={isRemoving}
                                aria-label={`Remove ${admin.name} as admin`}
                              >
                                {isRemoving ? <Loader2 className="animate-spin" /> : <UserMinus />}
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>Remove admin</TooltipContent>
                          </Tooltip>
                        )}
                      </li>
                    );
                  })}
            </ul>
          </section>

          <Field data-invalid={Boolean(error) || undefined}>
            <FieldLabel id="add-admin-label">Add an admin</FieldLabel>
            <Popover open={isPickerOpen} onOpenChange={setIsPickerOpen}>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  aria-haspopup="listbox"
                  aria-expanded={isPickerOpen}
                  aria-labelledby="add-admin-label"
                  aria-invalid={Boolean(error)}
                  disabled={isSubmitting || isLoadingAdmins}
                  className="text-muted-foreground w-full justify-between font-normal"
                >
                  <span className="flex items-center gap-2">
                    {isSubmitting ? <Loader2 className="animate-spin" /> : <UserPlus />}
                    {isSubmitting ? 'Adding admin...' : 'Pick a board member or type an email'}
                  </span>
                  <ChevronsUpDown className="opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-(--radix-popover-trigger-width) p-0">
                <Command>
                  <CommandInput
                    value={query}
                    onValueChange={setQuery}
                    placeholder="Search members or enter an email..."
                  />
                  <CommandList>
                    {!canAddByEmail && (
                      <CommandEmpty>
                        {candidates.length === 0
                          ? 'Every member is already an admin. Type an email to add someone else.'
                          : 'No members match. Type a full email to add someone else.'}
                      </CommandEmpty>
                    )}
                    {candidates.length > 0 && (
                      <CommandGroup heading="Board members">
                        {candidates.map((candidate) => (
                          <CommandItem
                            key={candidate._id}
                            value={`${candidate.name} ${candidate.email}`}
                            onSelect={() => handleAddAdmin(candidate.email)}
                          >
                            <Avatar className="size-7">
                              <AvatarFallback className="bg-muted text-[10px] font-semibold">
                                {getInitials(candidate.name)}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0">
                              <p className="truncate text-sm">{candidate.name}</p>
                              <p className="text-muted-foreground truncate text-xs">{candidate.email}</p>
                            </div>
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    )}
                    {canAddByEmail && (
                      <CommandGroup heading="By email" forceMount>
                        <CommandItem
                          forceMount
                          value={`add-by-email ${trimmedQuery}`}
                          onSelect={() => handleAddAdmin(trimmedQuery)}
                        >
                          <Mail />
                          <span className="truncate">
                            Add <span className="font-medium">{trimmedQuery}</span>
                          </span>
                        </CommandItem>
                      </CommandGroup>
                    )}
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
            <FieldDescription>
              Board members are listed first. Anyone else needs to have signed in to Lean Coffee once.
            </FieldDescription>
            {error && <FieldError>{error}</FieldError>}
          </Field>

          <BoardLinkSection key={`${board._id}-link`} board={board} onUpdated={onUpdated} />

          <JoinRestrictionSection key={`${board.slug}-join`} board={board} onUpdated={onUpdated} />

          <BoardPasswordSection key={`${board.slug}-password`} board={board} onUpdated={onUpdated} />
        </div>
      </DialogContent>
    </Dialog>
  );
}
