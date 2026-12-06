import type { UserSettings } from '../types';

export function hasActiveSubscription(settings?: Pick<UserSettings, 'membershipPlan' | 'membershipExpiresAt'> | null): boolean {
  if (!settings || settings.membershipPlan === 'none') return false;
  if (!settings.membershipExpiresAt) return true;
  const expiresMs = new Date(settings.membershipExpiresAt).getTime();
  return Number.isFinite(expiresMs) && expiresMs > Date.now();
}

export function getSubscriptionRemainingDays(
  settings?: Pick<UserSettings, 'membershipPlan' | 'membershipExpiresAt'> | null
): number {
  if (!hasActiveSubscription(settings)) return 0;
  if (!settings?.membershipExpiresAt) return 30;
  const diffMs = new Date(settings.membershipExpiresAt).getTime() - Date.now();
  return Math.max(1, Math.ceil(diffMs / (24 * 60 * 60 * 1000)));
}
