import { Show, SignInButton, UserButton, SignIn, SignUp } from '@clerk/clerk-react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from '@/context/AuthContext';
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

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { profile, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-cyan-500 border-t-transparent" />
      </div>
    );
  }
  if (!profile) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        
        {/* Floating Clerk Header */}
        <header style={{ position: 'fixed', top: '16px', right: '16px', zIndex: 9999, display: 'flex', gap: '10px', alignItems: 'center' }}>
          <Show when="signed-out">
            <SignInButton mode="modal">
              <button className="bg-cyan-500 hover:bg-cyan-600 text-white px-4 py-2 rounded-md font-medium transition-colors">
                Sign In with Clerk
              </button>
            </SignInButton>
          </Show>
          <Show when="signed-in">
            <UserButton afterSignOutUrl="/" />
          </Show>
        </header>

        <Routes>
          <Route path="/" element={<Landing />} />
          
          {/* Clerk's built-in Login and Signup pages */}
          <Route path="/login/*" element={<SignIn routing="path" path="/login" />} />
          <Route path="/signup/*" element={<SignUp routing="path" path="/signup" />} />
          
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
      </AuthProvider>
    </BrowserRouter>
  );
}
