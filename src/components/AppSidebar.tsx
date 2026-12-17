'use client';

import * as React from 'react';
import { useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Coffee,
  FileText,
  History,
  LayoutGrid,
  MessageSquareHeart,
  MessagesSquare,
  Plus,
  Share2,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from '@/components/ui/sidebar';
import { SidebarBoardSwitcher } from '@/components/SidebarBoardSwitcher';
import { SidebarUserMenu } from '@/components/SidebarUserMenu';
import { toast } from '@/lib/toast';
import { requestOpenWrapped } from '@/lib/wrappedEvents';
import { Board, User } from '@/types';

export type AppView = 'board' | 'history' | 'wiki' | 'bugs' | 'reports' | 'changelog';

interface AppSidebarProps extends React.ComponentProps<typeof Sidebar> {
  user: Pick<User, 'name' | 'email'>;
  onLogout: () => void;
  boards: Board[];
  boardSlug?: string;
  boardName?: string;
  currentView?: AppView;
  onNavigate?: (view: AppView) => void;
  onCreateBoard?: () => void;
  onSendFeedback: () => void;
  /** Only passed for admins. */
  onOpenSettings?: () => void;
}

const BOARD_VIEWS: { view: AppView; label: string; icon: LucideIcon }[] = [
  { view: 'board', label: 'Board', icon: Coffee },
  { view: 'history', label: 'Discussion history', icon: History },
  { view: 'wiki', label: 'Wiki', icon: BookOpen },
  { view: 'reports', label: 'Reports', icon: BarChart3 },
];

export function AppSidebar({
  user,
  onLogout,
  boards,
  boardSlug,
  boardName,
  currentView = 'board',
  onNavigate,
  onCreateBoard,
  onSendFeedback,
  onOpenSettings,
  ...props
}: AppSidebarProps) {
  const [isLinkCopied, setIsLinkCopied] = useState(false);
  const isInBoard = Boolean(boardSlug);

  const handleShareBoard = () => {
    if (!boardSlug) return;
    const url = `${window.location.origin}/${boardSlug}`;
    navigator.clipboard
      .writeText(url)
      .then(() => {
        setIsLinkCopied(true);
        toast.success('Board link copied', { description: url });
        setTimeout(() => setIsLinkCopied(false), 2000);
      })
      .catch(() => toast.error('Could not copy the link. Copy it from the address bar.'));
  };

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader className="h-16 justify-center border-b border-sidebar-border">
        <SidebarBoardSwitcher
          boards={boards}
          activeBoardSlug={boardSlug}
          activeBoardName={boardName}
          onCreateBoard={onCreateBoard}
        />
      </SidebarHeader>

      <SidebarContent>
        {isInBoard ? (
          <SidebarGroup>
            <SidebarGroupLabel>Board</SidebarGroupLabel>
            <SidebarMenu>
              {BOARD_VIEWS.map(({ view, label, icon: Icon }) => (
                <SidebarMenuItem key={view}>
                  <SidebarMenuButton
                    tooltip={label}
                    isActive={currentView === view}
                    onClick={() => onNavigate?.(view)}
                  >
                    <Icon />
                    <span>{label}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
              <SidebarMenuItem>
                <SidebarMenuButton tooltip="Wrapped" onClick={requestOpenWrapped}>
                  <Sparkles className="text-amber-500" />
                  <span>Wrapped</span>
                  <span className="ml-auto rounded-full bg-gradient-to-r from-amber-400 via-pink-500 to-sky-500 px-1.5 py-px text-[10px] font-semibold text-white group-data-[collapsible=icon]:hidden">
                    New
                  </span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroup>
        ) : (
          <SidebarGroup>
            <SidebarGroupLabel>Workspace</SidebarGroupLabel>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton tooltip="All boards" isActive>
                  <LayoutGrid />
                  <span>All boards</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
              {onCreateBoard && (
                <SidebarMenuItem>
                  <SidebarMenuButton tooltip="New board" onClick={onCreateBoard}>
                    <Plus />
                    <span>New board</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              )}
            </SidebarMenu>
          </SidebarGroup>
        )}

        <SidebarGroup className="mt-auto">
          <SidebarGroupLabel>Help</SidebarGroupLabel>
          <SidebarMenu>
            {isInBoard && (
              <SidebarMenuItem>
                <SidebarMenuButton
                  tooltip={isLinkCopied ? 'Link copied' : 'Share board'}
                  onClick={handleShareBoard}
                >
                  <Share2 />
                  <span>{isLinkCopied ? 'Link copied!' : 'Share board'}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            )}
            {onNavigate && (
              <SidebarMenuItem>
                <SidebarMenuButton
                  tooltip="Changelog"
                  isActive={currentView === 'changelog'}
                  onClick={() => onNavigate('changelog')}
                >
                  <FileText />
                  <span>Changelog</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            )}
            {onNavigate && (
              <SidebarMenuItem>
                <SidebarMenuButton
                  tooltip="Feedback history"
                  isActive={currentView === 'bugs'}
                  onClick={() => onNavigate('bugs')}
                >
                  <MessagesSquare />
                  <span>Feedback history</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            )}
            <SidebarMenuItem>
              <SidebarMenuButton tooltip="Send feedback" onClick={onSendFeedback}>
                <MessageSquareHeart />
                <span>Send feedback</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border">
        <SidebarUserMenu user={user} onLogout={onLogout} onOpenSettings={onOpenSettings} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
