'use client';

import { useState, useEffect, useMemo } from 'react';
import { toast } from 'sonner';
import {
  Bug,
  CircleCheck,
  CircleDashed,
  CircleDot,
  Copy,
  Lightbulb,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Trash2,
  type LucideIcon,
} from 'lucide-react';
import { DialogHeading } from '@/components/DialogHeading';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { SearchTrigger } from '@/components/SearchTrigger';
import { getInitials } from '@/components/ParticipantDialogs';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { Separator } from '@/components/ui/separator';
import { ListSkeleton } from '@/components/ViewSkeletons';
import {
  Dialog,
  DialogContent,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
} from '@/components/ui/alert-dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const FEEDBACK_TYPES: Record<'bug' | 'idea' | 'other', { label: string; icon: LucideIcon }> = {
  bug: { label: 'Bug', icon: Bug },
  idea: { label: 'Idea', icon: Lightbulb },
  other: { label: 'Other', icon: MessageCircle },
};

type FeedbackStatus = 'open' | 'in-progress' | 'resolved';

const STATUS_ORDER: FeedbackStatus[] = ['open', 'in-progress', 'resolved'];

const STATUSES: Record<FeedbackStatus, { label: string; icon: LucideIcon; className: string }> = {
  open: { label: 'Open', icon: CircleDashed, className: 'text-muted-foreground' },
  'in-progress': { label: 'In progress', icon: CircleDot, className: 'text-amber-600' },
  resolved: { label: 'Resolved', icon: CircleCheck, className: 'text-emerald-600' },
};

const SEVERITIES: Record<'low' | 'medium' | 'high', { label: string; bars: number; className: string }> = {
  low: { label: 'Low', bars: 1, className: 'bg-muted-foreground/70' },
  medium: { label: 'Medium', bars: 2, className: 'bg-amber-500' },
  high: { label: 'High', bars: 3, className: 'bg-destructive' },
};

const relativeTime = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

function formatRelativeDate(value: string) {
  const date = new Date(value);
  const days = Math.round((date.getTime() - Date.now()) / 86_400_000);
  if (Math.abs(days) < 1) return 'Today';
  if (Math.abs(days) < 30) return relativeTime.format(days, 'day');
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function SeverityBars({ severity }: { severity: 'low' | 'medium' | 'high' }) {
  const config = SEVERITIES[severity];
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="flex h-4 w-4 items-end gap-[2px]" aria-label={`${config.label} severity`}>
          {[1, 2, 3].map((bar) => (
            <span
              key={bar}
              className={cn('w-[3px] rounded-sm', bar <= config.bars ? config.className : 'bg-muted')}
              style={{ height: `${bar * 4 + 2}px` }}
            />
          ))}
        </span>
      </TooltipTrigger>
      <TooltipContent>{config.label} severity</TooltipContent>
    </Tooltip>
  );
}

interface BugReport {
  _id: string;
  title: string;
  description: string;
  severity: 'low' | 'medium' | 'high';
  type?: 'bug' | 'idea' | 'other';
  timestamp: string;
  userAgent: string;
  userName?: string;
  userEmail?: string;
  status: 'open' | 'in-progress' | 'resolved';
  createdAt: string;
}

interface BugFilters {
  severity: string[];
  status: string[];
  searchQuery: string;
}

interface BugsViewProps {
  filters: BugFilters;
}

