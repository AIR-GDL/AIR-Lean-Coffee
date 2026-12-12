/**
 * Renders Wrapped into a 1080x1920 canvas for sharing: a PNG of the summary,
 * and a video of every slide recorded in the browser with MediaRecorder.
 * Nothing is uploaded; files are created and downloaded on the client.
 */
import type { WrappedResponse } from '@/types';

export type WrappedShareMode = 'board' | 'me';

const WIDTH = 1080;
const HEIGHT = 1920;
const FPS = 30;

interface ShareFrame {
  colors: [string, string, string];
  kicker?: string;
  /** Large number that counts up. */
  countTo?: number;
  countSuffix?: string;
  countDecimals?: number;
  big?: string;
  title?: string;
  caption?: string;
  rows?: [string, string][];
}

const PALETTES: Record<string, [string, string, string]> = {
  latte: ['#1f1610', '#a16207', '#fde68a'],
  brand: ['#0b1220', '#2563eb', '#22d3ee'],
  grape: ['#1a0b2e', '#7c3aed', '#f472b6'],
  sunset: ['#431407', '#ea580c', '#fde047'],
  cherry: ['#1c0a0e', '#be123c', '#fb7185'],
  lime: ['#052e16', '#15803d', '#bef264'],
  ocean: ['#082f49', '#0284c7', '#a5f3fc'],
  indigo: ['#0f0a2e', '#4f46e5', '#c4b5fd'],
};

function hours(seconds: number) {
  if (seconds >= 3600) return { value: Math.round((seconds / 3600) * 10) / 10, unit: ' hours', decimals: 1 };
  return { value: Math.max(1, Math.round(seconds / 60)), unit: ' min', decimals: 0 };
}

export function buildShareFrames(data: WrappedResponse, mode: WrappedShareMode): ShareFrame[] {
  const { board, me, period, boardName } = data;
  const frames: ShareFrame[] = [];

  if (mode === 'board') {
    frames.push({ colors: PALETTES.latte, kicker: boardName, big: period.label, title: 'Wrapped', caption: 'Everything your team talked about.' });
    if (board.topicsProposed === 0) {
      frames.push({ colors: PALETTES.indigo, title: `A quiet ${period.month ? 'month' : 'year'}`, caption: 'No topics yet. Start the story.' });
      return frames;
    }
    frames.push({ colors: PALETTES.brand, kicker: 'In numbers', countTo: board.topicsProposed, title: 'topics proposed', caption: `${board.votesCast} votes from ${board.participants} people` });
    if (board.secondsDiscussed > 0) {
      const time = hours(board.secondsDiscussed);
      frames.push({ colors: PALETTES.ocean, kicker: 'Time talking', countTo: time.value, countDecimals: time.decimals, countSuffix: time.unit, caption: `across ${board.topicsDiscussed} discussed topics` });
    }
    if (board.topProposer) frames.push({ colors: PALETTES.grape, kicker: 'The idea machine', big: board.topProposer.name, caption: `${board.topProposer.count} topics proposed` });
    if (board.mostVotedTopic) frames.push({ colors: PALETTES.sunset, kicker: 'The crowd favorite', title: `“${board.mostVotedTopic.title}”`, caption: `${board.mostVotedTopic.value} votes · by ${board.mostVotedTopic.author}` });
    if (board.longestDiscussion) {
      const time = hours(board.longestDiscussion.value);
      frames.push({ colors: PALETTES.cherry, kicker: 'Longest discussion', countTo: time.value, countDecimals: time.decimals, countSuffix: time.unit, caption: `“${board.longestDiscussion.title}”` });
    }
    if (board.topVoter) frames.push({ colors: PALETTES.lime, kicker: 'The kingmaker', big: board.topVoter.name, caption: `${board.topVoter.count} votes cast` });
    if (board.topWords.length > 2) frames.push({ colors: PALETTES.ocean, kicker: 'Your vocabulary', title: board.topWords.slice(0, 5).map((w) => w.word).join('  ·  ') });
  } else {
    const firstName = me.name.trim().split(/\s+/)[0] || me.name;
    frames.push({ colors: PALETTES.grape, kicker: boardName, title: `Hey ${firstName},`, big: period.label, caption: 'Here is your part in it.' });
    if (me.topicsProposed > 0) frames.push({ colors: PALETTES.brand, kicker: 'You proposed', countTo: me.topicsProposed, title: me.topicsProposed === 1 ? 'topic' : 'topics', caption: me.rank ? `#${me.rank} of ${me.totalProposers} people` : undefined });
    if (me.votesCast > 0 || me.votesReceived > 0) frames.push({ colors: PALETTES.lime, kicker: 'Votes', countTo: me.votesCast, title: 'votes you cast', caption: `${me.votesReceived} votes on your topics` });
    if (me.bestTopic && me.bestTopic.value > 0) frames.push({ colors: PALETTES.sunset, kicker: 'Your biggest hit', title: `“${me.bestTopic.title}”`, caption: `${me.bestTopic.value} votes` });
    frames.push({ colors: PALETTES.indigo, kicker: 'Your persona', big: me.persona.title, caption: me.persona.description });
  }

  frames.push({ colors: PALETTES.latte, ...summaryFrame(data, mode) });
  return frames;
}

