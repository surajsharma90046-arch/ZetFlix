import { useState } from 'react';
import { X, UserCheck } from 'lucide-react';
import type { AuthUser, ChannelProfile } from '../types';
import { api, setStoredToken } from '../lib/api';
import { useFirebase } from '../contexts/FirebaseContext';
import { MediaImage } from './MediaImage';
import { formatSubscribers } from '../lib/format';

interface AuthModalProps {
  open: boolean;
  demoAccounts: ChannelProfile[];
  onClose: () => void;
  onAuthenticated: (user: AuthUser) => void;
  onToast: (msg: string) => void;
}

export function AuthModal({
  open,
  demoAccounts,
  onClose,
  onAuthenticated,
  onToast,
}: AuthModalProps) {
  const { signInWithGoogle, syncAccountToFirestore } = useFirebase();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const handleGoogleSignIn = async () => {
    setError('');
    setSubmitting(true);
    try {
      const { idToken } = await signInWithGoogle();
      const res = await api.firebaseSignIn(idToken);
      setStoredToken(res.token);
      await syncAccountToFirestore(res.user).catch(() => {});
      onAuthenticated(res.user);
      onToast(
        res.isNewAccount
          ? `Google account connected & created as ${res.user.name}`
          : `Logged in with Google as ${res.user.name}`
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Sign-In failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api.continueWithEmail({ email: email.trim(), password });
      setStoredToken(res.token);
      onAuthenticated(res.user);
      onToast(
        res.isNewAccount
          ? `Account created & logged in as ${res.user.name}. You can edit your profile anytime on Account.`
          : `Logged in as ${res.user.name}`
      );
      setEmail('');
      setPassword('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoSignIn = async (demoUserId: string) => {
    setError('');
    setSubmitting(true);
    try {
      const res = await api.login({ demoUserId });
      setStoredToken(res.token);
      onAuthenticated(res.user);
      onToast(`Switched account to ${res.user.name}`);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not switch account');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#181818] border border-white/10 p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <img
              src="/assets/aistudio/____________________________5d86204f.png"
              alt="ZetFlix logo"
              className="w-8 h-8 rounded-lg object-cover shrink-0"
            />
            <div>
              <h2 className="text-lg font-bold text-white">Login to ZetFlix</h2>
              <p className="text-xs text-neutral-400">
                Enter your Gmail & password to continue automatically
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

        <p className="text-xs text-neutral-300 bg-[#0f0f0f] border border-white/10 rounded-xl px-3.5 py-2.5 mb-4 leading-relaxed">
          New Gmail accounts are created automatically with a starter channel name and @handle. You can edit your name, handle, and photo later on your Account page.
        </p>

        {error && (
          <div className="mb-4 px-3 py-2.5 rounded-lg bg-red-500/15 border border-red-500/30 text-red-300 text-xs">
            {error}
          </div>
        )}

        <button
          type="button"
          disabled={submitting}
          onClick={handleGoogleSignIn}
          className="w-full py-2.5 px-4 mb-4 rounded-lg bg-white hover:bg-neutral-200 disabled:opacity-60 text-black text-sm font-semibold flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
        >
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.08.73-2.46 1.16-4.22 1.16-3.24 0-5.99-2.19-6.97-5.13H1.02v3.14C3.03 21.14 7.19 24 12 24Z"
            />
            <path
              fill="#FBBC05"
              d="M5.03 14.02c-.25-.73-.39-1.51-.39-2.32 0-.81.14-1.59.39-2.32V6.24H1.02A11.98 11.98 0 0 0 0 11.7c0 1.94.46 3.77 1.02 5.46l4.01-3.14Z"
            />
            <path
              fill="#EA4335"
              d="M12 4.65c1.8 0 3.41.62 4.68 1.83l3.51-3.51C18.08 1.08 15.3 0 12 0 7.19 0 3.03 2.86 1.02 6.86l4.01 3.14c.98-2.94 3.73-5.35 6.97-5.35Z"
            />
          </svg>
          <span>Continue with Google</span>
        </button>

        <div className="relative flex items-center justify-center mb-4">
          <div className="border-t border-white/10 w-full" />
          <span className="px-3 text-[11px] text-neutral-400 bg-[#181818] shrink-0">
            or login with Gmail & Password
          </span>
          <div className="border-t border-white/10 w-full" />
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
            <label className="block text-xs font-medium text-neutral-300 mb-1">Password</label>
            <input
              type="password"
              required
              minLength={4}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 4 characters"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0f0f0f] border border-white/10 text-sm text-white outline-none focus:border-red-500"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            {submitting ? 'Logging in...' : 'Login with Gmail & Password'}
          </button>
        </form>

        {demoAccounts.length > 0 && (
          <div className="mt-6 pt-5 border-t border-white/10">
            <div className="flex items-center gap-2 text-xs font-semibold text-neutral-300 mb-3">
              <UserCheck className="w-4 h-4 text-neutral-400" />
              <span>Quick Switch Existing Account</span>
            </div>
            <div className="grid grid-cols-1 gap-2">
              {demoAccounts.map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  disabled={submitting}
                  onClick={() => handleDemoSignIn(acc.id)}
                  className="flex items-center gap-3 p-2 rounded-xl bg-[#0f0f0f] hover:bg-[#272727] border border-white/5 text-left transition-colors cursor-pointer"
                >
                  <MediaImage
                    src={acc.avatarUrl}
                    alt={acc.name}
                    fallbackType="avatar"
                    className="w-9 h-9 rounded-full object-cover shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-white truncate">{acc.name}</div>
                    <div className="text-xs text-neutral-400 truncate">
                      @{acc.handle} · {formatSubscribers(acc.subscriberCount)}
                    </div>
                  </div>
                  <span className="text-xs font-medium text-red-400 shrink-0">Use</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
