'use client';

import { useState } from 'react';
import { Board, User } from '@/types';
import { addBoardAdmin, removeBoardAdmin } from '@/lib/api';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Shield, UserPlus, X, Crown } from 'lucide-react';

interface ManageBoardAdminsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  board: Board;
  currentUser: User;
  onUpdated: () => void;
}

export default function ManageBoardAdminsDialog({
  open,
  onOpenChange,
  board,
  currentUser,
  onUpdated,
}: ManageBoardAdminsDialogProps) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isCurrentUserAdmin = board.admins?.some(
    (adminId) => adminId === currentUser._id
  );

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setError('Email is required');
      return;
    }

    setIsSubmitting(true);
    setError('');
    setSuccess('');
    try {
      const result = await addBoardAdmin(board.slug, email.trim(), currentUser.email);
      setSuccess(result.message);
      setEmail('');
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add admin');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRemoveAdmin = async (adminEmail: string) => {
    try {
      await removeBoardAdmin(board.slug, adminEmail, currentUser.email);
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove admin');
    }
  };

  if (!isCurrentUserAdmin) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            Manage Admins &mdash; {board.name}
          </DialogTitle>
          <DialogDescription>
            Admins can manage settings, topics, and add other admins to this board.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {board.admins && board.admins.length > 0 && (
            <div className="space-y-2">
              <Label className="text-sm font-medium">Current Admins</Label>
              <div className="space-y-2">
                {board.members
                  ?.filter((memberId) => board.admins?.includes(memberId))
                  .map((memberId) => {
                    const isCreator = memberId === board.createdBy;
                    return (
                      <div
                        key={memberId}
                        className="flex items-center justify-between p-2 rounded-md bg-muted/50"
                      >
                        <div className="flex items-center gap-2">
                          {isCreator ? (
                            <Crown className="h-4 w-4 text-amber-500" />
                          ) : (
                            <Shield className="h-4 w-4 text-blue-500" />
                          )}
                          <span className="text-sm">{memberId}</span>
                          {isCreator && (
                            <Badge variant="secondary" className="text-xs">
                              Creator
                            </Badge>
                          )}
                        </div>
                        {!isCreator && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRemoveAdmin(memberId);
                            }}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          <form onSubmit={handleAddAdmin} className="space-y-3">
            <Label htmlFor="admin-email">Add Admin by Email</Label>
            <div className="flex gap-2">
              <Input
                id="admin-email"
                type="email"
                placeholder="user@example.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError('');
                  setSuccess('');
                }}
                className={error ? 'border-red-500' : ''}
              />
              <Button type="submit" size="sm" disabled={isSubmitting} className="shrink-0">
                <UserPlus className="h-4 w-4 mr-1" />
                {isSubmitting ? 'Adding...' : 'Add'}
              </Button>
            </div>
            {error && <p className="text-sm text-red-600">{error}</p>}
            {success && <p className="text-sm text-green-600">{success}</p>}
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}
