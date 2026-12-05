// Reiner Versionsvergleich, getrennt vom Client, damit er testbar bleibt.

export interface AppVersion {
  version: string;
  build: number;
  commit: string;
  label: string;
}

/** Ist die Version auf dem Server neuer als die installierte? (Build 0 = lokal gebaut, nie meckern) */
export function isNewer(server: Pick<AppVersion, 'build'>, own: Pick<AppVersion, 'build'>): boolean {
  return own.build > 0 && server.build > own.build;
}