export default function BugsView({ filters }: BugsViewProps) {
  const [bugs, setBugs] = useState<BugReport[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [editingBug, setEditingBug] = useState<BugReport | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [deletingBugId, setDeletingBugId] = useState<string | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [editForm, setEditForm] = useState<{
    title: string;
    description: string;
    severity: 'low' | 'medium' | 'high';
    status: 'open' | 'in-progress' | 'resolved';
  }>({
    title: '',
    description: '',
    severity: 'medium',
    status: 'open',
  });

  useEffect(() => {
    fetchBugs();
  }, []);

  const fetchBugs = async () => {
    try {
      setIsLoading(true);
      const response = await fetch('/api/bugs');
      if (!response.ok) throw new Error('Failed to fetch bugs');
      const data = await response.json();
      setBugs(data.data || []);
    } catch (error) {
      console.error('Error fetching bugs:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleEditClick = (bug: BugReport) => {
    setEditingBug(bug);
    setEditForm({
      title: bug.title,
      description: bug.description,
      severity: bug.severity,
      status: bug.status,
    });
    setIsEditModalOpen(true);
  };

  const handleSaveEdit = async () => {
    if (!editingBug) return;
    try {
      const response = await fetch(`/api/bugs/${editingBug._id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editForm),
      });
      if (!response.ok) throw new Error('Failed to update bug');
      setIsEditModalOpen(false);
      setEditingBug(null);
      await fetchBugs();
    } catch (error) {
      console.error('Error updating bug:', error);
      toast.error('Failed to update bug');
    }
  };

  const handleStatusChange = async (bug: BugReport, status: FeedbackStatus) => {
    if (bug.status === status) return;
    const previous = bugs;
    setBugs((current) => current.map((item) => (item._id === bug._id ? { ...item, status } : item)));
    try {
      const response = await fetch(`/api/bugs/${bug._id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (!response.ok) throw new Error('Failed to update status');
      toast.success(`Marked as ${STATUSES[status].label.toLowerCase()}`);
    } catch (error) {
      console.error('Error updating status:', error);
      setBugs(previous);
      toast.error('Could not change the status');
    }
  };

  const handleCopyReference = (bug: BugReport) => {
    navigator.clipboard
      .writeText(bug._id.slice(-8))
      .then(() => toast.success('Reference copied'))
      .catch(() => toast.error('Could not copy the reference'));
  };

  const handleDeleteClick = (bugId: string) => {
    setDeletingBugId(bugId);
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deletingBugId) return;
    try {
      const response = await fetch(`/api/bugs/${deletingBugId}`, {
        method: 'DELETE',
      });
      if (!response.ok) throw new Error('Failed to delete bug');
      toast.success('Feedback deleted successfully');
      setIsDeleteModalOpen(false);
      setDeletingBugId(null);
      await fetchBugs();
    } catch (error) {
      console.error('Error deleting bug:', error);
      toast.error('Failed to delete bug');
    }
  };

  const filteredBugs = useMemo(() => {
    return bugs.filter((bug) => {
      const matchesSeverity = filters.severity.length === 0 || filters.severity.includes(bug.severity);
      const matchesStatus = filters.status.length === 0 || filters.status.includes(bug.status);
      const matchesSearch =
        filters.searchQuery === '' ||
        bug.title.toLowerCase().includes(filters.searchQuery.toLowerCase()) ||
        bug.description.toLowerCase().includes(filters.searchQuery.toLowerCase()) ||
        bug._id.slice(-8).includes(filters.searchQuery);
      return matchesSeverity && matchesStatus && matchesSearch;
    });
  }, [bugs, filters]);

  const groupedBugs = STATUS_ORDER.map((status) => ({
    status,
    items: filteredBugs.filter((bug) => bug.status === status),
  })).filter((group) => group.items.length > 0);

  return (
    <div className="flex flex-col h-full min-h-0 overflow-hidden">
      <header className="flex-shrink-0 bg-background sticky top-0 flex h-16 items-center gap-2 border-b px-4">
        <SidebarTrigger className="-ml-1" />
        <Separator orientation="vertical" className="mr-2 h-4" />
        <h1 className="text-lg font-semibold">Feedback</h1>
        {!isLoading && (
          <span className="text-muted-foreground text-sm tabular-nums">
            {filteredBugs.length === bugs.length ? bugs.length : `${filteredBugs.length} of ${bugs.length}`}
          </span>
        )}
        <SearchTrigger className="ml-auto" />
      </header>

      <main className="flex-1 overflow-auto min-h-0 p-4 md:p-6">
        {isLoading && <ListSkeleton rows={5} className="max-w-5xl mx-auto" />}

        {!isLoading && filteredBugs.length === 0 && (
          <div className="mx-auto flex max-w-md flex-col items-center gap-2 py-20 text-center">
            <span className="bg-muted text-muted-foreground flex size-10 items-center justify-center rounded-lg">
              <MessageCircle className="size-5" />
            </span>
            <p className="font-medium">{bugs.length === 0 ? 'No feedback yet' : 'Nothing matches these filters'}</p>
            <p className="text-muted-foreground text-sm">
              {bugs.length === 0
                ? 'Bugs, ideas and comments sent from the app show up here.'
                : 'Try clearing a filter or searching for something else.'}
            </p>
          </div>
        )}

        {!isLoading && groupedBugs.length > 0 && (
          <div className="mx-auto flex max-w-5xl flex-col gap-6">
            {groupedBugs.map(({ status, items }) => {
              const StatusIcon = STATUSES[status].icon;
              return (
                <section key={status} aria-labelledby={`feedback-${status}`} className="overflow-hidden rounded-lg border">
                  <h2
                    id={`feedback-${status}`}
                    className="bg-muted/50 flex items-center gap-2 border-b px-4 py-2 text-sm font-medium"
                  >
                    <StatusIcon className={cn('size-4', STATUSES[status].className)} />
                    {STATUSES[status].label}
                    <span className="text-muted-foreground tabular-nums">{items.length}</span>
                  </h2>
                  <ul className="divide-y">
                    {items.map((bug) => {
                      const type = FEEDBACK_TYPES[bug.type ?? 'bug'];
                      const TypeIcon = type.icon;
                      const RowStatusIcon = STATUSES[bug.status].icon;
                      return (
                        <li key={bug._id} className="group hover:bg-muted/30 flex items-start gap-3 px-4 py-3 transition-colors">
                          <DropdownMenu>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <DropdownMenuTrigger asChild>
                                  <button
                                    type="button"
                                    className="hover:bg-muted focus-visible:ring-ring/50 mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md outline-none focus-visible:ring-[3px]"
                                    aria-label={`Status: ${STATUSES[bug.status].label}. Change status`}
                                  >
                                    <RowStatusIcon className={cn('size-4', STATUSES[bug.status].className)} />
                                  </button>
                                </DropdownMenuTrigger>
                              </TooltipTrigger>
                              <TooltipContent>Change status</TooltipContent>
                            </Tooltip>
                            <DropdownMenuContent align="start">
                              <DropdownMenuLabel>Status</DropdownMenuLabel>
                              <DropdownMenuRadioGroup
                                value={bug.status}
                                onValueChange={(value) => handleStatusChange(bug, value as FeedbackStatus)}
                              >
                                {STATUS_ORDER.map((option) => {
                                  const OptionIcon = STATUSES[option].icon;
                                  return (
                                    <DropdownMenuRadioItem key={option} value={option}>
                                      <OptionIcon className={STATUSES[option].className} />
                                      {STATUSES[option].label}
                                    </DropdownMenuRadioItem>
                                  );
                                })}
                              </DropdownMenuRadioGroup>
                            </DropdownMenuContent>
                          </DropdownMenu>

                          <button
                            type="button"
                            onClick={() => handleEditClick(bug)}
                            className="focus-visible:ring-ring/50 flex min-w-0 flex-1 flex-col gap-1 rounded-sm text-left outline-none focus-visible:ring-[3px]"
                          >
                            <span className="flex min-w-0 items-center gap-2">
                              <span className="truncate text-sm font-medium">{bug.title}</span>
                            </span>
                            {bug.description && (
                              <span className="text-muted-foreground line-clamp-2 text-sm break-words">
                                {bug.description}
                              </span>
                            )}
                            <span className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-xs">
                              <span className="inline-flex items-center gap-1">
                                <TypeIcon className="size-3.5" />
                                {type.label}
                              </span>
                              {(bug.type ?? 'bug') === 'bug' && (
                                <span className="inline-flex items-center gap-1.5">
                                  <SeverityBars severity={bug.severity} />
                                  {SEVERITIES[bug.severity].label}
                                </span>
                              )}
                              {bug.userName && (
                                <span className="inline-flex min-w-0 items-center gap-1.5" title={bug.userEmail}>
                                  <Avatar className="size-4">
                                    <AvatarFallback className="bg-primary-blue-light text-primary text-[8px] font-semibold">
                                      {getInitials(bug.userName)}
                                    </AvatarFallback>
                                  </Avatar>
                                  <span className="truncate">{bug.userName}</span>
                                </span>
                              )}
                              <time dateTime={bug.createdAt} title={new Date(bug.createdAt).toLocaleString()}>
                                {formatRelativeDate(bug.createdAt)}
                              </time>
                              <span className="font-mono">#{bug._id.slice(-8)}</span>
                            </span>
                          </button>

                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="text-muted-foreground size-7 shrink-0 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100"
                                aria-label={`Actions for ${bug.title}`}
                              >
                                <MoreHorizontal />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-48">
                              <DropdownMenuItem onSelect={() => handleEditClick(bug)}>
                                <Pencil />
                                Edit
                              </DropdownMenuItem>
                              <DropdownMenuSub>
                                <DropdownMenuSubTrigger>
                                  <RowStatusIcon className={STATUSES[bug.status].className} />
                                  Status
                                </DropdownMenuSubTrigger>
                                <DropdownMenuSubContent>
                                  <DropdownMenuRadioGroup
                                    value={bug.status}
                                    onValueChange={(value) => handleStatusChange(bug, value as FeedbackStatus)}
                                  >
                                    {STATUS_ORDER.map((option) => (
                                      <DropdownMenuRadioItem key={option} value={option}>
                                        {STATUSES[option].label}
                                      </DropdownMenuRadioItem>
                                    ))}
                                  </DropdownMenuRadioGroup>
                                </DropdownMenuSubContent>
                              </DropdownMenuSub>
                              <DropdownMenuItem onSelect={() => handleCopyReference(bug)}>
                                <Copy />
                                Copy reference
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem variant="destructive" onSelect={() => handleDeleteClick(bug._id)}>
                                <Trash2 />
                                Delete
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
          </div>
        )}
      </main>

      <Dialog open={isEditModalOpen} onOpenChange={setIsEditModalOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeading
            icon={Pencil}
            title="Edit feedback"
            description="Update the details, severity or status of this report."
          />
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="edit-title">Title</Label>
              <Input
                id="edit-title"
                type="text"
                value={editForm.title}
                onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-description">Description</Label>
              <Textarea
                id="edit-description"
                value={editForm.description}
                onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                className="resize-none"
                rows={6}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Severity</Label>
                <Select
                  value={editForm.severity}
                  onValueChange={(value) => setEditForm({ ...editForm, severity: value as 'low' | 'medium' | 'high' })}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Status</Label>
                <Select
                  value={editForm.status}
                  onValueChange={(value) => setEditForm({ ...editForm, status: value as 'open' | 'in-progress' | 'resolved' })}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="open">Open</SelectItem>
                    <SelectItem value="in-progress">In Progress</SelectItem>
                    <SelectItem value="resolved">Resolved</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditModalOpen(false)}>Cancel</Button>
            <Button onClick={handleSaveEdit}>Save changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={isDeleteModalOpen} onOpenChange={setIsDeleteModalOpen}>
        <AlertDialogContent>
          <DialogHeading
            isAlert
            tone="destructive"
            icon={Trash2}
            title="Delete feedback?"
            description="This removes the feedback for everyone. You can't undo this."
          />
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              <Trash2 />
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
