'use client';

import * as React from 'react';
import { useState } from 'react';
import { Clock, Users, Trash2, ShieldCheck, ShieldMinus, ShieldPlus, Bug, ChevronDown, Search, Pencil } from 'lucide-react';
import { EditParticipantNameDialog, RoleChangeDialog, getInitials } from '@/components/ParticipantDialogs';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { User } from '@/types';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarSeparator,
} from '@/components/ui/sidebar';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Slider } from '@/components/ui/slider';
import { Checkbox } from '@/components/ui/checkbox';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';

interface TimerSettings {
  durationMinutes: number;
  isRunning: boolean;
}

interface Participant {
  _id: string;
  name: string;
  email: string;
  votesRemaining: number;
  roles?: string[];
}

interface BugFilters {
  severity: string[];
  status: string[];
  searchQuery: string;
}

interface AppSidebarRightProps extends React.ComponentProps<typeof Sidebar> {
  user: User;
  timerSettings: TimerSettings;
  onTimerChange: (minutes: number) => void;
  participants: Participant[];
  selectedParticipants: Set<string>;
  isSelectMode: boolean;
  onToggleSelectMode: () => void;
  onToggleParticipantSelection: (userId: string) => void;
  onDeleteParticipants: () => void;
  onlineUsers: Map<string, string>;
  onRoleChange: (userId: string, newRole: 'admin' | 'user') => void;
  onRenameParticipant: (userId: string, name: string) => Promise<boolean>;
  currentView?: 'board' | 'history' | 'bugs' | 'reports' | 'changelog';
  bugFilters?: BugFilters;
  onBugFiltersChange?: (filters: BugFilters) => void;
}

