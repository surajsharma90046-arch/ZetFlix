import { useState, useRef, useEffect } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  BadgeCheck,
  Bell,
  CheckCheck,
  ChevronRight,
  Clock,
  Film,
  Globe,
  Laptop,
  LogOut,
  Menu,
  Mic,
  Plus,
  Radio,
  Search,
  Settings,
  ShieldCheck,
  Smartphone,
  SquarePen,
  Tablet,
  Users,
  Video,
  X,
  User,
} from 'lucide-react';
import type { ActiveView, AuthUser, NotificationItem, UserSettings } from '../types';
import type { AccountPanelType } from './AccountPanelsModal';
import { formatRelativeTime } from '../lib/format';
import { ZETFLIX_LOGO_URL } from '../lib/branding';
import { MediaImage } from './MediaImage';
import { VerifiedBadge } from './VerifiedBadge';

interface HeaderProps {
  user: AuthUser | null;
  location: string;
  searchQuery: string;
  deviceMode: UserSettings['interfaceMode'];
  detectedLabel: string;
  hideDeviceSwitcher?: boolean;
  notifications: NotificationItem[];
  onCycleDeviceMode: () => void;
  onSearchChange: (value: string) => void;
  onExecuteSearch: (query: string) => void;
  onNavigate: (view: ActiveView) => void;
  onOpenPanel: (panel: AccountPanelType) => void;
  onToggleSidebar: () => void;
  onOpenCreate: (tab: 'video' | 'short' | 'live' | 'post') => void;
  onOpenAuth: () => void;
  onOpenSwitchAccount: () => void;
  onOpenStudio?: () => void;
  onOpenPaymentModal?: () => void;
  onLogout: () => void;
  onSelectNotification: (item: NotificationItem) => void;
  onMarkAllNotificationsRead: () => void;
  onToast: (msg: string) => void;
}

