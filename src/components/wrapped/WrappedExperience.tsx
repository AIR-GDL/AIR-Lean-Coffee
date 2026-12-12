'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  Download,
  Film,
  ImageDown,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  User,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { WrappedResponse } from '@/types';
import { useGlobalSettings } from '@/components/GlobalSettingsProvider';
import { fetchBoardWrapped } from '@/lib/api';
import { toast } from '@/lib/toast';
import { downloadBlob, getVideoMimeType, recordWrappedVideo, renderWrappedImage } from '@/lib/wrappedCanvas';
import { WrappedMusic } from '@/lib/wrappedMusic';
import { cn } from '@/lib/utils';
import { Blobs, prefersReducedMotion } from './WrappedPrimitives';
import { buildBoardSlides, buildPersonalSlides, type WrappedMode, type WrappedSlide } from './wrappedSlides';

const HOLD_MS = 200;
const FIRST_YEAR = 2024;
const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

interface WrappedExperienceProps {
  open: boolean;
  onClose: () => void;
  boardSlug: string;
  boardName?: string;
  userEmail: string;
}

type Phase = 'pick' | 'loading' | 'story' | 'error';

function fireConfetti() {
  if (prefersReducedMotion()) return;
  const colors = ['#ffffff', '#facc15', '#f472b6', '#22d3ee', '#a3e635'];
  const shoot = (originX: number, angle: number) =>
    confetti({ particleCount: 90, spread: 70, angle, startVelocity: 55, origin: { x: originX, y: 0.7 }, colors, zIndex: 200 });
  shoot(0.1, 60);
  shoot(0.9, 120);
}

/* ------------------------------------------------------------------ */
/* Story player                                                        */
/* ------------------------------------------------------------------ */

interface ShareControls {
  isMuted: boolean;
  onToggleMute: () => void;
  onDownloadImage: () => void;
  onDownloadVideo: () => void;
  canExportVideo: boolean;
  exportProgress: number | null;
  isExportingImage: boolean;
  onCancelExport: () => void;
}

const controlButton =
  'flex size-9 items-center justify-center rounded-full bg-white/10 backdrop-blur-md transition-colors hover:bg-white/20';

