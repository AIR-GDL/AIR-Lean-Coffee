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

export function RichTextEditor({
  id,
  value,
  onChange,
  placeholder = 'Add details, notes or links (optional)',
  disabled = false,
  className,
  'aria-labelledby': ariaLabelledBy,
}: RichTextEditorProps) {
  const [mode, setMode] = useState<EditorMode>('rich');
  const [markdownDraft, setMarkdownDraft] = useState('');
  const editorRef = useRef<Editor | null>(null);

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
    onUpdate: ({ editor: current }) => {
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