function summaryFrame(data: WrappedResponse, mode: WrappedShareMode): Omit<ShareFrame, 'colors'> {
  const { board, me, period, boardName } = data;
  if (mode === 'board') {
    return {
      kicker: `${boardName} · ${period.label}`,
      title: "That's a wrap",
      rows: [
        ['Topics proposed', String(board.topicsProposed)],
        ['Topics discussed', String(board.topicsDiscussed)],
        ['Time talking', board.secondsDiscussed > 0 ? `${hours(board.secondsDiscussed).value}${hours(board.secondsDiscussed).unit}` : '—'],
        ['Votes cast', String(board.votesCast)],
        ['Idea machine', board.topProposer?.name ?? '—'],
        ['Kingmaker', board.topVoter?.name ?? '—'],
      ],
    };
  }
  return {
    kicker: `${me.name} · ${period.label}`,
    title: me.persona.title,
    rows: [
      ['Topics proposed', String(me.topicsProposed)],
      ['Votes cast', String(me.votesCast)],
      ['Votes received', String(me.votesReceived)],
      ['Topics discussed', String(me.topicsDiscussed)],
      ['Rank', me.rank ? `#${me.rank} of ${me.totalProposers}` : '—'],
    ],
  };
}

/* ------------------------------------------------------------------ */
/* Drawing                                                             */
/* ------------------------------------------------------------------ */

function fontFamily() {
  const family = getComputedStyle(document.body).fontFamily;
  return family || 'system-ui, sans-serif';
}

const easeOut = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 4);

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number) {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    kept[maxLines - 1] = `${kept[maxLines - 1].replace(/\s+\S*$/, '')}…`;
    return kept;
  }
  return lines;
}

interface BlockStyle {
  size: number;
  minSize: number;
  weight: number;
  color: string;
  maxLines: number;
  lineHeight?: number;
  tracking?: number;
}

interface LaidOutBlock {
  lines: string[];
  font: string;
  size: number;
  lineHeight: number;
  height: number;
  style: BlockStyle;
}

const TEXT_WIDTH = WIDTH - 160;

/**
 * Measures a block before drawing it. Shrinks the font until the text fits in
 * `maxLines` without overflowing the width, so long names and titles never
 * collide with the next block. Ellipsis is the last resort at `minSize`.
 */
