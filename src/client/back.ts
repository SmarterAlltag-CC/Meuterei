// Zurück-Taste (Android) und Browser-Zurück: der zuletzt angemeldete Handler
// gewinnt. Gibt ein Handler true zurück, ist die Taste verbraucht.
import { useEffect, useRef } from 'preact/hooks';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';

type Entry = { h: () => boolean; prio: number };
const stack: Entry[] = [];

export function handleBack(): boolean {
  // Höhere Priorität zuerst, bei Gleichstand der zuletzt angemeldete.
  const order = stack.map((e, i) => ({ ...e, i })).sort((a, b) => b.prio - a.prio || b.i - a.i);
  return order.some((e) => e.h());
}

/** Meldet einen Zurück-Handler an, solange `active` wahr ist. */
export function useBack(active: boolean, fn: () => void | boolean, prio = 1) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    if (!active) return;
    const e: Entry = { h: () => ref.current() !== false, prio };
    stack.push(e);
    return () => {
      const i = stack.indexOf(e);
      if (i >= 0) stack.splice(i, 1);
    };
  }, [active]);
}

export function installBackButton() {
  if (Capacitor.isNativePlatform()) {
    CapApp.addListener('backButton', () => {
      if (!handleBack()) CapApp.exitApp();
    });
    return;
  }
  // Web/PWA: einen Platzhalter-Eintrag in der History halten.
  history.pushState({ meuterei: true }, '');
  window.addEventListener('popstate', () => {
    if (handleBack()) history.pushState({ meuterei: true }, '');
    else history.back();
  });
}
