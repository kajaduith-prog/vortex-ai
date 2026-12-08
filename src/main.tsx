import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ClerkProvider } from '@clerk/react';
import App from './App.tsx';
import { ThemeProvider, useTheme } from './context/ThemeContext.tsx';
import { VortexLogo } from './components/VortexFX.tsx';
import './index.css';

const BUILD_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY as string | undefined;

const palette = {
  dark: {
    colorBackground: '#0d1117',
    colorForeground: '#ecf0f3',
    colorMutedForeground: '#94a0ad',
    colorInput: '#121821',
    colorInputForeground: '#ecf0f3',
    colorBorder: 'rgba(148,163,184,0.16)',
    colorNeutral: '#ecf0f3',
  },
  light: {
    colorBackground: '#ffffff',
    colorForeground: '#111a16',
    colorMutedForeground: '#56606b',
    colorInput: '#f7f8f6',
    colorInputForeground: '#111a16',
    colorBorder: 'rgba(15,23,42,0.12)',
    colorNeutral: '#111a16',
  },
} as const;

/** Resolves the publishable key at build time, or at runtime from /api/vx/config when the build predates the env var. */
function usePublishableKey() {
  const [key, setKey] = useState<string | null | undefined>(BUILD_KEY || undefined);
  useEffect(() => {
    if (BUILD_KEY) return;
    let active = true;
    fetch('/api/vx/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((cfg) => active && setKey(cfg?.clerkPublishableKey || null))
      .catch(() => active && setKey(null));
    return () => {
      active = false;
    };
  }, []);
  return key;
}

function Root() {
  const { theme } = useTheme();
  const key = usePublishableKey();

  if (key === undefined) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <span className="vx-spinner" aria-label="Loading" />
      </div>
    );
  }

  if (!key) {
    return (
      <main className="flex min-h-screen items-center justify-center px-4 text-center">
        <div className="vx-card max-w-md p-8">
          <div className="mb-4 flex justify-center"><VortexLogo size={40} /></div>
          <h1 className="text-lg font-semibold">Sign-in is not configured</h1>
          <p className="mt-2 text-sm leading-6 text-[var(--vx-text-soft)]">
            Add <code className="rounded bg-[var(--vx-accent-soft)] px-1">VITE_CLERK_PUBLISHABLE_KEY</code> to
            this project&apos;s environment variables, then redeploy.
          </p>
        </div>
      </main>
    );
  }

  return (
    <ClerkProvider
      publishableKey={key}
      afterSignOutUrl="/"
      signInUrl="/login"
      signUpUrl="/signup"
      signInFallbackRedirectUrl="/dashboard"
      signUpFallbackRedirectUrl="/dashboard"
      localization={{
        signIn: {
          start: { title: 'Sign in to Vortex AI', subtitle: 'Welcome back — pick up where you left off' },
        },
        signUp: {
          start: { title: 'Create your Vortex AI account', subtitle: '200 free messages every day' },
        },
      }}
      appearance={{
        variables: {
          ...palette[theme],
          colorPrimary: '#10b981',
          colorPrimaryForeground: '#04140d',
          colorDanger: '#ef4444',
          colorSuccess: '#10b981',
          colorRing: 'rgba(16,185,129,0.45)',
          borderRadius: '0.75rem',
          fontFamily: 'Inter, ui-sans-serif, system-ui, sans-serif',
        },
        options: {
          logoImageUrl: '/vortex-logo.svg',
          logoLinkUrl: '/',
          logoPlacement: 'inside',
          socialButtonsPlacement: 'top',
          socialButtonsVariant: 'blockButton',
          showOptionalFields: false,
          unsafe_disableDevelopmentModeWarnings: true,
        },
        elements: {
          rootBox: 'w-full',
          cardBox: 'vx-clerk-card',
          footer: 'vx-clerk-footer',
        },
      }}
    >
      <App />
    </ClerkProvider>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <Root />
    </ThemeProvider>
  </StrictMode>,
);
