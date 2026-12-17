'use client';

import type { ReactNode } from 'react';
import { Crown, Flame, Link2, MessagesSquare, Timer, Trophy, Vote } from 'lucide-react';
import type { WrappedResponse } from '@/types';
import { Caption, CountUp, Giant, Headline, Kicker, Reveal, formatDuration } from './WrappedPrimitives';

export type WrappedMode = 'board' | 'me';

export interface WrappedTheme {
  background: string;
  blobs: [string, string, string];
}

export interface WrappedSlide {
  id: string;
  theme: WrappedTheme;
  content: ReactNode;
  /** Fire confetti when the slide appears. */
  hasConfetti?: boolean;
}

const THEMES = {
  brand: {
    background: 'linear-gradient(140deg, #0b1220 0%, var(--primary-blue) 55%, #22d3ee 120%)',
    blobs: ['#38bdf8', '#6366f1', '#22d3ee'],
  },
  grape: {
    background: 'linear-gradient(160deg, #1a0b2e 0%, #7c3aed 50%, #f472b6 110%)',
    blobs: ['#c084fc', '#f472b6', '#818cf8'],
  },
  lime: {
    background: 'linear-gradient(145deg, #052e16 0%, #15803d 50%, #bef264 115%)',
    blobs: ['#4ade80', '#a3e635', '#2dd4bf'],
  },
  sunset: {
    background: 'linear-gradient(150deg, #431407 0%, #ea580c 50%, #fde047 115%)',
    blobs: ['#fb923c', '#facc15', '#f43f5e'],
  },
  cherry: {
    background: 'linear-gradient(135deg, #1c0a0e 0%, #be123c 55%, #fb7185 115%)',
    blobs: ['#f43f5e', '#fb7185', '#f97316'],
  },
  ocean: {
    background: 'linear-gradient(160deg, #082f49 0%, #0284c7 50%, #a5f3fc 120%)',
    blobs: ['#38bdf8', '#22d3ee', '#818cf8'],
  },
  latte: {
    background: 'linear-gradient(150deg, #1f1610 0%, #35281c 35%, #a16207 80%, #fde68a 120%)',
    blobs: ['#d97706', '#fbbf24', '#78350f'],
  },
  indigo: {
    background: 'linear-gradient(135deg, #0f0a2e 0%, #4f46e5 50%, #c4b5fd 115%)',
    blobs: ['#818cf8', '#a78bfa', '#38bdf8'],
  },
} satisfies Record<string, WrappedTheme>;

function Duration({ seconds, delay = 0 }: { seconds: number; delay?: number }) {
  const { value, unit, decimals } = formatDuration(seconds);
  return (
    <span>
      <CountUp value={value} delayMs={delay} format={(n) => n.toFixed(decimals)} /> {unit}
    </span>
  );
}

function IconBadge({ icon: Icon, delay = 0 }: { icon: typeof Crown; delay?: number }) {
  return (
    <Reveal delay={delay} variant="pop">
      <span className="flex size-16 items-center justify-center rounded-2xl bg-white/15 text-white ring-1 ring-white/25 backdrop-blur-md sm:size-20">
        <Icon className="size-8 sm:size-10" />
      </span>
    </Reveal>
  );
}

function TopicQuote({ title, author, delay = 0 }: { title: string; author: string; delay?: number }) {
  return (
    <Reveal delay={delay}>
      <blockquote className="max-w-3xl rounded-3xl bg-white/10 px-6 py-5 text-left ring-1 ring-white/20 backdrop-blur-md sm:px-8 sm:py-7">
        <p className="text-[clamp(1.5rem,4vw,3rem)] leading-tight font-bold tracking-tight text-balance text-white">
          “{title}”
        </p>
        <footer className="mt-3 text-base text-white/70 sm:text-lg">by {author}</footer>
      </blockquote>
    </Reveal>
  );
}

function SummaryCard({ title, subtitle, rows }: { title: string; subtitle: string; rows: [string, ReactNode][] }) {
  return (
    <Reveal variant="pop" className="w-full max-w-md">
      <div className="overflow-hidden rounded-[2rem] bg-white/10 text-left ring-1 ring-white/25 backdrop-blur-xl">
        <div className="bg-white/10 px-6 py-5">
          <p className="text-xs font-semibold tracking-[0.25em] text-white/70 uppercase">{subtitle}</p>
          <p className="mt-1 text-3xl font-black tracking-tight text-white">{title}</p>
        </div>
        <dl className="divide-y divide-white/10">
          {rows.map(([label, value], index) => (
            <Reveal key={label} delay={250 + index * 120} variant="slide-in">
              <div className="flex items-baseline justify-between gap-4 px-6 py-3.5">
                <dt className="text-sm text-white/70">{label}</dt>
                <dd className="truncate text-right text-lg font-bold text-white">{value}</dd>
              </div>
            </Reveal>
          ))}
        </dl>
      </div>
    </Reveal>
  );
}

