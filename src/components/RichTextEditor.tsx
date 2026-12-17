'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import { Markdown } from '@tiptap/markdown';
import {
  Bold,
  FileCode2,
  Italic,
  Link2,
  Link2Off,
  List,
  ListOrdered,
  Strikethrough,
  Type,
  Underline,
  type LucideIcon,
} from 'lucide-react';
import { Toggle } from '@/components/ui/toggle';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Textarea } from '@/components/ui/textarea';
import { Separator } from '@/components/ui/separator';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Kbd } from '@/components/ui/kbd';
import { isEmptyRichText, isRichText } from '@/lib/richText';
import { cn } from '@/lib/utils';

interface RichTextEditorProps {
  id?: string;
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  'aria-labelledby'?: string;
  /**
   * Called with bare links (link text equal to its URL) found in the content.
   * Returns the links the caller took; those are removed from the text.
   */
  onExtractLinks?: (links: string[]) => string[];
}

type EditorMode = 'rich' | 'markdown';

const MARKDOWN_PATTERN =
  /(^|\n)\s{0,3}(#{1,6}\s|[-*+]\s|\d+\.\s|>\s|```)|\*\*[^*\n]+\*\*|__[^_\n]+__|\[[^\]\n]+\]\([^)\s]+\)|`[^`\n]+`|~~[^~\n]+~~/;

/** True when pasted plain text looks like Markdown. */
function looksLikeMarkdown(text: string) {
  return MARKDOWN_PATTERN.test(text);
}

/** Converts legacy plain text into paragraphs the editor can load. */
function toEditorContent(value: string) {
  if (!value || isRichText(value)) return value;
  const escape = (text: string) =>
    text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return value
    .split(/\n{2,}/)
    .map((block) => `<p>${escape(block).replace(/\n/g, '<br>')}</p>`)
    .join('');
}

function ToolbarToggle({
  icon: Icon,
  label,
  shortcut,
  isActive,
  onToggle,
  disabled,
}: {
  icon: LucideIcon;
  label: string;
  shortcut?: string;
  isActive: boolean;
  onToggle: () => void;
  disabled?: boolean;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Toggle
          size="sm"
          pressed={isActive}
          onPressedChange={onToggle}
          disabled={disabled}
          aria-label={label}
          className="data-[state=on]:bg-primary-blue-light data-[state=on]:text-primary size-8"
        >
          <Icon />
        </Toggle>
      </TooltipTrigger>
      <TooltipContent className="flex items-center gap-2">
        {label}
        {shortcut && <Kbd>{shortcut}</Kbd>}
      </TooltipContent>
    </Tooltip>
  );
}

function LinkControl({ editor, disabled }: { editor: Editor; disabled?: boolean }) {
  const [isOpen, setIsOpen] = useState(false);
  const [url, setUrl] = useState('');
  const isActive = editor.isActive('link');

  const handleOpenChange = (open: boolean) => {
    if (open) setUrl(editor.getAttributes('link').href ?? '');
    setIsOpen(open);
  };

  const handleApply = () => {
    const trimmed = url.trim();
    if (!trimmed) {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      setIsOpen(false);
      return;
    }
    const href = /^(https?:|mailto:)/i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const chain = editor.chain().focus().extendMarkRange('link');
    if (editor.state.selection.empty && !isActive) {
      chain.insertContent({ type: 'text', text: href, marks: [{ type: 'link', attrs: { href } }] }).run();
    } else {
      chain.setLink({ href }).run();
    }
    setIsOpen(false);
  };

  return (
    <>
      <Popover open={isOpen} onOpenChange={handleOpenChange}>
        <Tooltip>
          <TooltipTrigger asChild>
            <PopoverTrigger asChild>
              <Toggle
                size="sm"
                pressed={isActive}
                disabled={disabled}
                aria-label="Link"
                className="data-[state=on]:bg-primary-blue-light data-[state=on]:text-primary size-8"
              >
                <Link2 />
              </Toggle>
            </PopoverTrigger>
          </TooltipTrigger>
          <TooltipContent>Link</TooltipContent>
        </Tooltip>
        <PopoverContent align="start" className="w-80 p-3">
          <form
            className="flex items-center gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              handleApply();
            }}
          >
            <Input
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="https://example.com"
              aria-label="Link URL"
              className="h-8"
            />
            <Button type="submit" size="sm">
              Apply
            </Button>
          </form>
        </PopoverContent>
      </Popover>
      {isActive && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-8"
              aria-label="Remove link"
              disabled={disabled}
              onClick={() => editor.chain().focus().extendMarkRange('link').unsetLink().run()}
            >
              <Link2Off />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Remove link</TooltipContent>
        </Tooltip>
      )}
    </>
  );
}

