import { Link, Navigate } from 'react-router-dom';
import { SignIn, SignUp, useAuth as useClerkAuth } from '@clerk/react';
import { VortexBackground, VortexLogo } from '@/components/VortexFX';

export default function Auth({ mode }: { mode: 'signin' | 'signup' }) {
  const { isLoaded, isSignedIn } = useClerkAuth();

  if (isLoaded && isSignedIn) return <Navigate to="/dashboard" replace />;

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center gap-6 px-4 py-10">
      <VortexBackground />
      <Link to="/" className="fade-up flex items-center gap-2.5 text-lg font-semibold tracking-tight">
        <VortexLogo size={30} />
        Vortex AI
      </Link>
      <div className="fade-up vx-auth-shell" style={{ animationDelay: '80ms' }}>
        {mode === 'signup' ? (
          <SignUp routing="path" path="/signup" signInUrl="/login" forceRedirectUrl="/dashboard" />
        ) : (
          <SignIn routing="path" path="/login" signUpUrl="/signup" forceRedirectUrl="/dashboard" />
        )}
      </div>
    </main>
  );
}
