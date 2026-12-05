import { describe, expect, it } from 'vitest';
import { isNewer } from './version';

describe('isNewer', () => {
  it('meldet neuere Build-Nummer auf dem Server', () => {
    expect(isNewer({ build: 42 }, { build: 40 })).toBe(true);
  });
  it('gleiche oder ältere Version ist kein Update', () => {
    expect(isNewer({ build: 40 }, { build: 40 })).toBe(false);
    expect(isNewer({ build: 39 }, { build: 40 })).toBe(false);
  });
  it('lokal gebaute App (Build 0) bekommt keinen Hinweis', () => {
    expect(isNewer({ build: 42 }, { build: 0 })).toBe(false);
  });
});
