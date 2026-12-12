'use client';

import { useState } from 'react';
import { ExternalLink, Link2, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { MAX_TOPIC_LINKS, formatLinkLabel, normalizeTopicLink } from '@/lib/topicLinks';
import { cn } from '@/lib/utils';

/** Read-only list of topic links as chips that open in a new tab. */
export function TopicLinkChips({
  links,
  className,
  size = 'default',
}: {
  links: string[];
  className?: string;
  size?: 'default' | 'sm';
}) {
  if (links.length === 0) return null;

  return (
    <ul aria-label="Links" className={cn('flex flex-wrap gap-1.5', className)}>
      {links.map((link) => (
        <li key={link} className="min-w-0">
          <a
            href={link}
            target="_blank"
            rel="noopener noreferrer"
            title={link}
            onClick={(event) => event.stopPropagation()}
            onPointerDown={(event) => event.stopPropagation()}
            className={cn(
              'group bg-background hover:border-primary/40 hover:bg-primary-blue-light/40 focus-visible:ring-ring/50 inline-flex max-w-full items-center gap-1.5 rounded-full border font-medium transition-colors outline-none focus-visible:ring-[3px]',
              size === 'sm' ? 'h-6 px-2 text-[11px]' : 'h-7 px-2.5 text-xs',
            )}
          >
            <Link2 className={cn('text-primary shrink-0', size === 'sm' ? 'size-3' : 'size-3.5')} />
            <span className="truncate">{formatLinkLabel(link)}</span>
            <ExternalLink className="text-muted-foreground size-3 shrink-0 opacity-0 transition-opacity group-hover:opacity-100" />
          </a>
        </li>
      ))}
    </ul>
  );
}

/** Editable list of links for a topic. */
export function TopicLinksField({
  id,
  links,
  onChange,
  disabled = false,
}: {
  id?: string;
  links: string[];
  onChange: (links: string[]) => void;
  disabled?: boolean;
}) {
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const isFull = links.length >= MAX_TOPIC_LINKS;

  const handleAdd = () => {
    if (!draft.trim()) return;
    const link = normalizeTopicLink(draft);
    if (!link) {
      setError('Enter a valid web address, for example https://example.com');
      return;
    }
    if (links.includes(link)) {
      setError('That link is already added.');
      return;
    }
    onChange([...links, link]);
    setDraft('');
    setError(null);
  };

  const handleRemove = (link: string) => onChange(links.filter((item) => item !== link));

  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <Input
          id={id}
          type="url"
          inputMode="url"
          value={draft}
          onChange={(event) => {
            setDraft(event.target.value);
            if (error) setError(null);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              handleAdd();
            }
          }}
          placeholder={isFull ? `Up to ${MAX_TOPIC_LINKS} links` : 'Paste a link and press Enter'}
          disabled={disabled || isFull}
          aria-invalid={Boolean(error)}
          aria-describedby={error && id ? `${id}-error` : undefined}
        />
        <Button
          type="button"
          variant="outline"
          onClick={handleAdd}
          disabled={disabled || isFull || !draft.trim()}
        >
          <Plus />
          Add
        </Button>
      </div>
      {error && (
        <p id={id ? `${id}-error` : undefined} className="text-destructive text-xs">
          {error}
        </p>
      )}
      {links.length > 0 && (
        <ul aria-label="Added links" className="flex flex-col divide-y rounded-md border">
          {links.map((link) => (
            <li key={link} className="flex items-center gap-2 py-1.5 pr-1.5 pl-3">
              <Link2 className="text-primary size-4 shrink-0" />
              <a
                href={link}
                target="_blank"
                rel="noopener noreferrer"
                title={link}
                className="min-w-0 flex-1 truncate text-sm hover:underline"
              >
                {formatLinkLabel(link)}
              </a>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="text-muted-foreground size-7"
                onClick={() => handleRemove(link)}
                disabled={disabled}
                aria-label={`Remove ${formatLinkLabel(link)}`}
              >
                <X />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
