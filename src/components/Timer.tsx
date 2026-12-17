'use client';

import { TopicLinkChips } from '@/components/TopicLinks';
import { toLinkTitleMap } from '@/lib/topicLinks';
import { useEffect, useRef, useState } from 'react';
import { Square, TimerReset } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { LinkifiedText } from '@/components/LinkifiedText';
import { cn } from '@/lib/utils';
import { playTimeUpChime } from '@/lib/sounds';
import { toPlainText } from '@/lib/richText';
import { getInitials } from '@/components/ParticipantDialogs';

interface TimerTopic {
  title: string;
  description?: string;
  author?: string;
  links?: string[];
  linkTitles?: { url: string; title: string }[];
}

interface TimerProps {
  remainingSeconds: number;
  totalSeconds: number;
  topic?: TimerTopic;
  onTimeUp: () => void;
  onFinishEarly?: () => void;
  isExtraTime?: boolean;
}

const WARNING_SECONDS = 60;
const CRITICAL_SECONDS = 15;

function formatTime(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export default function Timer({
  remainingSeconds,
  totalSeconds,
  topic,
  onTimeUp,
  onFinishEarly,
  isExtraTime = false,
}: TimerProps) {
  const [timeLeft, setTimeLeft] = useState(remainingSeconds);
  // Only chime when this countdown ran down live, not when the page loads
  // with an already expired timer.
  const hasCountedDownRef = useRef(false);

  useEffect(() => {
    setTimeLeft(remainingSeconds);
  }, [remainingSeconds]);

  useEffect(() => {
    if (timeLeft <= 0) {
      if (hasCountedDownRef.current) {
        hasCountedDownRef.current = false;
        void playTimeUpChime();
      }
      onTimeUp();
      return;
    }
    hasCountedDownRef.current = true;

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [timeLeft, onTimeUp]);

  const isCritical = timeLeft <= CRITICAL_SECONDS;
  const isWarning = !isCritical && timeLeft <= WARNING_SECONDS;
  const safeTotal = Math.max(totalSeconds, timeLeft, 1);
  const progress = Math.min(100, Math.max(0, (timeLeft / safeTotal) * 100));

  const toneText = isCritical ? 'text-destructive' : isWarning ? 'text-amber-600' : 'text-primary';
  const toneFill = isCritical ? 'bg-destructive' : isWarning ? 'bg-amber-500' : 'bg-primary';
  const toneSoft = isCritical
    ? 'bg-destructive/10 text-destructive'
    : isWarning
      ? 'bg-amber-500/10 text-amber-700'
      : 'bg-primary-blue-light text-primary';
  const statusLabel = isCritical ? 'Wrapping up' : isWarning ? 'Last minute' : 'Discussing now';
  const totalLabel = isExtraTime ? `of ${formatTime(safeTotal)} extra` : `of ${formatTime(safeTotal)}`;

  return (
    <section aria-label="Current discussion" className="bg-card overflow-hidden rounded-xl border shadow-sm">
      <div className="flex flex-col gap-4 p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span
              className={cn(
                'inline-flex items-center gap-2 rounded-full px-2.5 py-1 text-xs font-medium transition-colors',
                toneSoft,
              )}
            >
              <span className="relative flex size-2">
                <span
                  className={cn(
                    'absolute inline-flex size-full animate-ping rounded-full opacity-60 motion-reduce:hidden',
                    toneFill,
                  )}
                />
                <span className={cn('relative inline-flex size-2 rounded-full', toneFill)} />
              </span>
              {statusLabel}
            </span>
            {isExtraTime && (
              <span className="text-muted-foreground bg-muted inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium">
                <TimerReset className="size-3" />
                Extra time
              </span>
            )}
          </div>
          {onFinishEarly && (
            <Button variant="outline" size="sm" onClick={onFinishEarly}>
              <Square className="size-3 fill-current" />
              Finish early
            </Button>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start sm:gap-8">
          <div className="flex min-w-0 flex-col gap-1.5">
            {topic && (
              <>
                <h2 className="truncate text-xl font-semibold tracking-tight">{topic.title}</h2>
                {topic.description && (
                  <p className="text-muted-foreground line-clamp-2 text-sm break-words whitespace-pre-wrap">
                    <LinkifiedText text={toPlainText(topic.description)} />
                  </p>
                )}
              </>
            )}
          </div>

          <div className="flex items-baseline gap-2 sm:flex-col sm:items-end sm:gap-0.5">
            <span
              role="timer"
              aria-live="off"
              className={cn('text-5xl leading-none font-semibold tracking-tight tabular-nums transition-colors', toneText)}
            >
              {formatTime(timeLeft)}
            </span>
            <span className="text-muted-foreground text-xs tabular-nums">{totalLabel}</span>
          </div>
        </div>

        {topic && ((topic.links && topic.links.length > 0) || topic.author) && (
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t pt-3">
            {topic.links && topic.links.length > 0 ? <TopicLinkChips links={topic.links} titles={toLinkTitleMap(topic.linkTitles)} /> : <span />}
            {topic.author && (
              <span className="text-muted-foreground flex items-center gap-2 text-xs">
                <span className="bg-muted text-foreground flex size-5 items-center justify-center rounded-full text-[10px] font-semibold">
                  {getInitials(topic.author)}
                </span>
                {topic.author}
              </span>
            )}
          </div>
        )}
      </div>

      <div aria-hidden="true" className="bg-muted h-1.5 w-full">
        <div
          className={cn('h-full rounded-r-full transition-[width,background-color] duration-1000 ease-linear', toneFill)}
          style={{ width: `${progress}%` }}
        />
      </div>
    </section>
  );
}
