// Versionsinfo, beim Bauen von vite.config.ts eingesetzt (siehe scripts/version.mjs).

import { Capacitor } from '@capacitor/core';
import { API_BASE } from './api';
import { isNewer, type AppVersion } from '../shared/version';

export type { AppVersion };

declare const __APP_VERSION__: AppVersion;

export const APP_VERSION: AppVersion =
  typeof __APP_VERSION__ !== 'undefined'
    ? __APP_VERSION__
    : { version: '0.0.0', build: 0, commit: 'lokal', label: '0.0.0-b0' };

export const APK_DOWNLOAD_URL = 'https://github.com/SmarterAlltag-CC/meuterei/releases/tag/neueste';

/**
 * Nur in der Android-App sinnvoll: Die Web-App im Browser ist immer aktuell,
 * die APK muss man selbst neu installieren.
 */
export async function checkForUpdate(): Promise<AppVersion | null> {
  if (!Capacitor.isNativePlatform() || !API_BASE) return null;
  try {
    const res = await fetch(`${API_BASE}/api/version`, { cache: 'no-store' });
    if (!res.ok) return null;
    const server = (await res.json()) as AppVersion;
    return isNewer(server, APP_VERSION) ? server : null;
  } catch {
    return null;
  }
}
