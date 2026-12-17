'use client';

import { Check, Loader2 } from 'lucide-react';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import type { BoardSlugStatus } from '@/hooks/useBoardSlugAvailability';

interface BoardLinkFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  status: BoardSlugStatus;
  /** The link the board has now. Shown as the current link instead of a check result. */
  currentSlug?: string;
  placeholder?: string;
  /** Shown while the input is empty. */
  idleHint?: string;
  disabled?: boolean;
}

/** Custom board link input with the host prefix and a live availability line. */
export function BoardLinkField({
  id,
  label,
  value,
  onChange,
  status,
  currentSlug,
  placeholder,
  idleHint = 'Leave empty for a random link.',
  disabled,
}: BoardLinkFieldProps) {
  const host = typeof window === 'undefined' ? '' : window.location.host;
  const normalizedValue = value.trim().toLowerCase().replace(/\s+/g, '-');
  const isCurrent = Boolean(currentSlug) && normalizedValue === currentSlug;
  const hasError = !isCurrent && (status.state === 'invalid' || status.state === 'taken' || status.state === 'error');

  const renderStatus = () => {
    if (isCurrent) return <span className="text-muted-foreground">This is the current link.</span>;
    if (status.state === 'idle') return <span className="text-muted-foreground">{idleHint}</span>;
    if (status.state === 'checking') {
      return (
        <span className="text-muted-foreground flex items-center gap-1">
          <Loader2 className="size-3 animate-spin" aria-hidden="true" />
          Checking...
        </span>
      );
    }
    if (status.state === 'available') {
      return (
        <span className="flex items-center gap-1 text-emerald-700">
          <Check className="size-3" aria-hidden="true" />
          Available
        </span>
      );
    }
    return null;
  };

  return (
    <Field data-invalid={hasError || undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <div className="flex min-w-0 items-center rounded-md border shadow-xs focus-within:ring-[3px] focus-within:ring-ring/50">
        <span className="text-muted-foreground truncate bg-muted/50 px-3 py-2 font-mono text-xs" aria-hidden="true">
          {host}/
        </span>
        <Input
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          disabled={disabled}
          autoComplete="off"
          spellCheck={false}
          aria-invalid={hasError}
          aria-describedby={`${id}-status`}
          className="border-0 font-mono shadow-none focus-visible:ring-0"
        />
      </div>
      <FieldDescription id={`${id}-status`} className="flex items-center gap-1" aria-live="polite">
        {renderStatus()}
      </FieldDescription>
      {hasError && (status.state === 'invalid' || status.state === 'taken' || status.state === 'error') && (
        <FieldError>{status.reason}</FieldError>
      )}
    </Field>
  );
}
