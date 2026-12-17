'use client';

import { Search } from 'lucide-react';
import { useAppShell } from '@/components/AppShell';
import { Button } from '@/components/ui/button';
import { Kbd, KbdGroup } from '@/components/ui/kbd';
import { usePlatformModifier } from '@/hooks/usePlatformModifier';
import { cn } from '@/lib/utils';

export function SearchTrigger({ className }: { className?: string }) {
  const { openCommandMenu } = useAppShell();
  const modifier = usePlatformModifier();

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={openCommandMenu}
      aria-label="Search"
      aria-keyshortcuts={modifier === '⌘' ? 'Meta+K' : 'Control+K'}
      className={cn(
        'text-muted-foreground hover:text-foreground h-8 gap-2 px-2 font-normal shadow-none sm:w-44 sm:justify-start',
        className,
      )}
    >
      <Search />
      <span className="hidden sm:inline">Search</span>
      <KbdGroup className="ml-auto hidden sm:inline-flex">
        <Kbd>{modifier}</Kbd>
        <Kbd>K</Kbd>
      </KbdGroup>
    </Button>
  );
}
