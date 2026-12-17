'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Coffee,
  ExternalLink,
  LayoutGrid,
  Link2,
  Lock,
  LockOpen,
  MoreHorizontal,
  Plus,
  Search,
  Shield,
  Table2,
  Users,
} from 'lucide-react';
import { Board, User } from '@/types';
import { fetchUserBoards, createBoard } from '@/lib/api';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { SidebarInset, SidebarTrigger } from '@/components/ui/sidebar';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import CreateBoardDialog from './CreateBoardDialog';
import ManageBoardAdminsDialog from './ManageBoardAdminsDialog';

interface BoardListProps {
  user: User;
  onLogout: () => void;
}

type RoleFilter = 'all' | 'admin' | 'member';
type ViewMode = 'table' | 'cards';
type SortKey = 'name' | 'role' | 'members' | 'createdAt';
type SortState = { key: SortKey; direction: 'asc' | 'desc' };

const ROLE_FILTERS: { value: RoleFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'admin', label: 'Admin' },
  { value: 'member', label: 'Member' },
];

const PAGE_SIZES = [10, 25, 50];
const VIEW_MODE_STORAGE_KEY = 'lean-coffee-board-view';

const dateFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

const readStoredViewMode = (): ViewMode => {
  if (typeof window === 'undefined') return 'table';
  return window.localStorage.getItem(VIEW_MODE_STORAGE_KEY) === 'cards' ? 'cards' : 'table';
};

const formatDate = (value?: string) => {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : dateFormatter.format(date);
};

