import { useEffect, useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import type { AuthUser } from '../types';
import { api, ApiError, setStoredToken } from '../lib/api';
import { ZETFLIX_LOGO_URL } from '../lib/branding';
import { useFirebase } from '../contexts/FirebaseContext';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onAuthenticated: (user: AuthUser) => void;
  onToast: (msg: string) => void;
}

export function AuthModal({
  open,
  onClose,
  onAuthenticated,
  onToast,
}: AuthModalProps) {
  const {
    firebaseUser,
    redirectError,
    clearRedirectError,
    signInWithGoogle,
    syncAccountToFirestore,
  } = useFirebase();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [existingPassword, setExistingPassword] = useState('');
  const [needsReplaceVerify, setNeedsReplaceVerify] = useState(false);
  const [replaceGoogleAccount, setReplaceGoogleAccount] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setEmail('');
      setPassword('');
      setExistingPassword('');
      setNeedsReplaceVerify(false);
      setReplaceGoogleAccount(false);
      setGoogleLoading(false);
      setError('');
      clearRedirectError();
    }
  }, [open, clearRedirectError]);

  if (!open) return null;

  const handleGoogleSignIn = async (reuseCurrentSession = false) => {
    setError('');
    clearRedirectError();
    setGoogleLoading(true);
    try {
      const fbRes = await signInWithGoogle({ reuseCurrentSession });
      if (fbRes.redirectStarted) {
        return;
      }
      if (!fbRes.idToken) {
        throw new Error('Google sign-in did not return an authentication token.');
      }

      const authRes = await api.firebaseSignIn(
        fbRes.idToken,
        mode === 'register' && replaceGoogleAccount
      );
      setStoredToken(authRes.token);
      try {
        localStorage.removeItem('zetflix_explicit_logout');
      } catch {
        // Ignore storage error
      }
      void syncAccountToFirestore(authRes.user).catch(() => {});
      onAuthenticated(authRes.user);
      onToast(
        authRes.replacedPrevious
          ? `Previous account replaced. Signed in as ${authRes.user.name}`
          : authRes.isNewAccount
            ? `Account created & signed in as ${authRes.user.name}`
            : `Signed in as ${authRes.user.name}`
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed');
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const targetEmail = email.trim();
      if (mode === 'register') {
        const res = await api.register({
          email: targetEmail,
          password,
          ...(needsReplaceVerify && existingPassword ? { existingPassword } : {}),
        });
        setStoredToken(res.token);
        try {
          localStorage.removeItem('zetflix_explicit_logout');
        } catch {
          // Ignore storage error
        }
        onAuthenticated(res.user);
        onToast(
          res.replacedPrevious
            ? `First account permanently deleted. New account created as ${res.user.name}`
            : `Account created & logged in as ${res.user.name}`
        );
      } else {
        const res = await api.login({ identifier: targetEmail, password });
        setStoredToken(res.token);
        try {
          localStorage.removeItem('zetflix_explicit_logout');
        } catch {
          // Ignore storage error
        }
        onAuthenticated(res.user);
        onToast(`Logged in as ${res.user.name}`);
      }
      setPassword('');
      setExistingPassword('');
      setNeedsReplaceVerify(false);
      onClose();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'REPLACE_REQUIRES_PASSWORD') {
        setNeedsReplaceVerify(true);
      }
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#181818] border border-white/10 p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <img
              src={ZETFLIX_LOGO_URL}
              alt="ZetFlix logo"
              className="w-8 h-8 rounded-lg object-cover shrink-0"
            />
            <div>
              <h2 className="text-lg font-bold text-white">
                {mode === 'login' ? 'Login to ZetFlix' : 'Create ZetFlix Account'}
              </h2>
              <p className="text-xs text-neutral-400">
                Sign in with any Gmail — private isolated storage
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-neutral-400 hover:text-white hover:bg-white/10 cursor-pointer"
            aria-label="Close login dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#0f0f0f] border border-white/10 mb-4">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setNeedsReplaceVerify(false);
              setReplaceGoogleAccount(false);
              setError('');
            }}
            className={`py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              mode === 'login' ? 'bg-[#272727] text-white' : 'text-neutral-400 hover:text-white'
            }`}
          >
            Login
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className={`py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              mode === 'register' ? 'bg-[#272727] text-white' : 'text-neutral-400 hover:text-white'
            }`}
          >
            Create Account
          </button>
        </div>

        <div className="text-xs text-neutral-300 bg-[#0f0f0f] border border-white/10 rounded-xl px-3.5 py-2.5 mb-4 leading-relaxed flex items-start gap-2">
          <ShieldCheck className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
          <span>
            {mode === 'register'
              ? 'Each Gmail gets its own private storage and channels. After login, open Profile → Switch account to create or switch accounts under your own Gmail.'
              : 'Choose any Google / Gmail account to sign in. Only you can view or switch between accounts under your own Gmail.'}
          </span>
        </div>

        {(error || redirectError) && (
          <div className="mb-4 px-3 py-2.5 rounded-lg bg-red-500/15 border border-red-500/30 text-red-300 text-xs">
            {error || redirectError}
          </div>
        )}

        <div className="space-y-2.5 mb-4">
          {firebaseUser?.email && (
            <button
              type="button"
              disabled={googleLoading || submitting}
              onClick={() => handleGoogleSignIn(true)}
              className="w-full py-2.5 px-3 rounded-lg bg-[#262626] hover:bg-[#303030] border border-white/15 disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <span>
                {googleLoading
                  ? 'Signing in...'
                  : `Continue directly as ${firebaseUser.email}`}
              </span>
            </button>
          )}

          <button
            type="button"
            disabled={googleLoading || submitting}
            onClick={() => handleGoogleSignIn(false)}
            className="w-full py-2.5 px-3 rounded-lg bg-white hover:bg-neutral-200 disabled:opacity-60 text-black text-sm font-semibold flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            <span>
              {googleLoading ? 'Connecting Google...' : 'Continue with Google (Choose Gmail)'}
            </span>
          </button>

          {mode === 'register' && (
            <label className="flex items-center gap-2 text-[11px] text-neutral-400 cursor-pointer select-none px-1">
              <input
                type="checkbox"
                checked={replaceGoogleAccount}
                onChange={(e) => setReplaceGoogleAccount(e.target.checked)}
                className="accent-red-600 rounded"
              />
              <span>Replace existing ZetFlix account if this Gmail was already registered</span>
            </label>
          )}
        </div>

        <div className="flex items-center gap-3 mb-4">
          <div className="h-px flex-1 bg-white/10" />
          <span className="text-[11px] text-neutral-400">or login with Email &amp; Password</span>
          <div className="h-px flex-1 bg-white/10" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-neutral-300 mb-1">
              Gmail / Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="yourname@gmail.com"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0f0f0f] border border-white/10 text-sm text-white outline-none focus:border-red-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-300 mb-1">
              {mode === 'register' ? 'New Password (8+ chars, letters & numbers)' : 'Password'}
            </label>
            <input
              type="password"
              required
              minLength={mode === 'register' ? 8 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'register' ? 'At least 8 characters (letters & numbers)' : 'Enter your password'}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0f0f0f] border border-white/10 text-sm text-white outline-none focus:border-red-500"
            />
          </div>

          {mode === 'register' && needsReplaceVerify && (
            <div>
              <label className="block text-xs font-medium text-amber-300 mb-1">
                Previous Account Password (to confirm permanent deletion)
              </label>
              <input
                type="password"
                required
                value={existingPassword}
                onChange={(e) => setExistingPassword(e.target.value)}
                placeholder="Enter your existing account password"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0f0f0f] border border-amber-500/40 text-sm text-white outline-none focus:border-amber-400"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            {submitting
              ? mode === 'register'
                ? 'Creating account...'
                : 'Logging in...'
              : mode === 'register'
                ? 'Create Account'
                : 'Login'}
          </button>
        </form>
      </div>
    </div>
  );
}
