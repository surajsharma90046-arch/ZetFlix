import { useMemo, useState } from 'react';
import {
  Check,
  CreditCard,
  Download,
  Globe,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { AuthUser, FamilyMember, UserSettings } from '../types';
import { ALL_COUNTRIES } from '../lib/countries';
import { api } from '../lib/api';

export type AccountPanelType = 'location' | 'family' | 'data' | 'memberships' | null;

interface AccountPanelsModalProps {
  panel: AccountPanelType;
  user: AuthUser | null;
  activeSettings: UserSettings;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<UserSettings>) => Promise<void>;
  onOpenAuth: () => void;
  onToast: (msg: string) => void;
}

export function AccountPanelsModal({
  panel,
  user,
  activeSettings,
  onClose,
  onUpdateSettings,
  onOpenAuth,
  onToast,
}: AccountPanelsModalProps) {
  const [countrySearch, setCountrySearch] = useState('');
  const [memberName, setMemberName] = useState('');
  const [memberRole, setMemberRole] = useState<'Teen' | 'Kid'>('Teen');
  const [clearingHistory, setClearingHistory] = useState(false);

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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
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
                  {user ? `${user.name} (@${user.handle})` : 'Guest browser session'}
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

          {panel === 'memberships' && (
            <>
              <div className="p-4 rounded-xl bg-gradient-to-br from-red-600/20 to-[#0f0f0f] border border-red-500/30">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-red-400 uppercase tracking-wider">
                      ZetFlix Premium
                    </div>
                    <div className="text-base font-bold text-white mt-0.5">
                      {activeSettings.membershipPlan === 'none'
                        ? 'No active membership'
                        : `${activeSettings.membershipPlan.charAt(0).toUpperCase() + activeSettings.membershipPlan.slice(1)} Plan Active`}
                    </div>
                  </div>
                  {activeSettings.membershipPlan !== 'none' && (
                    <button
                      type="button"
                      onClick={() => onUpdateSettings({ membershipPlan: 'none' })}
                      className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-semibold text-white cursor-pointer"
                    >
                      Cancel Plan
                    </button>
                  )}
                </div>
                <p className="text-xs text-neutral-300 mt-1.5">
                  Ad-free viewing, background playback, offline Shorts & 1080p HD downloads across all devices.
                </p>
              </div>

              <div className="space-y-2.5">
                {[
                  {
                    id: 'individual' as const,
                    title: 'Individual Membership',
                    price: '₹129 / month',
                    desc: 'Full ZetFlix Premium perks on one personal account.',
                  },
                  {
                    id: 'family' as const,
                    title: 'Family Plan (Up to 5 members)',
                    price: '₹189 / month',
                    desc: 'Share ZetFlix Premium with Family Center profiles.',
                  },
                  {
                    id: 'student' as const,
                    title: 'Student Plan',
                    price: '₹79 / month',
                    desc: 'Discounted membership for eligible students.',
                  },
                ].map((plan) => {
                  const isActive = activeSettings.membershipPlan === plan.id;
                  return (
                    <div
                      key={plan.id}
                      className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
                        isActive
                          ? 'bg-white/10 border-red-500/60'
                          : 'bg-[#0f0f0f] border-white/10'
                      }`}
                    >
                      <div>
                        <div className="text-sm font-bold text-white">{plan.title}</div>
                        <div className="text-xs text-neutral-400 mt-0.5">{plan.desc}</div>
                        <div className="text-xs font-semibold text-red-400 mt-1">{plan.price}</div>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await onUpdateSettings({
                            membershipPlan: plan.id,
                            defaultQuality: '1080p 60 Prime HD',
                          });
                          onToast('Subscription active! Double HD (1080p 60 Prime HD) unlocked.');
                        }}
                        className={`px-4 py-2 rounded-full text-xs font-bold shrink-0 cursor-pointer ${
                          isActive
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            : 'bg-white text-black hover:bg-neutral-200'
                        }`}
                      >
                        {isActive ? 'Active' : 'Choose'}
                      </button>
                    </div>
                  );
                })}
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
                  <span>Login to sync purchases to your account</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
