'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { Board, User } from '@/types';
import { fetchUserBoards, createBoard } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Plus, Coffee, Lock, Users, LogOut, Shield } from 'lucide-react';
import { APP_VERSION } from '@/lib/version';
import CreateBoardDialog from './CreateBoardDialog';
import ManageBoardAdminsDialog from './ManageBoardAdminsDialog';

interface BoardListProps {
  user: User;
  onLogout: () => void;
}

export default function BoardList({ user, onLogout }: BoardListProps) {
  const router = useRouter();
  const [boards, setBoards] = useState<Board[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [managingBoard, setManagingBoard] = useState<Board | null>(null);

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

  const handleBoardClick = (slug: string) => {
    router.push(`/${slug}`);
  };

  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-6 p-6 md:p-10 bg-muted" style={{ backgroundImage: 'linear-gradient(120deg, rgba(253, 251, 251, 0.7) 0%, rgba(235, 237, 238, 0.7) 100%)'}}>
      <div className="flex w-full max-w-2xl flex-col gap-6">
        <div className="flex justify-center">
          <Image
            src="/lean_coffee_logo_small.svg"
            alt="Lean Coffee"
            width={96}
            height={96}
            priority
            className="w-32 h-32"
          />
        </div>

        <div className="text-center">
          <h1 className="text-2xl font-bold">Welcome back, {user.name}</h1>
          <p className="text-muted-foreground text-sm mt-1">{user.email}</p>
        </div>

        <div className="flex justify-between items-center">
          <h2 className="text-lg font-semibold">Your Boards</h2>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={onLogout}>
              <LogOut className="h-4 w-4 mr-1" />
              Logout
            </Button>
            <Button size="sm" onClick={() => setShowCreateDialog(true)}>
              <Plus className="h-4 w-4 mr-1" />
              New Board
            </Button>
          </div>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-12">
            <p className="text-muted-foreground">Loading boards...</p>
          </div>
        ) : boards.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12 gap-4">
              <Coffee className="h-12 w-12 text-muted-foreground" />
              <div className="text-center">
                <p className="font-medium">No boards yet</p>
                <p className="text-sm text-muted-foreground">Create your first Lean Coffee board to get started</p>
              </div>
              <Button onClick={() => setShowCreateDialog(true)}>
                <Plus className="h-4 w-4 mr-1" />
                Create Board
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-3">
            {boards.map((board) => (
              <Card
                key={board._id}
                className="cursor-pointer hover:shadow-md transition-shadow"
                onClick={() => handleBoardClick(board.slug)}
              >
                <CardContent className="flex items-center justify-between p-4">
                  <div className="flex items-center gap-3">
                    <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-blue-50">
                      <Coffee className="h-5 w-5 text-blue-600" />
                    </div>
                    <div>
                      <p className="font-medium">{board.name}</p>
                      <p className="text-xs text-muted-foreground">
                        /{board.slug}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {board.admins?.includes(user._id) && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 px-2"
                        onClick={(e) => {
                          e.stopPropagation();
                          setManagingBoard(board);
                        }}
                        title="Manage Admins"
                      >
                        <Shield className="h-4 w-4 text-blue-600" />
                      </Button>
                    )}
                    {board.hasPassword && (
                      <Badge variant="secondary" className="text-xs">
                        <Lock className="h-3 w-3 mr-1" />
                        Protected
                      </Badge>
                    )}
                    <Badge variant="outline" className="text-xs">
                      <Users className="h-3 w-3 mr-1" />
                      {board.members?.length || 0}
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        <div className="text-center">
          <p className="text-xs text-muted-foreground">
            Lean Coffee v{APP_VERSION}
          </p>
          <p className="text-xs text-muted-foreground">
            by{' '}
            <a
              href="https://github.com/cardiadev"
              target="_blank"
              rel="noopener noreferrer"
              className="text-muted-foreground hover:text-blue-600 transition-colors"
            >
              @cardiadev
            </a>
          </p>
        </div>
      </div>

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
    </div>
  );
}
