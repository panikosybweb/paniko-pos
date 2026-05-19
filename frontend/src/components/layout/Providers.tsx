'use client';
import { useEffect } from 'react';
import { Toaster } from 'sonner';
import { useAuth } from '@/store/auth';
import { OnboardingTour } from '@/components/onboarding/OnboardingTour';

export function Providers({ children }: { children: React.ReactNode }) {
  const loadUser = useAuth((s) => s.loadUser);

  useEffect(() => { loadUser(); }, [loadUser]);

  return (
    <>
      {children}
      <OnboardingTour />
      <Toaster
        position="top-right"
        toastOptions={{
          style: { background: '#FFFFFF', border: '1px solid #E5E5EA', color: '#1D1D1F' },
        }}
      />
    </>
  );
}