export function AppSidebarRight({
  user,
  timerSettings,
  onTimerChange,
  participants,
  selectedParticipants,
  isSelectMode,
  onToggleSelectMode,
  onToggleParticipantSelection,
  onDeleteParticipants,
  onlineUsers,
  onRoleChange,
  onRenameParticipant,
  currentView = 'board',
  bugFilters,
  onBugFiltersChange,
  ...props
}: AppSidebarRightProps) {
  const isAdmin = user.roles?.includes('admin');
  const [pendingRoleChange, setPendingRoleChange] = useState<{ participant: Participant; newRole: 'admin' | 'user' } | null>(null);
  const [renamingParticipant, setRenamingParticipant] = useState<Participant | null>(null);
  const isSelf = (participant: Participant) => participant.email.toLowerCase() === user.email.toLowerCase();

  const capitalizeName = (name: string) => {
    return name
      .split(' ')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(' ');
  };

  const isParticipantAdmin = (participant: Participant) => {
    return participant.roles?.includes('admin');
  };

  return (
    <Sidebar
      collapsible="none"
      className="sticky top-0 hidden h-svh border-l lg:flex overflow-x-hidden"
      {...props}
    >
      <SidebarHeader className="h-16 justify-center border-b border-sidebar-border">
        <div className="flex items-center gap-2 px-2">
          <Users className="text-muted-foreground size-4" />
          <span className="text-sm font-semibold">Session</span>
          <span className="text-muted-foreground ml-auto text-xs">{onlineUsers.size} online</span>
        </div>
      </SidebarHeader>

      <SidebarContent className="overflow-x-hidden">
        {currentView !== 'bugs' && (
          <>
            <SidebarGroup>
              <SidebarGroupLabel className="flex items-center gap-2">
                <Badge className="bg-primary hover:bg-primary text-white text-xs px-1.5 py-0 h-5">
                  {user.votesRemaining}
                </Badge>
                Votes Remaining
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <div className="px-3 pt-1">
                  <div className="flex gap-1.5">
                    {[1, 2, 3].map((vote) => (
                      <div
                        key={vote}
                        className={`flex-1 h-2 rounded-full transition-colors ${
                          vote <= user.votesRemaining ? 'bg-primary' : 'bg-muted'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </SidebarGroupContent>
            </SidebarGroup>

            <SidebarSeparator />

            <SidebarGroup>
              <SidebarGroupLabel className="flex items-center gap-2">
                <Clock className="h-4 w-4" />
                Discussion Duration
              </SidebarGroupLabel>
              <SidebarGroupContent>
                {isAdmin ? (
                  <div className="px-3 space-y-3 pt-1">
                    <Slider
                      min={1}
                      max={20}
                      step={1}
                      value={[timerSettings.durationMinutes]}
                      onValueChange={(value) => onTimerChange(value[0])}
                      disabled={timerSettings.isRunning}
                      className="w-full"
                    />
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>1 min</span>
                      <span className="font-bold text-primary">
                        {timerSettings.durationMinutes} min
                      </span>
                      <span>20 min</span>
                    </div>
                  </div>
                ) : (
                  <div className="px-3 pt-1 flex items-center justify-center">
                    <span className="text-3xl font-bold text-primary">
                      {timerSettings.durationMinutes} min
                    </span>
                  </div>
                )}
              </SidebarGroupContent>
            </SidebarGroup>

            <SidebarSeparator />
          </>
        )}

        {currentView === 'bugs' && bugFilters && onBugFiltersChange ? (
          <SidebarGroup className="flex-1 min-h-0 flex flex-col">
            <SidebarGroupLabel className="flex items-center gap-2">
              <Bug className="h-4 w-4" />
              Bug Filters
            </SidebarGroupLabel>
            <SidebarGroupContent className="flex-1 min-h-0">
              <ScrollArea className="h-full">
                <div className="px-3 space-y-4">
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <Search className="h-3.5 w-3.5 text-muted-foreground" />
                      <span className="text-xs font-medium">Search</span>
                    </div>
                    <Input
                      type="text"
                      placeholder="Search bugs..."
                      value={bugFilters.searchQuery}
                      onChange={(e) => onBugFiltersChange({ ...bugFilters, searchQuery: e.target.value })}
                      className="h-8 text-xs"
                    />
                  </div>

                  <div>
                    <span className="text-xs font-medium mb-2 block">Severity</span>
                    <div className="space-y-1.5">
                      {['high', 'medium', 'low'].map((severity) => (
                        <label key={severity} className="flex items-center gap-2 cursor-pointer text-sm px-1 py-0.5 rounded hover:bg-sidebar-accent">
                          <Checkbox
                            checked={bugFilters.severity.includes(severity)}
                            onCheckedChange={() => {
                              const newSev = bugFilters.severity.includes(severity)
                                ? bugFilters.severity.filter((s) => s !== severity)
                                : [...bugFilters.severity, severity];
                              onBugFiltersChange({ ...bugFilters, severity: newSev });
                            }}
                          />
                          <span className="capitalize flex-1">{severity}</span>
                          <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${
                            severity === 'high' ? 'bg-red-500' : severity === 'medium' ? 'bg-yellow-500' : 'bg-green-500'
                          }`} />
                        </label>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="text-xs font-medium mb-2 block">Status</span>
                    <div className="space-y-1.5">
                      {['open', 'in-progress', 'resolved'].map((status) => (
                        <label key={status} className="flex items-center gap-2 cursor-pointer text-sm px-1 py-0.5 rounded hover:bg-sidebar-accent">
                          <Checkbox
                            checked={bugFilters.status.includes(status)}
                            onCheckedChange={() => {
                              const newSt = bugFilters.status.includes(status)
                                ? bugFilters.status.filter((s) => s !== status)
                                : [...bugFilters.status, status];
                              onBugFiltersChange({ ...bugFilters, status: newSt });
                            }}
                          />
                          <span className="capitalize flex-1">{status.replace('-', ' ')}</span>
                          <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${
                            status === 'open' ? 'bg-orange-400' : status === 'in-progress' ? 'bg-blue-500' : 'bg-green-500'
                          }`} />
                        </label>
                      ))}
                    </div>
                  </div>

                  {(bugFilters.severity.length > 0 || bugFilters.status.length > 0 || bugFilters.searchQuery) && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onBugFiltersChange({ severity: [], status: [], searchQuery: '' })}
                      className="w-full h-7 text-xs"
                    >
                      Clear Filters
                    </Button>
                  )}
                </div>
              </ScrollArea>
            </SidebarGroupContent>
          </SidebarGroup>
        ) : (
          <SidebarGroup className="flex-1 min-h-0 flex flex-col">
            <SidebarGroupLabel className="flex items-center justify-between shrink-0">
              <span className="flex items-center gap-2">
                <Users className="h-4 w-4" />
                Participants ({participants.length})
              </span>
              <div className="flex items-center gap-1">
                {isSelectMode && selectedParticipants.size > 0 && (
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={onDeleteParticipants}
                    className="h-6 w-6 text-destructive hover:text-destructive hover:bg-destructive/10"
                    title="Delete selected"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onToggleSelectMode}
                  className="h-6 px-2 text-xs"
                >
                  {isSelectMode ? 'Done' : 'Select'}
                </Button>
              </div>
            </SidebarGroupLabel>
            <SidebarGroupContent className="flex-1 min-h-0">
              <ScrollArea className="h-full">
                <div className="flex flex-col gap-1 px-1">
                  {participants.map((participant) => (
                    <div
                      key={participant._id}
                      className={`group/participant flex items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-sidebar-accent/60 ${
                        isSelectMode
                          ? 'cursor-pointer hover:bg-sidebar-accent'
                          : ''
                      }`}
                      onClick={() => isSelectMode && onToggleParticipantSelection(participant._id)}
                    >
                      {isSelectMode && (
                        <Checkbox
                          checked={selectedParticipants.has(participant._id)}
                          onCheckedChange={() => onToggleParticipantSelection(participant._id)}
                          onClick={(e) => e.stopPropagation()}
                          className="shrink-0"
                        />
                      )}
                      <Avatar className="h-6 w-6 shrink-0">
                        <AvatarFallback className={`text-[10px] text-white font-semibold ${
                          onlineUsers.has(participant.email)
                            ? 'bg-green-500'
                            : 'bg-gray-400'
                        }`}>
                          {getInitials(participant.name)}
                        </AvatarFallback>
                      </Avatar>
                      <span className="flex min-w-0 flex-1 items-center gap-1.5">
                        <span className="truncate">{capitalizeName(participant.name)}</span>
                        {isSelf(participant) && <span className="text-muted-foreground shrink-0 text-xs">(you)</span>}
                        {isParticipantAdmin(participant) && (
                          <ShieldCheck className="text-primary size-3.5 shrink-0" aria-label="Admin" />
                        )}
                      </span>
                      {!isSelectMode && (
                        <span className="flex shrink-0 items-center">
                          <span className="flex size-6 items-center justify-center">
                            {(isAdmin || isSelf(participant)) && (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="text-muted-foreground hover:text-foreground size-6 opacity-0 group-hover/participant:opacity-100 focus-visible:opacity-100"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setRenamingParticipant(participant);
                                    }}
                                    aria-label={`Edit name of ${capitalizeName(participant.name)}`}
                                  >
                                    <Pencil className="size-3.5" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent side="left">Edit name</TooltipContent>
                              </Tooltip>
                            )}
                          </span>
                          {isAdmin && (
                            <span className="flex size-6 items-center justify-center">
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className={`size-6 ${isParticipantAdmin(participant) ? 'text-destructive hover:text-destructive hover:bg-destructive/10' : 'text-primary hover:text-primary hover:bg-primary-blue-light'}`}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setPendingRoleChange({
                                        participant,
                                        newRole: isParticipantAdmin(participant) ? 'user' : 'admin',
                                      });
                                    }}
                                    aria-label={isParticipantAdmin(participant) ? 'Remove admin' : 'Make admin'}
                                  >
                                    {isParticipantAdmin(participant) ? (
                                      <ShieldMinus className="size-3.5" />
                                    ) : (
                                      <ShieldPlus className="size-3.5" />
                                    )}
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent side="left">
                                  {isParticipantAdmin(participant) ? 'Remove admin' : 'Make admin'}
                                </TooltipContent>
                              </Tooltip>
                            </span>
                          )}
                        </span>
                      )}
                      <Badge
                        variant="secondary"
                        className="bg-primary-blue-light text-primary hover:bg-primary-blue-light h-5 min-w-6 shrink-0 justify-center px-1.5 py-0 text-xs tabular-nums"
                        aria-label={`${participant.votesRemaining} votes remaining`}
                      >
                        {participant.votesRemaining}
                      </Badge>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border">
        <div className="px-3 py-2 text-center text-xs text-muted-foreground">
          Lean Coffee
        </div>
      </SidebarFooter>

      <RoleChangeDialog
        participant={pendingRoleChange?.participant ?? null}
        newRole={pendingRoleChange?.newRole ?? 'admin'}
        onOpenChange={(open) => !open && setPendingRoleChange(null)}
        onConfirm={() => {
          if (!pendingRoleChange) return;
          onRoleChange(pendingRoleChange.participant._id, pendingRoleChange.newRole);
          setPendingRoleChange(null);
        }}
      />

      <EditParticipantNameDialog
        participant={renamingParticipant}
        isSelf={renamingParticipant ? isSelf(renamingParticipant) : false}
        onOpenChange={(open) => !open && setRenamingParticipant(null)}
        onSave={onRenameParticipant}
      />
    </Sidebar>
  );
}
