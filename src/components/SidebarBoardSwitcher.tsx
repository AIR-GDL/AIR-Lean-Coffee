'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Check, ChevronsUpDown, Coffee, LayoutGrid, Plus } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar';
import { useGlobalSettings } from '@/components/GlobalSettingsProvider';
import { Board } from '@/types';

interface SidebarBoardSwitcherProps {
  boards: Board[];
  activeBoardSlug?: string;
  activeBoardName?: string;
  onCreateBoard?: () => void;
}

export function SidebarBoardSwitcher({
  boards,
  activeBoardSlug,
  activeBoardName,
  onCreateBoard,
}: SidebarBoardSwitcherProps) {
  const router = useRouter();
  const { isMobile } = useSidebar();
  const { settings } = useGlobalSettings();

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              tooltip="Switch board"
              className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
            >
              <div className="bg-latte ring-espresso/10 flex aspect-square size-8 items-center justify-center rounded-lg ring-1">
                <Image
                  src="/lean_coffee_icon.svg"
                  alt=""
                  width={115}
                  height={115}
                  className="size-6"
                />
              </div>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-semibold">{settings.appName}</span>
                <span className="text-muted-foreground truncate text-xs">
                  {activeBoardName ?? 'All boards'}
                </span>
              </div>
              <ChevronsUpDown className="ml-auto" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg"
            align="start"
            side={isMobile ? 'bottom' : 'right'}
            sideOffset={4}
          >
            <DropdownMenuLabel className="text-muted-foreground text-xs">Your boards</DropdownMenuLabel>
            {boards.length === 0 && <DropdownMenuItem disabled>No boards yet</DropdownMenuItem>}
            {boards.map((board) => (
              <DropdownMenuItem
                key={board._id}
                onClick={() => router.push(`/${board.slug}`)}
                className="gap-2 p-2"
              >
                <div className="flex size-6 items-center justify-center rounded-md border">
                  <Coffee className="size-3.5 shrink-0" />
                </div>
                <span className="truncate">{board.name}</span>
                {board.slug === activeBoardSlug && <Check className="ml-auto size-4" />}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => router.push('/')} className="gap-2 p-2">
              <div className="flex size-6 items-center justify-center rounded-md border bg-transparent">
                <LayoutGrid className="size-3.5" />
              </div>
              <span className="text-muted-foreground font-medium">All boards</span>
            </DropdownMenuItem>
            {onCreateBoard && (
              <DropdownMenuItem onClick={onCreateBoard} className="gap-2 p-2">
                <div className="flex size-6 items-center justify-center rounded-md border bg-transparent">
                  <Plus className="size-4" />
                </div>
                <span className="text-muted-foreground font-medium">New board</span>
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
