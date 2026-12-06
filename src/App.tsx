import { SignIn, SignUp, UserButton, useAuth as useClerkAuth } from '@clerk/react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { ThemeToggle } from '@/context/ThemeContext';
import { clerkReady } from '@/lib/api-types';
import Landing from '@/pages/Landing';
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

function FullLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <span className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-500 border-t-transparent" />
    </div>
  );
}

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { profile, loading, error, refreshProfile, signOut } = useAuth();
  const { isSignedIn, isLoaded } = useClerkAuth();

  // Still hydrating Clerk or the profile: show a loader, never a redirect.
  if (loading || !isLoaded) return <FullLoader />;

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4 text-center">
        <div className="vx-card max-w-lg p-8">
          <h1 className="text-xl font-semibold">Account setup needs attention</h1>
          <p className="mt-3 text-sm leading-6 text-slate-300">{error}</p>
          <div className="mt-6 flex justify-center gap-3">
            <button
              type="button"
              onClick={() => void refreshProfile()}
              className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-500"
            >
              Try again
            </button>
            <button
              type="button"
              onClick={() => void signOut()}
              className="rounded-md border border-slate-600 px-4 py-2 text-sm font-medium text-slate-200 transition-colors hover:border-slate-400"
            >
              Sign out
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Only redirect when Clerk has confirmed the user is signed out.
  if (!profile) {
    return isSignedIn === false ? <Navigate to="/login" replace /> : <FullLoader />;
  }
  return <>{children}</>;
}

function Shell() {
  const { isLoaded } = useClerkAuth();
  if (!isLoaded) return <FullLoader />;
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route
        path="/login/*"
        element={
          <SignIn
            routing="path"
            path="/login"
            forceRedirectUrl="/dashboard"
            signUpForceRedirectUrl="/dashboard"
            fallbackRedirectUrl="/dashboard"
          />
        }
      />
      <Route
        path="/signup/*"
        element={
          <SignUp
            routing="path"
            path="/signup"
            forceRedirectUrl="/dashboard"
            signInForceRedirectUrl="/dashboard"
            fallbackRedirectUrl="/dashboard"
          />
        }
      />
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
        <Route path="admin" element={<Admin />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      {!clerkReady() ? (
        <div className="flex min-h-screen items-center justify-center px-4 text-center">
          <div className="vx-card max-w-md p-8">
            <h1 className="text-lg font-semibold">Sign-in is not configured</h1>
            <p className="mt-2 text-sm text-slate-400">
              The publishable key is missing. Add <code className="rounded bg-slate-800 px-1">VITE_CLERK_PUBLISHABLE_KEY</code> to
              the environment and redeploy.
            </p>
          </div>
        </div>
      ) : (
        <AuthProvider>
          <Shell />
          <div className="fixed bottom-4 right-4 z-40 flex items-center gap-2">
            <ThemeToggle />
            <SignedInUserButton />
          </div>
        </AuthProvider>
      )}
    </BrowserRouter>
  );
}

function SignedInUserButton() {
  const { isLoaded, isSignedIn } = useClerkAuth();
  if (!isLoaded || !isSignedIn) return null;
  return (
    <div className="rounded-full border border-slate-700/60 bg-[#0b0e13]/80 p-0.5 backdrop-blur-md">
      <UserButton afterSignOutUrl="/" />
    </div>
  );
}
