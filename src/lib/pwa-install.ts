/**
 * Installation de la PWA. `beforeinstallprompt` n’existe pas partout (Safari, Firefox).
 * Aucun lien App Store, TestFlight ou .dmg n’est exposé ici.
 */

export type InstallGuide = 'installed' | 'desktop-shell' | 'prompt' | 'ios' | 'safari-mac' | 'browser';

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

let deferred: BeforeInstallPromptEvent | null = null;
let started = false;
const listeners = new Set<() => void>();

function notify() {
  for (const fn of listeners) fn();
}

function ua(): string {
  return typeof navigator !== 'undefined' ? navigator.userAgent : '';
}

export function isStandaloneDisplay(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  if (nav.standalone) return true;
  return typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches;
}

export function isDesktopShell(): boolean {
  return typeof location !== 'undefined' && location.protocol === 'zikru:';
}

export function isIosBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const u = ua();
  if (/iPhone|iPad|iPod/.test(u)) return true;
  return navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
}

export function isSafariBrowser(): boolean {
  const u = ua();
  return /Safari/.test(u) && !/Chrome|Chromium|CriOS|Edg|OPR|Firefox|FxiOS/.test(u);
}

export function isMacSafari(): boolean {
  return isSafariBrowser() && /Macintosh/.test(ua()) && !isIosBrowser();
}

function syncDeferredFromWindow() {
  if (typeof window === 'undefined') return;
  const stored = (window as Window & { __zikruInstall?: BeforeInstallPromptEvent | null }).__zikruInstall;
  if (stored) deferred = stored;
}

export function canPromptInstall(): boolean {
  syncDeferredFromWindow();
  return deferred != null;
}

export function installGuide(): InstallGuide {
  if (isDesktopShell()) return 'desktop-shell';
  if (isStandaloneDisplay()) return 'installed';
  if (canPromptInstall()) return 'prompt';
  if (isIosBrowser()) return 'ios';
  if (isMacSafari()) return 'safari-mac';
  return 'browser';
}

export function subscribeInstall(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function initPwaInstall(): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  syncDeferredFromWindow();
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferred = event as BeforeInstallPromptEvent;
    (window as Window & { __zikruInstall?: BeforeInstallPromptEvent | null }).__zikruInstall = deferred;
    notify();
  });
  window.addEventListener('zikru-install', () => {
    syncDeferredFromWindow();
    if (!(window as Window & { __zikruInstall?: BeforeInstallPromptEvent | null }).__zikruInstall) deferred = null;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    (window as Window & { __zikruInstall?: BeforeInstallPromptEvent | null }).__zikruInstall = null;
    notify();
  });
}

export async function promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  syncDeferredFromWindow();
  if (!deferred) return 'unavailable';
  const event = deferred;
  deferred = null;
  if (typeof window !== 'undefined') (window as Window & { __zikruInstall?: BeforeInstallPromptEvent | null }).__zikruInstall = null;
  notify();
  await event.prompt();
  const choice = await event.userChoice;
  return choice.outcome;
}
