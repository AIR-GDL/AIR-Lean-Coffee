'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Coffee, Lock, Plus, Search, Shield, Users } from 'lucide-react';
import { Board, User } from '@/types';
import { fetchUserBoards, createBoard } from '@/lib/api';
import { AppShell } from '@/components/AppShell';
import { SearchTrigger } from '@/components/SearchTrigger';
import { Badge } from '@/components/ui/badge';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
} from '@/components/ui/breadcrumb';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { SidebarInset, SidebarTrigger } from '@/components/ui/sidebar';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import CreateBoardDialog from './CreateBoardDialog';
import ManageBoardAdminsDialog from './ManageBoardAdminsDialog';

interface BoardListProps {
  user: User;
  onLogout: () => void;
}

type RoleFilter = 'all' | 'admin' | 'member';

const ROLE_FILTERS: { value: RoleFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'admin', label: 'Admin' },
  { value: 'member', label: 'Member' },
];

export default function BoardList({ user, onLogout }: BoardListProps) {
  const router = useRouter();
  const [boards, setBoards] = useState<Board[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [managingBoard, setManagingBoard] = useState<Board | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');

  const firstName = user.name.split(' ')[0] || user.name;

  const filteredBoards = useMemo(() => {
    let result = boards;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (b) => b.name.toLowerCase().includes(q) || b.slug.toLowerCase().includes(q)
      );
    }

    if (roleFilter === 'admin') {
      result = result.filter((b) => b.admins?.includes(user._id));
    } else if (roleFilter === 'member') {
      result = result.filter((b) => !b.admins?.includes(user._id));
    }

    return result;
  }, [boards, searchQuery, roleFilter, user._id]);

  useEffect(() => {
    loadBoards();
  }, [user.email]);

  const loadBoards = async () => {
    try {
      const data = await fetchUserBoards(user.email);
      setBoards(data);
    } catch (error) {
      console.error('Failed to load boards:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateBoard = async (name: string, password?: string) => {
    const newBoard = await createBoard({
      name,
      password,
      userEmail: user.email,
    });
    router.push(`/${newBoard.slug}`);
  };

  const handleOpenCreateDialog = () => setShowCreateDialog(true);

  return (
    <AppShell
      user={user}
      onLogout={onLogout}
      boards={boards}
      onCreateBoard={handleOpenCreateDialog}
    >
      <SidebarInset className="h-svh overflow-hidden">
        <header className="bg-background flex h-16 shrink-0 items-center gap-2 border-b px-4">
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="mr-2 data-[orientation=vertical]:h-4" />
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbPage>Boards</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <SearchTrigger className="ml-auto" />
        </header>

        <div className="flex-1 overflow-y-auto">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 md:p-8">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex flex-col gap-1">
                <h1 className="text-2xl font-semibold tracking-tight">Welcome back, {firstName}</h1>
                <p className="text-muted-foreground text-sm">
                  Pick a board to continue, or start a new Lean Coffee session.
                </p>
              </div>
              <Button onClick={handleOpenCreateDialog} className="self-start sm:self-auto">
                <Plus />
                New board
              </Button>
            </div>

            {isLoading ? (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {[0, 1, 2].map((item) => (
                  <Skeleton key={item} className="h-28 rounded-xl" />
                ))}
              </div>
            ) : boards.length === 0 ? (
              <Card className="border-dashed">
                <CardContent className="flex flex-col items-center justify-center gap-4 py-12 text-center">
                  <div className="bg-latte text-caramel flex size-12 items-center justify-center rounded-full">
                    <Coffee className="size-6" />
                  </div>
                  <div className="flex flex-col gap-1">
                    <p className="font-medium">No boards yet</p>
                    <p className="text-muted-foreground text-sm">
                      Create your first Lean Coffee board to get started.
                    </p>
                  </div>
                  <Button onClick={handleOpenCreateDialog}>
                    <Plus />
                    Create board
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <div className="relative w-full sm:max-w-xs">
                    <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
                    <Input
                      placeholder="Search boards..."
                      aria-label="Search boards"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-9"
                    />
                  </div>
                  <Tabs value={roleFilter} onValueChange={(value) => setRoleFilter(value as RoleFilter)}>
                    <TabsList>
                      {ROLE_FILTERS.map(({ value, label }) => (
                        <TabsTrigger key={value} value={value}>
                          {label}
                        </TabsTrigger>
                      ))}
                    </TabsList>
                  </Tabs>
                  <span className="text-muted-foreground text-xs sm:ml-auto">
                    {filteredBoards.length} of {boards.length} boards
                  </span>
                </div>

                {filteredBoards.length === 0 ? (
                  <p className="text-muted-foreground py-8 text-center text-sm">
                    No boards match your search.
                  </p>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {filteredBoards.map((board) => {
                      const isBoardAdmin = board.admins?.includes(user._id);

                      return (
                        <Card
                          key={board._id}
                          className="hover:border-primary/30 has-focus-visible:ring-ring/50 relative gap-0 py-0 transition-[box-shadow,border-color] hover:shadow-md has-focus-visible:ring-[3px]"
                        >
                          <CardContent className="flex flex-col gap-4 p-4">
                            <div className="flex items-start gap-3">
                              <div className="bg-primary-blue-light text-primary flex size-10 shrink-0 items-center justify-center rounded-lg">
                                <Coffee className="size-5" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <Link
                                  href={`/${board.slug}`}
                                  className="block truncate font-medium outline-none after:absolute after:inset-0 after:rounded-xl"
                                >
                                  {board.name}
                                </Link>
                                <p className="text-muted-foreground truncate text-xs">/{board.slug}</p>
                              </div>
                              {isBoardAdmin && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="relative z-10 size-8 shrink-0"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setManagingBoard(board);
                                  }}
                                  aria-label={`Manage admins of ${board.name}`}
                                  title="Manage admins"
                                >
                                  <Shield className="text-primary" />
                                </Button>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              {isBoardAdmin && <Badge variant="secondary">Admin</Badge>}
                              {board.hasPassword && (
                                <Badge variant="secondary">
                                  <Lock />
                                  Protected
                                </Badge>
                              )}
                              <Badge variant="outline">
                                <Users />
                                {board.members?.length || 0}
                              </Badge>
                            </div>
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </SidebarInset>

      <CreateBoardDialog
        open={showCreateDialog}
        onOpenChange={setShowCreateDialog}
        onCreate={handleCreateBoard}
      />

      {managingBoard && (
        <ManageBoardAdminsDialog
          open={!!managingBoard}
          onOpenChange={(open) => { if (!open) setManagingBoard(null); }}
          board={managingBoard}
          currentUser={user}
          onUpdated={loadBoards}
        />
      )}
    </AppShell>
  );
}
