import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BadgeCheck,
  BellRing,
  Check,
  Copy,
  CreditCard,
  Download,
  Globe,
  Phone,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { AuthUser, FamilyMember, UserSettings } from '../types';
import { ALL_COUNTRIES } from '../lib/countries';
import { api } from '../lib/api';
import { getSubscriptionRemainingDays, hasActiveSubscription } from '../lib/subscription';
import { VerifiedBadge } from './VerifiedBadge';
import { buildUniversalUpiPayUri, DynamicUpiQrCard } from './DynamicUpiQrCard';

export type AccountPanelType = 'location' | 'family' | 'data' | 'memberships' | null;

const PLAN_CONFIG = [
  {
    id: 'student' as const,
    rank: 1,
    title: 'Student Plan',
    priceInr: 79,
    desc: 'ZetFlix Blue Tick, zero ads & 1080p Prime HD for students.',
  },
  {
    id: 'individual' as const,
    rank: 2,
    title: 'Individual Membership',
    priceInr: 129,
    desc: 'Full ZetFlix Blue Tick, zero ads & Double HD on one personal account.',
  },
  {
    id: 'family' as const,
    rank: 3,
    title: 'Family Plan (Up to 5 members)',
    priceInr: 189,
    desc: 'ZetFlix Blue Tick & ad-free streaming shared across Family Center.',
  },
];

const MERCHANT_PAYOUT_PHONE = '+91 8149294146';

interface AccountPanelsModalProps {
  panel: AccountPanelType;
  user: AuthUser | null;
  activeSettings: UserSettings;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<UserSettings>) => Promise<void>;
  onUserUpdated?: (user: AuthUser) => void;
  onOpenAuth: () => void;
  onToast: (msg: string) => void;
}

