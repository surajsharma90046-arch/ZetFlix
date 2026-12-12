import { Clapperboard, Home, Plus, Settings, User, Zap } from 'lucide-react';
import type { ActiveView, UserSettings } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

interface SidebarAndNavProps {
  activeView: ActiveView;
  collapsed: boolean;
  deviceMode: UserSettings['interfaceMode'];
  onNavigate: (view: ActiveView) => void;
  onOpenShorts: () => void;
  onOpenCreate: () => void;
}

export function SidebarAndNav({
  activeView,
  collapsed,
  deviceMode,
  onNavigate,
  onOpenShorts,
  onOpenCreate,
}: SidebarAndNavProps) {
  const isForcedMobile = deviceMode === 'android' || deviceMode === 'ios';

  const navItems: Array<{
    id: ActiveView;
    label: string;
    icon: typeof Home;
    action: () => void;
  }> = [
    { id: 'home', label: 'Home', icon: Home, action: () => onNavigate('home') },
    { id: 'shorts', label: 'Shorts', icon: Zap, action: onOpenShorts },
    {
      id: 'subscriptions',
      label: 'Subscriptions',
      icon: Clapperboard,
      action: () => onNavigate('subscriptions'),
    },
    { id: 'account', label: 'You', icon: User, action: () => onNavigate('account') },
    { id: 'settings', label: 'Settings', icon: Settings, action: () => onNavigate('settings') },
  ];

  return (
    <>
      {/* Desktop Sidebar (Clean: Home, Shorts, Subscriptions, You, Settings) */}
      {!isForcedMobile && (
        <aside
          className={`hidden md:flex flex-col fixed top-14 left-0 bottom-0 z-30 bg-[#0f0f0f] border-r border-white/10 py-3 transition-all ${
            collapsed ? 'w-[76px] px-1.5 items-center' : 'w-56 px-3'
          }`}
        >
          <nav className="flex flex-col gap-1 w-full">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.action}
                  className={`flex items-center rounded-xl transition-colors cursor-pointer ${
                    collapsed
                      ? 'flex-col justify-center gap-1 py-2.5 px-1 w-full text-[11px]'
                      : 'flex-row gap-3.5 px-3.5 py-2.5 text-sm'
                  } ${
                    isActive
                      ? 'bg-[#272727] text-white font-semibold'
                      : 'text-neutral-400 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <div className="relative flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="truncate whitespace-nowrap flex-1 text-left">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </nav>
          <div className="mt-auto pt-3 w-full">
            <PWAInstallButton compact={collapsed} className={collapsed ? '' : 'w-full'} />
          </div>
        </aside>
      )}

      {/* Mobile Bottom Navigation (sits directly above the device's own system bar) */}
      <nav
        className={`z-bottom-nav ${
          isForcedMobile ? 'grid' : 'md:hidden grid'
        } fixed bottom-0 left-0 right-0 z-40 h-[calc(58px+env(safe-area-inset-bottom))] pb-[env(safe-area-inset-bottom)] bg-[#0f0f0f]/95 backdrop-blur-md border-t border-white/10 grid-cols-5 items-center`}
      >
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className={`flex flex-col items-center justify-center gap-0.5 h-full cursor-pointer ${
            activeView === 'home' ? 'text-white z-bottom-item-active' : 'text-neutral-400'
          }`}
        >
          <span className="z-bottom-icon-wrap">
            <Home className="w-5 h-5" />
          </span>
          <span className="text-[10px] font-medium">Home</span>
        </button>
        <button
          type="button"
          onClick={onOpenShorts}
          className={`flex flex-col items-center justify-center gap-0.5 h-full cursor-pointer ${
            activeView === 'shorts' ? 'text-white z-bottom-item-active' : 'text-neutral-400'
          }`}
        >
          <span className="z-bottom-icon-wrap">
            <Zap className="w-5 h-5" />
          </span>
          <span className="text-[10px] font-medium">Shorts</span>
        </button>
        <button
          type="button"
          onClick={onOpenCreate}
          className="flex items-center justify-center h-full cursor-pointer"
          aria-label="Create content"
        >
          <span className="w-10 h-10 rounded-full bg-[#272727] flex items-center justify-center text-white">
            <Plus className="w-5 h-5" />
          </span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('subscriptions')}
          className={`flex flex-col items-center justify-center gap-0.5 h-full cursor-pointer ${
            activeView === 'subscriptions' ? 'text-white z-bottom-item-active' : 'text-neutral-400'
          }`}
        >
          <span className="z-bottom-icon-wrap">
            <Clapperboard className="w-5 h-5" />
          </span>
          <span className="text-[10px] font-medium">Subs</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('account')}
          className={`flex flex-col items-center justify-center gap-0.5 h-full cursor-pointer ${
            activeView === 'account' || activeView === 'settings'
              ? 'text-white z-bottom-item-active'
              : 'text-neutral-400'
          }`}
        >
          <span className="z-bottom-icon-wrap">
            <User className="w-5 h-5" />
          </span>
          <span className="text-[10px] font-medium">You</span>
        </button>
      </nav>
    </>
  );
}
