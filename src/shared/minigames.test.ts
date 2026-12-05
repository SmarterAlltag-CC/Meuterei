import { describe, expect, it } from 'vitest';
import { angleDiff, bailLevel, compassHeading, courseName, createShakeDetector, MINIGAME_IDS, randomCourses, randomKnot } from './minigames';

const seq = (...xs: number[]) => {
  let i = 0;
  return () => xs[i++ % xs.length];
};

describe('Minispiel-Liste', () => {
  it('enthält die neuen Schiffs-Minispiele einmalig', () => {
    expect(MINIGAME_IDS).toEqual(expect.arrayContaining(['knot', 'compass', 'bail']));
    expect(new Set(MINIGAME_IDS).size).toBe(MINIGAME_IDS.length);
  });
});

describe('angleDiff', () => {
  it('nimmt die kürzere Drehung', () => {
    expect(angleDiff(10, 350)).toBe(-20);
    expect(angleDiff(350, 10)).toBe(20);
    expect(angleDiff(0, 90)).toBe(90);
    expect(angleDiff(0, 180)).toBe(-180);
    expect(angleDiff(720, 45)).toBe(45);
  });
});

describe('compassHeading', () => {
  it('nutzt am iPhone webkitCompassHeading', () => {
    expect(compassHeading({ alpha: 12, webkitCompassHeading: 270 })).toBe(270);
  });
  it('rechnet absolute alpha (Android) in Kompasskurs um', () => {
    expect(compassHeading({ alpha: 90, absolute: true })).toBe(270);
    expect(compassHeading({ alpha: 0, absolute: true })).toBe(0);
  });
  it('liefert null ohne Nordbezug', () => {
    expect(compassHeading({ alpha: 90, absolute: false })).toBeNull();
    expect(compassHeading({ alpha: null, absolute: true })).toBeNull();
    expect(compassHeading({ alpha: 5, webkitCompassHeading: -1 })).toBeNull();
  });
});

describe('Kurse', () => {
  it('benennt Himmelsrichtungen', () => {
    expect(courseName(0)).toBe('Norden');
    expect(courseName(44)).toBe('Nordost');
    expect(courseName(-90)).toBe('Westen');
    expect(courseName(359)).toBe('Norden');
  });
  it('wählt Kurse mit mindestens 90° Abstand', () => {
    const c = randomCourses(2, seq(0, 0.1, 0.3));
    expect(c).toEqual([0, 90]);
  });
});

describe('Schüttel-Erkennung', () => {
  it('erkennt starke Ausschläge mit Pause dazwischen', () => {
    const shake = createShakeDetector(8, 200);
    expect(shake(0, 0, 9.81, 0)).toBe(false);
    expect(shake(15, 0, 9.81, 10)).toBe(true);
    expect(shake(15, 0, 9.81, 100)).toBe(false);
    expect(shake(0, 0, 25, 300)).toBe(true);
    expect(shake(0, 0, 0, 600)).toBe(true);
  });
});

describe('Knotenmuster', () => {
  it('hat nie drei gleiche Schritte hintereinander', () => {
    const k = randomKnot(6, () => 0.1);
    expect(k).toEqual(['über', 'über', 'unter', 'über', 'über', 'unter']);
  });
});

describe('bailLevel', () => {
  it('steigt mit der Zeit und sinkt beim Schütteln, bleibt in 0–100', () => {
    expect(bailLevel(50, 1000, 0, 10, 5)).toBe(60);
    expect(bailLevel(50, 0, 3, 10, 5)).toBe(35);
    expect(bailLevel(2, 0, 5)).toBe(0);
    expect(bailLevel(99, 5000, 0)).toBe(100);
  });
});
