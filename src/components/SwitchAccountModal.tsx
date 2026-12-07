import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  Check,
  CheckCircle2,
  LogOut,
  Plus,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import type { AuthUser, ChannelProfile } from '../types';
import { api, setStoredToken } from '../lib/api';
import { MediaImage } from './MediaImage';
import { VerifiedBadge } from './VerifiedBadge';
import {
  sanitizeHolderHandle,
  slugifyHandleFromName,
  useProfileNameValidation,
} from '../lib/profileValidation';

interface SwitchAccountModalProps {
  open: boolean;
  user: AuthUser | null;
  onClose: () => void;
  onSwitched: (user: AuthUser) => void | Promise<void>;
  onLogout: () => void;
  onToast: (msg: string) => void;
}

export function SwitchAccountModal({
  open,
  user,
  onClose,
  onSwitched,
  onLogout,
  onToast,
}: SwitchAccountModalProps) {
  const [accounts, setAccounts] = useState<ChannelProfile[]>([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const {
    name: newName,
    setName: setNewName,
    nameError,
    checkingName,
    isUniqueNameEntered,
    suggestions: holderSuggestions,
  } = useProfileNameValidation('', user?.id, { forNewAccount: true });
  const [newHandle, setNewHandle] = useState('');
  const [newAvatarUrl, setNewAvatarUrl] = useState('');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [handleManuallyEdited, setHandleManuallyEdited] = useState(false);
  const [switchingId, setSwitchingId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open || !user) return;
    setError('');
    setShowCreateForm(false);
    setNewName('');
    setNewHandle('');
    setNewAvatarUrl('');
    setHandleManuallyEdited(false);
    setLoading(true);
    api
      .getMyAccounts()
      .then((res) => setAccounts(res.accounts))
      .catch((err) => setError(err instanceof Error ? err.message : 'Could not load your accounts'))
      .finally(() => setLoading(false));
  }, [open, user?.id, setNewName]);

  // Keep Holder Name automatically synced with Profile Name unless user manually customized it
  useEffect(() => {
    if (!showCreateForm || handleManuallyEdited) return;
    const derived = slugifyHandleFromName(newName);
    if (!derived) {
      setNewHandle('');
      return;
    }
    const preferred =
      holderSuggestions.length > 0 && holderSuggestions[0].startsWith(derived.split('_')[0] || '')
        ? holderSuggestions[0]
        : derived;
    setNewHandle(sanitizeHolderHandle(preferred));
  }, [newName, holderSuggestions, handleManuallyEdited, showCreateForm]);

  if (!open || !user) return null;

  const handleSelectAccount = async (account: ChannelProfile) => {
    setError('');
    setSwitchingId(account.id);
    try {
      const res = await api.switchMyAccount(account.id);
      setStoredToken(res.token);
      setAccounts(res.accounts);
      await onSwitched(res.user);
      onToast(`Switched to ${res.user.name}`);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not switch account');
    } finally {
      setSwitchingId(null);
    }
  };

  const handleUploadNewAvatar = async (file: File) => {
    setUploadingAvatar(true);
    setError('');
    try {
      const res = await api.uploadFile(file);
      setNewAvatarUrl(res.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload profile photo');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleCreateSubAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isUniqueNameEntered || nameError) {
      setError(
        nameError ||
          'Please enter a unique channel name before publishing.'
      );
      return;
    }
    setError('');
    setCreating(true);
    try {
      const cleanHandle = sanitizeHolderHandle(newHandle);
      const res = await api.createSubAccount({
        name: newName.trim(),
        handle: cleanHandle || undefined,
        avatarUrl: newAvatarUrl || undefined,
      });
      setStoredToken(res.token);
      setAccounts(res.accounts);
      await onSwitched(res.user);
      onToast(`New account created under ${user.email}: ${res.user.name}`);
      setNewName('');
      setNewHandle('');
      setNewAvatarUrl('');
      setHandleManuallyEdited(false);
      setShowCreateForm(false);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create new account');
    } finally {
      setCreating(false);
    }
  };

  const canPublishNewAccount = isUniqueNameEntered && !creating && !uploadingAvatar && !checkingName;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#181818] border border-white/10 p-5 shadow-2xl max-h-[90vh] overflow-y-auto space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-red-600/20 border border-red-500/30 flex items-center justify-center shrink-0">
              <Users className="w-4 h-4 text-red-400" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Switch Account</h2>
              <p className="text-xs text-neutral-400 truncate max-w-[230px]">{user.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-neutral-400 hover:text-white hover:bg-white/10 cursor-pointer"
            aria-label="Close switch account dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="text-xs text-neutral-300 bg-[#0f0f0f] border border-white/10 rounded-xl px-3.5 py-2.5 flex items-start gap-2 leading-relaxed">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <span>
            Only accounts created under <span className="text-white font-semibold">{user.email}</span> are visible here. Nobody else can access or view your accounts.
          </span>
        </div>

        {error && (
          <div className="px-3 py-2.5 rounded-lg bg-red-500/15 border border-red-500/30 text-red-300 text-xs">
            {error}
          </div>
        )}

        <div className="space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400 px-1">
            Your Accounts ({accounts.length})
          </div>

          {loading ? (
            <div className="py-6 text-center text-xs text-neutral-400">Loading your accounts...</div>
          ) : (
            <div className="space-y-1.5">
              {accounts.map((acc) => {
                const isActive = acc.id === user.id;
                const isSwitching = switchingId === acc.id;
                const displayHandle = sanitizeHolderHandle(acc.handle) || acc.handle.replace(/@+/g, '');
                return (
                  <button
                    key={acc.id}
                    type="button"
                    disabled={Boolean(switchingId)}
                    onClick={() => handleSelectAccount(acc)}
                    className={`w-full min-h-[56px] p-3 rounded-xl border flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-white/10 border-white/25'
                        : 'bg-[#0f0f0f] hover:bg-white/5 border-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <MediaImage
                        src={acc.avatarUrl}
                        alt={acc.name}
                        fallbackType="avatar"
                        className="w-10 h-10 rounded-full object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-white flex items-center gap-1.5 min-w-0">
                          <span className="truncate">{acc.name}</span>
                          <VerifiedBadge verified={acc.isVerified} size="xs" />
                        </div>
                        <div className="text-xs text-neutral-400 truncate">
                          @{displayHandle} · {acc.videoCount} uploads
                        </div>
                      </div>
                    </div>
                    {isSwitching ? (
                      <span className="text-xs font-semibold text-sky-400 shrink-0">Switching...</span>
                    ) : isActive ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[11px] font-semibold text-emerald-300 shrink-0">
                        <Check className="w-3.5 h-3.5" />
                        Active
                      </span>
                    ) : (
                      <span className="text-xs font-semibold text-sky-400 shrink-0">Switch</span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {!showCreateForm ? (
          <button
            type="button"
            onClick={() => {
              setNewName('');
              setNewHandle('');
              setNewAvatarUrl('');
              setHandleManuallyEdited(false);
              setError('');
              setShowCreateForm(true);
            }}
            className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create New Account (Same Gmail)</span>
          </button>
        ) : (
          <form
            onSubmit={handleCreateSubAccount}
            className="p-4 rounded-xl bg-[#0f0f0f] border border-white/10 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                New Account under {user.email}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowCreateForm(false);
                  setNewName('');
                  setNewHandle('');
                  setNewAvatarUrl('');
                  setHandleManuallyEdited(false);
                }}
                className="text-xs text-neutral-400 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
            </div>

            {/* Optional User-Uploaded Profile Photo (or Initials Avatar fallback) */}
            <div className="flex items-center gap-3">
              <MediaImage
                src={newAvatarUrl}
                alt={newName || 'New Account'}
                fallbackType="avatar"
                className="w-12 h-12 rounded-full object-cover border border-white/15 shrink-0"
              />
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (f) void handleUploadNewAvatar(f);
                }}
                className="hidden"
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={uploadingAvatar}
                  onClick={() => avatarInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-full bg-[#222228] hover:bg-[#2d2d35] border border-white/10 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>{uploadingAvatar ? 'Uploading...' : 'Upload Photo'}</span>
                </button>
                {newAvatarUrl && (
                  <button
                    type="button"
                    onClick={() => setNewAvatarUrl('')}
                    className="text-xs text-neutral-400 hover:text-white cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-300 mb-1">
                Channel / Profile Name <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={60}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Suresh Sharma"
                className={`w-full px-3 py-2 rounded-lg border text-sm text-white outline-none transition-colors ${
                  nameError
                    ? 'bg-red-500/10 border-red-500 focus:border-red-500'
                    : isUniqueNameEntered
                      ? 'bg-emerald-500/15 border-emerald-500 focus:border-emerald-400'
                      : 'bg-[#181818] border-white/10 focus:border-white/40'
                }`}
              />
              {nameError ? (
                <div className="mt-1.5 flex items-center gap-1.5 text-xs text-red-400 font-bold bg-red-500/10 border border-red-500/40 px-2.5 py-1.5 rounded-lg">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 text-red-400" />
                  <span>{nameError}</span>
                </div>
              ) : isUniqueNameEntered ? (
                <div className="mt-1.5 flex items-center gap-1.5 text-xs text-emerald-400 font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Unique channel name available</span>
                </div>
              ) : null}
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-300 mb-1">
                Holder Name
              </label>
              <div className="flex items-center bg-[#181818] border border-white/10 rounded-lg overflow-hidden focus-within:border-white/40">
                <span className="px-3 py-2 bg-[#232329] border-r border-white/10 text-neutral-300 text-sm font-mono select-none shrink-0">
                  @
                </span>
                <input
                  type="text"
                  maxLength={32}
                  value={newHandle.replace(/@+/g, '')}
                  onChange={(e) => {
                    setHandleManuallyEdited(true);
                    setNewHandle(sanitizeHolderHandle(e.target.value));
                  }}
                  placeholder="suresh_sharma"
                  className="flex-1 bg-transparent px-2.5 py-2 text-sm text-white outline-none font-mono"
                />
              </div>
              {holderSuggestions.length > 0 && (
                <div className="mt-2 space-y-1">
                  <div className="text-[11px] font-semibold text-neutral-400 flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-sky-400" />
                    <span>Holder Name suggestions (1-tap):</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {holderSuggestions.map((sug) => {
                      const cleanSug = sanitizeHolderHandle(sug);
                      if (!cleanSug) return null;
                      return (
                        <button
                          key={cleanSug}
                          type="button"
                          onClick={() => {
                            setHandleManuallyEdited(true);
                            setNewHandle(cleanSug);
                          }}
                          className="px-2 py-0.5 rounded-md bg-[#222228] hover:bg-sky-500/20 border border-white/10 hover:border-sky-400/40 text-[11px] text-sky-300 font-mono transition-colors cursor-pointer"
                        >
                          @{cleanSug}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
            <button
              type="submit"
              disabled={!canPublishNewAccount}
              className={`w-full min-h-[44px] py-2.5 rounded-lg text-xs font-bold transition-colors ${
                canPublishNewAccount
                  ? 'bg-red-600 hover:bg-red-500 text-white cursor-pointer shadow-lg'
                  : 'bg-white text-black opacity-90 cursor-not-allowed'
              }`}
            >
              {creating ? 'Publishing...' : 'Publish'}
            </button>
          </form>
        )}

        <div className="pt-2 border-t border-white/10">
          <button
            type="button"
            onClick={() => {
              onClose();
              onLogout();
            }}
            className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-[#242424] hover:bg-[#2f2f2f] text-neutral-200 text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4 text-red-400" />
            <span>Logout to sign in with another Gmail</span>
          </button>
        </div>
      </div>
    </div>
  );
}
