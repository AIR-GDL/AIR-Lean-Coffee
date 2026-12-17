'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, ExternalLink, Link2, Loader2, Pencil, Plus, RemoveFormatting, Sparkles, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { fetchLinkTitle } from '@/lib/api';
import { toast } from '@/lib/toast';
import {
  MAX_LINK_TITLE_LENGTH,
  MAX_TOPIC_LINKS,
  cleanLinkTitle,
  formatLinkLabel,
  normalizeTopicLink,
  type LinkTitleMap,
} from '@/lib/topicLinks';
import { cn } from '@/lib/utils';

/** Read-only list of topic links as chips that open in a new tab. */
export function TopicLinkChips({
  links,
  titles,
  className,
  size = 'default',
}: {
  links: string[];
  titles?: LinkTitleMap;
  className?: string;
  size?: 'default' | 'sm';
}) {
  if (links.length === 0) return null;

  return (
    <ul aria-label="Links" className={cn('flex flex-wrap gap-1.5', className)}>
      {links.map((link) => {
        const label = titles?.[link] ?? formatLinkLabel(link);
        return (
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
              <span className="max-w-64 truncate">{label}</span>
              <ExternalLink className="text-muted-foreground size-3 shrink-0 opacity-0 transition-opacity group-hover:opacity-100" />
            </a>
          </li>
        );
      })}
    </ul>
  );
}

function RowAction({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="text-muted-foreground size-7"
          onClick={onClick}
          disabled={disabled}
          aria-label={label}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

/**
 * Editable list of links for a topic. New links get their page title as
 * display text automatically; the user can edit it or remove it to show the
 * plain URL instead.
 */
export function TopicLinksField({
  id,
  links,
  onChange,
  titles,
  onTitlesChange,
  requestedByEmail,
  disabled = false,
}: {
  id?: string;
  links: string[];
  onChange: (links: string[]) => void;
  titles: LinkTitleMap;
  onTitlesChange: (titles: LinkTitleMap) => void;
  requestedByEmail?: string;
  disabled?: boolean;
}) {
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<string[]>([]);
  const [editing, setEditing] = useState<{ url: string; value: string } | null>(null);
  const isFull = links.length >= MAX_TOPIC_LINKS;

  // Links that were already there when the field opened keep their saved state;
  // only links added afterwards get a title fetched automatically.
  const attemptedRef = useRef<Set<string>>(new Set(links));
  const titlesRef = useRef(titles);
  const editInputRef = useRef<HTMLInputElement>(null);
  titlesRef.current = titles;

  const loadTitle = async (url: string, { manual = false }: { manual?: boolean } = {}) => {
    if (!requestedByEmail) return;
    if (pending.includes(url)) return;
    setPending((current) => [...current, url]);
    const title = await fetchLinkTitle(url, requestedByEmail);
    setPending((current) => current.filter((item) => item !== url));
    if (!title) {
      if (manual) {
        toast.info("Couldn't read a title from this page", {
          description: 'You can type the display text with the pencil.',
        });
      }
      return;
    }
    // Manual retries overwrite; automatic lookups never replace existing text.
    if (manual || !titlesRef.current[url]) onTitlesChange({ ...titlesRef.current, [url]: title });
  };

  const editingUrl = editing?.url;
  useEffect(() => {
    if (editingUrl) editInputRef.current?.select();
  }, [editingUrl]);

  useEffect(() => {
    for (const url of links) {
      if (attemptedRef.current.has(url)) continue;
      attemptedRef.current.add(url);
      void loadTitle(url);
    }
    // loadTitle only reads refs and stable setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [links]);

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

  const withoutTitle = (url: string) => {
    const next = { ...titles };
    delete next[url];
    return next;
  };

  const handleRemove = (link: string) => {
    onChange(links.filter((item) => item !== link));
    if (titles[link]) onTitlesChange(withoutTitle(link));
  };

  const handleSaveTitle = () => {
    if (!editing) return;
    const title = cleanLinkTitle(editing.value);
    onTitlesChange(title ? { ...titles, [editing.url]: title } : withoutTitle(editing.url));
    setEditing(null);
  };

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
          {links.map((link) => {
            const title = titles[link];
            const isLoading = pending.includes(link);
            const isEditingRow = editing?.url === link;

            return (
              <li key={link} className="flex items-center gap-2 py-1.5 pr-1.5 pl-3">
                <Link2 className="text-primary size-4 shrink-0" />

                {isEditingRow ? (
                  <Input
                    ref={editInputRef}
                    value={editing.value}
                    maxLength={MAX_LINK_TITLE_LENGTH}
                    onChange={(event) => setEditing({ url: link, value: event.target.value })}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault();
                        handleSaveTitle();
                      }
                      if (event.key === 'Escape') {
                        event.preventDefault();
                        event.stopPropagation();
                        setEditing(null);
                      }
                    }}
                    placeholder="Display text"
                    aria-label={`Display text for ${formatLinkLabel(link)}`}
                    className="h-8 flex-1"
                  />
                ) : (
                  <a
                    href={link}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={link}
                    className="group/link min-w-0 flex-1"
                  >
                    {title ? (
                      <>
                        <span className="block truncate text-sm font-medium group-hover/link:underline">{title}</span>
                        <span className="text-muted-foreground block truncate text-xs">{formatLinkLabel(link)}</span>
                      </>
                    ) : (
                      <span className="block truncate text-sm group-hover/link:underline">{formatLinkLabel(link)}</span>
                    )}
                    {isLoading && (
                      <span className="text-muted-foreground mt-0.5 flex items-center gap-1 text-xs">
                        <Loader2 className="size-3 animate-spin" />
                        Getting page title…
                      </span>
                    )}
                  </a>
                )}

                <div className="flex shrink-0 items-center">
                  {isEditingRow ? (
                    <RowAction label="Save display text" onClick={handleSaveTitle}>
                      <Check />
                    </RowAction>
                  ) : (
                    <>
                      <RowAction
                        label={title ? 'Edit display text' : 'Add display text'}
                        onClick={() => setEditing({ url: link, value: title ?? '' })}
                        disabled={disabled || isLoading}
                      >
                        <Pencil />
                      </RowAction>
                      {title ? (
                        <RowAction
                          label="Show the URL instead"
                          onClick={() => onTitlesChange(withoutTitle(link))}
                          disabled={disabled}
                        >
                          <RemoveFormatting />
                        </RowAction>
                      ) : (
                        requestedByEmail && (
                          <RowAction
                            label="Use the page title"
                            onClick={() => void loadTitle(link, { manual: true })}
                            disabled={disabled || isLoading}
                          >
                            <Sparkles />
                          </RowAction>
                        )
                      )}
                    </>
                  )}
                  <RowAction
                    label={`Remove ${title ?? formatLinkLabel(link)}`}
                    onClick={() => handleRemove(link)}
                    disabled={disabled}
                  >
                    <X />
                  </RowAction>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
