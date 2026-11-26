'use client';

import { useState } from 'react';
import Image from 'next/image';
import { cn } from '@/lib/utils';
import { AuroraBackground } from '@/components/AuroraBackground';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { User } from '@/types';
import { createOrGetUser } from '@/lib/api';
import { APP_VERSION } from '@/lib/version';
import { useGlobalLoader } from '@/context/LoaderContext';

interface LoginFormProps extends React.ComponentProps<"div"> {
  onRegister: (user: User) => void;
  boardSlug?: string;
  boardName?: string;
}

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

    if (validateForm()) {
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
    }
  };

  return (
    <div className={cn("flex w-full max-w-4xl flex-col gap-6", className)} {...props}>
      <AuroraBackground />
      <div className="flex justify-center md:hidden">
        <Image
          src="/lean_coffee_logo_small.svg"
          alt="Lean Coffee"
          width={198}
          height={115}
          priority
          className="h-auto w-40"
        />
      </div>
      <Card className="overflow-hidden p-0">
        <CardContent className="grid p-0 md:grid-cols-2">
          <form onSubmit={handleSubmit} noValidate className="p-6 md:p-8">
            <FieldGroup>
              <div className="flex flex-col gap-6">
                <div className="flex flex-col gap-2 text-center">
                  <h1 className="text-2xl font-bold">
                    {boardName ? `Join ${boardName}` : 'Welcome to Lean Coffee'}
                  </h1>
                  <p className="text-muted-foreground text-balance text-sm">
                    {boardSlug
                      ? 'Enter your name and email to join this board'
                      : 'Enter your name and email to get started'}
                  </p>
                </div>
                <Field>
                  <FieldLabel htmlFor="name">Name</FieldLabel>
                  <Input
                    id="name"
                    type="text"
                    placeholder="Enter your name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    aria-invalid={Boolean(errors.name)}
                    required
                  />
                  {errors.name && (
                    <p className="text-destructive mt-1 text-sm">{errors.name}</p>
                  )}
                </Field>
                <Field>
                  <FieldLabel htmlFor="email">Email</FieldLabel>
                  <Input
                    id="email"
                    type="email"
                    placeholder="email@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    aria-invalid={Boolean(errors.email)}
                    required
                  />
                  {errors.email && (
                    <p className="text-destructive mt-1 text-sm">{errors.email}</p>
                  )}
                </Field>
                <Field>
                  <Button
                    type="submit"
                    className="w-full"
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? 'Joining...' : 'Get Started'}
                  </Button>
                </Field>
              </div>
            </FieldGroup>
          </form>
          <div className="bg-primary text-primary-foreground relative hidden flex-col items-center justify-center gap-6 p-8 text-center md:flex">
            <div className="bg-card rounded-xl p-4 shadow-md">
              <Image
                src="/lean_coffee_logo_small.svg"
                alt=""
                width={198}
                height={115}
                className="h-auto w-44"
              />
            </div>
            <p className="max-w-xs text-balance text-lg font-semibold">
              Run better Lean Coffee sessions
            </p>
          </div>
        </CardContent>
      </Card>
      <div className="text-center">
        <p className="text-muted-foreground text-xs">
          Lean Coffee v{APP_VERSION}
        </p>
        <p className="text-muted-foreground text-xs">
          by{' '}
          <a
            href="https://github.com/cardiadev"
            target="_blank"
            rel="noopener noreferrer"
            className="text-muted-foreground hover:text-primary transition-colors"
          >
            @cardiadev
          </a>
        </p>
      </div>
    </div>
  )
}
