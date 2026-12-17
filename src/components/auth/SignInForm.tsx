'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { AuthShell } from '@/components/auth/AuthShell';
import { PasswordInput } from '@/components/auth/PasswordInput';
import { Button } from '@/components/ui/button';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { authClient, signIn } from '@/lib/auth-client';
import { toast } from '@/lib/toast';
import { mutate } from 'swr';
import { CURRENT_USER_KEY } from '@/hooks/useCurrentUser';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VERIFICATION_CALLBACK_URL = '/verify-email?status=done';

interface SignInFormProps {
  /** Optional extra step after sign-in. The session itself is picked up through `/api/me`. */
  onSignedIn?: () => void;
  boardName?: string;
}

interface SignInErrors {
  email?: string;
  password?: string;
}

export function SignInForm({ onSignedIn, boardName }: SignInFormProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<SignInErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isNotVerified, setIsNotVerified] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);

  const validateForm = (): SignInErrors => {
    const nextErrors: SignInErrors = {};

    if (!email.trim()) {
      nextErrors.email = 'Email is required';
    } else if (!EMAIL_PATTERN.test(email.trim())) {
      nextErrors.email = 'Please enter a valid email';
    }

    if (!password) {
      nextErrors.password = 'Password is required';
    }

    return nextErrors;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    const nextErrors = validateForm();
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setIsSubmitting(true);
    setFormError(null);
    setIsNotVerified(false);

    try {
      const { error } = await signIn.email({
        email: email.trim().toLowerCase(),
        password,
      });

      if (error) {
        if (error.code === 'EMAIL_NOT_VERIFIED') {
          setIsNotVerified(true);
          return;
        }
        setFormError('Invalid email or password.');
        return;
      }

      await mutate(CURRENT_USER_KEY);
      onSignedIn?.();
    } catch (error) {
      console.error('Sign-in error:', error);
      setFormError('Something went wrong. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    const normalizedEmail = email.trim().toLowerCase();

    if (!EMAIL_PATTERN.test(normalizedEmail)) {
      setErrors({ email: 'Enter your email above first' });
      return;
    }

    setIsResending(true);
    try {
      const { error } = await authClient.sendVerificationEmail({
        email: normalizedEmail,
        callbackURL: VERIFICATION_CALLBACK_URL,
      });

      if (error) {
        toast.error(error.message || 'Could not send the email. Please try again later.');
        return;
      }

      toast.success('Confirmation email sent. Check your inbox.');
    } catch (error) {
      console.error('Resend verification error:', error);
      toast.error('Could not send the email. Please try again later.');
    } finally {
      setIsResending(false);
    }
  };

  const isJoiningBoard = Boolean(boardName);

  return (
    <AuthShell
      title={isJoiningBoard ? `Sign in to join ${boardName}` : 'Sign in to Lean Coffee'}
      description="Sign in with your email and password to continue."
    >
      <form onSubmit={handleSubmit} noValidate>
        <FieldGroup>
          <Field data-invalid={Boolean(errors.email) || undefined}>
            <FieldLabel htmlFor="email">Email</FieldLabel>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="ada@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              aria-invalid={Boolean(errors.email)}
              required
            />
            {errors.email && <FieldError>{errors.email}</FieldError>}
          </Field>
          <Field data-invalid={Boolean(errors.password) || undefined}>
            <div className="flex items-center justify-between">
              <FieldLabel htmlFor="password">Password</FieldLabel>
              <Link
                href="/forgot-password"
                className="text-muted-foreground hover:text-primary text-xs underline underline-offset-4 transition-colors"
              >
                Forgot password?
              </Link>
            </div>
            <PasswordInput
              id="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              aria-invalid={Boolean(errors.password)}
              required
            />
            {errors.password && <FieldError>{errors.password}</FieldError>}
          </Field>
          {formError && (
            <p role="alert" className="text-destructive text-center text-sm">
              {formError}
            </p>
          )}
          {isNotVerified && (
            <div role="alert" className="bg-muted flex flex-col gap-3 rounded-lg p-4 text-center text-sm">
              <p className="font-medium">Confirm your email first</p>
              <p className="text-muted-foreground">
                We sent a confirmation link when you signed up. Open it to activate your account.
              </p>
              <Button
                type="button"
                variant="outline"
                onClick={handleResendVerification}
                disabled={isResending}
              >
                {isResending && <Loader2 className="animate-spin" aria-hidden="true" />}
                Resend email
              </Button>
            </div>
          )}
          <Field>
            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="animate-spin" aria-hidden="true" />}
              {isSubmitting ? 'Signing in...' : 'Sign in'}
            </Button>
            <FieldDescription className="text-center">
              New here?{' '}
              <Link href="/sign-up" className="text-primary underline underline-offset-4">
                Create an account
              </Link>
            </FieldDescription>
          </Field>
        </FieldGroup>
      </form>
    </AuthShell>
  );
}
