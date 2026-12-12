'use client';

import { Archive, Link2, ThumbsDown, ThumbsUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import { areSameLinks, getTopicLinks, mergeTopicLinks } from '@/lib/topicLinks';
import { TopicLinkChips, TopicLinksField } from '@/components/TopicLinks';
import { toPlainText } from '@/lib/richText';
import { RichTextContent } from '@/components/RichTextContent';
import { RichTextEditor } from '@/components/RichTextEditor';
import { LinkifiedText } from '@/components/LinkifiedText';
import { useState, useEffect } from 'react';
import { Topic, User } from '@/types';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { updateTopic } from '@/lib/api';
import { triggerHistoryEvent } from '@/hooks/usePusherHistory';
import Modal from './Modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface TopicCardProps {
  topic: Topic;
  user: User;
  onVote: (topicId: string) => void;
  canVote: boolean;
  isDraggable?: boolean;
  onUpdate?: () => void;
  onDelete?: (topicId: string) => void;
}

export default function TopicCard({ topic, user, onVote, canVote, isDraggable = true, onUpdate, onDelete }: TopicCardProps) {
  const [showModal, setShowModal] = useState(false);
  const [editedTitle, setEditedTitle] = useState(topic.title);
  const [editedDescription, setEditedDescription] = useState(topic.description || '');
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleteConfirming, setIsDeleteConfirming] = useState(false);
  const [deleteCountdown, setDeleteCountdown] = useState(5);
  const [editedLinks, setEditedLinks] = useState<string[]>(topic.links ?? []);
  const handleExtractLinks = (links: string[]) => {
    const { links: merged, accepted } = mergeTopicLinks(editedLinks, links);
    setEditedLinks(merged);
    return accepted;
  };
  const [showArchiveConfirm, setShowArchiveConfirm] = useState(false);
  const [isArchiving, setIsArchiving] = useState(false);

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: topic._id, disabled: !isDraggable || showModal });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  // Countdown timer for delete confirmation
  useEffect(() => {
    if (isDeleteConfirming && deleteCountdown > 0) {
      const timer = setTimeout(() => {
        setDeleteCountdown(deleteCountdown - 1);
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [isDeleteConfirming, deleteCountdown]);

  const handleVoteClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (canVote || hasUserVoted) {
      onVote(topic._id);
    }
  };

  const handleCardClick = () => {
    setShowModal(true);
    setEditedTitle(topic.title);
    setEditedDescription(topic.description || '');
    setEditedLinks(topic.links ?? []);
    setIsDeleteConfirming(false);
    setDeleteCountdown(5);
  };

  const handleTitleChange = (value: string) => {
    setEditedTitle(value);
  };

  const handleDescriptionChange = (value: string) => {
    setEditedDescription(value);
  };

  const handleSave = async () => {
    if (!editedTitle.trim() || isSaving) return;

    setIsSaving(true);
    try {
      await updateTopic(topic._id, { 
        title: editedTitle.trim(),
        description: editedDescription.trim(),
        links: editedLinks,
      });
      setShowModal(false);
      setEditedLinks(topic.links ?? []);
      if (onUpdate) onUpdate();
    } catch (error) {
      console.error('Failed to update topic:', error);
      alert('Failed to update topic. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setEditedTitle(topic.title);
    setEditedDescription(topic.description || '');
    setEditedLinks(topic.links ?? []);
    setIsDeleteConfirming(false);
    setDeleteCountdown(5);
  };

  const handleDeleteClick = () => {
    setIsDeleteConfirming(true);
    setDeleteCountdown(5);
  };

  const handleConfirmDelete = async () => {
    if (onDelete) {
      onDelete(topic._id);
      setShowModal(false);
    }
  };

  const handleArchive = async () => {
    setIsArchiving(true);
    try {
      await updateTopic(topic._id, { archived: true });
      
      // Trigger Pusher event to update history in real-time
      await triggerHistoryEvent('history-updated', { topicId: topic._id, archived: true });
      
      setShowArchiveConfirm(false);
      if (onUpdate) onUpdate();
    } catch (error) {
      console.error('Failed to archive topic:', error);
      alert('Failed to archive topic. Please try again.');
    } finally {
      setIsArchiving(false);
    }
  };

  const hasUserVoted = topic.votedBy.includes(user.email);
  const canEdit = topic.status === 'to-discuss';
  const hasChanges =
    editedTitle !== topic.title ||
    editedDescription !== (topic.description || '') ||
    !areSameLinks(editedLinks, topic.links ?? []);
  const cardLinks = getTopicLinks(topic);

  return (
    <>
      <div
        ref={setNodeRef}
        style={style}
        {...attributes}
        {...(isDraggable ? listeners : {})}
        onClick={handleCardClick}
        className={cn(
          'group/card bg-card hover:border-foreground/20 relative overflow-hidden rounded-lg border p-3 transition-colors',
          isDraggable ? 'cursor-grab active:cursor-grabbing hover:cursor-pointer' : 'cursor-pointer',
          isDragging && 'z-50 shadow-lg',
        )}
      >
        <div className="flex items-start gap-3">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <h3 className="text-foreground truncate text-sm font-semibold">{topic.title}</h3>
            {topic.description && (
              <p className="text-muted-foreground line-clamp-2 text-xs break-words">
                <LinkifiedText text={toPlainText(topic.description)} />
              </p>
            )}
            <p className="text-muted-foreground mt-0.5 flex items-center gap-2 text-xs">
              <span className="truncate">by {topic.author}</span>
              {cardLinks.length > 0 && (
                <span className="inline-flex shrink-0 items-center gap-0.5" aria-label={`${cardLinks.length} links`}>
                  <Link2 className="size-3" />
                  {cardLinks.length}
                </span>
              )}
            </p>
          </div>

          {topic.status === 'to-discuss' && (
            <button
              type="button"
              onClick={handleVoteClick}
              disabled={!canVote && !hasUserVoted}
              aria-label={hasUserVoted ? `Remove your vote, ${topic.votes} votes` : `Vote, ${topic.votes} votes`}
              title={hasUserVoted ? 'Click to remove your vote' : 'Click to vote'}
              className={cn(
                'group/vote flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums transition-colors',
                hasUserVoted
                  ? 'bg-primary text-primary-foreground hover:bg-destructive'
                  : topic.votes > 0
                    ? 'bg-primary-blue-light text-primary'
                    : 'bg-muted text-muted-foreground',
                !hasUserVoted && canVote && 'hover:bg-primary hover:text-primary-foreground',
                !hasUserVoted && !canVote && 'cursor-not-allowed opacity-50',
              )}
            >
              {hasUserVoted || canVote ? (
                <>
                  <span className="group-hover/vote:hidden">{topic.votes}</span>
                  <span className="hidden group-hover/vote:inline">
                    {hasUserVoted ? <ThumbsDown className="size-3.5" /> : <ThumbsUp className="size-3.5" />}
                  </span>
                </>
              ) : (
                topic.votes
              )}
            </button>
          )}

          {topic.status === 'discussed' && !topic.archived && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setShowArchiveConfirm(true);
              }}
              aria-label="Archive topic"
              title="Archive topic"
              className="bg-muted text-muted-foreground hover:bg-primary hover:text-primary-foreground flex size-7 shrink-0 items-center justify-center rounded-full transition-colors"
            >
              <Archive className="size-3.5" />
            </button>
          )}

          {topic.status === 'discussing' && topic.votes > 0 && (
            <span
              className="bg-primary-blue-light text-primary flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums"
              aria-label={`${topic.votes} ${topic.votes === 1 ? 'vote' : 'votes'}`}
              title={`${topic.votes} ${topic.votes === 1 ? 'vote' : 'votes'}`}
            >
              {topic.votes}
            </span>
          )}
        </div>
      </div>

      {/* Edit Modal */}
      <Modal
        isOpen={showModal}
        onClose={handleCloseModal}
        title="Topic Details"
      >
        <div className="space-y-4">
          {!isDeleteConfirming ? (
            <>
              <div className="space-y-2">
                <Label htmlFor="edit-title">Title</Label>
                <Input
                  id="edit-title"
                  value={editedTitle}
                  onChange={(e) => handleTitleChange(e.target.value)}
                  placeholder="Topic title"
                  disabled={!canEdit}
                />
              </div>

              <div className="space-y-2">
                <Label id="edit-description-label" htmlFor="edit-description">Description</Label>
                {canEdit ? (
                  <RichTextEditor
                    id="edit-description"
                    aria-labelledby="edit-description-label"
                    value={editedDescription}
                    onChange={handleDescriptionChange}
                    onExtractLinks={handleExtractLinks}
                  />
                ) : topic.description ? (
                  <RichTextContent
                    value={topic.description}
                    className="bg-muted/40 max-h-80 overflow-y-auto rounded-md border px-3 py-2"
                  />
                ) : (
                  <p className="text-muted-foreground text-sm">No description.</p>
                )}
              </div>

              {(canEdit || cardLinks.length > 0) && (
                <div className="space-y-2">
                  <Label htmlFor="edit-links">Links</Label>
                  {canEdit ? (
                    <TopicLinksField id="edit-links" links={editedLinks} onChange={setEditedLinks} />
                  ) : (
                    <TopicLinkChips links={cardLinks} />
                  )}
                </div>
              )}

              <div className="flex gap-3 justify-end pt-4 border-t">
                {canEdit && (
                  <>
                    <Button
                      variant="destructive"
                      onClick={handleDeleteClick}
                      className="bg-red-100 text-red-700 hover:bg-red-200 border-0"
                    >
                      Delete
                    </Button>
                    <Button
                      onClick={handleSave}
                      disabled={!hasChanges || isSaving}
                      className="bg-primary hover:bg-[#004478] text-white"
                    >
                      {isSaving ? 'Saving...' : 'Save'}
                    </Button>
                  </>
                )}
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <p className="text-foreground font-medium">
                Really want to delete this topic?
              </p>
              <div className="flex gap-3 justify-end pt-4 border-t">
                <Button
                  variant="outline"
                  onClick={() => {
                    setIsDeleteConfirming(false);
                    setDeleteCountdown(5);
                  }}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleConfirmDelete}
                  disabled={deleteCountdown > 0}
                >
                  {deleteCountdown > 0 ? `Delete (${deleteCountdown}s)` : 'Confirm Delete'}
                </Button>
              </div>
            </div>
          )}
        </div>
      </Modal>

      {/* Archive Confirmation Modal */}
      <Modal
        isOpen={showArchiveConfirm}
        onClose={() => setShowArchiveConfirm(false)}
        title="Archive Topic"
      >
        <div className="space-y-4">
          <p className="text-muted-foreground">
            Are you sure you want to archive this topic? It will no longer appear in the Discussed column.
          </p>
          <div className="flex gap-3 justify-end pt-4 border-t">
            <Button
              variant="outline"
              onClick={() => setShowArchiveConfirm(false)}
            >
              Cancel
            </Button>
            <Button
              onClick={handleArchive}
              disabled={isArchiving}
              className="bg-primary hover:bg-[#004478] text-white"
            >
              {isArchiving ? 'Archiving...' : 'Archive'}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
