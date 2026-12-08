export interface DeviceProfile {
  isTouchFirst: boolean;
  isSmallPhone: boolean;
  isPortrait: boolean;
  isIosSafari: boolean;
  isStandalone: boolean;
  isDevFlag: boolean;
  isPerfFlag: boolean;
  viewportWidth: number;
  viewportHeight: number;
}

interface WakeLockSentinelLike {
  release: () => Promise<void>;
}

let activeWakeLock: WakeLockSentinelLike | null = null;

function readSearchFlag(name: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    return params.has(name) && params.get(name) !== '0' && params.get(name) !== 'false';
  } catch {
    return false;
  }
}

export function computeDeviceProfile(): DeviceProfile {
  if (typeof window === 'undefined') {
    return {
      isTouchFirst: false,
      isSmallPhone: false,
      isPortrait: false,
      isIosSafari: false,
      isStandalone: false,
      isDevFlag: false,
      isPerfFlag: false,
      viewportWidth: 1280,
      viewportHeight: 720,
    };
  }

  const w = window.innerWidth || 1280;
  const h = window.innerHeight || 720;
  const shortSide = Math.min(w, h);
  const coarse =
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  const maxTouchPoints = navigator.maxTouchPoints || 0;
  const isTouchFirst = coarse && maxTouchPoints > 0;
  const isSmallPhone = isTouchFirst && shortSide < 500;
  const isPortrait = h > w * 1.02;

  const ua = navigator.userAgent || '';
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && maxTouchPoints > 1);
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|Chrome/.test(ua);
  const isIosSafari = isIos && isSafari;
  const isStandalone =
    (typeof window.matchMedia === 'function' &&
      window.matchMedia('(display-mode: standalone)').matches) ||
    Boolean((navigator as unknown as { standalone?: boolean }).standalone);

  return {
    isTouchFirst,
    isSmallPhone,
    isPortrait,
    isIosSafari,
    isStandalone,
    isDevFlag: readSearchFlag('dev'),
    isPerfFlag: readSearchFlag('perf'),
    viewportWidth: w,
    viewportHeight: h,
  };
}

let cachedProfile: DeviceProfile = computeDeviceProfile();
const listeners = new Set<() => void>();
let bound = false;

function handleEnvChange() {
  const next = computeDeviceProfile();
  if (
    next.isTouchFirst !== cachedProfile.isTouchFirst ||
    next.isSmallPhone !== cachedProfile.isSmallPhone ||
    next.isPortrait !== cachedProfile.isPortrait ||
    next.viewportWidth !== cachedProfile.viewportWidth ||
    next.viewportHeight !== cachedProfile.viewportHeight
  ) {
    cachedProfile = next;
    listeners.forEach((cb) => cb());
  }
}

export const deviceProfileStore = {
  getSnapshot(): DeviceProfile {
    return cachedProfile;
  },
  subscribe(cb: () => void): () => void {
    listeners.add(cb);
    if (!bound && typeof window !== 'undefined') {
      bound = true;
      window.addEventListener('resize', handleEnvChange, { passive: true });
      window.addEventListener('orientationchange', handleEnvChange, { passive: true });
    }
    return () => {
      listeners.delete(cb);
    };
  },
};

export async function enterImmersiveLandscape(): Promise<{
  fullscreenEntered: boolean;
  orientationLocked: boolean;
  wakeLocked: boolean;
}> {
  let fullscreenEntered = false;
  let orientationLocked = false;
  let wakeLocked = false;

  if (typeof document !== 'undefined') {
    const docEl = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    try {
      if (!document.fullscreenElement) {
        if (typeof docEl.requestFullscreen === 'function') {
          await docEl.requestFullscreen();
          fullscreenEntered = true;
        } else if (typeof docEl.webkitRequestFullscreen === 'function') {
          await docEl.webkitRequestFullscreen();
          fullscreenEntered = true;
        }
      } else {
        fullscreenEntered = true;
      }
    } catch {
      fullscreenEntered = false;
    }
  }

  try {
    const orient = screen.orientation as ScreenOrientation & {
      lock?: (mode: string) => Promise<void>;
    };
    if (orient && typeof orient.lock === 'function') {
      await orient.lock('landscape');
      orientationLocked = true;
    }
  } catch {
    orientationLocked = false;
  }

  try {
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
    };
    if (nav.wakeLock && typeof nav.wakeLock.request === 'function') {
      activeWakeLock = await nav.wakeLock.request('screen');
      wakeLocked = true;
    }
  } catch {
    wakeLocked = false;
  }

  return { fullscreenEntered, orientationLocked, wakeLocked };
}

export async function releaseWakeLock(): Promise<void> {
  if (!activeWakeLock) return;
  try {
    await activeWakeLock.release();
  } catch {
    // ignore release errors
  } finally {
    activeWakeLock = null;
  }
}

export function triggerHapticPulse(durationMs = 30): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(durationMs);
    }
  } catch {
    // ignore unsupported browsers
  }
}