export function buildBoardSlides(data: WrappedResponse): WrappedSlide[] {
  const { board, period, boardName } = data;
  const slides: WrappedSlide[] = [
    {
      id: 'intro',
      theme: THEMES.latte,
      content: (
        <>
          <Kicker>{boardName}</Kicker>
          <Giant delay={150}>{period.label}</Giant>
          <Headline delay={450}>Wrapped</Headline>
          <Caption delay={750}>Grab a coffee. Here is everything your team talked about.</Caption>
        </>
      ),
    },
  ];

  if (board.topicsProposed === 0 && board.topicsDiscussed === 0) {
    slides.push({
      id: 'empty',
      theme: THEMES.indigo,
      content: (
        <>
          <IconBadge icon={MessagesSquare} />
          <Headline delay={200}>A quiet {period.month ? 'month' : 'year'}</Headline>
          <Caption delay={450}>No topics yet in {period.label}. Propose one and start the story.</Caption>
        </>
      ),
    });
    return slides;
  }

  slides.push({
    id: 'numbers',
    theme: THEMES.brand,
    content: (
      <>
        <Kicker>In numbers</Kicker>
        <div className="flex flex-col gap-6 sm:gap-8">
          <Reveal delay={150}>
            <p className="text-[clamp(3.5rem,12vw,8rem)] leading-none font-black tracking-tighter text-white">
              <CountUp value={board.topicsProposed} delayMs={150} />
            </p>
            <p className="text-xl text-white/80 sm:text-2xl">topics proposed</p>
          </Reveal>
          <Reveal delay={600}>
            <p className="text-[clamp(2.5rem,8vw,5.5rem)] leading-none font-black tracking-tighter text-white">
              <CountUp value={board.votesCast} delayMs={600} />
            </p>
            <p className="text-xl text-white/80 sm:text-2xl">votes cast by {board.participants} people</p>
          </Reveal>
          {board.secondsDiscussed > 0 && (
            <Reveal delay={1050}>
              <p className="text-[clamp(2.5rem,8vw,5.5rem)] leading-none font-black tracking-tighter text-white">
                <Duration seconds={board.secondsDiscussed} delay={1050} />
              </p>
              <p className="text-xl text-white/80 sm:text-2xl">of conversation across {board.topicsDiscussed} topics</p>
            </Reveal>
          )}
        </div>
      </>
    ),
  });

  if (board.topProposer) {
    slides.push({
      id: 'top-proposer',
      theme: THEMES.grape,
      hasConfetti: true,
      content: (
        <>
          <IconBadge icon={Crown} />
          <Kicker delay={150}>The idea machine</Kicker>
          <Giant delay={350} className="text-[clamp(3rem,11vw,8.5rem)]">
            {board.topProposer.name}
          </Giant>
          <Caption delay={750}>
            Brought <strong className="text-white">{board.topProposer.count} topics</strong> to the table. Nobody
            proposed more.
          </Caption>
        </>
      ),
    });
  }

  if (board.leaderboard.length > 1) {
    const max = board.leaderboard[0].count;
    slides.push({
      id: 'leaderboard',
      theme: THEMES.indigo,
      content: (
        <>
          <Kicker>Top proposers</Kicker>
          <Headline delay={100}>Who kept the agenda full</Headline>
          <ol className="flex w-full max-w-2xl flex-col gap-3">
            {board.leaderboard.map((person, index) => (
              <Reveal key={person.name} delay={350 + index * 180} variant="slide-in">
                <li className="flex items-center gap-4">
                  <span className="w-8 text-right text-2xl font-black text-white/60 tabular-nums">{index + 1}</span>
                  <div className="relative h-12 flex-1 overflow-hidden rounded-2xl bg-white/10">
                    <div
                      className="wrapped-grow-x absolute inset-y-0 left-0 rounded-2xl bg-white/30"
                      style={{ width: `${(person.count / max) * 100}%`, animationDelay: `${450 + index * 180}ms` }}
                    />
                    <div className="relative flex h-full items-center justify-between px-4 text-lg font-bold text-white">
                      <span className="truncate">{person.name}</span>
                      <span className="tabular-nums">{person.count}</span>
                    </div>
                  </div>
                </li>
              </Reveal>
            ))}
          </ol>
        </>
      ),
    });
  }

  if (board.mostVotedTopic) {
    slides.push({
      id: 'most-voted',
      theme: THEMES.sunset,
      content: (
        <>
          <IconBadge icon={Trophy} />
          <Kicker delay={150}>The crowd favorite</Kicker>
          <TopicQuote title={board.mostVotedTopic.title} author={board.mostVotedTopic.author} delay={350} />
          <Caption delay={750}>
            <strong className="text-white">
              <CountUp value={board.mostVotedTopic.value} delayMs={750} /> votes
            </strong>
            . The topic everyone wanted to talk about.
          </Caption>
        </>
      ),
    });
  }

  if (board.longestDiscussion) {
    slides.push({
      id: 'longest',
      theme: THEMES.cherry,
      content: (
        <>
          <IconBadge icon={Timer} />
          <Kicker delay={150}>The one nobody wanted to end</Kicker>
          <Giant delay={350}>
            <Duration seconds={board.longestDiscussion.value} delay={350} />
          </Giant>
          <TopicQuote title={board.longestDiscussion.title} author={board.longestDiscussion.author} delay={800} />
        </>
      ),
    });
  }

  if (board.topVoter) {
    slides.push({
      id: 'top-voter',
      theme: THEMES.lime,
      content: (
        <>
          <IconBadge icon={Vote} />
          <Kicker delay={150}>The kingmaker</Kicker>
          <Giant delay={350} className="text-[clamp(3rem,11vw,8.5rem)]">
            {board.topVoter.name}
          </Giant>
          <Caption delay={750}>
            Cast <strong className="text-white">{board.topVoter.count} votes</strong> and decided what the group talked
            about.
          </Caption>
        </>
      ),
    });
  }

  if (board.busiest) {
    slides.push({
      id: 'busiest',
      theme: THEMES.sunset,
      content: (
        <>
          <IconBadge icon={Flame} />
          <Kicker delay={150}>{period.month ? 'Busiest day of the week' : 'Busiest month'}</Kicker>
          <Giant delay={350}>{board.busiest.label}</Giant>
          <Caption delay={750}>
            {board.busiest.count} new topics. The coffee was <em>hot</em>.
          </Caption>
        </>
      ),
    });
  }

  if (board.topWords.length > 2) {
    const maxCount = board.topWords[0].count;
    slides.push({
      id: 'words',
      theme: THEMES.ocean,
      content: (
        <>
          <Kicker>Your vocabulary</Kicker>
          <Headline delay={100}>The words you could not stop saying</Headline>
          <div className="flex max-w-3xl flex-wrap items-baseline justify-center gap-x-5 gap-y-2">
            {board.topWords.map((entry, index) => (
              <Reveal key={entry.word} delay={350 + index * 140} variant="pop">
                <span
                  className="font-black tracking-tight text-white"
                  style={{
                    fontSize: `clamp(1.5rem, ${2 + (entry.count / maxCount) * 4.5}vw, ${2 + (entry.count / maxCount) * 4.5}rem)`,
                    opacity: 0.55 + (entry.count / maxCount) * 0.45,
                  }}
                >
                  {entry.word}
                </span>
              </Reveal>
            ))}
          </div>
        </>
      ),
    });
  }

  if (board.topDomain) {
    slides.push({
      id: 'domain',
      theme: THEMES.indigo,
      content: (
        <>
          <IconBadge icon={Link2} />
          <Kicker delay={150}>Everyone&apos;s favorite source</Kicker>
          <Giant delay={350} className="text-[clamp(2.75rem,9vw,7rem)] break-all">
            {board.topDomain.domain}
          </Giant>
          <Caption delay={750}>Shared {board.topDomain.count} times in your topics.</Caption>
        </>
      ),
    });
  }

  slides.push({
    id: 'summary',
    theme: THEMES.latte,
    hasConfetti: true,
    content: (
      <SummaryCard
        subtitle={`${boardName} · ${period.label}`}
        title="That's a wrap"
        rows={[
          ['Topics proposed', board.topicsProposed],
          ['Topics discussed', board.topicsDiscussed],
          ['Time talking', board.secondsDiscussed > 0 ? `${formatDuration(board.secondsDiscussed).value} ${formatDuration(board.secondsDiscussed).unit}` : '—'],
          ['Votes cast', board.votesCast],
          ['Idea machine', board.topProposer?.name ?? '—'],
          ['Kingmaker', board.topVoter?.name ?? '—'],
        ]}
      />
    ),
  });

  return slides;
}