function layoutBlock(ctx: CanvasRenderingContext2D, text: string, style: BlockStyle): LaidOutBlock {
  ctx.save();
  ctx.letterSpacing = style.tracking ? `${style.tracking}px` : '0px';
  let size = style.size;
  let lines: string[] = [];
  let font = '';
  for (;;) {
    font = `${style.weight} ${size}px ${fontFamily()}`;
    ctx.font = font;
    lines = wrapLines(ctx, text, TEXT_WIDTH, Number.POSITIVE_INFINITY);
    const widest = Math.max(...lines.map((line) => ctx.measureText(line).width));
    if ((lines.length <= style.maxLines && widest <= TEXT_WIDTH) || size <= style.minSize) break;
    size = Math.max(style.minSize, Math.floor(size * 0.92));
  }
  if (lines.length > style.maxLines) lines = wrapLines(ctx, text, TEXT_WIDTH, style.maxLines);
  ctx.restore();
  const lineHeight = size * (style.lineHeight ?? 1.08);
  return { lines, font, size, lineHeight, height: lines.length * lineHeight, style };
}

/** Draws a laid-out block that fades and rises in, starting `delay` seconds into the slide. */
function drawBlock(ctx: CanvasRenderingContext2D, block: LaidOutBlock, y: number, t: number, delay: number) {
  const progress = easeOut((t - delay) / 0.7);
  ctx.save();
  ctx.globalAlpha = progress;
  ctx.font = block.font;
  ctx.fillStyle = block.style.color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.letterSpacing = block.style.tracking ? `${block.style.tracking}px` : '0px';
  const offset = (1 - progress) * 40;
  // Fit any single line that is still too wide (one very long word) by compressing it.
  block.lines.forEach((line, index) => ctx.fillText(line, WIDTH / 2, y + offset + index * block.lineHeight, TEXT_WIDTH));
  ctx.restore();
}

function drawBackground(ctx: CanvasRenderingContext2D, colors: [string, string, string], time: number) {
  const gradient = ctx.createLinearGradient(0, 0, WIDTH * 0.6, HEIGHT);
  gradient.addColorStop(0, colors[0]);
  gradient.addColorStop(0.6, colors[1]);
  gradient.addColorStop(1, colors[2]);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  const blobs: [number, number, number, string][] = [
    [0.15 + Math.sin(time * 0.4) * 0.08, 0.2 + Math.cos(time * 0.3) * 0.06, 700, colors[2]],
    [0.85 + Math.cos(time * 0.35) * 0.07, 0.8 + Math.sin(time * 0.25) * 0.05, 800, colors[1]],
    [0.5 + Math.sin(time * 0.5) * 0.1, 0.5 + Math.cos(time * 0.45) * 0.08, 450, colors[2]],
  ];
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [x, y, radius, color] of blobs) {
    const glow = ctx.createRadialGradient(x * WIDTH, y * HEIGHT, 0, x * WIDTH, y * HEIGHT, radius);
    glow.addColorStop(0, `${color}55`);
    glow.addColorStop(1, `${color}00`);
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
  }
  ctx.restore();

  const vignette = ctx.createRadialGradient(WIDTH / 2, HEIGHT / 2, HEIGHT * 0.3, WIDTH / 2, HEIGHT / 2, HEIGHT * 0.8);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(0,0,0,0.4)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
}

/** Shrinks a single line down to `minSize`, then truncates it with an ellipsis. Sets ctx.font. */
function fitSingleLine(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, weight: number, size: number, minSize: number) {
  let current = size;
  ctx.font = `${weight} ${current}px ${fontFamily()}`;
  while (ctx.measureText(text).width > maxWidth && current > minSize) {
    current -= 2;
    ctx.font = `${weight} ${current}px ${fontFamily()}`;
  }
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > maxWidth) trimmed = trimmed.slice(0, -1);
  return `${trimmed.trimEnd()}…`;
}

