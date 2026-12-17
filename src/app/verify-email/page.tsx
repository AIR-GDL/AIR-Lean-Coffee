'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { AuthShell } from '@/components/auth/AuthShell';
import { Button } from '@/components/ui/button';
import { toast } from '@/lib/toast';
import { mutate } from 'swr';
import { CURRENT_USER_KEY } from '@/hooks/useCurrentUser';

function VerifyEmailResult() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const errorCode = searchParams.get('error');
  const [isContinuing, setIsContinuing] = useState(false);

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
    const isInvalidToken = errorCode === 'INVALID_TOKEN';

    return (
      <AuthShell
        title={isInvalidToken ? 'This confirmation link is no longer valid' : 'We could not confirm your email'}
        description={
          isInvalidToken
            ? 'The link is invalid or has expired. Sign in to request a new confirmation email.'
            : 'Something went wrong while confirming your email. Please try again.'
        }
      >
        <Button asChild className="w-full">
          <Link href="/sign-in">Go to sign in</Link>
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