export function AccountPanelsModal({
  panel,
  user,
  activeSettings,
  onClose,
  onUpdateSettings,
  onUserUpdated,
  onOpenAuth,
  onToast,
}: AccountPanelsModalProps) {
  const [countrySearch, setCountrySearch] = useState('');
  const [memberName, setMemberName] = useState('');
  const [memberRole, setMemberRole] = useState<'Teen' | 'Kid'>('Teen');
  const [clearingHistory, setClearingHistory] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<'student' | 'individual' | 'family'>(
    activeSettings.membershipPlan !== 'none' ? activeSettings.membershipPlan : 'individual'
  );
  const [billingMode, setBillingMode] = useState<'one_time' | 'autopay'>(
    activeSettings.membershipBillingMode === 'one_time' ? 'one_time' : 'autopay'
  );
  const [durationDays, setDurationDays] = useState<number>(30);
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null);
  const [screenshotPreview, setScreenshotPreview] = useState<string>('');
  const [uploadedScreenshotUrl, setUploadedScreenshotUrl] = useState<string>('');
  const [uploadingScreenshot, setUploadingScreenshot] = useState(false);
  const [processingBilling, setProcessingBilling] = useState(false);

  const filteredCountries = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    if (!q) return ALL_COUNTRIES;
    return ALL_COUNTRIES.filter((c) => c.toLowerCase().includes(q));
  }, [countrySearch]);

  if (!panel) return null;

  const handleAddFamilyMember = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = memberName.trim();
    if (!trimmed) return;
    const nextMember: FamilyMember = {
      id: `fam_${Date.now()}`,
      name: trimmed,
      role: memberRole,
    };
    const nextList = [...(activeSettings.familyMembers ?? []), nextMember];
    await onUpdateSettings({ familyMembers: nextList });
    setMemberName('');
    onToast(`${trimmed} added to Family Center`);
  };

  const handleRemoveFamilyMember = async (id: string) => {
    const nextList = (activeSettings.familyMembers ?? []).filter((m) => m.id !== id);
    await onUpdateSettings({ familyMembers: nextList });
    onToast('Removed from Family Center');
  };

  const handleDownloadData = async () => {
    let historyItems: unknown[] = [];
    if (user) {
      try {
        const res = await api.getHistory();
        historyItems = res.history;
      } catch {
        historyItems = [];
      }
    }
    const payload = {
      exportedAt: new Date().toISOString(),
      platform: 'ZetFlix',
      account: user
        ? {
            id: user.id,
            name: user.name,
            handle: user.handle,
            email: user.email,
            subscriberCount: user.subscriberCount,
          }
        : 'Guest Session',
      settings: activeSettings,
      watchHistory: historyItems,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zetflix-data-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onToast('Downloaded your ZetFlix data');
  };

  const handleClearHistory = async () => {
    if (!user) {
      onToast('Login to manage saved watch history');
      return;
    }
    setClearingHistory(true);
    try {
      await api.clearHistory();
      onToast('Watch history cleared');
    } catch {
      onToast('Could not clear watch history');
    } finally {
      setClearingHistory(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-2xl bg-[#181818] border border-white/10 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            {panel === 'location' && <Globe className="w-5 h-5 text-sky-400" />}
            {panel === 'family' && <Users className="w-5 h-5 text-emerald-400" />}
            {panel === 'data' && <ShieldCheck className="w-5 h-5 text-amber-400" />}
            {panel === 'memberships' && <CreditCard className="w-5 h-5 text-red-400" />}
            <h2 className="text-base font-bold text-white">
              {panel === 'location' && 'Choose your location'}
              {panel === 'family' && 'Family Center'}
              {panel === 'data' && 'Your data in ZetFlix'}
              {panel === 'memberships' && 'Purchases and memberships'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-white/10 cursor-pointer"
            aria-label="Close dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Panel Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {panel === 'location' && (
            <>
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#0f0f0f] border border-white/10">
                <Search className="w-4 h-4 text-neutral-400 shrink-0" />
                <input
                  type="text"
                  value={countrySearch}
                  onChange={(e) => setCountrySearch(e.target.value)}
                  placeholder={`Search all ${ALL_COUNTRIES.length} countries...`}
                  className="flex-1 bg-transparent text-sm text-white placeholder:text-neutral-500 outline-none"
                />
                {countrySearch && (
                  <button
                    type="button"
                    onClick={() => setCountrySearch('')}
                    className="text-neutral-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="text-xs text-neutral-400 flex items-center justify-between">
                <span>Current country: <strong className="text-white">{activeSettings.location}</strong></span>
                <span className="tabular-nums">{filteredCountries.length} countries</span>
              </div>

              <div className="max-h-80 overflow-y-auto rounded-xl border border-white/10 divide-y divide-white/5 bg-[#0f0f0f]">
                {filteredCountries.length === 0 ? (
                  <div className="p-6 text-center text-xs text-neutral-400">
                    No matching countries found.
                  </div>
                ) : (
                  filteredCountries.map((country) => {
                    const selected = activeSettings.location === country;
                    return (
                      <button
                        key={country}
                        type="button"
                        onClick={async () => {
                          await onUpdateSettings({ location: country });
                          onClose();
                        }}
                        className={`w-full px-4 py-2.5 flex items-center justify-between text-left text-sm transition-colors cursor-pointer ${
                          selected
                            ? 'bg-white/10 text-white font-semibold'
                            : 'text-neutral-300 hover:bg-white/5 hover:text-white'
                        }`}
                      >
                        <span>{country}</span>
                        {selected && <Check className="w-4 h-4 text-red-500 shrink-0" />}
                      </button>
                    );
                  })
                )}
              </div>
            </>
          )}

          {panel === 'family' && (
            <>
              <p className="text-xs text-neutral-400 leading-relaxed">
                Manage supervised teen and kid experiences, set daily screen-time reminders, and control content filters across ZetFlix.
              </p>

              <div className="p-4 rounded-xl bg-[#0f0f0f] border border-white/10 space-y-3">
                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <div>
                    <div className="text-sm font-semibold text-white">Restricted Mode</div>
                    <div className="text-xs text-neutral-400">
                      Hide potentially mature videos and live streams for family viewing.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={Boolean(activeSettings.restrictedMode)}
                    onChange={(e) => onUpdateSettings({ restrictedMode: e.target.checked })}
                    className="w-5 h-5 accent-red-600 rounded cursor-pointer shrink-0"
                  />
                </label>

                <div className="pt-3 border-t border-white/10">
                  <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                    Daily Screen Time Reminder
                  </label>
                  <select
                    value={activeSettings.screenTimeLimitMins ?? 0}
                    onChange={(e) =>
                      onUpdateSettings({ screenTimeLimitMins: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#181818] border border-white/10 text-sm text-white outline-none"
                  >
                    <option value={0}>Off (No limit)</option>
                    <option value={30}>30 minutes</option>
                    <option value={60}>1 hour</option>
                    <option value={90}>1 hour 30 minutes</option>
                    <option value={120}>2 hours</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="text-xs font-semibold text-neutral-300 uppercase tracking-wider">
                  Linked Family Profiles ({(activeSettings.familyMembers ?? []).length})
                </div>

                {(activeSettings.familyMembers ?? []).length === 0 ? (
                  <div className="p-4 rounded-xl bg-[#0f0f0f] border border-white/10 text-xs text-neutral-400 text-center">
                    No supervised Teen or Kid profiles added yet.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {(activeSettings.familyMembers ?? []).map((member) => (
                      <div
                        key={member.id}
                        className="flex items-center justify-between p-3 rounded-xl bg-[#0f0f0f] border border-white/10"
                      >
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-emerald-600/20 text-emerald-300 flex items-center justify-center text-xs font-bold">
                            {member.name.slice(0, 1).toUpperCase()}
                          </div>
                          <div>
                            <div className="text-sm font-semibold text-white">{member.name}</div>
                            <div className="text-xs text-neutral-400">{member.role} supervision</div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveFamilyMember(member.id)}
                          className="p-1.5 rounded-lg text-neutral-400 hover:text-red-400 hover:bg-white/5 cursor-pointer"
                          aria-label="Remove family profile"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <form onSubmit={handleAddFamilyMember} className="flex flex-wrap gap-2 pt-1">
                  <input
                    type="text"
                    required
                    value={memberName}
                    onChange={(e) => setMemberName(e.target.value)}
                    placeholder="Child or teen name"
                    className="flex-1 min-w-[150px] px-3 py-2 rounded-lg bg-[#0f0f0f] border border-white/10 text-sm text-white outline-none"
                  />
                  <select
                    value={memberRole}
                    onChange={(e) => setMemberRole(e.target.value as 'Teen' | 'Kid')}
                    className="px-3 py-2 rounded-lg bg-[#0f0f0f] border border-white/10 text-sm text-white outline-none"
                  >
                    <option value="Teen">Teen</option>
                    <option value="Kid">Kid</option>
                  </select>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-white text-black hover:bg-neutral-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </button>
                </form>
              </div>
            </>
          )}

          {panel === 'data' && (
            <>
              <div className="p-4 rounded-xl bg-[#0f0f0f] border border-white/10 space-y-2">
                <div className="text-xs text-neutral-400">Account status</div>
                <div className="text-sm font-bold text-white">
                  {user ? `${user.name} (@${user.handle.replace(/@+/g, '')})` : 'Guest browser session'}
                </div>
                <div className="text-xs text-neutral-400">
                  Location: <span className="text-neutral-200">{activeSettings.location}</span> · Quality:{' '}
                  <span className="text-neutral-200">{activeSettings.defaultQuality}</span>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#0f0f0f] border border-white/10 divide-y divide-white/10">
                <label className="flex items-center justify-between gap-3 pb-3 cursor-pointer">
                  <div>
                    <div className="text-sm font-medium text-white">ZetFlix Watch History</div>
                    <div className="text-xs text-neutral-400">
                      {activeSettings.pauseHistory ? 'Paused — not saving new views' : 'Saving watched videos'}
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={!activeSettings.pauseHistory}
                    onChange={(e) => onUpdateSettings({ pauseHistory: !e.target.checked })}
                    className="w-5 h-5 accent-red-600 rounded cursor-pointer shrink-0"
                  />
                </label>

                <label className="flex items-center justify-between gap-3 pt-3 cursor-pointer">
                  <div>
                    <div className="text-sm font-medium text-white">Private Subscriptions</div>
                    <div className="text-xs text-neutral-400">
                      Keep channels you subscribe to hidden from others
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={activeSettings.privateSubscriptions}
                    onChange={(e) => onUpdateSettings({ privateSubscriptions: e.target.checked })}
                    className="w-5 h-5 accent-red-600 rounded cursor-pointer shrink-0"
                  />
                </label>
              </div>

              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={handleDownloadData}
                  className="flex-1 min-w-[180px] py-2.5 px-4 rounded-xl bg-white text-black hover:bg-neutral-200 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Download My ZetFlix Data</span>
                </button>
                <button
                  type="button"
                  disabled={clearingHistory}
                  onClick={handleClearHistory}
                  className="py-2.5 px-4 rounded-xl bg-[#272727] hover:bg-[#383838] text-xs font-semibold text-red-300 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{clearingHistory ? 'Clearing...' : 'Clear Watch History'}</span>
                </button>
              </div>
            </>
          )}

          {panel === 'memberships' &&
            (() => {
              const isSubscribed = hasActiveSubscription(activeSettings);
              const remainingDays = getSubscriptionRemainingDays(activeSettings);
              const currentPlanObj = PLAN_CONFIG.find(
                (p) => p.id === activeSettings.membershipPlan
              );
              const chosenPlanObj =
                PLAN_CONFIG.find((p) => p.id === selectedPlan) ?? PLAN_CONFIG[1];
              const monthsMultiplier =
                billingMode === 'autopay'
                  ? 1
                  : durationDays === 7
                    ? 0.35
                    : durationDays === 90
                      ? 3
                      : durationDays === 365
                        ? 10
                        : 1;
              const checkoutAmountInr = Math.max(
                1,
                Math.round(chosenPlanObj.priceInr * monthsMultiplier)
              );
              const upiUri = buildUniversalUpiPayUri({
                upiId: 'surajsharma90046-2@oksbi',
                recipientName: 'Suraj Sharma',
                amountInr: checkoutAmountInr,
                planTitle: chosenPlanObj.title,
                billingMode,
              });

              const handleScreenshotSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
                const f = e.target.files?.[0];
                if (!f) return;
                setScreenshotFile(f);
                setScreenshotPreview(URL.createObjectURL(f));
                setUploadedScreenshotUrl('');
                setUploadingScreenshot(true);
                try {
                  const uploaded = await api.uploadFile(f);
                  setUploadedScreenshotUrl(uploaded.url);
                  setScreenshotPreview(uploaded.url);
                  onToast('Payment screenshot uploaded!');
                } catch (err) {
                  onToast(err instanceof Error ? err.message : 'Screenshot upload failed');
                } finally {
                  setUploadingScreenshot(false);
                }
              };

              const handleCheckout = async () => {
                if (!user) {
                  onClose();
                  onOpenAuth();
                  onToast('Please login first to activate your ZetFlix Blue Tick & plan');
                  return;
                }
                if (!screenshotFile && !uploadedScreenshotUrl) {
                  onToast('Please upload your payment screenshot first for verification.');
                  return;
                }
                setProcessingBilling(true);
                try {
                  let finalScreenshotUrl = uploadedScreenshotUrl;
                  if (!finalScreenshotUrl && screenshotFile) {
                    const uploaded = await api.uploadFile(screenshotFile);
                    finalScreenshotUrl = uploaded.url;
                  }
                  if (!finalScreenshotUrl) {
                    onToast('Please attach a valid payment screenshot.');
                    return;
                  }
                  await api.submitMembershipPayment({
                    plan: selectedPlan,
                    billingMode,
                    durationDays: billingMode === 'autopay' ? 30 : durationDays,
                    screenshotUrl: finalScreenshotUrl,
                  });
                  setScreenshotFile(null);
                  setScreenshotPreview('');
                  setUploadedScreenshotUrl('');
                  onToast('Payment screenshot submitted! Admin will verify it and unlock your Blue Tick.');
                  onClose();
                } catch (err) {
                  onToast(err instanceof Error ? err.message : 'Submission failed');
                } finally {
                  setProcessingBilling(false);
                }
              };

              const handleRequestNotice = async () => {
                if (!user) return;
                setProcessingBilling(true);
                try {
                  const res = await api.requestRenewalNotice();
                  onUserUpdated?.(res.user);
                  onToast('Auto-Pay renewal notification sent! Click Yes below only if you want to renew.');
                } catch (err) {
                  onToast(err instanceof Error ? err.message : 'Could not send renewal notice');
                } finally {
                  setProcessingBilling(false);
                }
              };

              const handleRespondRenewal = async (approve: boolean) => {
                if (!user) return;
                setProcessingBilling(true);
                try {
                  const res = await api.respondRenewal({ approve });
                  onUserUpdated?.(res.user);
                  onToast(
                    res.approved
                      ? `Auto-Pay renewal approved! Plan extended 30 days (${MERCHANT_PAYOUT_PHONE}).`
                      : 'Auto-Pay turned off. No amount was deducted.'
                  );
                } catch (err) {
                  onToast(err instanceof Error ? err.message : 'Could not update auto-pay');
                } finally {
                  setProcessingBilling(false);
                }
              };

              return (
                <>
                  {/* Current Subscription & Blue Tick Status */}
                  <div className="p-4 rounded-xl bg-gradient-to-br from-sky-600/20 via-[#151518] to-red-600/15 border border-sky-500/35 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold text-sky-400 uppercase tracking-wider flex items-center gap-1.5">
                          <BadgeCheck className="w-4 h-4" />
                          <span>ZetFlix Verification & Ad-Free</span>
                        </div>
                        <div className="text-base font-bold text-white mt-1 flex items-center gap-1.5 flex-wrap">
                          <span>
                            {isSubscribed && currentPlanObj
                              ? `${currentPlanObj.title} Active`
                              : 'No active subscription'}
                          </span>
                          <VerifiedBadge verified={isSubscribed} size="sm" />
                        </div>
                      </div>
                      {isSubscribed && (
                        <button
                          type="button"
                          onClick={async () => {
                            await onUpdateSettings({
                              membershipPlan: 'none',
                              membershipBillingMode: 'one_time',
                              membershipExpiresAt: '',
                              membershipAutoPayPendingApproval: false,
                              defaultQuality: 'Auto',
                            });
                            onToast('Subscription cancelled. Blue Tick & Ad-Free deactivated.');
                          }}
                          className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-semibold text-white cursor-pointer shrink-0"
                        >
                          Cancel Plan
                        </button>
                      )}
                    </div>

                    {isSubscribed ? (
                      <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-200">
                        <span className="px-2.5 py-1 rounded-full bg-sky-500/20 text-sky-300 font-semibold">
                          Blue Tick Active
                        </span>
                        <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 font-semibold">
                          0 Ads (Ad-Free)
                        </span>
                        <span className="px-2.5 py-1 rounded-full bg-white/10 text-white font-semibold tabular-nums">
                          {remainingDays} {remainingDays === 1 ? 'day' : 'days'} left
                        </span>
                        <span className="px-2.5 py-1 rounded-full bg-white/10 text-neutral-300">
                          {activeSettings.membershipBillingMode === 'autopay'
                            ? 'Monthly Auto-Pay'
                            : '1 Month / One-Time'}
                        </span>
                      </div>
                    ) : (
                      <p className="text-xs text-neutral-300">
                        Get your verified ZetFlix Blue Tick, zero ads across videos & home feed, and 1080p 60 Prime HD for the exact duration of your plan.
                      </p>
                    )}

                    {isSubscribed &&
                      activeSettings.membershipBillingMode === 'autopay' &&
                      !activeSettings.membershipAutoPayPendingApproval && (
                        <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] text-neutral-300">
                            Auto-Pay asks via notification before charging.
                          </span>
                          <button
                            type="button"
                            disabled={processingBilling}
                            onClick={handleRequestNotice}
                            className="px-3 py-1.5 rounded-full bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/40 text-amber-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                          >
                            <BellRing className="w-3.5 h-3.5" />
                            <span>Send Renewal Notice</span>
                          </button>
                        </div>
                      )}
                  </div>

                  {/* Pending Auto-Pay Notification Consent Card */}
                  {activeSettings.membershipAutoPayPendingApproval && (
                    <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-400/50 space-y-3">
                      <div className="flex items-start gap-2.5">
                        <BellRing className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-white">
                            Auto-Pay Renewal Confirmation Required
                          </h3>
                          <p className="text-xs text-neutral-200 mt-0.5 leading-relaxed">
                            Your monthly renewal for{' '}
                            <strong>{currentPlanObj?.title ?? 'ZetFlix Plan'}</strong> (₹
                            {currentPlanObj?.priceInr ?? 129}) to{' '}
                            <strong>{MERCHANT_PAYOUT_PHONE}</strong> is ready. Money will ONLY be processed when you click <strong>Yes</strong>.
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={processingBilling}
                          onClick={() => handleRespondRenewal(true)}
                          className="flex-1 min-w-[140px] py-2 px-3 rounded-full bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-bold cursor-pointer"
                        >
                          Yes, Approve & Pay ₹{currentPlanObj?.priceInr ?? 129}
                        </button>
                        <button
                          type="button"
                          disabled={processingBilling}
                          onClick={() => handleRespondRenewal(false)}
                          className="py-2 px-4 rounded-full bg-[#272727] hover:bg-[#383838] text-xs font-semibold text-white cursor-pointer"
                        >
                          No, Turn Off Auto-Pay
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Plan Selection & Upgrade Options */}
                  <div className="space-y-2.5">
                    <div className="text-xs font-semibold text-neutral-300 uppercase tracking-wider">
                      Choose or Upgrade Plan
                    </div>
                    {PLAN_CONFIG.map((plan) => {
                      const isActive =
                        isSubscribed && activeSettings.membershipPlan === plan.id;
                      const isSelected = selectedPlan === plan.id;
                      const isUpgrade =
                        isSubscribed &&
                        currentPlanObj !== undefined &&
                        plan.rank > currentPlanObj.rank;

                      return (
                        <div
                          key={plan.id}
                          onClick={() => setSelectedPlan(plan.id)}
                          className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-white/10 border-sky-400'
                              : isActive
                                ? 'bg-white/5 border-emerald-500/50'
                                : 'bg-[#0f0f0f] border-white/10 hover:border-white/25'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-white flex items-center gap-1.5 flex-wrap">
                              <span>{plan.title}</span>
                              {isActive && (
                                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                                  Active
                                </span>
                              )}
                              {isUpgrade && (
                                <span className="px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 text-[10px] font-bold">
                                  Upgrade
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-neutral-400 mt-0.5">{plan.desc}</div>
                            <div className="text-xs font-semibold text-sky-400 mt-1">
                              ₹{plan.priceInr} / month
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedPlan(plan.id);
                            }}
                            className={`px-3.5 py-1.5 rounded-full text-xs font-bold shrink-0 cursor-pointer ${
                              isSelected
                                ? 'bg-sky-500 text-black'
                                : isUpgrade
                                  ? 'bg-amber-400 text-black'
                                  : 'bg-white/15 text-white hover:bg-white/25'
                            }`}
                          >
                            {isSelected
                              ? 'Selected'
                              : isUpgrade
                                ? 'Upgrade'
                                : isActive
                                  ? 'Renew'
                                  : 'Choose'}
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  {/* Billing Mode + Direct Payout Checkout */}
                  <div className="p-4 rounded-xl bg-[#0f0f0f] border border-white/10 space-y-3.5">
                    <div>
                      <div className="text-xs font-semibold text-neutral-300 mb-2">
                        Choose Billing Mode
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setBillingMode('one_time')}
                          className={`p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                            billingMode === 'one_time'
                              ? 'bg-white/10 border-sky-400'
                              : 'bg-[#181818] border-white/10'
                          }`}
                        >
                          <div className="text-xs font-bold text-white">1 Month / Fixed Pack</div>
                          <div className="text-[11px] text-neutral-400 mt-0.5">
                            No automatic renewal. Valid only for chosen duration.
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setBillingMode('autopay');
                            setDurationDays(30);
                          }}
                          className={`p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                            billingMode === 'autopay'
                              ? 'bg-white/10 border-sky-400'
                              : 'bg-[#181818] border-white/10'
                          }`}
                        >
                          <div className="text-xs font-bold text-white">Monthly Auto-Pay</div>
                          <div className="text-[11px] text-neutral-400 mt-0.5">
                            Sends notification first; charges only after you click Yes.
                          </div>
                        </button>
                      </div>
                    </div>

                    {billingMode === 'one_time' && (
                      <div>
                        <div className="text-xs font-semibold text-neutral-300 mb-1.5">
                          Plan Duration
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {[
                            { days: 7, label: '7 Days' },
                            { days: 30, label: '30 Days (1 Month)' },
                            { days: 90, label: '90 Days (3 Months)' },
                            { days: 365, label: '365 Days (1 Year)' },
                          ].map((opt) => (
                            <button
                              key={opt.days}
                              type="button"
                              onClick={() => setDurationDays(opt.days)}
                              className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                                durationDays === opt.days
                                  ? 'bg-white text-black'
                                  : 'bg-[#202020] text-neutral-300 hover:bg-[#2a2a2a]'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Direct Bank / UPI Payout Destination & Dynamic QR Code */}
                    <div className="p-4 rounded-xl bg-[#181818] border border-emerald-500/35 space-y-3">
                      <div className="text-xs font-bold text-emerald-400 uppercase tracking-wider">
                        Scan & Pay via UPI / QR ({billingMode === 'autopay' ? `₹${checkoutAmountInr}/mo Auto-Pay` : `₹${checkoutAmountInr}`})
                      </div>

                      <DynamicUpiQrCard
                        recipientName="Suraj Sharma"
                        upiId="surajsharma90046-2@oksbi"
                        amountInr={checkoutAmountInr}
                        planTitle={chosenPlanObj.title}
                        billingMode={billingMode}
                        qrCodeFallbackUrl="/assets/aistudio/GooglePay_QR_50b843e7.png"
                      />

                      <div className="space-y-2 pt-1">
                        <div className="flex items-center justify-between text-xs bg-[#0f0f0f] px-3 py-2 rounded-lg border border-white/10">
                          <div>
                            <span className="text-neutral-400">Recipient:</span>{' '}
                            <strong className="text-white">Suraj Sharma</strong>
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-xs bg-[#0f0f0f] px-3 py-2 rounded-lg border border-white/10">
                          <div className="truncate">
                            <span className="text-neutral-400">UPI ID:</span>{' '}
                            <strong className="text-white">surajsharma90046-2@oksbi</strong>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText('surajsharma90046-2@oksbi').catch(() => {});
                              onToast('Copied UPI ID: surajsharma90046-2@oksbi');
                            }}
                            className="px-2 py-1 rounded bg-[#272727] hover:bg-[#383838] text-[11px] font-semibold text-white cursor-pointer shrink-0 ml-2"
                          >
                            Copy
                          </button>
                        </div>

                        <div className="flex items-center justify-between text-xs bg-[#0f0f0f] px-3 py-2 rounded-lg border border-white/10">
                          <div>
                            <span className="text-neutral-400">Phone:</span>{' '}
                            <strong className="text-white">+91 8149294146</strong>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText('+91 8149294146').catch(() => {});
                                onToast('Copied Phone: +91 8149294146');
                              }}
                              className="px-2 py-1 rounded bg-[#272727] hover:bg-[#383838] text-[11px] font-semibold text-white cursor-pointer shrink-0"
                            >
                              Copy
                            </button>
                            <a
                              href={upiUri}
                              className="px-2.5 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-[11px] font-bold text-black flex items-center gap-1"
                            >
                              <span>Pay App</span>
                              <ArrowUpRight className="w-3 h-3" />
                            </a>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-2 pt-2 border-t border-white/10">
                        <label className="block text-xs font-medium text-neutral-300">
                          Upload Payment Screenshot <span className="text-red-400">*</span>
                        </label>
                        <div className="flex items-center gap-2">
                          <label className="flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-[#272727] hover:bg-[#383838] text-xs font-semibold text-white cursor-pointer border border-dashed border-sky-500/40">
                            <Download className="w-3.5 h-3.5 text-sky-400 rotate-180" />
                            <span>
                              {uploadingScreenshot
                                ? 'Uploading screenshot...'
                                : screenshotFile
                                  ? `Attached: ${screenshotFile.name}`
                                  : 'Tap to Upload Payment Screenshot'}
                            </span>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={handleScreenshotSelect}
                              className="hidden"
                            />
                          </label>
                        </div>
                        {screenshotPreview && (
                          <div className="flex items-center gap-2.5 p-2 rounded-lg bg-[#0f0f0f] border border-white/10">
                            <img
                              src={screenshotPreview}
                              alt="Payment Screenshot"
                              className="w-14 h-14 object-cover rounded border border-white/15 shrink-0"
                            />
                            <div className="text-[11px] text-emerald-400 font-medium flex-1">
                              {uploadingScreenshot
                                ? 'Uploading...'
                                : 'Screenshot attached! Submit below for verification.'}
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setScreenshotFile(null);
                                setScreenshotPreview('');
                                setUploadedScreenshotUrl('');
                              }}
                              className="p-1 text-neutral-400 hover:text-white cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={processingBilling || uploadingScreenshot}
                      onClick={handleCheckout}
                      className="w-full py-2.5 px-4 rounded-full bg-white text-black hover:bg-neutral-200 disabled:opacity-60 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4 text-sky-600" />
                      <span>
                        {processingBilling
                          ? 'Submitting Screenshot...'
                          : `Submit Screenshot · ₹${checkoutAmountInr} Verification`}
                      </span>
                    </button>
                  </div>

                  {!user && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenAuth();
                      }}
                      className="w-full py-2.5 rounded-xl bg-[#272727] hover:bg-[#383838] text-xs font-semibold text-white flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Login with Gmail to link Blue Tick & subscription</span>
                    </button>
                  )}
                </>
              );
            })()}
        </div>
      </div>
    </div>
  );
}