export function buildPersonalSlides(data: WrappedResponse): WrappedSlide[] {
  const { me, period, boardName } = data;
  const firstName = me.name.trim().split(/\s+/)[0] || me.name;
  const hasActivity = me.topicsProposed > 0 || me.votesCast > 0;

  const slides: WrappedSlide[] = [
    {
      id: 'intro',
      theme: THEMES.grape,
      content: (
        <>
          <Kicker>{boardName}</Kicker>
          <Headline delay={150}>Hey {firstName},</Headline>
          <Giant delay={400}>{period.label}</Giant>
          <Caption delay={750}>was a good one. Let&apos;s look at your part in it.</Caption>
        </>
      ),
    },
  ];

  if (me.topicsProposed > 0) {
    slides.push({
      id: 'my-topics',
      theme: THEMES.brand,
      content: (
        <>
          <Kicker>You proposed</Kicker>
          <Giant delay={200}>
            <CountUp value={me.topicsProposed} delayMs={200} />
          </Giant>
          <Headline delay={500}>{me.topicsProposed === 1 ? 'topic' : 'topics'}</Headline>
          {me.rank && (
            <Caption delay={800}>
              That puts you <strong className="text-white">#{me.rank}</strong> of {me.totalProposers} people bringing
              ideas.
            </Caption>
          )}
        </>
      ),
    });
  }

  if (hasActivity) {
    slides.push({
      id: 'my-votes',
      theme: THEMES.lime,
      content: (
        <>
          <IconBadge icon={Vote} />
          <div className="grid w-full max-w-3xl grid-cols-1 gap-8 sm:grid-cols-2">
            <Reveal delay={200}>
              <p className="text-[clamp(3.5rem,11vw,7.5rem)] leading-none font-black tracking-tighter text-white">
                <CountUp value={me.votesCast} delayMs={200} />
              </p>
              <p className="text-xl text-white/80 sm:text-2xl">votes you cast</p>
            </Reveal>
            <Reveal delay={550}>
              <p className="text-[clamp(3.5rem,11vw,7.5rem)] leading-none font-black tracking-tighter text-white">
                <CountUp value={me.votesReceived} delayMs={550} />
              </p>
              <p className="text-xl text-white/80 sm:text-2xl">votes your topics got</p>
            </Reveal>
          </div>
        </>
      ),
    });
  }

  if (me.bestTopic && me.bestTopic.value > 0) {
    slides.push({
      id: 'my-best',
      theme: THEMES.sunset,
      content: (
        <>
          <IconBadge icon={Trophy} />
          <Kicker delay={150}>Your biggest hit</Kicker>
          <TopicQuote title={me.bestTopic.title} author={me.bestTopic.author} delay={350} />
          <Caption delay={750}>
            <strong className="text-white">{me.bestTopic.value} votes</strong>. People really wanted this one.
          </Caption>
        </>
      ),
    });
  }

  if (me.secondsOnTopics > 0) {
    slides.push({
      id: 'my-time',
      theme: THEMES.cherry,
      content: (
        <>
          <IconBadge icon={Timer} />
          <Kicker delay={150}>The group spent</Kicker>
          <Giant delay={350}>
            <Duration seconds={me.secondsOnTopics} delay={350} />
          </Giant>
          <Caption delay={750}>
            talking about your {me.topicsDiscussed === 1 ? 'topic' : `${me.topicsDiscussed} topics`}.
          </Caption>
        </>
      ),
    });
  }

  slides.push({
    id: 'persona',
    theme: THEMES.indigo,
    hasConfetti: hasActivity,
    content: (
      <>
        <Kicker>Your Lean Coffee persona</Kicker>
        <Reveal delay={250} variant="pop">
          <div className="relative flex size-44 items-center justify-center sm:size-56">
            <div className="wrapped-spin-slow absolute inset-0 rounded-full bg-[conic-gradient(from_0deg,#f472b6,#818cf8,#22d3ee,#a3e635,#facc15,#f472b6)] opacity-90 blur-[2px]" />
            <div className="absolute inset-2 rounded-full bg-[#0f0a2e]/80 backdrop-blur-md" />
            <Crown className="relative size-16 text-white sm:size-20" />
          </div>
        </Reveal>
        <Headline delay={700}>{me.persona.title}</Headline>
        <Caption delay={1000}>{me.persona.description}</Caption>
      </>
    ),
  });

  slides.push({
    id: 'summary',
    theme: THEMES.latte,
    content: (
      <SummaryCard
        subtitle={`${me.name} · ${period.label}`}
        title={me.persona.title}
        rows={[
          ['Topics proposed', me.topicsProposed],
          ['Votes cast', me.votesCast],
          ['Votes received', me.votesReceived],
          ['Topics discussed', me.topicsDiscussed],
          ['Rank', me.rank ? `#${me.rank} of ${me.totalProposers}` : '—'],
        ]}
      />
    ),
  });

  return slides;
}