function Toolbar({
  editor,
  disabled,
  mode,
  onModeChange,
}: {
  editor: Editor;
  disabled?: boolean;
  mode: EditorMode;
  onModeChange: (mode: EditorMode) => void;
}) {
  const isFormattingDisabled = disabled || mode === 'markdown';
  const state = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      isBold: current.isActive('bold'),
      isItalic: current.isActive('italic'),
      isUnderline: current.isActive('underline'),
      isStrike: current.isActive('strike'),
      isBulletList: current.isActive('bulletList'),
      isOrderedList: current.isActive('orderedList'),
    }),
  });

  const group = (children: ReactNode) => <div className="flex items-center gap-0.5">{children}</div>;

  return (
    <div role="toolbar" aria-label="Formatting" className="flex flex-wrap items-center gap-1 border-b px-1.5 py-1">
      {group(
        <>
          <ToolbarToggle icon={Bold} label="Bold" shortcut="⌘B" isActive={state.isBold} disabled={isFormattingDisabled} onToggle={() => editor.chain().focus().toggleBold().run()} />
          <ToolbarToggle icon={Italic} label="Italic" shortcut="⌘I" isActive={state.isItalic} disabled={isFormattingDisabled} onToggle={() => editor.chain().focus().toggleItalic().run()} />
          <ToolbarToggle icon={Underline} label="Underline" shortcut="⌘U" isActive={state.isUnderline} disabled={isFormattingDisabled} onToggle={() => editor.chain().focus().toggleUnderline().run()} />
          <ToolbarToggle icon={Strikethrough} label="Strikethrough" isActive={state.isStrike} disabled={isFormattingDisabled} onToggle={() => editor.chain().focus().toggleStrike().run()} />
        </>,
      )}
      <Separator orientation="vertical" className="mx-1 h-5!" />
      {group(
        <>
          <ToolbarToggle icon={List} label="Bulleted list" isActive={state.isBulletList} disabled={isFormattingDisabled} onToggle={() => editor.chain().focus().toggleBulletList().run()} />
          <ToolbarToggle icon={ListOrdered} label="Numbered list" isActive={state.isOrderedList} disabled={isFormattingDisabled} onToggle={() => editor.chain().focus().toggleOrderedList().run()} />
        </>,
      )}
      <Separator orientation="vertical" className="mx-1 h-5!" />
      {group(<LinkControl editor={editor} disabled={isFormattingDisabled} />)}
      <ToggleGroup
        type="single"
        size="sm"
        value={mode}
        onValueChange={(value) => value && onModeChange(value as EditorMode)}
        disabled={disabled}
        aria-label="Editor mode"
        className="bg-muted ml-auto rounded-md p-0.5"
      >
        <ToggleGroupItem
          value="rich"
          aria-label="Rich text"
          className="data-[state=on]:bg-background h-7 gap-1.5 px-2 text-xs data-[state=on]:shadow-xs"
        >
          <Type className="size-3.5" />
          Text
        </ToggleGroupItem>
        <ToggleGroupItem
          value="markdown"
          aria-label="Markdown"
          className="data-[state=on]:bg-background h-7 gap-1.5 px-2 text-xs data-[state=on]:shadow-xs"
        >
          <FileCode2 className="size-3.5" />
          Markdown
        </ToggleGroupItem>
      </ToggleGroup>
    </div>
  );
}

