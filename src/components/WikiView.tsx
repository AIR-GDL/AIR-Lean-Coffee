'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  Clock,
  FileDown,
  FileText,
  FolderArchive,
  FolderPlus,
  Inbox,
  Library,
  Loader2,
  MoreHorizontal,
  Pencil,
  Search,
  Trash2,
  User as UserIcon,
  Vote,
} from 'lucide-react';
import type { WikiCollection, WikiCollectionColor, WikiPage, WikiResponse } from '@/types';
import {
  createWikiCollection,
  deleteWikiCollection,
  fetchWiki,
  updateWikiCollection,
  updateWikiPage,
} from '@/lib/api';
import { isEmptyRichText, toPlainText } from '@/lib/richText';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { downloadBlob } from '@/lib/wrappedCanvas';
import { EVENTS } from '@/lib/realtime';
import { useBoardChannel } from '@/hooks/useBoardChannel';
import { buildPageMarkdown, buildWikiZip, pageFileName, slugify } from '@/lib/wikiMarkdown';
import { DialogHeading, DialogSubject } from '@/components/DialogHeading';
import { RichTextContent } from '@/components/RichTextContent';
import { RichTextEditor } from '@/components/RichTextEditor';
import { SearchTrigger } from '@/components/SearchTrigger';
import { TopicLinkChips } from '@/components/TopicLinks';
import { toLinkTitleMap } from '@/lib/topicLinks';
import { ListSkeleton } from '@/components/ViewSkeletons';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { Textarea } from '@/components/ui/textarea';

interface WikiViewProps {
  boardSlug?: string;
  boardId?: string;
  userEmail: string;
}

/** Collection colors. Data values for the dots, so literal classes per key are intended. */
const COLOR_CLASSES: Record<WikiCollectionColor, string> = {
  blue: 'bg-blue-500',
  amber: 'bg-amber-500',
  emerald: 'bg-emerald-500',
  rose: 'bg-rose-500',
  violet: 'bg-violet-500',
  cyan: 'bg-cyan-500',
  slate: 'bg-slate-500',
};
const COLORS = Object.keys(COLOR_CLASSES) as WikiCollectionColor[];

type Filter = { kind: 'all' } | { kind: 'unsorted' } | { kind: 'collection'; id: string };

const formatDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

function formatMinutes(seconds: number) {
  if (seconds <= 0) return '—';
  const minutes = Math.max(1, Math.round(seconds / 60));
  return minutes >= 60 ? `${Math.floor(minutes / 60)} h ${minutes % 60} min` : `${minutes} min`;
}

function ColorDot({ color, className }: { color: WikiCollectionColor; className?: string }) {
  return <span aria-hidden="true" className={cn('size-2.5 shrink-0 rounded-full', COLOR_CLASSES[color], className)} />;
}

/* ------------------------------------------------------------------ */
/* Collection dialog                                                   */
/* ------------------------------------------------------------------ */

