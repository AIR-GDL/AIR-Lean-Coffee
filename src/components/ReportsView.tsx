'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  Clock,
  Crown,
  Link2,
  MessageSquare,
  Minus,
  Sparkles,
  Timer,
  Trophy,
  Users,
  Vote,
  type LucideIcon,
} from 'lucide-react';
import type { BoardReport, BoardReportRange } from '@/types';
import { fetchBoardReport } from '@/lib/api';
import { requestOpenWrapped } from '@/lib/wrappedEvents';
import { cn } from '@/lib/utils';
import { SearchTrigger } from '@/components/SearchTrigger';
import { ReportsSkeleton } from '@/components/ViewSkeletons';
import { Button } from '@/components/ui/button';
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart';
import { Separator } from '@/components/ui/separator';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

interface ReportsViewProps {
  boardSlug?: string;
  userEmail: string;
}

const RANGE_OPTIONS: { value: BoardReportRange; label: string; comparison: string }[] = [
  { value: '30d', label: '30 days', comparison: 'vs previous 30 days' },
  { value: '90d', label: '90 days', comparison: 'vs previous 90 days' },
  { value: '12m', label: '12 months', comparison: 'vs previous 12 months' },
  { value: 'all', label: 'All time', comparison: '' },
];

// Validated pair (light surface): brand blue and amber, ΔE 27 under protanopia.
const activityConfig = {
  proposed: { label: 'Proposed', color: 'var(--primary-blue)' },
  discussed: { label: 'Discussed', color: '#d97706' },
} satisfies ChartConfig;

const weekdayConfig = {
  count: { label: 'Topics', color: 'var(--primary-blue)' },
} satisfies ChartConfig;

function formatDuration(seconds: number) {
  if (seconds <= 0) return '0 min';
  if (seconds < 3600) return `${Math.max(1, Math.round(seconds / 60))} min`;
  const hours = seconds / 3600;
  return `${hours >= 10 ? Math.round(hours) : hours.toFixed(1)} h`;
}

function Delta({ current, previous, comparison }: { current: number; previous?: number; comparison: string }) {
  if (previous === undefined) return null;
  if (previous === 0 && current === 0) {
    return <span className="text-muted-foreground text-xs">No activity {comparison.replace('vs ', 'in the ')}</span>;
  }
  const change = previous === 0 ? 1 : (current - previous) / previous;
  const percent = Math.round(change * 100);
  const Icon = percent > 0 ? ArrowUpRight : percent < 0 ? ArrowDownRight : Minus;
  return (
    <span className="text-muted-foreground flex items-center gap-1 text-xs">
      <span
        className={cn(
          'inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-medium',
          percent > 0 && 'bg-emerald-500/10 text-emerald-700',
          percent < 0 && 'bg-rose-500/10 text-rose-700',
          percent === 0 && 'bg-muted text-muted-foreground',
        )}
      >
        <Icon className="size-3" aria-hidden="true" />
        {previous === 0 ? 'New' : `${Math.abs(percent)}%`}
      </span>
      {comparison}
    </span>
  );
}

function StatTile({
  icon: Icon,
  label,
  value,
  footer,
}: {
  icon: LucideIcon;
  label: string;
  value: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="bg-card flex flex-col gap-3 rounded-xl border p-4">
      <div className="text-muted-foreground flex items-center gap-2 text-sm">
        <span className="bg-primary-blue-light text-primary flex size-7 items-center justify-center rounded-md">
          <Icon className="size-4" />
        </span>
        {label}
      </div>
      <p className="text-3xl font-semibold tracking-tight tabular-nums">{value}</p>
      {footer && <div className="min-h-5">{footer}</div>}
    </div>
  );
}

function Panel({
  title,
  description,
  icon: Icon,
  action,
  className,
  children,
}: {
  title: string;
  description?: string;
  icon?: LucideIcon;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn('bg-card flex flex-col gap-4 rounded-xl border p-5', className)}>
      <header className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            {Icon && <Icon className="text-muted-foreground size-4" />}
            {title}
          </h2>
          {description && <p className="text-muted-foreground text-xs">{description}</p>}
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}

function EmptyNote({ children }: { children: ReactNode }) {
  return <p className="text-muted-foreground rounded-lg border border-dashed px-3 py-6 text-center text-sm">{children}</p>;
}

