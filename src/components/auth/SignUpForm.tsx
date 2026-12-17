'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { AuthShell } from '@/components/auth/AuthShell';
import { Button } from '@/components/ui/button';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { authClient, signUp } from '@/lib/auth-client';
import { toast } from '@/lib/toast';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;
const VERIFICATION_CALLBACK_URL = '/verify-email?status=done';
const ALREADY_EXISTS_CODES = ['USER_ALREADY_EXISTS', 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL'];

interface SignUpErrors {
  name?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
}

export function SignUpForm() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [errors, setErrors] = useState<SignUpErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);
  const [isExistingAccount, setIsExistingAccount] = useState(false);

  const validateForm = (): SignUpErrors => {
    const nextErrors: SignUpErrors = {};

    if (!name.trim()) {
      nextErrors.name = 'Name is required';
    }

    if (!email.trim()) {
      nextErrors.email = 'Email is required';
    } else if (!EMAIL_PATTERN.test(email.trim())) {
      nextErrors.email = 'Please enter a valid email';
    }

    if (password.length < MIN_PASSWORD_LENGTH) {
      nextErrors.password = `Password must be at least ${MIN_PASSWORD_LENGTH} characters`;
    }

    if (confirmPassword !== password) {
      nextErrors.confirmPassword = 'Passwords do not match';
    }

    return nextErrors;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    const nextErrors = validateForm();
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const normalizedEmail = email.trim().toLowerCase();

    setIsSubmitting(true);
    setFormError(null);
    setIsExistingAccount(false);

    try {
      const { error } = await signUp.email({
        name: name.trim(),
        email: normalizedEmail,
        password,
        callbackURL: VERIFICATION_CALLBACK_URL,
      });

      if (error) {
        if (error.code && ALREADY_EXISTS_CODES.includes(error.code)) {
          setIsExistingAccount(true);
          return;
        }
        // Domain allowlist rejections come back as 403 with a readable message.
        if (error.status === 403) {
          setFormError(error.message || 'Sign-up is not allowed for this email.');
          return;
        }
        setFormError(error.message || 'Could not create your account. Please try again.');
        return;
      }

      setSubmittedEmail(normalizedEmail);
    } catch (error) {
      console.error('Sign-up error:', error);
      setFormError('Something went wrong. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    if (!submittedEmail) return;

    setIsResending(true);
    try {
      const { error } = await authClient.sendVerificationEmail({
        email: submittedEmail,
        callbackURL: VERIFICATION_CALLBACK_URL,
      });

      if (error) {
        toast.error(error.message || 'Could not send the email. Please try again later.');
        return;
      }

      toast.success('Confirmation email sent again.');
    } catch (error) {
      console.error('Resend verification error:', error);
      toast.error('Could not send the email. Please try again later.');
    } finally {
      setIsResending(false);
    }
  };

  if (isExistingAccount) {
    return (
      <AuthShell
        title="This email already has an account"
        description="Sign in with your password, or reset it if you forgot it."
      >
        <div className="flex flex-col gap-3">
          <Button asChild className="w-full">
            <Link href="/sign-in">Sign in</Link>
          </Button>
          <Button asChild variant="outline" className="w-full">
            <Link href="/forgot-password">Reset password</Link>
          </Button>
        </div>
      </AuthShell>
    );
  }

  if (submittedEmail) {
    return (
      <AuthShell
        title="Check your email"
        description={`We sent a confirmation link to ${submittedEmail}. Open it to activate your account.`}
      >
        <div className="flex flex-col gap-3">
          <Button type="button" variant="outline" className="w-full" onClick={handleResendVerification} disabled={isResending}>
            {isResending && <Loader2 className="animate-spin" aria-hidden="true" />}
            Resend email
          </Button>
          <p className="text-muted-foreground text-center text-sm">
            Already confirmed?{' '}
            <Link href="/sign-in" className="text-primary underline underline-offset-4">
              Sign in
            </Link>
          </p>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Create your account" description="Use your work email to create an account.">
      <form onSubmit={handleSubmit} noValidate>
        <FieldGroup>
          <Field data-invalid={Boolean(errors.name) || undefined}>
            <FieldLabel htmlFor="name">Name</FieldLabel>
            <Input
              id="name"
              type="text"
              autoComplete="name"
              placeholder="Ada Lovelace"
              value={name}
              onChange={(event) => setName(event.target.value)}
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
              onChange={(event) => setEmail(event.target.value)}
              aria-invalid={Boolean(errors.email)}
              required
            />
            {errors.email && <FieldError>{errors.email}</FieldError>}
          </Field>
          <Field data-invalid={Boolean(errors.password) || undefined}>
            <FieldLabel htmlFor="password">Password</FieldLabel>
            <div className="relative">
              <Input
                id="password"
                type={isPasswordVisible ? 'text' : 'password'}
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                aria-invalid={Boolean(errors.password)}
                className="pr-10"
                required
              />
              <button
                type="button"
                onClick={() => setIsPasswordVisible((visible) => !visible)}
                aria-label={isPasswordVisible ? 'Hide password' : 'Show password'}
                className="text-muted-foreground hover:text-foreground absolute inset-y-0 right-0 flex items-center px-3 transition-colors"
              >
                {isPasswordVisible ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
              </button>
            </div>
            <FieldDescription>At least {MIN_PASSWORD_LENGTH} characters.</FieldDescription>
            {errors.password && <FieldError>{errors.password}</FieldError>}
          </Field>
          <Field data-invalid={Boolean(errors.confirmPassword) || undefined}>
            <FieldLabel htmlFor="confirmPassword">Confirm password</FieldLabel>
            <Input
              id="confirmPassword"
              type={isPasswordVisible ? 'text' : 'password'}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              aria-invalid={Boolean(errors.confirmPassword)}
              required
            />
            {errors.confirmPassword && <FieldError>{errors.confirmPassword}</FieldError>}
          </Field>
          {formError && (
            <p role="alert" className="text-destructive text-center text-sm">
              {formError}
            </p>
          )}
          <Field>
            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="animate-spin" aria-hidden="true" />}
              {isSubmitting ? 'Creating account...' : 'Create account'}
            </Button>
            <FieldDescription className="text-center">
              Already have an account?{' '}
              <Link href="/sign-in" className="text-primary underline underline-offset-4">
                Sign in
              </Link>
            </FieldDescription>
          </Field>
        </FieldGroup>
      </form>
    </AuthShell>
  );
}
