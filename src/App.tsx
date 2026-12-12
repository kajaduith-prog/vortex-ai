import { UserButton, useAuth as useClerkAuth } from '@clerk/react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { QuotaProvider } from '@/context/QuotaContext';
import { ThemeToggle } from '@/context/ThemeContext';
import { VortexLogo } from '@/components/VortexFX';
import Landing from '@/pages/Landing';
import Auth from '@/pages/Auth';
import Dashboard from '@/pages/Dashboard';
import Chat from '@/pages/Chat';
import Agent from '@/pages/Agent';
import Liquidity from '@/pages/Liquidity';
import Images from '@/pages/Images';
import VideoEditor from '@/pages/VideoEditor';
import Crypto from '@/pages/Crypto';
import DeepSearch from '@/pages/DeepSearch';
import Settings from '@/pages/Settings';
import Admin from '@/pages/Admin';

function FullLoader({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4">
      <VortexLogo size={36} />
      <span className="vx-spinner" aria-label={label} />
    </div>
  );
}

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn } = useClerkAuth();
  const { profile, loading, error, refreshProfile, signOut } = useAuth();

  if (!isLoaded) return <FullLoader />;
  if (!isSignedIn) return <Navigate to="/login" replace />;
  if (loading) return <FullLoader label="Preparing your workspace" />;

  if (error || !profile) {
    return (
      <main className="flex min-h-screen items-center justify-center px-4 text-center">
        <div className="fade-up vx-card max-w-lg p-8">
          <div className="mb-4 flex justify-center"><VortexLogo size={36} /></div>
          <h1 className="text-xl font-semibold">We couldn&apos;t load your workspace</h1>
          <p className="mt-3 text-sm leading-6 text-[var(--vx-text-soft)]">
            {error ?? 'Your account could not be loaded.'}
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <button type="button" onClick={() => void refreshProfile()} className="vx-btn vx-btn-primary">
              Try again
            </button>
            <button type="button" onClick={() => void signOut()} className="vx-btn vx-btn-ghost">
              Sign out
            </button>
          </div>
        </div>
      </main>
    );
  }

  return <>{children}</>;
}

function AdminOnly({ children }: { children: React.ReactNode }) {
  const { profile } = useAuth();
  const isAdmin = profile?.role === 'admin' &&
    profile?.email?.toLowerCase() === 'pazrochristopher@gmail.com';
  if (!isAdmin) return <Navigate to="/dashboard/chat" replace />;
  return <>{children}</>;
}

function SignedInUserButton() {
  const { isLoaded, isSignedIn } = useClerkAuth();
  if (!isLoaded || !isSignedIn) return null;
  return (
    <div className="rounded-full border border-[var(--vx-border)] bg-[var(--vx-surface)] p-0.5 backdrop-blur-md">
      <UserButton />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <QuotaProvider>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login/*" element={<Auth mode="signin" />} />
          <Route path="/signup/*" element={<Auth mode="signup" />} />
          <Route
            path="/dashboard"
            element={
              <RequireAuth>
                <Dashboard />
              </RequireAuth>
            }
          >
            <Route index element={<Chat />} />
            <Route path="chat" element={<Chat />} />
            <Route path="agent" element={<Agent />} />
            <Route path="liquidity" element={<Liquidity />} />
            <Route path="images" element={<Images />} />
            <Route path="video" element={<VideoEditor />} />
            <Route path="crypto" element={<Crypto />} />
            <Route path="search" element={<DeepSearch />} />
            <Route path="settings" element={<Settings />} />
            <Route path="admin" element={<AdminOnly><Admin /></AdminOnly>} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        {/* Theme + account: inline on mobile (no overlap with the composer), floating on desktop */}
        <div className="fixed bottom-4 right-4 z-40 hidden items-center gap-2 md:flex">
          <ThemeToggle />
          <SignedInUserButton />
        </div>
      </QuotaProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
