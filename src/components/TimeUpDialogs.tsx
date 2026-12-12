'use client';

import {
  AlarmClock,
  ArrowLeft,
  Check,
  ChevronRight,
  CircleCheck,
  Hourglass,
  MessagesSquare,
  Minus,
  Plus,
  Vote,
  type LucideIcon,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

const ADD_TIME_PRESETS = [1, 2, 3, 5, 10, 15];
const MIN_EXTRA_MINUTES = 1;
const MAX_EXTRA_MINUTES = 20;

type VoteChoice = 'finish' | 'continue';

/* ------------------------------------------------------------------ */
/* Shared pieces                                                       */
/* ------------------------------------------------------------------ */

// Focus the dialog itself instead of its first option, so no option looks
// preselected when the dialog opens. Tab still moves into the options.
function focusDialogContent(event: Event) {
  event.preventDefault();
  (event.currentTarget as HTMLElement | null)?.focus();
}

function DialogIntro({
  icon: Icon,
  title,
  description,
  topicTitle,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  topicTitle?: string;
}) {
  return (
    <DialogHeader className="gap-3 text-left">
      <div className="flex items-center gap-3 pr-6">
        <span className="bg-primary-blue-light text-primary flex size-9 shrink-0 items-center justify-center rounded-lg">
          <Icon className="size-[18px]" />
        </span>
        <DialogTitle className="text-lg">{title}</DialogTitle>
      </div>
      <DialogDescription>{description}</DialogDescription>
      {topicTitle && (
        <div className="bg-muted/50 flex min-w-0 items-center gap-2 rounded-lg border px-3 py-2 text-sm">
          <MessagesSquare className="text-muted-foreground size-4 shrink-0" />
          <span className="text-muted-foreground shrink-0">Topic</span>
          <span className="truncate font-medium">{topicTitle}</span>
        </div>
      )}
    </DialogHeader>
  );
}

function ActionOption({
  icon: Icon,
  title,
  description,
  onClick,
  isRecommended = false,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  onClick: () => void;
  isRecommended?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:ring-ring/50 flex w-full items-center gap-3 px-4 py-3 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-inset"
    >
      <span
        className={cn(
          'flex size-9 shrink-0 items-center justify-center rounded-lg border transition-colors',
          isRecommended
            ? 'bg-primary text-primary-foreground border-transparent'
            : 'bg-background text-muted-foreground group-hover:text-foreground',
        )}
      >
        <Icon className="size-4" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-center gap-2 text-sm font-medium">
          {title}
          {isRecommended && (
            <Badge className="bg-primary-blue-light text-primary border-transparent">Recommended</Badge>
          )}
        </span>
        <span className="text-muted-foreground text-xs">{description}</span>
      </span>
      <ChevronRight className="text-muted-foreground size-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
    </button>
  );
}

function formatEndTime(minutes: number) {
  return new Date(Date.now() + minutes * 60_000).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
}

function AddTimePanel({
  minutes,
  onMinutesChange,
  onBack,
  onConfirm,
  topicTitle,
}: {
  minutes: number;
  onMinutesChange: (minutes: number) => void;
  onBack: () => void;
  onConfirm: () => void;
  topicTitle?: string;
}) {
  const clamp = (value: number) => Math.min(MAX_EXTRA_MINUTES, Math.max(MIN_EXTRA_MINUTES, value));

  return (
    <>
      <DialogIntro
        icon={Hourglass}
        title="Add more time"
        description="Pick how much longer the group keeps talking."
        topicTitle={topicTitle}
      />

      <div className="flex flex-col gap-4">
        <fieldset className="grid grid-cols-3 gap-2">
          <legend className="sr-only">Extra minutes</legend>
          {ADD_TIME_PRESETS.map((preset) => {
            const isSelected = preset === minutes;
            return (
              <button
                key={preset}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onMinutesChange(preset)}
                className={cn(
                  'focus-visible:ring-ring/50 flex flex-col items-center justify-center rounded-xl border py-3 transition-all outline-none focus-visible:ring-2',
                  isSelected
                    ? 'border-primary bg-primary-blue-light text-primary shadow-sm'
                    : 'bg-background hover:border-foreground/20 hover:bg-muted/50',
                )}
              >
                <span className="text-2xl font-semibold tracking-tight tabular-nums">{preset}</span>
                <span className={cn('text-xs', isSelected ? 'text-primary/80' : 'text-muted-foreground')}>min</span>
              </button>
            );
          })}
        </fieldset>

        <div className="bg-muted/40 flex items-center justify-between gap-3 rounded-xl border px-3 py-2">
          <div className="flex flex-col">
            <span className="text-sm font-medium">Custom</span>
            <span className="text-muted-foreground text-xs">
              {MIN_EXTRA_MINUTES} to {MAX_EXTRA_MINUTES} minutes
            </span>
          </div>
          <div className="bg-background flex items-center rounded-lg border">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-8 rounded-r-none"
              onClick={() => onMinutesChange(clamp(minutes - 1))}
              disabled={minutes <= MIN_EXTRA_MINUTES}
              aria-label="One minute less"
            >
              <Minus className="size-3.5" />
            </Button>
            <output aria-live="polite" className="w-12 text-center text-sm font-semibold tabular-nums">
              {minutes} min
            </output>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-8 rounded-l-none"
              onClick={() => onMinutesChange(clamp(minutes + 1))}
              disabled={minutes >= MAX_EXTRA_MINUTES}
              aria-label="One minute more"
            >
              <Plus className="size-3.5" />
            </Button>
          </div>
        </div>

        <p className="text-muted-foreground flex items-center gap-2 text-sm">
          <AlarmClock className="size-4 shrink-0" />
          <span>
            The discussion will end around{' '}
            <span className="text-foreground font-medium tabular-nums">{formatEndTime(minutes)}</span>
          </span>
        </p>
      </div>

      <DialogFooter className="gap-2 sm:justify-between">
        <Button variant="ghost" onClick={onBack}>
          <ArrowLeft />
          Back
        </Button>
        <Button onClick={onConfirm}>
          <Plus />
          Add {minutes} {minutes === 1 ? 'minute' : 'minutes'}
        </Button>
      </DialogFooter>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Admin: timer expired                                                */
/* ------------------------------------------------------------------ */

interface AdminTimeUpDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  topicTitle?: string;
  isAddingTime: boolean;
  additionalMinutes: number;
  onAdditionalMinutesChange: (minutes: number) => void;
  onShowAddTime: () => void;
  onHideAddTime: () => void;
  onConfirmAddTime: () => void;
  onFinishTopic: () => void;
  onStartVoting: () => void;
}

export function AdminTimeUpDialog({
  open,
  onOpenChange,
  topicTitle,
  isAddingTime,
  additionalMinutes,
  onAdditionalMinutesChange,
  onShowAddTime,
  onHideAddTime,
  onConfirmAddTime,
  onFinishTopic,
  onStartVoting,
}: AdminTimeUpDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-6 sm:max-w-md" onOpenAutoFocus={focusDialogContent}>
        {isAddingTime ? (
          <AddTimePanel
            minutes={additionalMinutes}
            onMinutesChange={onAdditionalMinutesChange}
            onBack={onHideAddTime}
            onConfirm={onConfirmAddTime}
            topicTitle={topicTitle}
          />
        ) : (
          <>
            <DialogIntro
              icon={AlarmClock}
              title="Time's up"
              description="The timebox for this topic has ended. How do you want to continue?"
              topicTitle={topicTitle}
            />
            <div className="divide-y overflow-hidden rounded-xl border">
              <ActionOption
                icon={Vote}
                isRecommended
                title="Let the group vote"
                description="Everyone decides whether to finish or keep going."
                onClick={onStartVoting}
              />
              <ActionOption
                icon={CircleCheck}
                title="Finish topic"
                description="Move it to Discussed and pick the next one."
                onClick={onFinishTopic}
              />
              <ActionOption
                icon={Hourglass}
                title="Add more time"
                description="Extend the discussion without a vote."
                onClick={onShowAddTime}
              />
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/* Everyone: vote on what happens next                                 */
/* ------------------------------------------------------------------ */

function VoteOption({
  icon: Icon,
  title,
  count,
  totalVotes,
  isSelected,
  isDisabled,
  onClick,
}: {
  icon: LucideIcon;
  title: string;
  count: number;
  totalVotes: number;
  isSelected: boolean;
  isDisabled: boolean;
  onClick: () => void;
}) {
  const share = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={isDisabled}
      aria-pressed={isSelected}
      className={cn(
        'focus-visible:ring-ring/50 relative flex w-full flex-col gap-3 overflow-hidden rounded-xl border p-4 text-left transition-[border-color,background-color] outline-none focus-visible:ring-[3px]',
        !isDisabled && 'hover:border-primary/40 hover:bg-primary-blue-light/40',
        isSelected && 'border-primary bg-primary-blue-light/50',
        isDisabled && !isSelected && 'opacity-70',
      )}
    >
      <span className="flex items-center gap-3">
        <span
          className={cn(
            'flex size-9 shrink-0 items-center justify-center rounded-lg',
            isSelected ? 'bg-primary text-primary-foreground' : 'bg-muted',
          )}
        >
          {isSelected ? <Check className="size-4" /> : <Icon className="size-4" />}
        </span>
        <span className="flex-1 font-medium">{title}</span>
        {isSelected && <Badge className="bg-primary text-primary-foreground">Your vote</Badge>}
        <span className="text-muted-foreground text-sm tabular-nums">
          {count} {count === 1 ? 'vote' : 'votes'}
        </span>
      </span>
      <span className="bg-muted h-1.5 w-full overflow-hidden rounded-full" aria-hidden="true">
        <span
          className="bg-primary block h-full rounded-full transition-[width] duration-500 ease-out"
          style={{ width: `${share}%` }}
        />
      </span>
    </button>
  );
}

interface TopicVoteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  topicTitle?: string;
  isAdmin: boolean;
  isVotingActive: boolean;
  isAddingTime: boolean;
  userVote: VoteChoice | null;
  finishVotes: number;
  continueVotes: number;
  additionalMinutes: number;
  onAdditionalMinutesChange: (minutes: number) => void;
  onHideAddTime: () => void;
  onConfirmAddTime: () => void;
  onVote: (choice: VoteChoice) => void;
  onResolveFinish: () => void;
  onResolveAddTime: () => void;
}

export function TopicVoteDialog({
  open,
  onOpenChange,
  topicTitle,
  isAdmin,
  isVotingActive,
  isAddingTime,
  userVote,
  finishVotes,
  continueVotes,
  additionalMinutes,
  onAdditionalMinutesChange,
  onHideAddTime,
  onConfirmAddTime,
  onVote,
  onResolveFinish,
  onResolveAddTime,
}: TopicVoteDialogProps) {
  const totalVotes = finishVotes + continueVotes;
  const hasVoted = userVote !== null;

  const renderBody = () => {
    if (isAddingTime && isAdmin) {
      return (
        <AddTimePanel
          minutes={additionalMinutes}
          onMinutesChange={onAdditionalMinutesChange}
          onBack={onHideAddTime}
          onConfirm={onConfirmAddTime}
          topicTitle={topicTitle}
        />
      );
    }

    if (!isVotingActive) {
      return (
        <>
          <DialogIntro
            icon={AlarmClock}
            title="Time's up"
            description="The facilitator is deciding whether to finish this topic or open a vote."
            topicTitle={topicTitle}
          />
          <div className="text-muted-foreground flex items-center justify-center gap-2 pb-2 text-sm">
            <span className="flex gap-1" aria-hidden="true">
              <span className="bg-primary size-1.5 animate-bounce rounded-full [animation-delay:-0.3s]" />
              <span className="bg-primary size-1.5 animate-bounce rounded-full [animation-delay:-0.15s]" />
              <span className="bg-primary size-1.5 animate-bounce rounded-full" />
            </span>
            Waiting for the facilitator
          </div>
        </>
      );
    }

    return (
      <>
        <DialogIntro
          icon={Vote}
          title="What's next?"
          description={
            hasVoted
              ? 'Thanks for voting. Results update live as others vote.'
              : 'Vote to finish this topic or keep the conversation going.'
          }
          topicTitle={topicTitle}
        />

        <div className="flex flex-col gap-2">
          <VoteOption
            icon={CircleCheck}
            title="Finish topic"
            count={finishVotes}
            totalVotes={totalVotes}
            isSelected={userVote === 'finish'}
            isDisabled={hasVoted}
            onClick={() => onVote('finish')}
          />
          <VoteOption
            icon={MessagesSquare}
            title="Keep discussing"
            count={continueVotes}
            totalVotes={totalVotes}
            isSelected={userVote === 'continue'}
            isDisabled={hasVoted}
            onClick={() => onVote('continue')}
          />
        </div>

        {isAdmin && (
          <div className="bg-muted/40 -mx-6 -mb-6 flex flex-col gap-3 border-t px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col">
              <span className="text-sm font-medium">Facilitator decision</span>
              <span className="text-muted-foreground text-xs">Close the vote whenever you are ready.</span>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={onResolveAddTime}>
                <Hourglass />
                Add time
              </Button>
              <Button size="sm" onClick={onResolveFinish}>
                <CircleCheck />
                Finish
              </Button>
            </div>
          </div>
        )}
      </>
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-6 sm:max-w-md" onOpenAutoFocus={focusDialogContent}>{renderBody()}</DialogContent>
    </Dialog>
  );
}
