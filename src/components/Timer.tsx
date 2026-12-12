'use client';

import { TopicLinkChips } from '@/components/TopicLinks';
import { useEffect, useRef, useState } from 'react';
import { Square } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { LinkifiedText } from '@/components/LinkifiedText';
import { cn } from '@/lib/utils';
import { playTimeUpChime } from '@/lib/sounds';
import { toPlainText } from '@/lib/richText';

interface TimerTopic {
  title: string;
  description?: string;
  author?: string;
  links?: string[];
}

interface TimerProps {
  remainingSeconds: number;
  totalSeconds: number;
  topic?: TimerTopic;
  onTimeUp: () => void;
  onFinishEarly?: () => void;
}

const WARNING_SECONDS = 60;
const CRITICAL_SECONDS = 15;

function formatTime(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export default function Timer({ remainingSeconds, totalSeconds, topic, onTimeUp, onFinishEarly }: TimerProps) {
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
  const statusLabel = isCritical ? 'Wrapping up' : isWarning ? 'Last minute' : 'Discussing now';

  return (
    <section
      aria-label="Current discussion"
      className="bg-card overflow-hidden rounded-xl border shadow-sm"
    >
      <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:gap-8">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className={cn('flex items-center gap-2 text-xs font-medium tracking-wide uppercase', toneText)}>
            <span className="relative flex size-2">
              <span className={cn('absolute inline-flex size-full animate-ping rounded-full opacity-60 motion-reduce:hidden', toneFill)} />
              <span className={cn('relative inline-flex size-2 rounded-full', toneFill)} />
            </span>
            {statusLabel}
          </span>
          {topic && (
            <>
              <h2 className="truncate text-xl font-semibold tracking-tight">{topic.title}</h2>
              {topic.description && (
                <p className="text-muted-foreground line-clamp-2 text-sm break-words whitespace-pre-wrap">
                  <LinkifiedText text={toPlainText(topic.description)} />
                </p>
              )}
              {topic.links && topic.links.length > 0 && <TopicLinkChips links={topic.links} className="pt-1" />}
              {topic.author && <p className="text-muted-foreground text-xs">by {topic.author}</p>}
            </>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-4 sm:flex-col sm:items-end sm:gap-2">
          <div className="flex items-baseline gap-2">
            <span
              role="timer"
              aria-live="off"
              className={cn('text-5xl font-semibold tracking-tight tabular-nums transition-colors', toneText)}
            >
              {formatTime(timeLeft)}
            </span>
            <span className="text-muted-foreground text-sm tabular-nums">/ {formatTime(safeTotal)}</span>
          </div>
          {onFinishEarly && (
            <Button variant="outline" size="sm" onClick={onFinishEarly} className="ml-auto sm:ml-0">
              <Square className="size-3.5 fill-current" />
              Finish early
            </Button>
          )}
        </div>
      </div>

      <div aria-hidden="true" className="bg-muted h-1 w-full">
        <div
          className={cn('h-full transition-[width,background-color] duration-1000 ease-linear', toneFill)}
          style={{ width: `${progress}%` }}
        />
      </div>
    </section>
  );
}
