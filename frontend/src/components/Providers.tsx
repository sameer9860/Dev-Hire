'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, useEffect, useCallback } from 'react';
import { usePathname } from 'next/navigation';
import Navbar from '@/components/Navbar';
import AppShell from '@/components/AppShell';
import { OnboardingGuard } from '@/components/OnboardingGuard';
import { OfflineOverlay } from '@/components/errors/OfflineOverlay';
import PublicFooter from '@/components/PublicFooter';
import { Toaster, toast } from 'sonner';
import { useMe } from '@/hooks/useAuth';

function ProvidersContent({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { data: user, isLoading: isUserLoading } = useMe();
  const [isOffline, setIsOffline] = useState(false);

  const isAuthRoute =
    pathname === '/login' ||
    pathname === '/register' ||
    pathname.startsWith('/register/') ||
    pathname.startsWith('/auth/callback');
  const isHomePage = pathname === '/';
  const isPublicBrowsingRoute =
    pathname === '/jobs' ||
    (pathname.startsWith('/jobs/') && pathname !== '/jobs/post') ||
    pathname === '/contact';
  const isAlwaysPublicRoute =
    pathname === '/privacy-policy' ||
    pathname === '/terms-and-conditions';

  useEffect(() => {
    const handleOnline = () => {
      setIsOffline(false);
      toast.dismiss('network-status');
      toast.success('You are back online!');
    };
    const handleOffline = () => {
      setIsOffline(true);
    };

    setIsOffline(!navigator.onLine);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const handleRetry = useCallback(() => {
    if (navigator.onLine) {
      setIsOffline(false);
      toast.success('You are back online!');
    } else {
      toast.error('Still offline. Check your connection.', {
        id: 'network-status',
      });
    }
  }, []);

  return (
    <>
      {isAuthRoute ? (
        children
      ) : isHomePage ? (
        <>
          <Navbar />
          {children}
          <PublicFooter />
        </>
      ) : isAlwaysPublicRoute ? (
        <>
          <Navbar />
          {children}
          <PublicFooter />
        </>
      ) : isPublicBrowsingRoute && (isUserLoading || !user) ? (
        <>
          <Navbar />
          {children}
          <PublicFooter />
        </>
      ) : isPublicBrowsingRoute && user ? (
        <OnboardingGuard appShell={(content) => <AppShell>{content}</AppShell>}>
          {children}
        </OnboardingGuard>
      ) : (
        <OnboardingGuard appShell={(content) => <AppShell>{content}</AppShell>}>
          {children}
        </OnboardingGuard>
      )}
      {isOffline && <OfflineOverlay onRetry={handleRetry} />}
      <Toaster richColors closeButton position="top-center" />
    </>
  );
}

export default function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient({
    defaultOptions: {
      queries: { staleTime: 1000 * 60 * 5 },
    },
  }));

  return (
    <QueryClientProvider client={queryClient}>
      <ProvidersContent>{children}</ProvidersContent>
    </QueryClientProvider>
  );
}
