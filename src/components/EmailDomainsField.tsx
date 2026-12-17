'use client';

import { useState } from 'react';
import { X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field';

const DOMAIN_PATTERN = /^[a-z0-9.-]+\.[a-z]{2,}$/;

interface EmailDomainsFieldProps {
  id: string;
  label: string;
  description: string;
  value: string[];
  error?: string;
  onChange: (domains: string[]) => void;
}

/** Chip input for a list of email domains. Enter, comma or blur adds the typed domain. */
export function EmailDomainsField({ id, label, description, value, error, onChange }: EmailDomainsFieldProps) {
  const [inputValue, setInputValue] = useState('');
  const [inputError, setInputError] = useState('');

  const addDomains = (raw: string) => {
    const candidates = raw
      .split(/[\s,;]+/)
      .map((part) => part.trim().toLowerCase().replace(/^@+/, ''))
      .filter((part) => part.length > 0);
    const invalid = candidates.find((part) => !DOMAIN_PATTERN.test(part));

    if (invalid) {
      setInputError(`"${invalid}" is not a valid domain, for example improving.com.`);
      return;
    }

    const next = [...value];
    for (const candidate of candidates) {
      if (!next.includes(candidate)) next.push(candidate);
    }
    setInputError('');
    setInputValue('');
    if (next.length !== value.length) onChange(next);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if ((event.key === 'Enter' || event.key === ',') && inputValue.trim()) {
      event.preventDefault();
      addDomains(inputValue);
      return;
    }
    if (event.key === 'Backspace' && inputValue === '' && value.length > 0) {
      onChange(value.slice(0, -1));
    }
  };

  const handleBlur = () => {
    if (inputValue.trim()) addDomains(inputValue);
  };

  const handleRemove = (domain: string) => {
    onChange(value.filter((item) => item !== domain));
  };

  const shownError = error ?? (inputError || undefined);

  return (
    <Field data-invalid={Boolean(shownError) || undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <div className="border-input focus-within:ring-ring/50 flex min-h-9 flex-wrap items-center gap-2 rounded-md border bg-transparent px-2 py-1.5 shadow-xs focus-within:ring-[3px]">
        {value.map((domain) => (
          <Badge key={domain} variant="secondary" className="gap-1 pr-1">
            {domain}
            <button
              type="button"
              onClick={() => handleRemove(domain)}
              aria-label={`Remove ${domain}`}
              className="hover:bg-muted rounded-sm p-0.5"
            >
              <X className="size-3" />
            </button>
          </Badge>
        ))}
        <input
          id={id}
          value={inputValue}
          placeholder={value.length === 0 ? 'example.com' : ''}
          onChange={(event) => {
            setInputValue(event.target.value);
            setInputError('');
          }}
          onKeyDown={handleKeyDown}
          onBlur={handleBlur}
          aria-invalid={Boolean(shownError)}
          className="placeholder:text-muted-foreground min-w-32 flex-1 bg-transparent py-1 text-sm outline-none"
        />
      </div>
      <FieldDescription>{description}</FieldDescription>
      {shownError && <FieldError>{shownError}</FieldError>}
    </Field>
  );
}
