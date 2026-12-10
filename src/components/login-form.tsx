'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Lightbulb, Loader2, MessagesSquare, ThumbsUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import { AuroraBackground } from '@/components/AuroraBackground';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { User } from '@/types';
import { createOrGetUser } from '@/lib/api';
import { APP_VERSION } from '@/lib/version';
import { useGlobalLoader } from '@/context/LoaderContext';

interface LoginFormProps extends React.ComponentProps<'div'> {
  onRegister: (user: User) => void;
  boardSlug?: string;
  boardName?: string;
}

const LEAN_COFFEE_STEPS = [
  { icon: Lightbulb, label: 'Propose topics', description: 'Everyone adds what they want to talk about.' },
  { icon: ThumbsUp, label: 'Vote together', description: 'Three votes each set the order of the agenda.' },
  { icon: MessagesSquare, label: 'Discuss on time', description: 'Timeboxed rounds keep every topic focused.' },
] as const;

export function LoginForm({
  className,
  onRegister,
  boardSlug,
  boardName,
  ...props
}: LoginFormProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState({ name: '', email: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { showLoader, hideLoader } = useGlobalLoader();

  const validateForm = () => {
    const newErrors = { name: '', email: '' };
    let isValid = true;

    if (!name.trim()) {
      newErrors.name = 'Name is required';
      isValid = false;
    }

    if (!email.trim()) {
      newErrors.email = 'Email is required';
      isValid = false;
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      newErrors.email = 'Please enter a valid email';
      isValid = false;
    }

    setErrors(newErrors);
    return isValid;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) return;

    setIsSubmitting(true);
    showLoader('Registering user...');
    try {
      const user = await createOrGetUser({
        name: name.trim(),
        email: email.trim().toLowerCase(),
      });
      hideLoader();
      onRegister(user);
    } catch (error) {
      console.error('Registration error:', error);
      setErrors({ ...errors, email: 'Failed to register. Please try again.' });
      hideLoader();
    } finally {
      setIsSubmitting(false);
    }
  };

  const isJoiningBoard = Boolean(boardSlug);

  return (
    <div className={cn('flex w-full max-w-4xl flex-col gap-6', className)} {...props}>
      <AuroraBackground />
      <Card className="overflow-hidden p-0 shadow-xl shadow-primary/5">
        <CardContent className="grid p-0 md:grid-cols-2">
          <form onSubmit={handleSubmit} noValidate className="flex flex-col justify-center p-6 md:p-10">
            <FieldGroup>
              <div className="flex flex-col items-center gap-2 text-center">
                <Image
                  src="/lean_coffee_logo_long.svg"
                  alt="Lean Coffee"
                  width={200}
                  height={60}
                  priority
                  loading="eager"
                  className="mb-2 h-auto w-36 md:hidden"
                />
                <h1 className="text-2xl font-bold tracking-tight">
                  {boardName ? `Join ${boardName}` : 'Welcome to Lean Coffee'}
                </h1>
                <p className="text-muted-foreground text-balance">
                  {isJoiningBoard
                    ? 'Enter your name and email to join this board'
                    : 'Enter your name and email to get started'}
                </p>
              </div>
              <Field data-invalid={Boolean(errors.name) || undefined}>
                <FieldLabel htmlFor="name">Name</FieldLabel>
                <Input
                  id="name"
                  type="text"
                  autoComplete="name"
                  placeholder="Ada Lovelace"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  aria-invalid={Boolean(errors.name)}
                  required
                />
                {errors.name && <FieldError>{errors.name}</FieldError>}
              </Field>
              <Field data-invalid={Boolean(errors.email) || undefined}>
                <FieldLabel htmlFor="email">Email</FieldLabel>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="ada@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  aria-invalid={Boolean(errors.email)}
                  required
                />
                {errors.email && <FieldError>{errors.email}</FieldError>}
              </Field>
              <Field>
                <Button type="submit" className="w-full" disabled={isSubmitting}>
                  {isSubmitting && <Loader2 className="animate-spin" aria-hidden="true" />}
                  {isSubmitting ? 'Joining...' : isJoiningBoard ? 'Join board' : 'Get started'}
                </Button>
                <FieldDescription className="text-center">
                  No password needed. Your name is shown to the board.
                </FieldDescription>
              </Field>
            </FieldGroup>
          </form>
          <div className="bg-latte relative hidden overflow-hidden md:block">
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_0%,var(--color-latte-deep),transparent_70%)]"
            />
            <div className="relative flex h-full flex-col items-center justify-center gap-10 px-10 py-12">
              <div className="flex flex-col items-center gap-3 text-center">
                <Image
                  src="/lean_coffee_logo_small.svg"
                  alt=""
                  width={198}
                  height={115}
                  className="h-auto w-40 drop-shadow-sm"
                />
                <p className="text-espresso/70 text-sm text-balance">
                  Better conversations, one cup at a time.
                </p>
              </div>
              <div className="w-full max-w-xs">
                <p className="text-caramel mb-4 text-xs font-semibold tracking-[0.14em] uppercase">
                  How it works
                </p>
                <ol className="relative flex flex-col gap-5">
                  <span
                    aria-hidden="true"
                    className="bg-espresso/10 absolute top-4 bottom-4 left-4 w-px"
                  />
                  {LEAN_COFFEE_STEPS.map(({ icon: Icon, label, description }) => (
                    <li key={label} className="relative flex items-start gap-3">
                      <span className="bg-background text-caramel ring-espresso/10 flex size-8 shrink-0 items-center justify-center rounded-full shadow-xs ring-1">
                        <Icon className="size-4" aria-hidden="true" />
                      </span>
                      <div className="flex flex-col gap-0.5 pt-0.5">
                        <span className="text-espresso text-sm font-medium">{label}</span>
                        <span className="text-espresso/60 text-xs leading-snug">{description}</span>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
      <p className="text-muted-foreground text-center text-xs">
        Lean Coffee v{APP_VERSION} · by{' '}
        <a
          href="https://github.com/cardiadev"
          target="_blank"
          rel="noopener noreferrer"
          className="hover:text-primary underline underline-offset-4 transition-colors"
        >
          @cardiadev
        </a>
      </p>
    </div>
  );
}
