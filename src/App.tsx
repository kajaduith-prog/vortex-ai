import { Component, type ErrorInfo, type ReactNode } from 'react';
import { useAuth as useClerkAuth } from '@clerk/react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { QuotaProvider } from '@/context/QuotaContext';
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

/**
 * If the bundle itself throws before React mounts, the boundary never exists to
 * catch it. This paints the message straight into #root instead of leaving the
 * user staring at white.
 */
if (typeof window !== 'undefined') {
  const paint = (msg: string) => {
    setTimeout(() => {
      const root = document.getElementById('root');
      if (!root || root.childElementCount > 0) return;
      const box = document.createElement('div');
      box.style.cssText =
        'min-height:100vh;padding:24px;background:#0b1120;color:#fca5a5;' +
        'font:13px/1.7 ui-monospace,SFMono-Regular,Menlo,monospace;white-space:pre-wrap';
      box.textContent =
        'Vortex crashed before it could render.\n\n' + msg +
        '\n\nOpen DevTools > Console for the full stack, then send this text over.';
      root.replaceChildren(box);
    }, 900);
  };
  window.addEventListener('error', (e) => paint(String(e.message || e.error)));
  window.addEventListener('unhandledrejection', (e) => paint(String((e as PromiseRejectionEvent).reason)));
}

class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[vortex crash]', error, info.componentStack);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <main className="flex min-h-screen items-center justify-center px-4 py-10">
        <div className="vx-card w-full max-w-2xl p-6">
          <div className="mb-4 flex justify-center"><VortexLogo size={36} /></div>
          <h1 className="text-center text-lg font-semibold">This screen crashed</h1>
          <p className="mt-2 text-center text-sm text-[var(--vx-text-soft)]">
            The rest of the app still works — use the buttons below.
          </p>
          <pre className="mt-4 max-h-64 overflow-auto rounded-lg border border-red-500/30 bg-red-500/5 p-3 text-[11px] leading-5 text-red-300">
            {error.message}
            {'\n\n'}
            {error.stack ?? 'no stack'}
          </pre>
          <div className="mt-5 flex justify-center gap-3">
            <button
              type="button"
              onClick={() => { this.setState({ error: null }); window.history.back(); }}
              className="vx-btn vx-btn-ghost"
            >
              Go back
            </button>
            <button type="button" onClick={() => window.location.reload()} className="vx-btn vx-btn-primary">
              Reload
            </button>
          </div>
        </div>
      </main>
    );
  }
}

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

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <QuotaProvider>
          <ErrorBoundary>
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
          </ErrorBoundary>
        </QuotaProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