function Leaderboard({ people, unit }: { people: { name: string; count: number }[]; unit: string }) {
  if (people.length === 0) return <EmptyNote>No activity in this range.</EmptyNote>;
  const max = people[0].count;
  return (
    <ol className="flex flex-col gap-2.5">
      {people.map((person, index) => (
        <li key={person.name} className="flex items-center gap-3 text-sm">
          <span className="text-muted-foreground w-4 text-right text-xs tabular-nums">{index + 1}</span>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="flex items-center justify-between gap-2">
              <span className="flex min-w-0 items-center gap-1.5 truncate font-medium">
                {person.name}
                {index === 0 && <Crown className="size-3.5 shrink-0 text-amber-600" aria-label="Top" />}
              </span>
              <span className="text-muted-foreground shrink-0 tabular-nums">
                {person.count} {unit}
              </span>
            </div>
            <div className="bg-muted h-1.5 overflow-hidden rounded-full">
              <div className="bg-primary h-full rounded-full" style={{ width: `${(person.count / max) * 100}%` }} />
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}

function TopicList({
  topics,
  metric,
}: {
  topics: BoardReport['mostVoted'];
  metric: (topic: BoardReport['mostVoted'][number]) => string;
}) {
  if (topics.length === 0) return <EmptyNote>No topics in this range.</EmptyNote>;
  return (
    <ol className="divide-y">
      {topics.map((topic, index) => (
        <li key={topic.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
          <span
            className={cn(
              'flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums',
              index === 0 ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground',
            )}
          >
            {index + 1}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{topic.title}</p>
            <p className="text-muted-foreground truncate text-xs">by {topic.author}</p>
          </div>
          <span className="bg-muted shrink-0 rounded-full px-2 py-0.5 text-xs font-medium tabular-nums">{metric(topic)}</span>
        </li>
      ))}
    </ol>
  );
}

export default function ReportsView({ boardSlug, userEmail }: ReportsViewProps) {
  const [range, setRange] = useState<BoardReportRange>('12m');
  const [report, setReport] = useState<BoardReport | null>(null);
  const [error, setError] = useState('');
  const [loadedKey, setLoadedKey] = useState('');
  const requestKey = `${boardSlug}:${range}`;
  const isLoading = loadedKey !== requestKey;

  useEffect(() => {
    if (!boardSlug) return;
    let isCurrent = true;
    fetchBoardReport(boardSlug, range, userEmail)
      .then((data) => {
        if (!isCurrent) return;
        setReport(data);
        setError('');
      })
      .catch((err: unknown) => {
        if (isCurrent) setError(err instanceof Error ? err.message : 'Could not load the report');
      })
      .finally(() => {
        if (isCurrent) setLoadedKey(`${boardSlug}:${range}`);
      });
    return () => {
      isCurrent = false;
    };
  }, [boardSlug, range, userEmail]);

  const option = RANGE_OPTIONS.find((item) => item.value === range) ?? RANGE_OPTIONS[2];
  const totals = report?.totals;
  const previous = report?.previous ?? undefined;
  const hasData = Boolean(totals && (totals.topicsProposed > 0 || totals.topicsDiscussed > 0));

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <header className="bg-background sticky top-0 flex h-16 flex-shrink-0 items-center gap-2 border-b px-4">
        <SidebarTrigger className="-ml-1" />
        <Separator orientation="vertical" className="mr-2 h-4" />
        <h1 className="text-lg font-semibold">Reports</h1>
        <SearchTrigger className="ml-auto" />
      </header>

      <main className="min-h-0 flex-1 overflow-auto">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 p-4 sm:p-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">Board activity</h2>
              <p className="text-muted-foreground text-sm">What the team proposed, voted and talked about.</p>
            </div>
            <Tabs value={range} onValueChange={(value) => setRange(value as BoardReportRange)}>
              <TabsList>
                {RANGE_OPTIONS.map((item) => (
                  <TabsTrigger key={item.value} value={item.value}>
                    {item.label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </div>

          {isLoading && !report && <ReportsSkeleton />}

          {error && !isLoading && (
            <p role="alert" className="text-destructive bg-destructive/10 rounded-lg px-4 py-3 text-sm">
              {error}
            </p>
          )}

          {report && totals && (
            <div className={cn('flex flex-col gap-6 transition-opacity', isLoading && 'opacity-60')} aria-busy={isLoading}>
              <section aria-label="Key numbers" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatTile
                  icon={MessageSquare}
                  label="Topics proposed"
                  value={totals.topicsProposed}
                  footer={<Delta current={totals.topicsProposed} previous={previous?.topicsProposed} comparison={option.comparison} />}
                />
                <StatTile
                  icon={CheckCircle2}
                  label="Topics discussed"
                  value={totals.topicsDiscussed}
                  footer={<Delta current={totals.topicsDiscussed} previous={previous?.topicsDiscussed} comparison={option.comparison} />}
                />
                <StatTile
                  icon={Clock}
                  label="Time talking"
                  value={formatDuration(totals.secondsDiscussed)}
                  footer={<Delta current={totals.secondsDiscussed} previous={previous?.secondsDiscussed} comparison={option.comparison} />}
                />
                <StatTile
                  icon={Vote}
                  label="Votes cast"
                  value={totals.votesCast}
                  footer={<Delta current={totals.votesCast} previous={previous?.votesCast} comparison={option.comparison} />}
                />
              </section>

              <section aria-label="Session health" className="grid gap-3 sm:grid-cols-3">
                <div className="bg-card flex items-center gap-4 rounded-xl border p-4">
                  <div
                    className="relative size-14 shrink-0 rounded-full"
                    style={{
                      background: `conic-gradient(var(--primary-blue) ${totals.discussionRate * 360}deg, var(--muted) 0)`,
                    }}
                    aria-hidden="true"
                  >
                    <div className="bg-card absolute inset-1.5 flex items-center justify-center rounded-full text-sm font-semibold tabular-nums">
                      {Math.round(totals.discussionRate * 100)}%
                    </div>
                  </div>
                  <div>
                    <p className="text-sm font-medium">
                      Discussion rate
                      <span className="sr-only">: {Math.round(totals.discussionRate * 100)}%</span>
                    </p>
                    <p className="text-muted-foreground text-xs">Proposed topics that made it to the table.</p>
                  </div>
                </div>
                <div className="bg-card flex items-center gap-4 rounded-xl border p-4">
                  <span className="bg-primary-blue-light text-primary flex size-14 shrink-0 items-center justify-center rounded-full">
                    <Timer className="size-6" />
                  </span>
                  <div>
                    <p className="text-2xl font-semibold tabular-nums">{formatDuration(totals.averageSeconds)}</p>
                    <p className="text-muted-foreground text-xs">Average time per discussed topic.</p>
                  </div>
                </div>
                <div className="bg-card flex items-center gap-4 rounded-xl border p-4">
                  <span className="bg-primary-blue-light text-primary flex size-14 shrink-0 items-center justify-center rounded-full">
                    <Users className="size-6" />
                  </span>
                  <div>
                    <p className="text-2xl font-semibold tabular-nums">{totals.participants}</p>
                    <p className="text-muted-foreground text-xs">
                      People who proposed or voted. {report.status.toDiscuss} topics waiting.
                    </p>
                  </div>
                </div>
              </section>

              <button
                type="button"
                onClick={requestOpenWrapped}
                className="group relative flex items-center justify-between gap-4 overflow-hidden rounded-xl bg-[linear-gradient(120deg,#1f1610,#35281c_40%,var(--primary-blue))] px-5 py-4 text-left text-white"
              >
                <span aria-hidden="true" className="absolute -top-10 right-24 size-40 rounded-full bg-pink-500/30 blur-3xl" />
                <span aria-hidden="true" className="absolute -bottom-12 right-0 size-40 rounded-full bg-amber-400/30 blur-3xl" />
                <span className="relative flex items-center gap-3">
                  <Sparkles className="size-5 text-amber-300" />
                  <span>
                    <span className="block font-semibold">See this as a story</span>
                    <span className="block text-sm text-white/70">Open Lean Coffee Wrapped for the year or a month.</span>
                  </span>
                </span>
                <span className="relative rounded-full bg-white px-3 py-1.5 text-sm font-semibold text-black transition-transform group-hover:scale-105">
                  Open Wrapped
                </span>
              </button>

              {!hasData ? (
                <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed px-6 py-16 text-center">
                  <BarChart3 className="text-muted-foreground size-10" />
                  <p className="font-medium">No activity in this range</p>
                  <p className="text-muted-foreground text-sm">Try a longer range, or propose a topic to get started.</p>
                  {range !== 'all' && (
                    <Button variant="outline" size="sm" onClick={() => setRange('all')}>
                      Show all time
                    </Button>
                  )}
                </div>
              ) : (
                <>
                  <Panel
                    title="Activity"
                    description={range === '30d' || range === '90d' ? 'Topics per week' : 'Topics per month'}
                    icon={BarChart3}
                  >
                    <ChartContainer config={activityConfig} className="aspect-auto h-64 w-full">
                      <BarChart data={report.timeline} barGap={2} margin={{ left: -16, right: 4, top: 8 }}>
                        <CartesianGrid vertical={false} strokeDasharray="3 3" />
                        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={8} />
                        <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={40} />
                        <ChartTooltip cursor={{ fill: 'var(--muted)', opacity: 0.6 }} content={<ChartTooltipContent />} />
                        <ChartLegend content={<ChartLegendContent />} />
                        <Bar dataKey="proposed" fill="var(--color-proposed)" radius={[4, 4, 0, 0]} maxBarSize={28} />
                        <Bar dataKey="discussed" fill="var(--color-discussed)" radius={[4, 4, 0, 0]} maxBarSize={28} />
                      </BarChart>
                    </ChartContainer>
                  </Panel>

                  <div className="grid gap-6 lg:grid-cols-2">
                    <Panel title="Top proposers" description="Who keeps the agenda full" icon={Crown}>
                      <Leaderboard people={report.topProposers} unit="topics" />
                    </Panel>
                    <Panel title="Top voters" description="Who decides what gets discussed" icon={Vote}>
                      <Leaderboard people={report.topVoters} unit="votes" />
                    </Panel>
                    <Panel title="Most voted topics" icon={Trophy}>
                      <TopicList topics={report.mostVoted} metric={(topic) => `${topic.votes} votes`} />
                    </Panel>
                    <Panel title="Longest discussions" icon={Clock}>
                      <TopicList topics={report.longest} metric={(topic) => formatDuration(topic.seconds)} />
                    </Panel>
                  </div>

                  <div className="grid gap-6 lg:grid-cols-3">
                    <Panel title="Busiest days" description="Topics proposed by weekday" icon={BarChart3} className="lg:col-span-1">
                      <ChartContainer config={weekdayConfig} className="aspect-auto h-44 w-full">
                        <BarChart data={report.weekdays} margin={{ left: -24, right: 4, top: 8 }}>
                          <CartesianGrid vertical={false} strokeDasharray="3 3" />
                          <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} />
                          <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={40} />
                          <ChartTooltip cursor={{ fill: 'var(--muted)', opacity: 0.6 }} content={<ChartTooltipContent hideIndicator />} />
                          <Bar dataKey="count" fill="var(--color-count)" radius={[4, 4, 0, 0]} maxBarSize={24} />
                        </BarChart>
                      </ChartContainer>
                    </Panel>
                    <Panel title="Words you keep using" description="From topic titles" icon={MessageSquare}>
                      {report.topWords.length === 0 ? (
                        <EmptyNote>Not enough topics yet.</EmptyNote>
                      ) : (
                        <ul className="flex flex-wrap gap-1.5">
                          {report.topWords.map((entry, index) => (
                            <li key={entry.word}>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <span
                                    className={cn(
                                      'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-sm',
                                      index < 3 ? 'bg-primary-blue-light text-primary border-transparent font-medium' : 'bg-background',
                                    )}
                                  >
                                    {entry.word}
                                    <span className="text-muted-foreground text-xs tabular-nums">{entry.count}</span>
                                  </span>
                                </TooltipTrigger>
                                <TooltipContent>
                                  In {entry.count} topic {entry.count === 1 ? 'title' : 'titles'}
                                </TooltipContent>
                              </Tooltip>
                            </li>
                          ))}
                        </ul>
                      )}
                    </Panel>
                    <Panel title="Shared sources" description="Most linked sites" icon={Link2}>
                      {report.topDomains.length === 0 ? (
                        <EmptyNote>No links shared yet.</EmptyNote>
                      ) : (
                        <ol className="flex flex-col gap-2">
                          {report.topDomains.map((entry) => (
                            <li key={entry.domain} className="flex items-center justify-between gap-2 text-sm">
                              <span className="flex min-w-0 items-center gap-2">
                                <Link2 className="text-muted-foreground size-3.5 shrink-0" />
                                <span className="truncate">{entry.domain}</span>
                              </span>
                              <span className="text-muted-foreground shrink-0 tabular-nums">{entry.count}</span>
                            </li>
                          ))}
                        </ol>
                      )}
                    </Panel>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
