'use client';

import { Topic, User, ColumnType } from '@/types';
import TopicCard from './TopicCard';
import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface ColumnProps {
  id: ColumnType;
  title: string;
  topics: Topic[];
  user: User;
  onVote: (topicId: string) => void;
  onAddTopic?: () => void;
  buttonLabel?: string;
  buttonIcon?: React.ReactNode;
  onUpdate?: () => void;
  onDelete?: (topicId: string) => void;
  children?: React.ReactNode;
  canManageDiscussions?: boolean;
}

export default function Column({ id, title, topics, user, onVote, onAddTopic, buttonLabel, buttonIcon, onUpdate, onDelete, children, canManageDiscussions = false }: ColumnProps) {
  const { setNodeRef, isOver } = useDroppable({ 
    id,
    data: {
      type: 'Column',
      columnId: id,
    }
  });

  const canVote = user.votesRemaining > 0;

  const isToDiscussColumn = id === 'toDiscuss';
  const topVotedTopics = isToDiscussColumn ? topics.filter(t => t.votes > 0).sort((a, b) => b.votes - a.votes) : [];
  const newTopics = isToDiscussColumn ? topics.filter(t => t.votes === 0) : [];
  const regularTopics = !isToDiscussColumn ? topics : [];

  const isDraggableColumn = id === 'discussing' || id === 'discussed';

  return (
    <div
      className={`bg-muted/40 flex h-full min-h-0 w-full min-w-0 flex-1 flex-col overflow-hidden rounded-xl border transition-colors ${
        isDraggableColumn && isOver ? 'border-primary bg-primary/5 border-dashed' : ''
      }`}
    >
      <div className="flex h-12 min-w-0 shrink-0 items-center justify-between gap-2 px-4">
        <h2 className="text-foreground truncate text-sm font-semibold">{title}</h2>
        {id !== 'actions' && (
          <span className="bg-background text-muted-foreground inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full border px-1.5 text-xs font-medium tabular-nums">
            {topics.length}
          </span>
        )}
      </div>

      {children && (
        <div className="flex-1 min-h-0 overflow-y-auto">
          <div className="p-4 space-y-4">
            {children}
          </div>
        </div>
      )}

      {!children && (
        <div
          ref={setNodeRef}
          className="min-h-0 min-w-0 flex-1 overflow-hidden"
        >
          <div className="h-full overflow-y-auto">
            <div className="space-y-2 px-3 pb-3">
              {isToDiscussColumn ? (
                <>
                  {topVotedTopics.length > 0 && (
                    <div>
                      <div className="text-primary mb-2 px-1 text-[11px] font-semibold tracking-wider uppercase">
                        Top voted
                      </div>
                      <SortableContext items={topVotedTopics.map(t => t._id)} strategy={verticalListSortingStrategy}>
                        <div className="space-y-2">
                          {topVotedTopics.map((topic) => (
                            <TopicCard
                              key={topic._id}
                              topic={topic}
                              user={user}
                              onVote={onVote}
                              canVote={canVote}
                              isDraggable={true}
                              onUpdate={onUpdate}
                              onDelete={onDelete}
                            />
                          ))}
                        </div>
                      </SortableContext>
                    </div>
                  )}

                  {newTopics.length > 0 && (
                    <div className={topVotedTopics.length > 0 ? 'pt-3' : ''}>
                      <div className="text-muted-foreground mb-2 px-1 text-[11px] font-semibold tracking-wider uppercase">
                        New topics
                      </div>
                      <SortableContext items={newTopics.map(t => t._id)} strategy={verticalListSortingStrategy}>
                        <div className="space-y-2">
                          {newTopics.map((topic) => (
                            <TopicCard
                              key={topic._id}
                              topic={topic}
                              user={user}
                              onVote={onVote}
                              canVote={canVote}
                              onUpdate={onUpdate}
                              onDelete={onDelete}
                            />
                          ))}
                        </div>
                      </SortableContext>
                    </div>
                  )}

                  {topics.length === 0 && (
                    <div className="text-muted-foreground rounded-lg border border-dashed py-8 text-center text-xs">
                      No topics yet
                    </div>
                  )}
                </>
              ) : (
                <>
                  <SortableContext items={regularTopics.map(t => t._id)} strategy={verticalListSortingStrategy}>
                    <div className="space-y-2">
                      {regularTopics.map((topic) => (
                        <TopicCard
                          key={topic._id}
                          topic={topic}
                          user={user}
                          onVote={onVote}
                          canVote={false}
                          isDraggable={isDraggableColumn}
                          onUpdate={onUpdate}
                          onDelete={onDelete}
                        />
                      ))}
                    </div>
                  </SortableContext>

                  {topics.length === 0 && id !== 'actions' && (
                    <div className="text-muted-foreground rounded-lg border border-dashed py-8 text-center text-xs">
                      No topics yet
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {onAddTopic && (
        <div className="shrink-0 border-t p-3">
          <Button onClick={onAddTopic} className="w-full" size="lg">
            {buttonIcon || <Plus className="h-5 w-5" />}
            {buttonLabel || 'Add Topic'}
          </Button>
        </div>
      )}
    </div>
  );
}
