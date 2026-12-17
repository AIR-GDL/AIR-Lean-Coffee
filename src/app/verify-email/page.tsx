'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { AuthShell } from '@/components/auth/AuthShell';
import { Button } from '@/components/ui/button';
import { authClient } from '@/lib/auth-client';
import { toast } from '@/lib/toast';
import { mutate } from 'swr';
import { CURRENT_USER_KEY } from '@/hooks/useCurrentUser';

interface ErrorState {
  title: string;
  description: string;
  actionLabel: string;
}

const GENERIC_ERROR_STATE: ErrorState = {
  title: 'We could not confirm your email',
  description: 'Something went wrong while confirming your email. Please try again.',
  actionLabel: 'Go to sign in',
};

// Error codes arrive as ?error=<code> from Better Auth. Unknown codes use the generic state.
const ERROR_STATES: Record<string, ErrorState> = {
  INVALID_TOKEN: {
    title: 'This confirmation link is no longer valid',
    description: 'The link is invalid or has expired. Sign in to request a new confirmation email.',
    actionLabel: 'Go to sign in',
  },
  TOKEN_EXPIRED: {
    title: 'This confirmation link has expired',
    description: 'Confirmation links are valid for 24 hours. Sign in to get a new confirmation email.',
    actionLabel: 'Go to sign in',
  },
};

function VerifyEmailResult() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const errorCode = searchParams.get('error');
  const [isContinuing, setIsContinuing] = useState(false);
  const { data: session, isPending: isSessionPending } = authClient.useSession();

  const handleContinue = async () => {
    setIsContinuing(true);
    try {
      // Revalidates the session from /api/me; the home page picks up the user from there.
      await mutate(CURRENT_USER_KEY);
      router.push('/');
    } catch (error) {
      console.error('Verify email continue error:', error);
      toast.error('We could not sign you in. Please sign in with your password.');
      router.push('/sign-in');
    } finally {
      setIsContinuing(false);
    }
  };

  if (errorCode) {
    const errorState = ERROR_STATES[errorCode] ?? GENERIC_ERROR_STATE;

    return (
      <AuthShell title={errorState.title} description={errorState.description}>
        <Button asChild className="w-full">
          <Link href="/sign-in">{errorState.actionLabel}</Link>
        </Button>
      </AuthShell>
    );
  }

  if (isSessionPending) {
    return (
      <AuthShell title="Confirming your email" description="Just a moment.">
        <div className="flex justify-center">
          <Loader2 className="size-6 animate-spin text-muted-foreground" aria-hidden="true" />
        </div>
      </AuthShell>
    );
  }

  // Better Auth redirects without creating a session when the email was already verified.
  if (!session) {
    return (
      <AuthShell
        title="Your email is already confirmed"
        description="This confirmation link was already used. Sign in with your email and password to continue."
      >
        <Button asChild className="w-full">
          <Link href="/sign-in">Sign in</Link>
        </Button>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Email confirmed" description="Your email is confirmed and you're signed in.">
      <Button className="w-full" onClick={handleContinue} disabled={isContinuing}>
        {isContinuing && <Loader2 className="animate-spin" aria-hidden="true" />}
        {isContinuing ? 'Loading...' : 'Continue to Lean Coffee'}
      </Button>
    </AuthShell>
  );
}

export default function VerifyEmailPage() {
  // useSearchParams requires a Suspense boundary for static rendering.
  return (
    <Suspense fallback={null}>
      <VerifyEmailResult />
    </Suspense>
  );
}