function CollectionDialog({
  open,
  onOpenChange,
  collection,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  collection: WikiCollection | null;
  onSubmit: (data: { name: string; description: string; color: WikiCollectionColor }) => Promise<void>;
}) {
  const [name, setName] = useState(collection?.name ?? '');
  const [description, setDescription] = useState(collection?.description ?? '');
  const [color, setColor] = useState<WikiCollectionColor>(collection?.color ?? 'blue');
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const isEditing = Boolean(collection);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim()) {
      setError('Give the collection a name.');
      return;
    }
    setIsSaving(true);
    try {
      await onSubmit({ name: name.trim(), description: description.trim(), color });
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the collection');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-5 sm:max-w-md">
        <DialogHeading
          icon={isEditing ? Pencil : FolderPlus}
          title={isEditing ? 'Edit collection' : 'New collection'}
          description="Collections group discussed topics into a knowledge base, like chapters of a wiki."
        />
        <form id="wiki-collection-form" onSubmit={handleSubmit}>
          <FieldGroup>
            <Field data-invalid={Boolean(error) || undefined}>
              <FieldLabel htmlFor="wiki-collection-name">Name</FieldLabel>
              <Input
                id="wiki-collection-name"
                value={name}
                maxLength={60}
                placeholder="For example: Architecture decisions"
                onChange={(event) => {
                  setName(event.target.value);
                  setError('');
                }}
              />
              {error && <p className="text-destructive text-sm">{error}</p>}
            </Field>
            <Field>
              <FieldLabel htmlFor="wiki-collection-description">Description (optional)</FieldLabel>
              <Textarea
                id="wiki-collection-description"
                value={description}
                maxLength={280}
                rows={2}
                onChange={(event) => setDescription(event.target.value)}
              />
            </Field>
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-sm font-medium">Color</legend>
              <div className="flex gap-2">
                {COLORS.map((option) => (
                  <button
                    key={option}
                    type="button"
                    aria-label={option}
                    aria-pressed={color === option}
                    onClick={() => setColor(option)}
                    className={cn(
                      'flex size-8 items-center justify-center rounded-full border transition-shadow',
                      color === option && 'ring-primary ring-2 ring-offset-2',
                    )}
                  >
                    <ColorDot color={option} className="size-4" />
                  </button>
                ))}
              </div>
            </fieldset>
          </FieldGroup>
        </form>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="wiki-collection-form" disabled={isSaving}>
            {isSaving && <Loader2 className="animate-spin" />}
            {isEditing ? 'Save changes' : 'Create collection'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/* Page detail                                                         */
/* ------------------------------------------------------------------ */

function PageDetail({
  page,
  collections,
  boardName,
  onBack,
  onChangeCollection,
  onSaveNotes,
}: {
  page: WikiPage;
  collections: WikiCollection[];
  boardName: string;
  onBack: () => void;
  onChangeCollection: (collectionId: string | null) => Promise<void>;
  onSaveNotes: (notes: string) => Promise<void>;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(page.notes);
  const [isSaving, setIsSaving] = useState(false);
  const collection = collections.find((item) => item._id === page.collectionId);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await onSaveNotes(draft);
      setIsEditing(false);
    } finally {
      setIsSaving(false);
    }
  };

  const handleExport = () => {
    const markdown = buildPageMarkdown(page, collection, boardName);
    downloadBlob(new Blob([markdown], { type: 'text/markdown;charset=utf-8' }), pageFileName(page));
    toast.success('Markdown downloaded', { description: pageFileName(page) });
  };

  return (
    <article className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="ghost" size="sm" onClick={onBack} className="-ml-2">
          <ArrowLeft />
          All pages
        </Button>
        <div className="flex items-center gap-2">
          <Select
            value={page.collectionId ?? 'unsorted'}
            onValueChange={(value) => void onChangeCollection(value === 'unsorted' ? null : value)}
          >
            <SelectTrigger size="sm" aria-label="Collection" className="min-w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="unsorted">
                <Inbox className="text-muted-foreground" />
                Unsorted
              </SelectItem>
              {collections.map((item) => (
                <SelectItem key={item._id} value={item._id}>
                  <ColorDot color={item.color} />
                  {item.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" onClick={handleExport}>
            <FileDown />
            Export .md
          </Button>
        </div>
      </div>

      <header className="flex flex-col gap-3">
        {collection && (
          <span className="text-muted-foreground flex items-center gap-2 text-xs font-medium tracking-wide uppercase">
            <ColorDot color={collection.color} />
            {collection.name}
          </span>
        )}
        <h2 className="text-3xl font-semibold tracking-tight text-balance">{page.title}</h2>
        <dl className="text-muted-foreground flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
          <div className="flex items-center gap-1.5">
            <UserIcon className="size-3.5" />
            <dt className="sr-only">Proposed by</dt>
            <dd>{page.author}</dd>
          </div>
          <div className="flex items-center gap-1.5">
            <Calendar className="size-3.5" />
            <dt className="sr-only">Discussed on</dt>
            <dd>{formatDate(page.discussedAt)}</dd>
          </div>
          <div className="flex items-center gap-1.5">
            <Clock className="size-3.5" />
            <dt className="sr-only">Discussion time</dt>
            <dd>{formatMinutes(page.totalTimeDiscussed)}</dd>
          </div>
          <div className="flex items-center gap-1.5">
            <Vote className="size-3.5" />
            <dt className="sr-only">Votes</dt>
            <dd>{page.votes} votes</dd>
          </div>
        </dl>
      </header>

      {!isEmptyRichText(page.description) && (
        <section className="flex flex-col gap-2">
          <h3 className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">Context</h3>
          <RichTextContent value={page.description} className="text-base" />
        </section>
      )}

      {page.links.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">Links</h3>
          <TopicLinkChips links={page.links} titles={toLinkTitleMap(page.linkTitles)} />
        </section>
      )}

      <section className="flex flex-col gap-3 rounded-xl border p-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="font-semibold">Notes and outcomes</h3>
            <p className="text-muted-foreground text-xs">
              {page.updatedAt
                ? `Last edited by ${page.updatedBy ?? 'someone'} on ${formatDate(page.updatedAt)}`
                : 'Capture what the group decided, learned or will do next.'}
            </p>
          </div>
          {!isEditing && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setDraft(page.notes);
                setIsEditing(true);
              }}
            >
              <Pencil />
              {isEmptyRichText(page.notes) ? 'Add notes' : 'Edit'}
            </Button>
          )}
        </div>

        {isEditing ? (
          <>
            <RichTextEditor
              id="wiki-notes"
              value={draft}
              onChange={setDraft}
              placeholder="Decisions, action items, takeaways, open questions…"
            />
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setIsEditing(false)} disabled={isSaving}>
                Cancel
              </Button>
              <Button onClick={handleSave} disabled={isSaving}>
                {isSaving && <Loader2 className="animate-spin" />}
                Save notes
              </Button>
            </div>
          </>
        ) : isEmptyRichText(page.notes) ? (
          <p className="text-muted-foreground rounded-lg border border-dashed px-4 py-6 text-center text-sm">
            No notes yet. Add the outcome so the next person does not have to ask.
          </p>
        ) : (
          <RichTextContent value={page.notes} className="text-base" />
        )}
      </section>
    </article>
  );
}

