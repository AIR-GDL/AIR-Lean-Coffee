import { Fragment } from 'react';
import { cn } from '@/lib/utils';

const URL_PATTERN = /(https?:\/\/[^\s<>"']+|www\.[^\s<>"']+)/gi;
const TRAILING_PUNCTUATION = /[.,;:!?)\]]+$/;

interface LinkifiedTextProps {
  text: string;
  className?: string;
  linkClassName?: string;
}

/**
 * Renders plain text and turns URLs into links that open in a new tab.
 * Pointer and click events on links stop propagating so they do not start a
 * drag or open the parent card.
 */
export function LinkifiedText({ text, className, linkClassName }: LinkifiedTextProps) {
  const parts = text.split(URL_PATTERN);

  return (
    <span className={className}>
      {parts.map((part, index) => {
        const isUrl = index % 2 === 1;
        if (!isUrl) return <Fragment key={index}>{part}</Fragment>;

        const trailing = part.match(TRAILING_PUNCTUATION)?.[0] ?? '';
        const url = trailing ? part.slice(0, -trailing.length) : part;
        const href = url.startsWith('http') ? url : `https://${url}`;

        return (
          <Fragment key={index}>
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(event) => event.stopPropagation()}
              onPointerDown={(event) => event.stopPropagation()}
              className={cn(
                'text-primary break-all underline decoration-primary/30 underline-offset-2 hover:decoration-primary',
                linkClassName,
              )}
            >
              {url}
            </a>
            {trailing}
          </Fragment>
        );
      })}
    </span>
  );
}
