// Versionsnummer für Web-App, Server und APK an einer Stelle.
//
// - version: aus package.json (von Hand hochzählen, z. B. `npm run version:minor`)
// - build:   Anzahl der Commits auf dem aktuellen Stand. Steigt mit jedem Commit
//            auf main und dient als Android-versionCode (muss immer größer werden).
// - commit:  kurzer Git-Hash, damit man jede APK einem Stand zuordnen kann.
//
// Aufruf ohne Argument gibt JSON aus, mit `--github` Zeilen für $GITHUB_OUTPUT.

import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

function git(cmd) {
  try {
    return execSync(`git ${cmd}`, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return '';
  }
}

export function appVersion() {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  const build = Number(process.env.MEUTEREI_BUILD || git('rev-list --count HEAD') || 0);
  const commit = (process.env.GITHUB_SHA || git('rev-parse HEAD') || 'lokal').slice(0, 7);
  return {
    version: pkg.version,
    build,
    commit,
    /** Anzeige und Dateiname, z. B. 1.1.0-b42 */
    label: `${pkg.version}-b${build}`,
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const v = appVersion();
  if (process.argv.includes('--github')) {
    for (const [k, val] of Object.entries(v)) console.log(`${k}=${val}`);
  } else {
    console.log(JSON.stringify(v));
  }
}
