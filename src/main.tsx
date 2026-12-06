import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ClerkProvider } from '@clerk/react';
import App from './App.tsx';
import { ThemeProvider } from './context/ThemeContext.tsx';
import './index.css';

const PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;

// Emerald-on-charcoal look for Clerk's sign-in/sign-up widgets.
const clerkAppearance = {
  variables: {
    colorPrimary: '#10b981',
    colorBackground: '#0b0e13',
    colorInputBackground: '#11151c',
    colorInputText: '#e5e9ee',
    colorText: '#e5e9ee',
    colorTextSecondary: '#9aa4b2',
    colorDanger: '#f87171',
    borderRadius: '0.625rem',
    fontFamily: 'Inter, ui-sans-serif, system-ui, sans-serif',
  },
  layout: {
    socialButtonsPlacement: 'top' as const,
    showOptionalFields: false as const,
  },
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      {PUBLISHABLE_KEY ? (
        <ClerkProvider
          publishableKey={PUBLISHABLE_KEY}
          afterSignOutUrl="/"
          appearance={clerkAppearance}
        >
          <App />
        </ClerkProvider>
      ) : (
        <App />
      )}
    </ThemeProvider>
  </StrictMode>
);
