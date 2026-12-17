'use client';

import { Archive, Link2, Loader2, MessageSquareText, MessagesSquare, Pencil, ThumbsDown, ThumbsUp, Trash2 } from 'lucide-react';
import { DialogHeading, DialogSubject } from '@/components/DialogHeading';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
} from '@/components/ui/alert-dialog';
import { cn } from '@/lib/utils';
import { areSameLinkTitles, areSameLinks, fromLinkTitleMap, getTopicLinks, mergeTopicLinks, toLinkTitleMap, type LinkTitleMap } from '@/lib/topicLinks';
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

const STATUS_LABELS: Record<string, string> = {
  'to-discuss': 'To discuss',
  discussing: 'Discussing',
  discussed: 'Discussed',
};

export default function TopicCard({ topic, user, onVote, canVote, isDraggable = true, onUpdate, onDelete }: TopicCardProps) {
  const [showModal, setShowModal] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editedTitle, setEditedTitle] = useState(topic.title);
  const [editedDescription, setEditedDescription] = useState(topic.description || '');
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleteConfirming, setIsDeleteConfirming] = useState(false);
  const [deleteCountdown, setDeleteCountdown] = useState(5);
  const [editedLinks, setEditedLinks] = useState<string[]>(topic.links ?? []);
  const [editedLinkTitles, setEditedLinkTitles] = useState<LinkTitleMap>(() => toLinkTitleMap(topic.linkTitles));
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

  const resetDraft = () => {
    setEditedTitle(topic.title);
    setEditedDescription(topic.description || '');
    setEditedLinks(topic.links ?? []);
    setEditedLinkTitles(toLinkTitleMap(topic.linkTitles));
  };

  const handleCardClick = () => {
    setShowModal(true);
    setIsEditing(false);
    resetDraft();
    setIsDeleteConfirming(false);
    setDeleteCountdown(5);
  };

  const handleStartEditing = () => {
    resetDraft();
    setIsEditing(true);
  };

  const handleCancelEditing = () => {
    resetDraft();
    setIsEditing(false);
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
        linkTitles: fromLinkTitleMap(editedLinks, editedLinkTitles),
      });
      setIsEditing(false);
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
    setIsEditing(false);
    resetDraft();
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
    !areSameLinks(editedLinks, topic.links ?? []) ||
    !areSameLinkTitles(
      toLinkTitleMap(fromLinkTitleMap(editedLinks, editedLinkTitles)),
      toLinkTitleMap(topic.linkTitles),
    );
  const linkTitles = toLinkTitleMap(topic.linkTitles);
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
        tone={isDeleteConfirming ? 'destructive' : 'default'}
        icon={isDeleteConfirming ? Trash2 : isEditing ? Pencil : MessageSquareText}
        title={isDeleteConfirming ? 'Delete topic' : isEditing ? 'Edit topic' : 'Topic details'}
        description={
          isDeleteConfirming
            ? 'This removes the topic and its votes for everyone. You can\'t undo this.'
            : isEditing
              ? 'Change the topic while it is still waiting to be discussed.'
              : `Proposed by ${topic.author} · ${STATUS_LABELS[topic.status] ?? topic.status}`
        }
      >
        <div className="space-y-4">
          {!isDeleteConfirming && !isEditing ? (
            <>
              <h3 className="text-foreground text-lg leading-snug font-semibold break-words">{topic.title}</h3>

              {topic.description ? (
                <RichTextContent
                  value={topic.description}
                  className="max-h-[50vh] overflow-y-auto"
                />
              ) : (
                <p className="text-muted-foreground text-sm italic">No description yet.</p>
              )}

              {cardLinks.length > 0 && (
                <div className="space-y-2">
                  <p className="text-muted-foreground flex items-center gap-1.5 text-xs font-medium">
                    <Link2 className="size-3.5" />
                    Links
                  </p>
                  <TopicLinkChips links={cardLinks} titles={linkTitles} />
                </div>
              )}

              <div className="flex items-center justify-between gap-2 border-t pt-4">
                <span className="text-muted-foreground text-xs tabular-nums">
                  {topic.votes} {topic.votes === 1 ? 'vote' : 'votes'}
                </span>
                {canEdit ? (
                  <Button onClick={handleStartEditing}>
                    <Pencil />
                    Edit topic
                  </Button>
                ) : (
                  <span className="text-muted-foreground text-xs">Topics can only be edited before the discussion starts.</span>
                )}
              </div>
            </>
          ) : !isDeleteConfirming ? (
            <>
              <div className="space-y-2">
                <Label htmlFor="edit-title">Title</Label>
                <Input
                  id="edit-title"
                  value={editedTitle}
                  onChange={(e) => handleTitleChange(e.target.value)}
                  placeholder="Topic title"
                />
              </div>

              <div className="space-y-2">
                <Label id="edit-description-label" htmlFor="edit-description">Description</Label>
                <RichTextEditor
                  id="edit-description"
                  aria-labelledby="edit-description-label"
                  value={editedDescription}
                  onChange={handleDescriptionChange}
                  onExtractLinks={handleExtractLinks}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-links">Links</Label>
                <TopicLinksField
                  id="edit-links"
                  links={editedLinks}
                  onChange={setEditedLinks}
                  titles={editedLinkTitles}
                  onTitlesChange={setEditedLinkTitles}
                  requestedByEmail={user.email}
                />
              </div>

              <div className="flex justify-end gap-2">
                <Button
                  variant="ghost"
                  onClick={handleDeleteClick}
                  className="text-destructive hover:bg-destructive/10 hover:text-destructive mr-auto"
                >
                  <Trash2 />
                  Delete
                </Button>
                <Button variant="outline" onClick={handleCancelEditing} disabled={isSaving}>
                  Cancel
                </Button>
                <Button onClick={handleSave} disabled={!hasChanges || isSaving}>
                  {isSaving && <Loader2 className="animate-spin" />}
                  {isSaving ? 'Saving…' : 'Save changes'}
                </Button>
              </div>
            </>
          ) : (
            <div className="flex flex-col gap-5">
              <DialogSubject icon={MessagesSquare} label="Topic" value={topic.title} />
              <div className="flex justify-end gap-2">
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

      {/* Archive Confirmation */}
      <AlertDialog open={showArchiveConfirm} onOpenChange={setShowArchiveConfirm}>
        <AlertDialogContent className="gap-5 sm:max-w-md">
          <DialogHeading
            isAlert
            icon={Archive}
            title="Archive topic"
            description="It leaves the Discussed column and stays available in the discussion history."
          >
            <DialogSubject icon={MessagesSquare} label="Topic" value={topic.title} />
          </DialogHeading>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isArchiving}>Cancel</AlertDialogCancel>
            <Button onClick={handleArchive} disabled={isArchiving}>
              {isArchiving ? <Loader2 className="animate-spin" /> : <Archive />}
              {isArchiving ? 'Archiving…' : 'Archive topic'}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
