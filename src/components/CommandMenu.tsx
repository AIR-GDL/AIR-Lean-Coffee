'use client';

import { useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import {
  BarChart3,
  BookOpen,
  Coffee,
  FileText,
  History,
  LayoutGrid,
  Link2,
  LogOut,
  MessageSquareHeart,
  MessagesSquare,
  MessageSquarePlus,
  PanelLeft,
  Plus,
  Settings2,
  Sparkles,
} from 'lucide-react';
import type { AppView } from '@/components/AppSidebar';
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from '@/components/ui/command';
import { useSidebar } from '@/components/ui/sidebar';
import { usePlatformModifier } from '@/hooks/usePlatformModifier';
import { toast } from '@/lib/toast';
import { Board } from '@/types';
import { requestAddTopic, sortBoardsByUsage } from '@/lib/boardUsage';
import { requestOpenWrapped } from '@/lib/wrappedEvents';

interface CommandMenuProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  boards: Board[];
  boardSlug?: string;
  onNavigate?: (view: AppView) => void;
  onCreateBoard?: () => void;
  onSendFeedback: () => void;
  onOpenSettings?: () => void;
  onLogout: () => void;
}

const BOARD_VIEW_COMMANDS: { view: AppView; label: string; icon: typeof Coffee }[] = [
  { view: 'board', label: 'Board', icon: Coffee },
  { view: 'history', label: 'Discussion history', icon: History },
  { view: 'wiki', label: 'Wiki', icon: BookOpen },
  { view: 'reports', label: 'Reports', icon: BarChart3 },
  { view: 'changelog', label: 'Changelog', icon: FileText },
  { view: 'bugs', label: 'Feedback history', icon: MessagesSquare },
];

export function CommandMenu({
  open,
  onOpenChange,
  boards,
  boardSlug,
  onNavigate,
  onCreateBoard,
  onSendFeedback,
  onOpenSettings,
  onLogout,
}: CommandMenuProps) {
  const router = useRouter();
  const { toggleSidebar } = useSidebar();
  const modifier = usePlatformModifier();

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'k' || !(event.metaKey || event.ctrlKey)) return;
      event.preventDefault();
      onOpenChange(!open);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, onOpenChange]);

  // Re-rank on every open so recently used boards come first.
  const rankedBoards = useMemo(() => (open ? sortBoardsByUsage(boards) : boards), [boards, open]);

  const handleAddTopic = () => {
    onNavigate?.('board');
    requestAddTopic();
  };

  const runCommand = (command: () => void) => {
    onOpenChange(false);
    command();
  };

  const handleCopyBoardLink = () => {
    if (!boardSlug) return;
    navigator.clipboard
      .writeText(`${window.location.origin}/${boardSlug}`)
      .then(() => toast.success('Board link copied'))
      .catch(() => toast.error('Could not copy the link'));
  };

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Command menu"
      description="Search boards, views and actions"
    >
      <CommandInput placeholder="Search boards, views and actions..." />
      <CommandList>
        <CommandEmpty>No results found.</CommandEmpty>

        {boardSlug && onNavigate && (
          <>
            <CommandGroup heading="Quick actions">
              <CommandItem value="add topic new topic propose" onSelect={() => runCommand(handleAddTopic)}>
                <MessageSquarePlus />
                Add a topic
              </CommandItem>
              <CommandItem value="wrapped recap year month stats" onSelect={() => runCommand(requestOpenWrapped)}>
                <Sparkles />
                Open Wrapped
              </CommandItem>
            </CommandGroup>
            <CommandSeparator />
          </>
        )}

        <CommandGroup heading="Boards">
          {rankedBoards.map((board) => (
            <CommandItem
              key={board._id}
              value={`board ${board.name} ${board.slug}`}
              onSelect={() => runCommand(() => router.push(`/${board.slug}`))}
            >
              <Coffee />
              <span className="truncate">{board.name}</span>
              {board.slug === boardSlug && <CommandShortcut>Current</CommandShortcut>}
            </CommandItem>
          ))}
          <CommandItem onSelect={() => runCommand(() => router.push('/'))}>
            <LayoutGrid />
            All boards
          </CommandItem>
        </CommandGroup>

        <CommandSeparator />

        {boardSlug && onNavigate && (
          <>
            <CommandGroup heading="This board">
              {BOARD_VIEW_COMMANDS.map(({ view, label, icon: Icon }) => (
                <CommandItem key={view} onSelect={() => runCommand(() => onNavigate(view))}>
                  <Icon />
                  {label}
                </CommandItem>
              ))}
            </CommandGroup>
            <CommandSeparator />
          </>
        )}

        <CommandGroup heading="Actions">
          {onCreateBoard && (
            <CommandItem onSelect={() => runCommand(onCreateBoard)}>
              <Plus />
              New board
            </CommandItem>
          )}
          {boardSlug && (
            <CommandItem onSelect={() => runCommand(handleCopyBoardLink)}>
              <Link2 />
              Copy board link
            </CommandItem>
          )}
          <CommandItem onSelect={() => runCommand(onSendFeedback)}>
            <MessageSquareHeart />
            Send feedback
          </CommandItem>
          <CommandItem onSelect={() => runCommand(toggleSidebar)}>
            <PanelLeft />
            Toggle sidebar
            <CommandShortcut>{modifier}B</CommandShortcut>
          </CommandItem>
          {onOpenSettings && (
            <CommandItem onSelect={() => runCommand(onOpenSettings)}>
              <Settings2 />
              Settings
            </CommandItem>
          )}
          <CommandItem onSelect={() => runCommand(onLogout)}>
            <LogOut />
            Log out
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