/* ------------------------------------------------------------------ */
/* View                                                                */
/* ------------------------------------------------------------------ */

export default function WikiView({ boardSlug, boardId, userEmail }: WikiViewProps) {
  const [data, setData] = useState<WikiResponse | null>(null);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<Filter>({ kind: 'all' });
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [collectionDialog, setCollectionDialog] = useState<{ collection: WikiCollection | null } | null>(null);
  const [collectionToDelete, setCollectionToDelete] = useState<WikiCollection | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [reloadKey, setReloadKey] = useState(0);
  const load = useCallback(() => setReloadKey((key) => key + 1), []);

  // Someone else edited the wiki: reload it.
  useBoardChannel(boardId, { [EVENTS.WIKI_UPDATED]: load });

  useEffect(() => {
    if (!boardSlug) return;
    let isCurrent = true;
    fetchWiki(boardSlug, userEmail)
      .then((result) => {
        if (!isCurrent) return;
        setData(result);
        setError('');
      })
      .catch((err: unknown) => {
        if (isCurrent) setError(err instanceof Error ? err.message : 'Could not load the wiki');
      });
    return () => {
      isCurrent = false;
    };
  }, [boardSlug, userEmail, reloadKey]);

  const pages = useMemo(() => data?.pages ?? [], [data]);
  const collections = useMemo(() => data?.collections ?? [], [data]);
  const countFor = (id: string | null) => pages.filter((page) => page.collectionId === id).length;

  const visiblePages = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return pages.filter((page) => {
      if (filter.kind === 'unsorted' && page.collectionId) return false;
      if (filter.kind === 'collection' && page.collectionId !== filter.id) return false;
      if (!needle) return true;
      return [page.title, page.author, toPlainText(page.description), toPlainText(page.notes)]
        .join(' ')
        .toLowerCase()
        .includes(needle);
    });
  }, [pages, filter, query]);

  const selectedPage = pages.find((page) => page._id === selectedId) ?? null;
  const activeCollection = filter.kind === 'collection' ? collections.find((item) => item._id === filter.id) : undefined;
  const filterTitle =
    filter.kind === 'all' ? 'All pages' : filter.kind === 'unsorted' ? 'Unsorted' : (activeCollection?.name ?? 'Collection');

  const patchPage = (id: string, changes: Partial<WikiPage>) =>
    setData((current) =>
      current ? { ...current, pages: current.pages.map((page) => (page._id === id ? { ...page, ...changes } : page)) } : current,
    );

  const handleChangeCollection = async (page: WikiPage, collectionId: string | null) => {
    if (!boardSlug) return;
    try {
      patchPage(page._id, await updateWikiPage(boardSlug, page._id, { collectionId }, userEmail));
      const name = collections.find((item) => item._id === collectionId)?.name ?? 'Unsorted';
      toast.success(`Moved to ${name}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not move the page');
    }
  };

  const handleSaveNotes = async (page: WikiPage, notes: string) => {
    if (!boardSlug) return;
    try {
      patchPage(page._id, await updateWikiPage(boardSlug, page._id, { notes }, userEmail));
      toast.success('Notes saved');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save the notes');
      throw err;
    }
  };

  const handleSubmitCollection = async (
    collection: WikiCollection | null,
    values: { name: string; description: string; color: WikiCollectionColor },
  ) => {
    if (!boardSlug) return;
    if (collection) {
      await updateWikiCollection(boardSlug, collection._id, values, userEmail);
      toast.success('Collection updated');
    } else {
      const created = await createWikiCollection(boardSlug, values, userEmail);
      setFilter({ kind: 'collection', id: String(created._id) });
      toast.success(`Created ${values.name}`);
    }
    load();
  };

  const handleDeleteCollection = async () => {
    if (!boardSlug || !collectionToDelete) return;
    setIsDeleting(true);
    try {
      await deleteWikiCollection(boardSlug, collectionToDelete._id, userEmail);
      toast.success(`Deleted ${collectionToDelete.name}`, { description: 'Its pages moved to Unsorted.' });
      if (filter.kind === 'collection' && filter.id === collectionToDelete._id) setFilter({ kind: 'all' });
      setCollectionToDelete(null);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not delete the collection');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleExportAll = () => {
    if (!data || pages.length === 0) return;
    const blob = buildWikiZip(pages, collections, data.boardName);
    const filename = `${slugify(data.boardName)}-wiki-${new Date().toISOString().slice(0, 10)}.zip`;
    downloadBlob(blob, filename);
    toast.success('Wiki exported', { description: `${pages.length} pages in ${filename}` });
  };

  const handleExportCollection = (collection: WikiCollection | null) => {
    if (!data) return;
    const subset = pages.filter((page) => page.collectionId === (collection?._id ?? null));
    if (subset.length === 0) {
      toast.error('This collection has no pages yet');
      return;
    }
    const name = collection?.name ?? 'Unsorted';
    downloadBlob(buildWikiZip(subset, collection ? [collection] : [], data.boardName), `${slugify(data.boardName)}-${slugify(name)}.zip`);
    toast.success(`Exported ${name}`, { description: `${subset.length} pages` });
  };

  const navButton = (isActive: boolean) =>
    cn(
      'flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-sm transition-colors',
      isActive ? 'bg-accent text-accent-foreground font-medium' : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground',
    );

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <header className="bg-background sticky top-0 flex h-16 flex-shrink-0 items-center gap-2 border-b px-4">
        <SidebarTrigger className="-ml-1" />
        <Separator orientation="vertical" className="mr-2 h-4" />
        <h1 className="text-lg font-semibold">Wiki</h1>
        <div className="ml-auto flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleExportAll} disabled={pages.length === 0}>
            <FolderArchive />
            <span className="hidden sm:inline">Export all (.zip)</span>
          </Button>
          <SearchTrigger />
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <nav aria-label="Wiki collections" className="hidden w-60 shrink-0 flex-col gap-1 overflow-y-auto border-r p-3 md:flex">
          <button type="button" className={navButton(filter.kind === 'all')} onClick={() => { setFilter({ kind: 'all' }); setSelectedId(null); }}>
            <Library className="size-4" />
            <span className="flex-1">All pages</span>
            <span className="text-xs tabular-nums">{pages.length}</span>
          </button>
          <button type="button" className={navButton(filter.kind === 'unsorted')} onClick={() => { setFilter({ kind: 'unsorted' }); setSelectedId(null); }}>
            <Inbox className="size-4" />
            <span className="flex-1">Unsorted</span>
            <span className="text-xs tabular-nums">{countFor(null)}</span>
          </button>

          <div className="mt-4 mb-1 flex items-center justify-between px-2.5">
            <span className="text-muted-foreground text-xs font-medium">Collections</span>
            <Button
              variant="ghost"
              size="icon"
              className="size-6"
              aria-label="New collection"
              onClick={() => setCollectionDialog({ collection: null })}
            >
              <FolderPlus className="size-3.5" />
            </Button>
          </div>
          {collections.length === 0 && (
            <button
              type="button"
              onClick={() => setCollectionDialog({ collection: null })}
              className="text-muted-foreground hover:text-foreground rounded-md border border-dashed px-3 py-3 text-left text-xs"
            >
              Group topics by theme, team or project. Create the first collection.
            </button>
          )}
          {collections.map((collection) => {
            const isActive = filter.kind === 'collection' && filter.id === collection._id;
            return (
              <div key={collection._id} className="group/collection relative">
                <button
                  type="button"
                  className={cn(navButton(isActive), 'pr-8')}
                  onClick={() => {
                    setFilter({ kind: 'collection', id: collection._id });
                    setSelectedId(null);
                  }}
                >
                  <ColorDot color={collection.color} />
                  <span className="flex-1 truncate">{collection.name}</span>
                  <span className="text-xs tabular-nums group-hover/collection:invisible">{countFor(collection._id)}</span>
                </button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Actions for ${collection.name}`}
                      className="absolute top-1/2 right-1 size-6 -translate-y-1/2 opacity-0 group-hover/collection:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100"
                    >
                      <MoreHorizontal className="size-3.5" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start">
                    <DropdownMenuItem onSelect={() => setCollectionDialog({ collection })}>
                      <Pencil />
                      Edit
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => handleExportCollection(collection)}>
                      <FolderArchive />
                      Export (.zip)
                    </DropdownMenuItem>
                    {data?.canManageCollections && (
                      <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem variant="destructive" onSelect={() => setCollectionToDelete(collection)}>
                          <Trash2 />
                          Delete
                        </DropdownMenuItem>
                      </>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            );
          })}
        </nav>

        <main className="min-h-0 flex-1 overflow-y-auto">
          <div className="p-4 sm:p-6">
            {error && (
              <p role="alert" className="text-destructive bg-destructive/10 mb-4 rounded-lg px-4 py-3 text-sm">
                {error}
              </p>
            )}
            {!data && !error && <ListSkeleton rows={6} />}

            {data && selectedPage && (
              <PageDetail
                key={selectedPage._id}
                page={selectedPage}
                collections={collections}
                boardName={data.boardName}
                onBack={() => setSelectedId(null)}
                onChangeCollection={(collectionId) => handleChangeCollection(selectedPage, collectionId)}
                onSaveNotes={(notes) => handleSaveNotes(selectedPage, notes)}
              />
            )}

            {data && !selectedPage && (
              <div className="mx-auto flex max-w-4xl flex-col gap-5">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                  <div>
                    <h2 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
                      {activeCollection && <ColorDot color={activeCollection.color} className="size-3" />}
                      {filterTitle}
                    </h2>
                    <p className="text-muted-foreground text-sm">
                      {activeCollection?.description ||
                        (filter.kind === 'unsorted'
                          ? 'Discussed topics that are not in a collection yet.'
                          : 'Every topic the group discussed, with its notes and outcomes.')}
                    </p>
                  </div>
                  <div className="relative sm:w-64">
                    <Search className="text-muted-foreground absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
                    <Input
                      type="search"
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                      placeholder="Search pages"
                      aria-label="Search pages"
                      className="pl-8"
                    />
                  </div>
                </div>

                {/* Collections as chips on small screens */}
                <div className="flex gap-1.5 overflow-x-auto md:hidden">
                  {[{ kind: 'all' as const, label: 'All' }, { kind: 'unsorted' as const, label: 'Unsorted' }].map((item) => (
                    <Button
                      key={item.kind}
                      size="sm"
                      variant={filter.kind === item.kind ? 'secondary' : 'ghost'}
                      onClick={() => setFilter({ kind: item.kind })}
                    >
                      {item.label}
                    </Button>
                  ))}
                  {collections.map((collection) => (
                    <Button
                      key={collection._id}
                      size="sm"
                      variant={filter.kind === 'collection' && filter.id === collection._id ? 'secondary' : 'ghost'}
                      onClick={() => setFilter({ kind: 'collection', id: collection._id })}
                    >
                      <ColorDot color={collection.color} />
                      {collection.name}
                    </Button>
                  ))}
                </div>

                {visiblePages.length === 0 ? (
                  <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed px-6 py-16 text-center">
                    <BookOpen className="text-muted-foreground size-10" />
                    <p className="font-medium">{query ? 'No pages match your search' : 'Nothing here yet'}</p>
                    <p className="text-muted-foreground max-w-sm text-sm">
                      {query
                        ? 'Try another word.'
                        : 'Pages appear when topics are discussed. Move pages here from any page with the collection picker.'}
                    </p>
                  </div>
                ) : (
                  <ul className="grid gap-3 sm:grid-cols-2">
                    {visiblePages.map((page) => {
                      const collection = collections.find((item) => item._id === page.collectionId);
                      const excerpt = toPlainText(isEmptyRichText(page.notes) ? page.description : page.notes);
                      return (
                        <li key={page._id}>
                          <button
                            type="button"
                            onClick={() => setSelectedId(page._id)}
                            className="bg-card hover:border-foreground/20 flex h-full w-full flex-col gap-2 rounded-xl border p-4 text-left transition-colors"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-muted-foreground flex min-w-0 items-center gap-1.5 text-xs">
                                {collection ? (
                                  <>
                                    <ColorDot color={collection.color} className="size-2" />
                                    <span className="truncate">{collection.name}</span>
                                  </>
                                ) : (
                                  <>
                                    <Inbox className="size-3" />
                                    Unsorted
                                  </>
                                )}
                              </span>
                              {!isEmptyRichText(page.notes) && (
                                <span className="bg-primary-blue-light text-primary inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium">
                                  <FileText className="size-3" />
                                  Notes
                                </span>
                              )}
                            </div>
                            <p className="line-clamp-2 font-medium">{page.title}</p>
                            {excerpt && <p className="text-muted-foreground line-clamp-2 text-sm">{excerpt}</p>}
                            <p className="text-muted-foreground mt-auto flex flex-wrap gap-x-3 pt-1 text-xs">
                              <span>{page.author}</span>
                              <span>{formatDate(page.discussedAt)}</span>
                              <span>{page.votes} votes</span>
                            </p>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
          </div>
        </main>
      </div>

      {collectionDialog && (
        <CollectionDialog
          open
          onOpenChange={(open) => !open && setCollectionDialog(null)}
          collection={collectionDialog.collection}
          onSubmit={(values) => handleSubmitCollection(collectionDialog.collection, values)}
        />
      )}

      <AlertDialog open={Boolean(collectionToDelete)} onOpenChange={(open) => !open && setCollectionToDelete(null)}>
        <AlertDialogContent>
          <DialogHeading
            isAlert
            tone="destructive"
            icon={Trash2}
            title="Delete collection?"
            description="Its pages are kept and move to Unsorted. Only the collection is removed."
          >
            {collectionToDelete && <DialogSubject icon={FolderArchive} label="Collection" value={collectionToDelete.name} />}
          </DialogHeading>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <Button variant="destructive" onClick={handleDeleteCollection} disabled={isDeleting}>
              {isDeleting ? <Loader2 className="animate-spin" /> : <Trash2 />}
              Delete collection
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