function StoryPlayer({
  slides,
  slideMs,
  onClose,
  onBack,
  share,
}: {
  slides: WrappedSlide[];
  slideMs: number;
  onClose: () => void;
  onBack: () => void;
  share: ShareControls;
}) {
  const [isShareOpen, setIsShareOpen] = useState(false);
  const isExporting = share.exportProgress !== null;
  const [index, setIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [playKey, setPlayKey] = useState(0);
  const holdTimerRef = useRef<number | null>(null);
  const isHoldingRef = useRef(false);
  const slide = slides[index];
  const isLast = index === slides.length - 1;

  const step = useCallback(
    (delta: number) => {
      setIndex((current) => Math.max(0, Math.min(slides.length - 1, current + delta)));
      setIsPaused(false);
    },
    [slides.length],
  );

  useEffect(() => {
    if (slide?.hasConfetti) {
      const timer = window.setTimeout(fireConfetti, 650);
      return () => window.clearTimeout(timer);
    }
  }, [slide, playKey]);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.repeat) return;
      if (event.key === 'ArrowRight') step(1);
      else if (event.key === 'ArrowLeft') step(-1);
      else if (event.key === ' ') {
        event.preventDefault();
        setIsPaused((value) => !value);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [step]);

  const handlePointerDown = () => {
    isHoldingRef.current = false;
    holdTimerRef.current = window.setTimeout(() => {
      isHoldingRef.current = true;
      setIsPaused(true);
    }, HOLD_MS);
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
    if (isHoldingRef.current) {
      isHoldingRef.current = false;
      setIsPaused(false);
      return;
    }
    const bounds = event.currentTarget.getBoundingClientRect();
    const isLeft = event.clientX - bounds.left < bounds.width / 3;
    step(isLeft ? -1 : 1);
  };

  const handleReplay = () => {
    setIndex(0);
    setIsPaused(false);
    setPlayKey((key) => key + 1);
  };

  if (!slide) return null;

  return (
    <div className="absolute inset-0 overflow-hidden text-white" style={{ background: slide.theme.background }}>
      <div key={`${slide.id}-${playKey}`} className="wrapped-enter absolute inset-0">
        <Blobs colors={slide.theme.blobs} />
      </div>

      {/* Progress */}
      <div className="absolute inset-x-0 top-0 z-20 flex gap-1.5 px-4 pt-4 sm:px-8 sm:pt-6">
        {slides.map((item, itemIndex) => (
          <div key={item.id} className="h-1 flex-1 overflow-hidden rounded-full bg-white/25">
            {itemIndex < index && <div className="h-full w-full bg-white" />}
            {itemIndex === index && (
              <div
                key={`${item.id}-${playKey}`}
                className="h-full w-full origin-left bg-white"
                style={{
                  animation: isLast ? 'none' : `wrapped-progress ${slideMs}ms linear both`,
                  transform: isLast ? 'scaleX(1)' : undefined,
                  animationPlayState: isPaused || isExporting || isShareOpen ? 'paused' : 'running',
                }}
                onAnimationEnd={(event) => event.target === event.currentTarget && step(1)}
              />
            )}
          </div>
        ))}
      </div>

      {/* Controls */}
      <div className="absolute inset-x-0 top-0 z-30 flex items-center justify-between px-4 pt-9 sm:px-8 sm:pt-11">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-sm font-medium backdrop-blur-md transition-colors hover:bg-white/20"
        >
          <ArrowLeft className="size-4" />
          Change period
        </button>
        <div className="relative flex items-center gap-2">
          <button
            type="button"
            onClick={share.onToggleMute}
            aria-label={share.isMuted ? 'Turn music on' : 'Mute music'}
            className={controlButton}
          >
            {share.isMuted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
          </button>
          <button
            type="button"
            onClick={() => setIsShareOpen((value) => !value)}
            aria-label="Download and share"
            aria-expanded={isShareOpen}
            className={controlButton}
          >
            <Download className="size-4" />
          </button>
          {isShareOpen && (
            <div className="wrapped-rise absolute top-11 right-11 w-60 overflow-hidden rounded-2xl bg-black/70 p-1.5 text-sm shadow-2xl ring-1 ring-white/15 backdrop-blur-xl [animation-duration:0.3s]">
              <button
                type="button"
                onClick={() => {
                  setIsShareOpen(false);
                  share.onDownloadImage();
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-white/10"
              >
                <ImageDown className="size-4 shrink-0" />
                <span className="flex flex-col">
                  <span className="font-semibold">Image</span>
                  <span className="text-xs text-white/60">Summary card, PNG</span>
                </span>
              </button>
              <button
                type="button"
                disabled={!share.canExportVideo}
                onClick={() => {
                  setIsShareOpen(false);
                  share.onDownloadVideo();
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Film className="size-4 shrink-0" />
                <span className="flex flex-col">
                  <span className="font-semibold">Video</span>
                  <span className="text-xs text-white/60">
                    {share.canExportVideo ? 'Every slide with music' : 'Not supported in this browser'}
                  </span>
                </span>
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => setIsPaused((value) => !value)}
            aria-label={isPaused ? 'Play' : 'Pause'}
            className={controlButton}
          >
            {isPaused ? <Play className="size-4" /> : <Pause className="size-4" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Wrapped"
            className={controlButton}
          >
            <X className="size-4" />
          </button>
        </div>
      </div>

      {/* Slide */}
      <div
        className="absolute inset-0 z-10 cursor-pointer select-none"
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerLeave={() => holdTimerRef.current && window.clearTimeout(holdTimerRef.current)}
        role="presentation"
      >
        <section
          key={`${slide.id}-${playKey}`}
          aria-live="polite"
          className="mx-auto flex h-full max-w-5xl flex-col items-center justify-center gap-5 px-6 pt-24 pb-24 text-center sm:gap-7"
        >
          {slide.content}
        </section>
      </div>

      {/* Footer */}
      <div className="absolute inset-x-0 bottom-0 z-30 flex items-center justify-between px-4 pb-5 sm:px-8 sm:pb-7">
        <span className="text-xs font-semibold tracking-[0.3em] text-white/60 uppercase">Lean Coffee Wrapped</span>
        {isLast ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={share.onDownloadImage}
              disabled={share.isExportingImage}
              className="flex items-center gap-2 rounded-full bg-white/15 px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/25 backdrop-blur-md transition-colors hover:bg-white/25"
            >
              {share.isExportingImage ? <Loader2 className="size-4 animate-spin" /> : <ImageDown className="size-4" />}
              Image
            </button>
            {share.canExportVideo && (
              <button
                type="button"
                onClick={share.onDownloadVideo}
                className="flex items-center gap-2 rounded-full bg-white/15 px-4 py-2 text-sm font-semibold text-white ring-1 ring-white/25 backdrop-blur-md transition-colors hover:bg-white/25"
              >
                <Film className="size-4" />
                Video
              </button>
            )}
            <button
              type="button"
              onClick={handleReplay}
              className="flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-black shadow-lg transition-transform hover:scale-105"
            >
              <RotateCcw className="size-4" />
              Replay
            </button>
          </div>
        ) : (
          <span className="text-xs text-white/60 tabular-nums">
            {index + 1} / {slides.length}
          </span>
        )}
      </div>

      {isExporting && (
        <div className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-6 bg-black/70 backdrop-blur-md">
          <div className="relative size-28">
            <svg viewBox="0 0 100 100" className="size-full -rotate-90">
              <circle cx="50" cy="50" r="44" fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth="6" />
              <circle
                cx="50"
                cy="50"
                r="44"
                fill="none"
                stroke="white"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={276.5}
                strokeDashoffset={276.5 * (1 - (share.exportProgress ?? 0))}
              />
            </svg>
            <span className="absolute inset-0 flex items-center justify-center text-2xl font-black tabular-nums">
              {Math.round((share.exportProgress ?? 0) * 100)}%
            </span>
          </div>
          <div className="text-center">
            <p className="text-2xl font-bold tracking-tight">Recording your video…</p>
            <p className="mt-1 text-sm text-white/60">It plays in real time. Keep this tab open.</p>
          </div>
          <button
            type="button"
            onClick={share.onCancelExport}
            className="rounded-full bg-white/10 px-4 py-2 text-sm font-medium ring-1 ring-white/20 hover:bg-white/20"
          >
            Cancel
          </button>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Picker                                                              */
/* ------------------------------------------------------------------ */

function ModeCard({
  icon: Icon,
  title,
  description,
  isSelected,
  onSelect,
}: {
  icon: typeof Users;
  title: string;
  description: string;
  isSelected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={isSelected}
      onClick={onSelect}
      className={cn(
        'flex flex-1 flex-col items-start gap-3 rounded-3xl p-5 text-left ring-1 transition-all',
        isSelected ? 'bg-white text-black ring-white' : 'bg-white/5 text-white ring-white/15 hover:bg-white/10',
      )}
    >
      <span
        className={cn(
          'flex size-11 items-center justify-center rounded-2xl',
          isSelected ? 'bg-black text-white' : 'bg-white/10 text-white',
        )}
      >
        <Icon className="size-5" />
      </span>
      <span className="text-xl font-bold tracking-tight">{title}</span>
      <span className={cn('text-sm', isSelected ? 'text-black/60' : 'text-white/60')}>{description}</span>
    </button>
  );
}

function Chip({ label, isSelected, isDisabled, onSelect }: { label: string; isSelected: boolean; isDisabled?: boolean; onSelect: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={isSelected}
      disabled={isDisabled}
      onClick={onSelect}
      className={cn(
        'rounded-full px-3.5 py-1.5 text-sm font-medium ring-1 transition-colors disabled:cursor-not-allowed disabled:opacity-30',
        isSelected ? 'bg-white text-black ring-white' : 'bg-white/5 text-white ring-white/15 hover:bg-white/10',
      )}
    >
      {label}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Experience                                                          */
/* ------------------------------------------------------------------ */

export function WrappedExperience({ open, onClose, boardSlug, boardName, userEmail }: WrappedExperienceProps) {
  const [now] = useState(() => new Date());
  const currentYear = now.getFullYear();
  const years = useMemo(
    () => Array.from({ length: currentYear - FIRST_YEAR + 1 }, (_, i) => currentYear - i),
    [currentYear],
  );
  const [mode, setMode] = useState<WrappedMode>('board');
  const [year, setYear] = useState(currentYear);
  const [month, setMonth] = useState<number | null>(null);
  const [phase, setPhase] = useState<Phase>('pick');
  const [data, setData] = useState<WrappedResponse | null>(null);
  const [error, setError] = useState('');
  const { settings } = useGlobalSettings();
  const [isMuted, setIsMuted] = useState(!settings.wrappedMusicEnabled);
  const [exportProgress, setExportProgress] = useState<number | null>(null);
  const [isExportingImage, setIsExportingImage] = useState(false);
  const [canExportVideo] = useState(() => typeof window !== 'undefined' && getVideoMimeType() !== null);
  const musicRef = useRef<WrappedMusic | null>(null);
  const exportAbortRef = useRef<AbortController | null>(null);
  const slideMs = settings.wrappedSlideSeconds * 1000;

  const stopMusic = useCallback(() => {
    const music = musicRef.current;
    musicRef.current = null;
    void music?.close();
  }, []);

  const handleClose = useCallback(() => {
    exportAbortRef.current?.abort();
    stopMusic();
    setPhase('pick');
    onClose();
  }, [onClose, stopMusic]);

  useEffect(() => stopMusic, [stopMusic]);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, handleClose]);

  const slides = useMemo(() => {
    if (!data) return [];
    return mode === 'board' ? buildBoardSlides(data) : buildPersonalSlides(data);
  }, [data, mode]);

  const handlePlay = async () => {
    setPhase('loading');
    setError('');
    // Create the audio context inside the click so browsers allow playback.
    if (!musicRef.current) {
      try {
        musicRef.current = new WrappedMusic();
        musicRef.current.setMuted(isMuted);
        void musicRef.current.start();
      } catch {
        musicRef.current = null;
      }
    }
    try {
      const [result] = await Promise.all([
        fetchBoardWrapped(boardSlug, { year, month }, userEmail),
        // Keep the loader on screen long enough to feel intentional.
        new Promise((resolve) => setTimeout(resolve, 1200)),
      ]);
      setData(result);
      setPhase('story');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the recap');
      setPhase('error');
      stopMusic();
    }
  };

  const handleToggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    musicRef.current?.setMuted(next);
  };

  const fileBaseName = () => {
    const period = data?.period.label.toLowerCase().replace(/\s+/g, '-') ?? 'recap';
    const board = (data?.boardName ?? 'board').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    return `lean-coffee-wrapped-${board}-${period}${mode === 'me' ? '-me' : ''}`;
  };

  const handleDownloadImage = async () => {
    if (!data) return;
    setIsExportingImage(true);
    try {
      downloadBlob(await renderWrappedImage(data, mode), `${fileBaseName()}.png`);
      toast.success('Image downloaded', { description: 'Share it with your team.' });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not create the image');
    } finally {
      setIsExportingImage(false);
    }
  };

  const handleDownloadVideo = async () => {
    if (!data || exportProgress !== null) return;
    const controller = new AbortController();
    exportAbortRef.current = controller;
    musicRef.current?.setMuted(true);
    let exportMusic: WrappedMusic | null = null;
    setExportProgress(0);
    try {
      if (!isMuted) {
        exportMusic = new WrappedMusic({ isSilent: true });
        await exportMusic.start();
      }
      const { blob, extension } = await recordWrappedVideo(data, mode, {
        secondsPerSlide: settings.wrappedSlideSeconds,
        audio: exportMusic?.getStream(),
        onProgress: setExportProgress,
        signal: controller.signal,
      });
      downloadBlob(blob, `${fileBaseName()}.${extension}`);
      toast.success('Video downloaded', { description: `Saved as ${extension.toUpperCase()}.` });
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError')) {
        toast.error(err instanceof Error ? err.message : 'Could not record the video');
      }
    } finally {
      void exportMusic?.close();
      exportAbortRef.current = null;
      setExportProgress(null);
      musicRef.current?.setMuted(isMuted);
    }
  };

  if (!open || typeof document === 'undefined') return null;

  const isFutureMonth = (monthIndex: number) => year === currentYear && monthIndex > now.getMonth();

  return createPortal(
    <dialog
      open
      aria-modal="true"
      aria-label="Lean Coffee Wrapped"
      className="fixed inset-0 z-[100] m-0 h-dvh max-h-none w-screen max-w-none border-0 bg-black p-0"
    >
      {phase === 'story' && slides.length > 0 ? (
        <StoryPlayer
          slides={slides}
          slideMs={slideMs}
          onClose={handleClose}
          onBack={() => {
            exportAbortRef.current?.abort();
            setPhase('pick');
          }}
          share={{
            isMuted,
            onToggleMute: handleToggleMute,
            onDownloadImage: handleDownloadImage,
            onDownloadVideo: handleDownloadVideo,
            canExportVideo,
            exportProgress,
            isExportingImage,
            onCancelExport: () => exportAbortRef.current?.abort(),
          }}
        />
      ) : (
        <div
          className="absolute inset-0 overflow-y-auto text-white"
          style={{ background: 'linear-gradient(150deg, #0b0b12 0%, #1f1610 45%, var(--primary-blue) 140%)' }}
        >
          <Blobs colors={['#d97706', 'var(--primary-blue)', '#a855f7']} />
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close Wrapped"
            className="absolute top-5 right-5 z-20 flex size-10 items-center justify-center rounded-full bg-white/10 backdrop-blur-md transition-colors hover:bg-white/20"
          >
            <X className="size-5" />
          </button>

          {phase === 'loading' ? (
            <div className="relative z-10 flex h-full flex-col items-center justify-center gap-6">
              <div className="relative size-24">
                <div className="wrapped-spin-slow absolute inset-0 rounded-full bg-[conic-gradient(from_0deg,#fbbf24,#f472b6,#818cf8,#22d3ee,#fbbf24)] [animation-duration:1.6s]" />
                <div className="absolute inset-1.5 rounded-full bg-[#120d09]" />
                <Sparkles className="absolute inset-0 m-auto size-9 text-amber-300" />
              </div>
              <p className="wrapped-rise text-2xl font-bold tracking-tight">Brewing your recap…</p>
            </div>
          ) : (
            <div className="relative z-10 mx-auto flex min-h-full max-w-2xl flex-col justify-center gap-8 px-6 py-16">
              <div className="wrapped-rise flex flex-col gap-3">
                <span className="flex items-center gap-2 text-xs font-semibold tracking-[0.3em] text-amber-300 uppercase">
                  <Sparkles className="size-4" />
                  {boardName ?? 'Lean Coffee'}
                </span>
                <h1 className="text-[clamp(3rem,10vw,6rem)] leading-[0.9] font-black tracking-tighter">
                  Lean Coffee
                  <br />
                  <span className="bg-gradient-to-r from-amber-300 via-pink-400 to-sky-400 bg-clip-text text-transparent">
                    Wrapped
                  </span>
                </h1>
                <p className="text-lg text-white/70">Your conversations, votes and ideas, as a story.</p>
              </div>

              <div className="wrapped-rise flex flex-col gap-3 sm:flex-row" style={{ animationDelay: '120ms' }}>
                <ModeCard
                  icon={Users}
                  title="The board"
                  description="Top topics, voters, words and the longest talks."
                  isSelected={mode === 'board'}
                  onSelect={() => setMode('board')}
                />
                <ModeCard
                  icon={User}
                  title="Just me"
                  description="Your topics, your votes and your persona."
                  isSelected={mode === 'me'}
                  onSelect={() => setMode('me')}
                />
              </div>

              <div className="wrapped-rise flex flex-col gap-4" style={{ animationDelay: '220ms' }}>
                <div className="flex flex-col gap-2">
                  <span className="text-xs font-semibold tracking-[0.2em] text-white/50 uppercase">Year</span>
                  <div className="flex flex-wrap gap-2">
                    {years.map((option) => (
                      <Chip
                        key={option}
                        label={String(option)}
                        isSelected={year === option}
                        onSelect={() => {
                          setYear(option);
                          if (option === currentYear && month && month - 1 > now.getMonth()) setMonth(null);
                        }}
                      />
                    ))}
                  </div>
                </div>
                <div className="flex flex-col gap-2">
                  <span className="text-xs font-semibold tracking-[0.2em] text-white/50 uppercase">Period</span>
                  <div className="flex flex-wrap gap-2">
                    <Chip label="Whole year" isSelected={month === null} onSelect={() => setMonth(null)} />
                    {MONTH_LABELS.map((label, monthIndex) => (
                      <Chip
                        key={label}
                        label={label}
                        isSelected={month === monthIndex + 1}
                        isDisabled={isFutureMonth(monthIndex)}
                        onSelect={() => setMonth(monthIndex + 1)}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {phase === 'error' && (
                <p role="alert" className="rounded-2xl bg-red-500/15 px-4 py-3 text-sm text-red-200 ring-1 ring-red-400/30">
                  {error}
                </p>
              )}

              <div className="wrapped-rise" style={{ animationDelay: '320ms' }}>
                <button
                  type="button"
                  onClick={handlePlay}
                  className="group flex w-full items-center justify-center gap-3 rounded-full bg-white px-6 py-4 text-lg font-bold text-black shadow-[0_20px_60px_-15px_rgba(251,191,36,0.6)] transition-transform hover:scale-[1.02] sm:w-auto"
                >
                  <Play className="size-5 fill-current transition-transform group-hover:scale-110" />
                  {mode === 'board' ? 'Play the board Wrapped' : 'Play my Wrapped'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </dialog>,
    document.body,
  );
}
