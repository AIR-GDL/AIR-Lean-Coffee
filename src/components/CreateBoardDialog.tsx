'use client';

import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { PasswordInput } from '@/components/auth/PasswordInput';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { LayoutGrid } from 'lucide-react';
import { DialogHeading } from '@/components/DialogHeading';
import { BoardLinkField } from '@/components/BoardLinkField';
import { getBoardSlugBlockReason, useBoardSlugAvailability } from '@/hooks/useBoardSlugAvailability';

interface CreateBoardDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreate: (name: string, password?: string, slug?: string) => Promise<void>;
}

export default function CreateBoardDialog({ open, onOpenChange, onCreate }: CreateBoardDialogProps) {
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [usePassword, setUsePassword] = useState(false);
  const [customSlug, setCustomSlug] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const slugStatus = useBoardSlugAvailability(customSlug);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Board name is required');
      return;
    }

    const slugBlockReason = customSlug.trim() ? getBoardSlugBlockReason(slugStatus) : null;
    if (slugBlockReason) {
      setError(slugBlockReason);
      return;
    }

    setIsSubmitting(true);
    setError('');
    try {
      const chosenSlug = customSlug.trim() && slugStatus.state === 'available' ? slugStatus.slug : undefined;
      await onCreate(name.trim(), usePassword ? password.trim() : undefined, chosenSlug);
      setName('');
      setPassword('');
      setUsePassword(false);
      setCustomSlug('');
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create board');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeading
          icon={LayoutGrid}
          title="Create a board"
          description="Start a new Lean Coffee board. You can protect it with a password."
        />
        <form onSubmit={handleSubmit}>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="board-name">Board Name</Label>
              <Input
                id="board-name"
                type="text"
                placeholder="e.g. Sprint Retro, Team Sync"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={error && !name.trim() ? 'border-red-500' : ''}
                autoFocus
              />
            </div>
            <BoardLinkField
              id="board-custom-link"
              label="Custom link (optional)"
              value={customSlug}
              onChange={setCustomSlug}
              status={slugStatus}
              placeholder="e.g. air-gdl"
              disabled={isSubmitting}
            />
            <div className="flex items-center space-x-2">
              <Checkbox
                id="use-password"
                checked={usePassword}
                onCheckedChange={(checked) => setUsePassword(checked === true)}
              />
              <Label htmlFor="use-password" className="text-sm font-normal cursor-pointer">
                Protect with password
              </Label>
            </div>
            {usePassword && (
              <div className="space-y-2">
                <Label htmlFor="board-password">Password</Label>
                <PasswordInput
                  id="board-password"
                  placeholder="Enter a password for this board"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
            )}
            {error && (
              <p className="text-sm text-red-600">{error}</p>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Creating...' : 'Create Board'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
