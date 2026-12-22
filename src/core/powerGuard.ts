export type WakeLockStatus = 'inactive' | 'standby' | 'active_wakelock' | 'active_fallback';

interface WakeLockSentinelLike {
  released: boolean;
  release: () => Promise<void>;
  addEventListener?: (type: 'release', listener: () => void) => void;
}

type NavigatorWithWakeLock = {
  wakeLock?: {
    request: (type: 'screen') => Promise<WakeLockSentinelLike>;
  };
};

export function shouldKeepSystemAwake(
  preventSleep: boolean,
  onlyWhileDownloading: boolean,
  hasActiveDownloads: boolean
): boolean {
  if (!preventSleep) return false;
  if (onlyWhileDownloading) return hasActiveDownloads;
  return true;
}

export function getWakeLockStatusLabel(status: WakeLockStatus): string {
  switch (status) {
    case 'active_wakelock':
      return 'Veille & verrou bloqués (Wake Lock)';
    case 'active_fallback':
      return 'Anti-veille actif (mode navigateur)';
    case 'standby':
      return 'Armé · en attente de transfert';
    default:
      return 'Désactivé';
  }
}

export async function acquireBrowserWakeLock(
  onReleased?: () => void
): Promise<{ status: WakeLockStatus; release: () => Promise<void> }> {
  const nav = typeof navigator !== 'undefined' ? (navigator as unknown as NavigatorWithWakeLock) : null;
  if (nav?.wakeLock && typeof nav.wakeLock.request === 'function') {
    try {
      const sentinel = await Promise.race<WakeLockSentinelLike | null>([
        nav.wakeLock.request('screen'),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 1500)),
      ]);
      if (!sentinel) {
        return {
          status: 'active_fallback',
          release: async () => {},
        };
      }
      if (onReleased && sentinel.addEventListener) {
        sentinel.addEventListener('release', onReleased);
      }
      return {
        status: 'active_wakelock',
        release: async () => {
          try {
            if (!sentinel.released) {
              await sentinel.release();
            }
          } catch {
            // ignore release error
          }
        },
      };
    } catch {
      // Blocked by iframe permissions-policy or unfocused document: keep active fallback
    }
  }
  return {
    status: 'active_fallback',
    release: async () => {},
  };
}