const PLAIN_URL_PATTERN = /(?:^|(?<=\s))((?:https?:\/\/|www\.)[^\s<>"']+)/gi;

function linkIdentity(value: string) {
  return value
    .trim()
    .replace(/^[a-z][a-z\d+.-]*:\/\//i, '')
    .replace(/^www\./i, '')
    .replace(/\/+$/, '')
    .toLowerCase();
}

/**
 * Removes links whose visible text is the URL itself and hands them to
 * `extract`. Links with their own text, such as "[docs](https://...)", stay
 * in the description. Returns true when the content changed.
 */
function moveBareLinks(
  editor: Editor,
  extract?: (links: string[]) => string[],
  { includeUnfinished = false }: { includeUnfinished?: boolean } = {},
) {
  if (!extract) return false;
  const found: { from: number; to: number; href: string }[] = [];
  editor.state.doc.descendants((node, pos) => {
    if (!node.isText || !node.text) return;
    const link = node.marks.find((mark) => mark.type.name === 'link');
    if (link) {
      const href = typeof link.attrs.href === 'string' ? link.attrs.href : '';
      if (!href || href.startsWith('mailto:')) return;
      if (linkIdentity(node.text) !== linkIdentity(href)) return;
      found.push({ from: pos, to: pos + node.nodeSize, href });
      return;
    }
    // Plain-text URLs count once they are finished: followed by a space, or
    // anywhere when the editor loses focus.
    for (const match of node.text.matchAll(PLAIN_URL_PATTERN)) {
      const url = match[1].replace(/[.,;:!?)\]]+$/, '');
      const end = (match.index ?? 0) + match[1].length;
      const isFinished = end < node.text.length || includeUnfinished;
      if (!isFinished) continue;
      const start = pos + (match.index ?? 0);
      found.push({ from: start, to: start + url.length, href: url });
    }
  });
  if (found.length === 0) return false;

  const accepted = new Set(extract(found.map((item) => item.href)));
  const ranges = found.filter((item) => accepted.has(item.href));
  if (ranges.length === 0) return false;

  const { tr, doc } = editor.state;
  for (const range of [...ranges].reverse()) {
    // Drop one neighbouring space so "read  and" does not keep a double gap.
    const before = range.from > 0 ? doc.textBetween(range.from - 1, range.from) : '';
    const after = range.to < doc.content.size ? doc.textBetween(range.to, range.to + 1) : '';
    const to = before === ' ' && after === ' ' ? range.to + 1 : range.to;
    tr.delete(range.from, to);
  }
  editor.view.dispatch(tr);
  return true;
}

export function RichTextEditor({
  id,
  value,
  onChange,
  placeholder = 'Add details, notes or links (optional)',
  disabled = false,
  className,
  'aria-labelledby': ariaLabelledBy,
  onExtractLinks,
}: RichTextEditorProps) {
  const [mode, setMode] = useState<EditorMode>('rich');
  const [markdownDraft, setMarkdownDraft] = useState('');
  const editorRef = useRef<Editor | null>(null);
  const modeRef = useRef<EditorMode>('rich');
  const extractLinksRef = useRef(onExtractLinks);

  useEffect(() => {
    modeRef.current = mode;
    extractLinksRef.current = onExtractLinks;
  });

  const editor = useEditor({
    immediatelyRender: false,
    editable: !disabled,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        link: {
          openOnClick: false,
          autolink: true,
          defaultProtocol: 'https',
          protocols: ['http', 'https', 'mailto'],
          HTMLAttributes: { target: '_blank', rel: 'noopener noreferrer nofollow' },
        },
      }),
      Placeholder.configure({ placeholder }),
      Markdown,
    ],
    content: toEditorContent(value),
    editorProps: {
      attributes: {
        ...(id ? { id } : {}),
        ...(ariaLabelledBy ? { 'aria-labelledby': ariaLabelledBy } : {}),
        role: 'textbox',
        'aria-multiline': 'true',
        class: 'rich-text min-h-28 max-h-72 overflow-y-auto px-3 py-2 text-sm outline-none',
      },
      // Turn pasted Markdown (plain text only) into formatting.
      handlePaste: (_view, event) => {
        const current = editorRef.current;
        const clipboard = event.clipboardData;
        if (!current || !clipboard || clipboard.types.includes('text/html')) return false;
        const text = clipboard.getData('text/plain');
        if (!text || !looksLikeMarkdown(text)) return false;
        event.preventDefault();
        current.chain().focus().insertContent(text, { contentType: 'markdown' }).run();
        return true;
      },
    },
    onBlur: ({ editor: current }) => {
      if (modeRef.current === 'rich') {
        moveBareLinks(current, extractLinksRef.current, { includeUnfinished: true });
      }
    },
    onUpdate: ({ editor: current }) => {
      // Moving links out dispatches another update, which reports the change.
      if (modeRef.current === 'rich' && moveBareLinks(current, extractLinksRef.current)) return;
      const html = current.getHTML();
      onChange(isEmptyRichText(html) ? '' : html);
    },
  });

  useEffect(() => {
    editorRef.current = editor;
  }, [editor]);

  const handleModeChange = (nextMode: EditorMode) => {
    if (!editor || nextMode === mode) return;
    if (nextMode === 'markdown') setMarkdownDraft(editor.getMarkdown());
    setMode(nextMode);
    // Links typed in Markdown stay put while editing and move on the way back.
    if (nextMode === 'rich') moveBareLinks(editor, onExtractLinks);
  };

  const handleMarkdownChange = (markdown: string) => {
    setMarkdownDraft(markdown);
    editor?.commands.setContent(markdown, { contentType: 'markdown', emitUpdate: true });
  };

  // Reset the content when the parent clears or replaces the value.
  useEffect(() => {
    if (!editor) return;
    const current = editor.getHTML();
    const isSame = current === value || (isEmptyRichText(current) && !value);
    if (!isSame) editor.commands.setContent(toEditorContent(value), { emitUpdate: false });
  }, [editor, value]);

  useEffect(() => {
    editor?.setEditable(!disabled);
  }, [editor, disabled]);

  return (
    <div
      className={cn(
        'border-input focus-within:border-ring focus-within:ring-ring/50 rounded-md border bg-transparent shadow-xs transition-[color,box-shadow] focus-within:ring-[3px]',
        disabled && 'opacity-60',
        className,
      )}
    >
      {editor ? (
        <Toolbar editor={editor} disabled={disabled} mode={mode} onModeChange={handleModeChange} />
      ) : (
        <div className="h-[41px] border-b" aria-hidden="true" />
      )}
      <EditorContent editor={editor} className={cn(mode === 'markdown' && 'hidden')} />
      {mode === 'markdown' && (
        <Textarea
          value={markdownDraft}
          onChange={(event) => handleMarkdownChange(event.target.value)}
          aria-label="Description in Markdown"
          placeholder={'**Bold**, _italic_, - lists, [links](https://example.com)'}
          disabled={disabled}
          spellCheck={false}
          className="min-h-28 max-h-72 resize-y rounded-none border-0 font-mono text-xs leading-relaxed shadow-none focus-visible:ring-0"
        />
      )}
    </div>
  );
}