export function Header({
  user,
  location,
  searchQuery,
  deviceMode,
  detectedLabel,
  hideDeviceSwitcher = false,
  notifications,
  onCycleDeviceMode,
  onSearchChange,
  onExecuteSearch,
  onNavigate,
  onOpenPanel,
  onToggleSidebar,
  onOpenCreate,
  onOpenAuth,
  onOpenSwitchAccount,
  onOpenStudio,
  onOpenPaymentModal,
  onLogout,
  onSelectNotification,
  onMarkAllNotificationsRead,
  onToast,
}: HeaderProps) {
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [createMenuOpen, setCreateMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [listening, setListening] = useState(false);

  const createRef = useRef<HTMLDivElement | null>(null);
  const accountRef = useRef<HTMLDivElement | null>(null);
  const notifRef = useRef<HTMLDivElement | null>(null);

  const isForcedMobile = deviceMode === 'android' || deviceMode === 'ios';
  const unreadCount = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (createRef.current && !createRef.current.contains(e.target as Node)) {
        setCreateMenuOpen(false);
      }
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const handleVoiceSearch = () => {
    const SpeechRec =
      (
        window as unknown as {
          SpeechRecognition?: new () => SpeechRecognitionLike;
          webkitSpeechRecognition?: new () => SpeechRecognitionLike;
        }
      ).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionLike })
        .webkitSpeechRecognition;

    if (!SpeechRec) {
      onToast('Voice search is not supported in this browser');
      return;
    }

    const recognition = new SpeechRec();
    recognition.lang = 'en-IN';
    recognition.onstart = () => setListening(true);
    recognition.onresult = (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => {
      const text = ev.results?.[0]?.[0]?.transcript ?? '';
      if (text) {
        onSearchChange(text);
        onExecuteSearch(text);
        setMobileSearchOpen(false);
      }
    };
    recognition.onerror = () => onToast('Could not hear clearly. Try again.');
    recognition.onend = () => setListening(false);
    recognition.start();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    onExecuteSearch(searchQuery.trim());
    setMobileSearchOpen(false);
  };

  const DeviceIcon =
    deviceMode === 'tablet'
      ? Tablet
      : deviceMode === 'android' || deviceMode === 'ios'
        ? Smartphone
        : Laptop;

  return (
    <>
      <header className="fixed top-0 left-0 right-0 z-40 h-14 bg-[#0f0f0f]/95 backdrop-blur-md border-b border-white/10 px-3 sm:px-4 flex items-center justify-between gap-3">
        {/* Left: Menu (Desktop) + ZetFlix Logo & Name + Device Switcher */}
        <div className="flex items-center gap-2.5 shrink-0">
          {!isForcedMobile && (
            <button
              type="button"
              onClick={onToggleSidebar}
              className="hidden md:flex items-center justify-center w-10 h-10 rounded-full hover:bg-white/10 text-white transition-colors cursor-pointer"
              aria-label="Toggle navigation sidebar"
            >
              <Menu className="w-5 h-5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="flex items-center gap-2 text-left whitespace-nowrap shrink-0 cursor-pointer"
          >
            <img
              src={ZETFLIX_LOGO_URL}
              alt="ZetFlix logo"
              className="w-8 h-8 rounded-lg object-cover shrink-0"
            />
            <span className="font-display text-lg font-extrabold tracking-tight text-white">
              Zet<span className="text-red-500">Flix</span>
            </span>
          </button>

          {!hideDeviceSwitcher && (
            <button
              type="button"
              onClick={onCycleDeviceMode}
              title="Switch adaptive layout (Auto / Android / iOS / Tablet / Desktop)"
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#202020] hover:bg-[#2c2c2c] border border-white/10 text-[11px] font-medium text-neutral-300 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <DeviceIcon className="w-3.5 h-3.5 text-neutral-300" />
              <span>{detectedLabel}</span>
            </button>
          )}
        </div>

        {/* Center: Search Bar (Desktop only, hidden in Mobile Dashboard mode) */}
        {!isForcedMobile && (
          <form
            onSubmit={handleSubmit}
            className="hidden md:flex items-center flex-1 max-w-xl gap-2"
          >
            <div className="flex flex-1 items-center h-10 bg-[#121212] border border-white/15 rounded-full overflow-hidden focus-within:border-white/40">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search ZetFlix"
                className="flex-1 bg-transparent px-4 text-sm text-white placeholder:text-neutral-500 outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  className="p-2 text-neutral-400 hover:text-white cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <button
                type="submit"
                className="h-full px-5 bg-[#222222] hover:bg-[#2d2d2d] border-l border-white/10 text-white flex items-center justify-center cursor-pointer"
                aria-label="Search"
              >
                <Search className="w-4 h-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={handleVoiceSearch}
              className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                listening ? 'bg-red-600 text-white' : 'bg-[#181818] hover:bg-[#272727] text-white'
              }`}
              aria-label="Voice search"
            >
              <Mic className="w-4 h-4" />
            </button>
          </form>
        )}

        {/* Right: Mobile shows ONLY Notifications + Search. Desktop shows Create, Notifications, Settings, Profile */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Desktop Create Button (Hidden on mobile & Mobile Dashboard mode) */}
          {!isForcedMobile && (
            <div className="relative hidden md:block" ref={createRef}>
              <button
                type="button"
                onClick={() => setCreateMenuOpen((o) => !o)}
                className="flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-[#272727] hover:bg-[#383838] text-white text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Create</span>
              </button>

              {createMenuOpen && (
                <div className="absolute right-0 mt-2 w-52 rounded-xl bg-[#202020] border border-white/10 shadow-2xl py-1.5 z-50">
                  <button
                    type="button"
                    onClick={() => {
                      setCreateMenuOpen(false);
                      onOpenCreate('video');
                    }}
                    className="w-full px-4 py-2.5 flex items-center gap-3 text-sm text-white hover:bg-white/10 text-left cursor-pointer"
                  >
                    <Video className="w-4 h-4 text-neutral-300" />
                    <span>Upload video</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCreateMenuOpen(false);
                      onOpenCreate('short');
                    }}
                    className="w-full px-4 py-2.5 flex items-center gap-3 text-sm text-white hover:bg-white/10 text-left cursor-pointer"
                  >
                    <Film className="w-4 h-4 text-neutral-300" />
                    <span>Upload Short</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCreateMenuOpen(false);
                      onOpenCreate('live');
                    }}
                    className="w-full px-4 py-2.5 flex items-center gap-3 text-sm text-white hover:bg-white/10 text-left cursor-pointer"
                  >
                    <Radio className="w-4 h-4 text-red-400" />
                    <span>Go live</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCreateMenuOpen(false);
                      onOpenCreate('post');
                    }}
                    className="w-full px-4 py-2.5 flex items-center gap-3 text-sm text-white hover:bg-white/10 text-left cursor-pointer"
                  >
                    <SquarePen className="w-4 h-4 text-neutral-300" />
                    <span>Create post</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Notifications Bell (Always visible on BOTH Mobile & Desktop) */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => setNotifOpen((o) => !o)}
              className="relative w-10 h-10 rounded-full flex items-center justify-center hover:bg-white/10 text-white transition-colors cursor-pointer"
              aria-label="Notifications"
              title="Notifications"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 min-w-[17px] h-[17px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center leading-none tabular-nums">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="fixed sm:absolute right-2 sm:right-0 left-2 sm:left-auto top-14 sm:top-auto sm:mt-2 sm:w-96 rounded-2xl bg-[#202020] border border-white/10 shadow-2xl overflow-hidden z-50">
                <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Bell className="w-4 h-4 text-red-500" />
                    <span className="text-sm font-bold text-white">Notifications</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={onMarkAllNotificationsRead}
                        className="px-2.5 py-1 rounded-full hover:bg-white/10 text-[11px] font-semibold text-sky-400 flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                        <span>Mark all read</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        onNavigate('settings');
                      }}
                      className="p-1.5 rounded-full hover:bg-white/10 text-neutral-300 cursor-pointer"
                      title="Notification settings"
                    >
                      <Settings className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="max-h-[70vh] overflow-y-auto divide-y divide-white/5">
                  {notifications.length === 0 ? (
                    <div className="py-10 px-4 text-center">
                      <Bell className="w-8 h-8 text-neutral-500 mx-auto mb-2" />
                      <p className="text-sm font-medium text-neutral-300">No notifications yet</p>
                      <p className="text-xs text-neutral-500 mt-1">
                        New video uploads, Shorts, and live streams will show here.
                      </p>
                    </div>
                  ) : (
                    notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          onSelectNotification(n);
                        }}
                        className={`w-full px-4 py-3 flex items-start gap-3 text-left hover:bg-white/10 transition-colors cursor-pointer ${
                          !n.read ? 'bg-white/[0.03]' : ''
                        }`}
                      >
                        <div className="relative shrink-0 mt-0.5">
                          <MediaImage
                            src={n.avatarUrl}
                            alt={n.title}
                            fallbackType="avatar"
                            className="w-9 h-9 rounded-full object-cover"
                          />
                          {!n.read && (
                            <span className="absolute -left-1.5 top-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-sky-400" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-white line-clamp-2 leading-snug">
                            {n.title}
                          </p>
                          <p className="text-[11px] text-neutral-400 mt-0.5 line-clamp-1">
                            {n.subtitle}
                          </p>
                          <p className="text-[10px] text-neutral-500 mt-1">
                            {formatRelativeTime(n.createdAt)}
                          </p>
                        </div>
                        {n.thumbnailUrl && (
                          <div className="w-16 aspect-video rounded-md overflow-hidden bg-black shrink-0">
                            <MediaImage
                              src={n.thumbnailUrl}
                              alt=""
                              className="w-full h-full object-cover"
                            />
                          </div>
                        )}
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Mobile Search Icon (Shown on mobile OR Mobile Dashboard mode) */}
          <button
            type="button"
            onClick={() => setMobileSearchOpen(true)}
            className={`${isForcedMobile ? 'flex' : 'md:hidden flex'} w-10 h-10 rounded-full items-center justify-center hover:bg-white/10 text-white cursor-pointer`}
            aria-label="Search"
          >
            <Search className="w-5 h-5" />
          </button>

          {/* Desktop Blue Tick + Settings + Account Avatar/Login */}
          {!isForcedMobile && (
            <>
              {onOpenPaymentModal && (
                <button
                  type="button"
                  onClick={onOpenPaymentModal}
                  className="hidden lg:inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/40 text-xs font-bold text-sky-300 cursor-pointer shrink-0 transition-colors"
                >
                  <BadgeCheck className="w-3.5 h-3.5 text-sky-400" />
                  <span>{user?.isVerified ? 'Blue Tick Active' : 'Get Blue Tick'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigate('settings')}
                className="hidden md:flex w-9 h-9 rounded-full items-center justify-center hover:bg-white/10 text-neutral-300 hover:text-white transition-colors cursor-pointer"
                aria-label="Settings"
                title="Settings"
              >
                <Settings className="w-5 h-5" />
              </button>

              {user ? (
                <div className="relative hidden md:block" ref={accountRef}>
                  <button
                    type="button"
                    onClick={() => setAccountMenuOpen((o) => !o)}
                    className="w-9 h-9 rounded-full overflow-hidden border border-white/15 hover:border-white/40 transition-colors cursor-pointer shrink-0"
                    aria-label="Account menu"
                  >
                    <MediaImage
                      src={user.avatarUrl}
                      alt={user.name}
                      fallbackType="avatar"
                      className="w-full h-full object-cover"
                    />
                  </button>

                  {accountMenuOpen && (
                    <div className="absolute right-0 mt-2 w-72 rounded-xl bg-[#202020] border border-white/10 shadow-2xl py-2 z-50">
                      <div className="px-4 py-2.5 border-b border-white/10 flex items-center gap-3">
                        <MediaImage
                          src={user.avatarUrl}
                          alt={user.name}
                          fallbackType="avatar"
                          className="w-10 h-10 rounded-full object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-white flex items-center gap-1.5 min-w-0">
                            <span className="truncate">{user.name}</span>
                            <VerifiedBadge verified={user.isVerified} size="xs" />
                          </div>
                          <div className="text-xs text-neutral-400 truncate">
                            @{user.handle.replace(/@+/g, '')}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          onNavigate('account');
                        }}
                        className="w-full px-4 py-2.5 flex items-center gap-3 text-sm text-white hover:bg-white/10 text-left cursor-pointer"
                      >
                        <User className="w-4 h-4 text-neutral-300" />
                        <span>Your profile & channel</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          onOpenSwitchAccount();
                        }}
                        className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-sm text-white hover:bg-white/10 text-left cursor-pointer"
                      >
                        <span className="flex items-center gap-3 min-w-0">
                          <ArrowLeftRight className="w-4 h-4 text-sky-400 shrink-0" />
                          <span className="truncate">Switch account</span>
                        </span>
                        <ChevronRight className="w-4 h-4 text-neutral-500 shrink-0" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          onNavigate('settings');
                          window.setTimeout(() => {
                            document
                              .getElementById('settings-watch-history')
                              ?.scrollIntoView({ behavior: 'smooth' });
                          }, 80);
                        }}
                        className="w-full px-4 py-2.5 flex items-center gap-3 text-sm text-white hover:bg-white/10 text-left cursor-pointer"
                      >
                        <Clock className="w-4 h-4 text-neutral-300" />
                        <span>Watch history</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          onOpenPanel('family');
                        }}
                        className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-sm text-white hover:bg-white/10 text-left cursor-pointer"
                      >
                        <span className="flex items-center gap-3">
                          <Users className="w-4 h-4 text-emerald-400" />
                          <span>Family Center</span>
                        </span>
                        <ChevronRight className="w-4 h-4 text-neutral-500" />
                      </button>
                      <div className="my-1 border-t border-white/10" />
                      <button
                        type="button"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          if (onOpenPaymentModal) onOpenPaymentModal();
                          else onOpenPanel('memberships');
                        }}
                        className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-sm text-white hover:bg-white/10 text-left cursor-pointer"
                      >
                        <span className="flex items-center gap-3">
                          <BadgeCheck className="w-4 h-4 text-sky-400" />
                          <span>Buy Membership / Blue Tick</span>
                        </span>
                        <ChevronRight className="w-4 h-4 text-neutral-500" />
                      </button>
                      {onOpenStudio && (
                        <button
                          type="button"
                          onClick={() => {
                            setAccountMenuOpen(false);
                            onOpenStudio();
                          }}
                          className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-sm font-semibold text-white hover:bg-white/10 text-left cursor-pointer"
                        >
                          <span className="flex items-center gap-3">
                            <img
                              src={ZETFLIX_LOGO_URL}
                              alt=""
                              aria-hidden="true"
                              className="w-4 h-4 rounded object-cover shrink-0"
                            />
                            <span>ZetFlix Studio</span>
                          </span>
                          <ChevronRight className="w-4 h-4 text-neutral-500" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          onOpenPanel('data');
                        }}
                        className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-sm text-white hover:bg-white/10 text-left cursor-pointer"
                      >
                        <span className="flex items-center gap-3">
                          <ShieldCheck className="w-4 h-4 text-neutral-300" />
                          <span>Your data in ZetFlix</span>
                        </span>
                        <ChevronRight className="w-4 h-4 text-neutral-500" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          onNavigate('settings');
                        }}
                        className="w-full px-4 py-2.5 flex items-center gap-3 text-sm text-white hover:bg-white/10 text-left cursor-pointer"
                      >
                        <Settings className="w-4 h-4 text-neutral-300" />
                        <span>Settings</span>
                      </button>
                      <div className="my-1 border-t border-white/10" />
                      <button
                        type="button"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          onOpenPanel('location');
                        }}
                        className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-sm text-white hover:bg-white/10 text-left cursor-pointer"
                      >
                        <span className="flex items-center gap-3 min-w-0">
                          <Globe className="w-4 h-4 text-sky-400 shrink-0" />
                          <span className="truncate">Location: {location}</span>
                        </span>
                        <ChevronRight className="w-4 h-4 text-neutral-500 shrink-0" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          onLogout();
                        }}
                        className="w-full px-4 py-2.5 flex items-center gap-3 text-sm text-red-400 hover:bg-white/10 text-left cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Logout</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="hidden md:inline-flex items-center h-9 px-4 rounded-full border border-white/20 hover:bg-white/10 text-sm font-semibold text-sky-400 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Login
                </button>
              )}
            </>
          )}
        </div>
      </header>

      {/* Mobile Search Overlay */}
      {mobileSearchOpen && (
        <form
          onSubmit={handleSubmit}
          className={`fixed top-0 left-0 right-0 z-50 h-14 bg-[#0f0f0f] border-b border-white/10 px-3 flex items-center gap-2 ${
            isForcedMobile ? '' : 'md:hidden'
          }`}
        >
          <button
            type="button"
            onClick={() => setMobileSearchOpen(false)}
            className="w-10 h-10 flex items-center justify-center text-white cursor-pointer"
            aria-label="Close search"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex-1 flex items-center bg-[#222222] rounded-full px-3.5 h-10">
            <input
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search ZetFlix"
              className="flex-1 bg-transparent text-sm text-white outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="p-1 text-neutral-400 cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={handleVoiceSearch}
            className={`w-10 h-10 rounded-full flex items-center justify-center cursor-pointer ${
              listening ? 'bg-red-600 text-white' : 'bg-[#222222] text-white'
            }`}
            aria-label="Voice search"
          >
            <Mic className="w-4 h-4" />
          </button>
        </form>
      )}
    </>
  );
}

interface SpeechRecognitionLike {
  lang: string;
  onstart: () => void;
  onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
  onerror: () => void;
  onend: () => void;
  start: () => void;
}
