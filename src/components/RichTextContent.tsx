import { LinkifiedText } from '@/components/LinkifiedText';
import { isRichText, sanitizeTopicHtml } from '@/lib/richText';
import { cn } from '@/lib/utils';

interface RichTextContentProps {
  value: string | undefined | null;
  className?: string;
}

/** Read-only view of a topic description. Links open in a new tab. */
export function RichTextContent({ value, className }: RichTextContentProps) {
  if (!value) return null;

  if (!isRichText(value)) {
    return (
      <div className={cn('rich-text text-sm break-words whitespace-pre-wrap', className)}>
        <LinkifiedText text={value} />
      </div>
    );
  }

  return (
    <div
      className={cn('rich-text text-sm break-words', className)}
      // Sanitized with an allowlist in sanitizeTopicHtml.
      dangerouslySetInnerHTML={{ __html: sanitizeTopicHtml(value) }}
    />
  );
}
