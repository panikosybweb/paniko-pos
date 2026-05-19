'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/store/auth';

export default function HomePage() {
  const router = useRouter();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (loading) return;
    if (user && user.role === 'ADMIN') {
      router.replace('/dashboard');
    } else if (user) {
      router.replace('/pos');
    } else {
      router.replace('/auth');
    }
  }, [user, loading, router]);

  return (
    <div className="min-h-screen bg-white flex items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-paniko flex items-center justify-center animate-pulse-glow">
          <span className="text-white font-black text-lg">P</span>
        </div>
        <p className="text-paniko-muted text-sm animate-pulse">Redirigiendo...</p>
      </div>
    </div>
  );
}
