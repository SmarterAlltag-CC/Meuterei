// Bewegungs- und Lagesensoren für die Sensor-Minispiele (Ticket 021).
// iPhone/iPad (Safari ab iOS 13) liefern Sensordaten erst nach einer Freigabe,
// die nur direkt in einem Klick-Handler angefragt werden darf.

type WithPermission = { requestPermission?: () => Promise<'granted' | 'denied' | 'default'> };

/** Fragt (nur wo nötig) die Sensor-Freigabe an. Muss im Klick-Handler aufgerufen werden. */
export async function requestSensors(kind: 'orientation' | 'motion'): Promise<boolean> {
  const ctor = (kind === 'orientation' ? globalThis.DeviceOrientationEvent : globalThis.DeviceMotionEvent) as
    | WithPermission
    | undefined;
  if (!ctor) return false;
  if (typeof ctor.requestPermission !== 'function') return true; // Android, Desktop: keine Freigabe nötig
  try {
    return (await ctor.requestPermission()) === 'granted';
  } catch {
    return false;
  }
}

/** Name des Ereignisses, das echte Nordausrichtung liefert (Android: absolute, iPhone: normal mit webkitCompassHeading). */
export function orientationEventName(): 'deviceorientationabsolute' | 'deviceorientation' {
  return 'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation';
}