export default function BoardList({ user, onLogout }: BoardListProps) {
  const router = useRouter();
  const [boards, setBoards] = useState<Board[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [managingBoard, setManagingBoard] = useState<Board | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [viewMode, setViewMode] = useState<ViewMode>(readStoredViewMode);
  const [sort, setSort] = useState<SortState>({ key: 'name', direction: 'asc' });
  const [pageSize, setPageSize] = useState(25);
  const [pageIndex, setPageIndex] = useState(0);

  const firstName = user.name.split(' ')[0] || user.name;
  const isBoardAdmin = (board: Board) => Boolean(board.admins?.includes(user._id));

  const filteredBoards = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const isAdminOf = (board: Board) => Boolean(board.admins?.includes(user._id));

    const result = boards.filter((board) => {
      const matchesQuery =
        !query || board.name.toLowerCase().includes(query) || board.slug.toLowerCase().includes(query);
      const matchesRole =
        roleFilter === 'all' || (roleFilter === 'admin' ? isAdminOf(board) : !isAdminOf(board));
      return matchesQuery && matchesRole;
    });

    const compare = (a: Board, b: Board) => {
      switch (sort.key) {
        case 'role':
          return Number(isAdminOf(b)) - Number(isAdminOf(a));
        case 'members':
          return (a.members?.length ?? 0) - (b.members?.length ?? 0);
        case 'createdAt':
          return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        default:
          return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
      }
    };

    return [...result].sort((a, b) => (sort.direction === 'asc' ? compare(a, b) : compare(b, a)));
  }, [boards, searchQuery, roleFilter, sort, user._id]);

  const pageCount = Math.max(1, Math.ceil(filteredBoards.length / pageSize));
  const currentPage = Math.min(pageIndex, pageCount - 1);
  const pagedBoards = filteredBoards.slice(currentPage * pageSize, (currentPage + 1) * pageSize);

  useEffect(() => {
    loadBoards();
  }, [user._id]);

  const loadBoards = async () => {
    try {
      const data = await fetchUserBoards();
      setBoards(data);
    } catch (error) {
      console.error('Failed to load boards:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateBoard = async (name: string, password?: string, slug?: string) => {
    const newBoard = await createBoard({
      name,
      password,
      slug,
    });
    router.push(`/${newBoard.slug}`);
  };

  const handleOpenCreateDialog = () => setShowCreateDialog(true);

  const handleViewModeChange = (value: string) => {
    const nextMode: ViewMode = value === 'cards' ? 'cards' : 'table';
    setViewMode(nextMode);
    window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, nextMode);
  };

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    setPageIndex(0);
  };

  const handleRoleFilterChange = (value: string) => {
    setRoleFilter(value as RoleFilter);
    setPageIndex(0);
  };

  const handleSort = (key: SortKey) => {
    setSort((current) =>
      current.key === key
        ? { key, direction: current.direction === 'asc' ? 'desc' : 'asc' }
        : { key, direction: 'asc' },
    );
  };

  const handleCopyLink = (board: Board) => {
    const url = `${window.location.origin}/${board.slug}`;
    navigator.clipboard
      .writeText(url)
      .then(() => toast.success('Board link copied', { description: url }))
      .catch(() => toast.error('Could not copy the link.'));
  };

  const renderSortableHead = (key: SortKey, label: string, className?: string) => {
    const isActive = sort.key === key;
    const SortIcon = !isActive ? ArrowUpDown : sort.direction === 'asc' ? ArrowUp : ArrowDown;
    return (
      <TableHead
        className={cn('bg-muted sticky top-0 z-20 backdrop-blur', className)}
        aria-sort={isActive ? (sort.direction === 'asc' ? 'ascending' : 'descending') : 'none'}
      >
        <button
          type="button"
          onClick={() => handleSort(key)}
          className="hover:text-foreground focus-visible:ring-ring/50 -ml-1 inline-flex items-center gap-1 rounded px-1 outline-none focus-visible:ring-[3px]"
        >
          {label}
          <SortIcon className={cn('size-3', !isActive && 'opacity-40')} />
        </button>
      </TableHead>
    );
  };

  const renderBoardActions = (board: Board) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative z-10 size-8" aria-label={`Actions for ${board.name}`}>
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuItem onClick={() => router.push(`/${board.slug}`)}>
          <ExternalLink />
          Open board
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => handleCopyLink(board)}>
          <Link2 />
          Copy link
        </DropdownMenuItem>
        {isBoardAdmin(board) && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => setManagingBoard(board)}>
              <Shield />
              Manage admins
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const renderRoleBadge = (board: Board) =>
    isBoardAdmin(board) ? (
      <Badge className="bg-primary-blue-light text-primary border-transparent">Admin</Badge>
    ) : (
      <Badge variant="secondary">Member</Badge>
    );

  const renderAccess = (board: Board) =>
    board.hasPassword ? (
      <span className="inline-flex items-center gap-1.5 text-sm">
        <Lock className="text-muted-foreground size-3.5" />
        Protected
      </span>
    ) : (
      <span className="text-muted-foreground inline-flex items-center gap-1.5 text-sm">
        <LockOpen className="size-3.5" />
        Open
      </span>
    );

  const renderTable = () => (
    <Table containerClassName="h-full overflow-auto">
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          {renderSortableHead('name', 'Board', 'pl-4')}
          {renderSortableHead('role', 'Role')}
          <TableHead className="bg-muted sticky top-0 z-20 backdrop-blur">Access</TableHead>
          {renderSortableHead('members', 'Members')}
          {renderSortableHead('createdAt', 'Created')}
          <TableHead className="bg-muted sticky top-0 z-20 w-12 backdrop-blur">
            <span className="sr-only">Actions</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {pagedBoards.map((board) => (
          <TableRow key={board._id} className="has-focus-visible:bg-muted/50 relative">
            <TableCell className="py-3 pl-4">
              <div className="flex items-center gap-3">
                <div className="bg-primary-blue-light text-primary flex size-9 shrink-0 items-center justify-center rounded-lg">
                  <Coffee className="size-4" />
                </div>
                <div className="min-w-0">
                  <Link
                    href={`/${board.slug}`}
                    className="block truncate font-medium outline-none after:absolute after:inset-0"
                  >
                    {board.name}
                  </Link>
                  <p className="text-muted-foreground truncate font-mono text-xs">/{board.slug}</p>
                </div>
              </div>
            </TableCell>
            <TableCell>{renderRoleBadge(board)}</TableCell>
            <TableCell>{renderAccess(board)}</TableCell>
            <TableCell>
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <Users className="text-muted-foreground size-3.5" />
                {board.members?.length ?? 0}
              </span>
            </TableCell>
            <TableCell className="text-muted-foreground tabular-nums">{formatDate(board.createdAt)}</TableCell>
            <TableCell className="pr-3 text-right">{renderBoardActions(board)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );

  const renderCards = () => (
    <div className="h-full overflow-y-auto p-4">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {pagedBoards.map((board) => (
          <Card
            key={board._id}
            className="hover:border-primary/30 has-focus-visible:ring-ring/50 relative gap-0 py-0 shadow-none transition-[box-shadow,border-color] hover:shadow-md has-focus-visible:ring-[3px]"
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
                  <p className="text-muted-foreground truncate font-mono text-xs">/{board.slug}</p>
                </div>
                {renderBoardActions(board)}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {renderRoleBadge(board)}
                {board.hasPassword && (
                  <Badge variant="outline">
                    <Lock />
                    Protected
                  </Badge>
                )}
                <Badge variant="outline">
                  <Users />
                  {board.members?.length ?? 0}
                </Badge>
                <span className="text-muted-foreground ml-auto text-xs">{formatDate(board.createdAt)}</span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );

  const renderLoading = () => (
    <div className="flex flex-col gap-1 p-4">
      {[0, 1, 2, 3, 4].map((item) => (
        <div key={item} className="flex items-center gap-3 py-2">
          <Skeleton className="size-9 rounded-lg" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-48" />
            <Skeleton className="h-3 w-28" />
          </div>
          <Skeleton className="h-5 w-16 rounded-full" />
          <Skeleton className="hidden h-4 w-24 md:block" />
        </div>
      ))}
    </div>
  );

  const renderEmptyState = () => (
    <div className="flex h-full flex-col items-center justify-center gap-4 p-8 text-center">
      <div className="bg-latte text-caramel flex size-12 items-center justify-center rounded-full">
        <Coffee className="size-6" />
      </div>
      <div className="flex flex-col gap-1">
        <p className="font-medium">No boards yet</p>
        <p className="text-muted-foreground text-sm">Create your first Lean Coffee board to get started.</p>
      </div>
      <Button onClick={handleOpenCreateDialog}>
        <Plus />
        Create board
      </Button>
    </div>
  );

  const renderBody = () => {
    if (isLoading) return renderLoading();
    if (boards.length === 0) return renderEmptyState();
    if (filteredBoards.length === 0) {
      return (
        <div className="text-muted-foreground flex h-full items-center justify-center p-8 text-sm">
          No boards match your filters.
        </div>
      );
    }
    return viewMode === 'table' ? renderTable() : renderCards();
  };

  return (
    <AppShell user={user} onLogout={onLogout} boards={boards} onCreateBoard={handleOpenCreateDialog}>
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

        <div className="mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col gap-6 p-4 md:p-8">
          <div className="flex shrink-0 flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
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

          <section
            aria-labelledby="boards-heading"
            className="bg-card flex min-h-0 flex-1 flex-col gap-4 rounded-xl border p-4 md:p-6"
          >
            <div className="flex shrink-0 items-start justify-between gap-4">
              <div className="flex flex-col gap-1">
                <h2 id="boards-heading" className="font-semibold">
                  Boards
                </h2>
                <p className="text-muted-foreground text-sm">
                  {isLoading
                    ? 'Loading your boards...'
                    : `You belong to ${boards.length} ${boards.length === 1 ? 'board' : 'boards'}. Open one or manage its admins.`}
                </p>
              </div>
              <Tabs value={viewMode} onValueChange={handleViewModeChange}>
                <TabsList aria-label="View">
                  <TabsTrigger value="table">
                    <Table2 />
                    <span className="hidden sm:inline">Table</span>
                  </TabsTrigger>
                  <TabsTrigger value="cards">
                    <LayoutGrid />
                    <span className="hidden sm:inline">Cards</span>
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            </div>

            <div className="flex shrink-0 flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative w-full sm:max-w-xs">
                <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
                <Input
                  placeholder="Filter boards..."
                  aria-label="Filter boards"
                  value={searchQuery}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  className="pl-9"
                />
              </div>
              <Tabs value={roleFilter} onValueChange={handleRoleFilterChange}>
                <TabsList aria-label="Role">
                  {ROLE_FILTERS.map(({ value, label }) => (
                    <TabsTrigger key={value} value={value}>
                      {label}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
            </div>

            <div
              className={cn(
                'min-h-0 flex-1 overflow-hidden rounded-lg border',
                viewMode === 'cards' && !isLoading && 'bg-muted/30',
              )}
            >
              {renderBody()}
            </div>

            {!isLoading && boards.length > 0 && (
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 text-sm">
                <span className="text-muted-foreground">
                  {filteredBoards.length} {filteredBoards.length === 1 ? 'board' : 'boards'}
                </span>
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2">
                    <span className="text-muted-foreground hidden sm:inline">Rows</span>
                    <Select
                      value={String(pageSize)}
                      onValueChange={(value) => {
                        setPageSize(Number(value));
                        setPageIndex(0);
                      }}
                    >
                      <SelectTrigger size="sm" className="w-18" aria-label="Rows per page">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {PAGE_SIZES.map((size) => (
                          <SelectItem key={size} value={String(size)}>
                            {size}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <span className="text-muted-foreground tabular-nums">
                    Page {currentPage + 1} of {pageCount}
                  </span>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="outline"
                      size="icon"
                      className="size-8"
                      onClick={() => setPageIndex(0)}
                      disabled={currentPage === 0}
                      aria-label="First page"
                    >
                      <ChevronsLeft />
                    </Button>
                    <Button
                      variant="outline"
                      size="icon"
                      className="size-8"
                      onClick={() => setPageIndex(currentPage - 1)}
                      disabled={currentPage === 0}
                      aria-label="Previous page"
                    >
                      <ChevronLeft />
                    </Button>
                    <Button
                      variant="outline"
                      size="icon"
                      className="size-8"
                      onClick={() => setPageIndex(currentPage + 1)}
                      disabled={currentPage >= pageCount - 1}
                      aria-label="Next page"
                    >
                      <ChevronRight />
                    </Button>
                    <Button
                      variant="outline"
                      size="icon"
                      className="size-8"
                      onClick={() => setPageIndex(pageCount - 1)}
                      disabled={currentPage >= pageCount - 1}
                      aria-label="Last page"
                    >
                      <ChevronsRight />
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      </SidebarInset>

      <CreateBoardDialog open={showCreateDialog} onOpenChange={setShowCreateDialog} onCreate={handleCreateBoard} />

      {managingBoard && (
        <ManageBoardAdminsDialog
          open={!!managingBoard}
          onOpenChange={(open) => {
            if (!open) {
              setManagingBoard(null);
              loadBoards();
            }
          }}
          board={managingBoard}
          currentUser={user}
          onUpdated={loadBoards}
        />
      )}
    </AppShell>
  );
}
