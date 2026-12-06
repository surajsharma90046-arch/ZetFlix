import type { UserSettings } from '../types';

export interface DeviceMediaInfo {
  isMobileOrTablet: boolean;
  isLaptopOrDesktop: boolean;
  pickerMode: 'gallery' | 'file';
  pickerHint: string;
}

export function detectHardwareMobileOrTablet(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return false;
  }
  const ua = navigator.userAgent || '';
  const width = window.innerWidth;
  const isIOS =
    /iPad|iPhone|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isAndroid = /android/i.test(ua);
  const isTabletUA = /Tablet|iPad/i.test(ua) || (isAndroid && !/Mobile/i.test(ua));
  const isTouchSmallScreen = navigator.maxTouchPoints > 1 && width <= 1280;
  return isIOS || isAndroid || isTabletUA || isTouchSmallScreen || width <= 1060;
}

export function getDeviceMediaInfo(
  interfaceMode?: UserSettings['interfaceMode']
): DeviceMediaInfo {
  const forcedMobileOrTablet =
    interfaceMode === 'android' ||
    interfaceMode === 'ios' ||
    interfaceMode === 'tablet';
  const forcedDesktop = interfaceMode === 'desktop';
  const hardwareMobileOrTablet = detectHardwareMobileOrTablet();

  const isMobileOrTablet = forcedDesktop
    ? hardwareMobileOrTablet
    : forcedMobileOrTablet || hardwareMobileOrTablet;

  return {
    isMobileOrTablet,
    isLaptopOrDesktop: !isMobileOrTablet,
    pickerMode: isMobileOrTablet ? 'gallery' : 'file',
    pickerHint: isMobileOrTablet ? 'Choose from Gallery' : 'Choose a File',
  };
}

/**
 * Triggers an image file input cleanly across Mobile/Tablet and Laptop/Desktop:
 * - On Android / iOS / Tablet, `accept="image/*"` without `capture` opens the Gallery / Photo Picker automatically.
 * - On Windows / MacBook / Linux laptops & desktops, `accept="image/*"` opens the OS "Choose a File" dialog automatically.
 */
export function openDeviceImagePicker(
  inputEl: HTMLInputElement | null,
  _interfaceMode?: UserSettings['interfaceMode']
): void {
  if (!inputEl) return;
  inputEl.value = '';
  inputEl.accept = 'image/*';
  inputEl.removeAttribute('capture');
  inputEl.click();
}
