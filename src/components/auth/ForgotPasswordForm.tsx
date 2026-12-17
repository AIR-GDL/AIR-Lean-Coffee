'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { AuthShell } from '@/components/auth/AuthShell';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { authClient } from '@/lib/auth-client';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NOTICE_MESSAGE = 'If an account exists for that email, we sent a link to reset your password.';

export function ForgotPasswordForm() {
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSent, setIsSent] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail) {
      setEmailError('Email is required');
      return;
    }

    if (!EMAIL_PATTERN.test(normalizedEmail)) {
      setEmailError('Please enter a valid email');
      return;
    }

    setEmailError(null);
    setIsSubmitting(true);

    try {
      // The same notice is shown whether or not the account exists, so the form never reveals registrations.
      const { error } = await authClient.requestPasswordReset({
        email: normalizedEmail,
        redirectTo: '/reset-password',
      });

      if (error) {
        console.error('Password reset request error:', error);
      }
    } catch (error) {
      console.error('Password reset request error:', error);
    } finally {
      setIsSubmitting(false);
      setIsSent(true);
    }
  };

  if (isSent) {
    return (
      <AuthShell title="Check your email" description={NOTICE_MESSAGE}>
        <p className="text-muted-foreground text-center text-sm">
          <Link href="/sign-in" className="text-primary underline underline-offset-4">
            Back to sign in
          </Link>
        </p>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Forgot your password?" description="Enter your email and we will send you a reset link.">
      <form onSubmit={handleSubmit} noValidate>
        <FieldGroup>
          <Field data-invalid={Boolean(emailError) || undefined}>
            <FieldLabel htmlFor="email">Email</FieldLabel>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="ada@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              aria-invalid={Boolean(emailError)}
              required
            />
            {emailError && <FieldError>{emailError}</FieldError>}
          </Field>
          <Field>
            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="animate-spin" aria-hidden="true" />}
              {isSubmitting ? 'Sending...' : 'Send reset link'}
            </Button>
            <p className="text-muted-foreground text-center text-sm">
              Remembered it?{' '}
              <Link href="/sign-in" className="text-primary underline underline-offset-4">
                Sign in
              </Link>
            </p>
          </Field>
        </FieldGroup>
      </form>
    </AuthShell>
  );
}