function drawRows(ctx: CanvasRenderingContext2D, rows: [string, string][], y: number, t: number) {
  const x = 110;
  const width = WIDTH - 220;
  const rowHeight = 110;
  const appear = easeOut((t - 0.2) / 0.7);
  ctx.save();
  ctx.globalAlpha = appear;
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.roundRect(x, y, width, rows.length * rowHeight + 40, 48);
  ctx.fill();
  ctx.restore();

  rows.forEach(([label, value], index) => {
    const rowAppear = easeOut((t - 0.4 - index * 0.12) / 0.6);
    const rowY = y + 20 + index * rowHeight + rowHeight / 2;
    ctx.save();
    ctx.globalAlpha = rowAppear;
    ctx.translate((1 - rowAppear) * -30, 0);
    ctx.textBaseline = 'middle';
    ctx.font = `500 40px ${fontFamily()}`;
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 50, rowY);
    const available = width - 100 - ctx.measureText(label).width - 40;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'right';
    ctx.fillText(fitSingleLine(ctx, value, available, 800, 46, 32), x + width - 50, rowY);
    ctx.restore();
  });
}

function drawFrame(ctx: CanvasRenderingContext2D, frame: ShareFrame, t: number, globalTime: number, progress?: { index: number; total: number; slideProgress: number }) {
  drawBackground(ctx, frame.colors, globalTime);

  const kinds: { kind: 'kicker' | 'count' | 'big' | 'title' | 'caption'; text: string; style: BlockStyle; gapAfter: number }[] = [];
  const countText = (value: number) => `${value.toFixed(frame.countDecimals ?? 0)}${frame.countSuffix ?? ''}`;
  if (frame.kicker) {
    kinds.push({ kind: 'kicker', text: frame.kicker.toUpperCase(), gapAfter: 36, style: { size: 38, minSize: 28, weight: 700, color: 'rgba(255,255,255,0.75)', maxLines: 2, tracking: 10, lineHeight: 1.3 } });
  }
  if (frame.countTo !== undefined) {
    // Lay out with the final value so the slot does not grow while counting up.
    kinds.push({ kind: 'count', text: countText(frame.countTo), gapAfter: 28, style: { size: frame.countSuffix ? 190 : 260, minSize: 110, weight: 900, color: '#ffffff', maxLines: 1, lineHeight: 1 } });
  }
  if (frame.big) {
    kinds.push({ kind: 'big', text: frame.big, gapAfter: 44, style: { size: 200, minSize: 104, weight: 900, color: '#ffffff', maxLines: 3, lineHeight: 0.98 } });
  }
  if (frame.title) {
    kinds.push({ kind: 'title', text: frame.title, gapAfter: frame.rows ? 60 : 40, style: { size: frame.rows ? 96 : 84, minSize: 56, weight: 800, color: '#ffffff', maxLines: 3, lineHeight: 1.1 } });
  }
  if (frame.caption) {
    kinds.push({ kind: 'caption', text: frame.caption, gapAfter: 0, style: { size: 48, minSize: 38, weight: 500, color: 'rgba(255,255,255,0.85)', maxLines: 3, lineHeight: 1.3 } });
  }

  const laidOut = kinds.map((item) => ({ ...item, block: layoutBlock(ctx, item.text, item.style) }));
  const rowsHeight = frame.rows ? frame.rows.length * 110 + 40 : 0;
  const lastGap = laidOut.at(-1)?.gapAfter ?? 0;
  const totalHeight = laidOut.reduce((sum, item) => sum + item.block.height + item.gapAfter, 0) - (frame.rows ? 0 : lastGap) + rowsHeight;
  const top = 180;
  const bottom = HEIGHT - 180;
  let y = Math.max(top, top + (bottom - top - totalHeight) / 2);

  laidOut.forEach((item, index) => {
    const delay = 0.1 + index * 0.3;
    if (item.kind === 'count') {
      const value = (frame.countTo ?? 0) * easeOut((t - delay) / 1.6);
      drawBlock(ctx, { ...item.block, lines: [countText(value)] }, y, t, delay);
    } else {
      drawBlock(ctx, item.block, y, t, delay);
    }
    y += item.block.height + item.gapAfter;
  });

  if (frame.rows) drawRows(ctx, frame.rows, y, t);

  // Progress bars and footer
  if (progress) {
    const gap = 12;
    const barWidth = (WIDTH - 120 - gap * (progress.total - 1)) / progress.total;
    for (let i = 0; i < progress.total; i += 1) {
      const fill = i < progress.index ? 1 : i === progress.index ? progress.slideProgress : 0;
      const x = 60 + i * (barWidth + gap);
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      ctx.beginPath();
      ctx.roundRect(x, 70, barWidth, 8, 4);
      ctx.fill();
      if (fill > 0) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.roundRect(x, 70, barWidth * fill, 8, 4);
        ctx.fill();
      }
    }
  }
  ctx.save();
  ctx.font = `700 30px ${fontFamily()}`;
  ctx.letterSpacing = '8px';
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.textAlign = 'center';
  ctx.fillText('LEAN COFFEE WRAPPED', WIDTH / 2, HEIGHT - 90);
  ctx.restore();
}

function createCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not supported in this browser');
  return { canvas, ctx };
}

/** A PNG of the summary slide. */
export async function renderWrappedImage(data: WrappedResponse, mode: WrappedShareMode): Promise<Blob> {
  await document.fonts?.ready;
  const { canvas, ctx } = createCanvas();
  const frames = buildShareFrames(data, mode);
  drawFrame(ctx, frames[frames.length - 1], 10, 4);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not create the image'))), 'image/png'),
  );
}

export function getVideoMimeType() {
  if (typeof MediaRecorder === 'undefined') return null;
  const candidates = ['video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) ?? null;
}

/**
 * Records every slide into a video in real time. `audio` is an optional
 * soundtrack stream. Calls `onProgress` with 0..1 while recording.
 */
export async function recordWrappedVideo(
  data: WrappedResponse,
  mode: WrappedShareMode,
  options: { secondsPerSlide: number; audio?: MediaStream; onProgress?: (value: number) => void; signal?: AbortSignal },
): Promise<{ blob: Blob; extension: string }> {
  const mimeType = getVideoMimeType();
  if (!mimeType) throw new Error('Video export is not supported in this browser');
  await document.fonts?.ready;

  const { canvas, ctx } = createCanvas();
  const frames = buildShareFrames(data, mode);
  const stream = canvas.captureStream(FPS);
  options.audio?.getAudioTracks().forEach((track) => stream.addTrack(track));
  const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4_000_000 });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (event) => event.data.size > 0 && chunks.push(event.data);

  const totalSeconds = frames.length * options.secondsPerSlide;
  const stopped = new Promise<void>((resolve) => (recorder.onstop = () => resolve()));
  recorder.start(500);
  const startedAt = performance.now();

  await new Promise<void>((resolve, reject) => {
    const tick = () => {
      if (options.signal?.aborted) {
        reject(new DOMException('Export cancelled', 'AbortError'));
        return;
      }
      const elapsed = (performance.now() - startedAt) / 1000;
      if (elapsed >= totalSeconds) {
        resolve();
        return;
      }
      const index = Math.min(frames.length - 1, Math.floor(elapsed / options.secondsPerSlide));
      const slideTime = elapsed - index * options.secondsPerSlide;
      drawFrame(ctx, frames[index], slideTime, elapsed, {
        index,
        total: frames.length,
        slideProgress: slideTime / options.secondsPerSlide,
      });
      options.onProgress?.(elapsed / totalSeconds);
      requestAnimationFrame(tick);
    };
    tick();
  }).finally(() => {
    if (recorder.state !== 'inactive') recorder.stop();
  });

  await stopped;
  stream.getVideoTracks().forEach((track) => track.stop());
  return { blob: new Blob(chunks, { type: mimeType.split(';')[0] }), extension: mimeType.startsWith('video/mp4') ? 'mp4' : 'webm' };
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
