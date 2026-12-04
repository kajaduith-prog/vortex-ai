import { useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { SignIn, SignUp, useAuth as useClerkAuth } from '@clerk/clerk-react';
import { VortexBackground, VortexLogo, PulseDot } from '@/components/VortexFX';

export default function Auth() {
  const isSignUp = window.location.pathname === '/signup';
  const { isSignedIn } = useClerkAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (isSignedIn) navigate('/dashboard');
  }, [isSignedIn, navigate]);

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <VortexBackground />
      <div className="fade-up vx-card w-full max-w-md p-8">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <VortexLogo size={44} />
          <h1 className="text-2xl font-bold">
            {isSignUp ? 'Create your account' : 'Welcome back'}
          </h1>
          <p className="text-sm text-slate-400">
            {isSignUp
              ? 'Sign up to unlock the full Vortex AI workspace.'
              : 'Sign in to continue to Vortex AI.'}
          </p>
        </div>

        <div className="flex justify-center">
          {isSignUp ? <SignUp afterSignUpUrl="/dashboard" afterSignInUrl="/dashboard" /> : <SignIn afterSignInUrl="/dashboard" />}
        </div>

        <p className="mt-6 text-center text-sm text-slate-400">
          {isSignUp ? (
            <>Already have an account?{' '}
              <Link to="/login" className="font-medium text-cyan-400 hover:text-cyan-300">Sign in</Link>
            </>
          ) : (
            <>New to Vortex AI?{' '}
              <Link to="/signup" className="font-medium text-cyan-400 hover:text-cyan-300">Create an account</Link>
            </>
          )}
        </p>

        <p className="mt-4 flex items-center justify-center gap-1.5 text-center text-xs text-slate-500">
          <PulseDot color="#64748b" /> Secured with Clerk Authentication
        </p>
      </div>
    </div>
  );
}
