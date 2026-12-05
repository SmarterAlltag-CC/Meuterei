import { useEffect, useRef, useState } from 'preact/hooks';
import type { Nav } from '../main';
import type { Ship } from '../../shared/types';
import { api } from '../api';
import { QrImage, toast, TopBar } from '../ui';
import { Capacitor } from '@capacitor/core';
import { useBack } from '../back';
import { buildQrPdf, downloadPdf, pdfFileName, printCards, sharePdf } from '../qrpdf';

const tmpId = () => 'new-' + Math.random().toString(36).slice(2, 9);

export function Ships({ nav }: { nav: Nav }) {
  const [ships, setShips] = useState<Ship[] | null>(null);
  const [editing, setEditing] = useState<Ship | null>(null);
  const [printing, setPrinting] = useState<Ship | null>(null);
  const [newName, setNewName] = useState('');

  const load = () => api.ships().then(setShips).catch((e) => toast(e.message, true));
  useBack(!!printing, () => setPrinting(null));
  useBack(!!editing && !printing, () => {
    setEditing(null);
    load();
  });
  useEffect(() => void load(), []);

  if (printing) return <PrintSheet ship={printing} onBack={() => setPrinting(null)} />;
  if (editing)
    return (
      <ShipEditor
        ship={editing}
        onBack={() => {
          setEditing(null);
          load();
        }}
        onPrint={(s) => setPrinting(s)}
      />
    );

  return (
    <>
      <TopBar title="Schiffe" onBack={() => nav({ name: 'home' })} />
      <p class="muted">
        Ein Schiff ist der Ort, an dem ihr spielt, zum Beispiel euer Haus. Es hat Decks (Stockwerke) und Räume. In jeden
        Raum kommt ein ausgedruckter QR-Code.
      </p>
      <form
        class="row"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!newName.trim()) return;
          const s = await api.createShip(newName.trim()).catch((err) => toast(err.message, true));
          if (s) {
            setNewName('');
            setEditing(s);
          }
        }}
      >
        <input placeholder="Name des neuen Schiffs" value={newName} onInput={(e) => setNewName((e.target as HTMLInputElement).value)} />
        <button type="submit" style={{ flex: '0 0 auto' }}>
          Anlegen
        </button>
      </form>
      {ships === null && <p class="muted center">Lade …</p>}
      <div class="list">
        {ships?.map((s) => (
          <div class="list-item" onClick={() => setEditing(s)}>
            <span class="name">⚓ {s.name}</span>
            <span class="muted">
              {s.decks.length} Decks · {s.decks.reduce((n, d) => n + d.rooms.length, 0)} Räume
            </span>
          </div>
        ))}
      </div>
    </>
  );
}

function ShipEditor(props: { ship: Ship; onBack: () => void; onPrint: (s: Ship) => void }) {
  const [ship, setShip] = useState<Ship>(props.ship);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  const update = (fn: (s: Ship) => void) => {
    const copy: Ship = structuredClone(ship);
    fn(copy);
    setShip(copy);
    setDirty(true);
  };

  const save = async () => {
    setSaving(true);
    try {
      const saved = await api.saveShip(ship);
      setShip(saved);
      setDirty(false);
      toast('Gespeichert');
      return saved;
    } catch (e) {
      toast((e as Error).message, true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <TopBar title="Schiff bearbeiten" onBack={props.onBack} />
      <label>
        Name
        <input value={ship.name} onInput={(e) => update((s) => (s.name = (e.target as HTMLInputElement).value))} />
      </label>
      {ship.decks.map((d, di) => (
        <div class="card">
          <div class="row">
            <input
              value={d.name}
              onInput={(e) => update((s) => (s.decks[di].name = (e.target as HTMLInputElement).value))}
            />
            <button
              class="ghost small"
              style={{ flex: '0 0 auto' }}
              onClick={() => confirm(`Deck "${d.name}" mit allen Räumen löschen?`) && update((s) => s.decks.splice(di, 1))}
            >
              🗑
            </button>
          </div>
          {d.rooms.map((r, ri) => (
            <div class="row">
              <input
                value={r.name}
                onInput={(e) => update((s) => (s.decks[di].rooms[ri].name = (e.target as HTMLInputElement).value))}
              />
              <span class="muted" style={{ flex: '0 0 auto', fontFamily: 'monospace' }}>
                {r.code || 'neu'}
              </span>
              <button class="ghost small" style={{ flex: '0 0 auto' }} onClick={() => update((s) => s.decks[di].rooms.splice(ri, 1))}>
                ✕
              </button>
            </div>
          ))}
          <button
            class="secondary small"
            onClick={() => update((s) => s.decks[di].rooms.push({ id: tmpId(), name: `Raum ${d.rooms.length + 1}`, code: '' }))}
          >
            + Raum
          </button>
        </div>
      ))}
      <button class="secondary" onClick={() => update((s) => s.decks.push({ id: tmpId(), name: `Deck ${s.decks.length + 1}`, rooms: [] }))}>
        + Deck hinzufügen
      </button>
      <button class="green" disabled={!dirty || saving} onClick={save}>
        {saving ? 'Speichere …' : dirty ? 'Speichern' : 'Gespeichert'}
      </button>
      <button
        onClick={async () => {
          const s = dirty ? await save() : ship;
          if (s) props.onPrint(s);
        }}
      >
        QR-Codes drucken
      </button>
      <button
        class="ghost"
        onClick={async () => {
          if (!confirm(`Schiff "${ship.name}" wirklich löschen?`)) return;
          await api.deleteShip(ship.id).catch((e) => toast(e.message, true));
          props.onBack();
        }}
      >
        Schiff löschen
      </button>
    </>
  );
}

function PrintCard(props: { title: string; sub: string; data: string; code: string; accent: string }) {
  return (
    <div
      style={{
        border: `3px solid ${props.accent}`,
        borderRadius: '12px',
        padding: '10px',
        textAlign: 'center',
        breakInside: 'avoid',
        background: 'white',
        color: '#111',
      }}
    >
      <div style={{ fontFamily: 'Georgia, serif', fontWeight: 700, fontSize: '1.15rem' }}>{props.title}</div>
      <div style={{ fontSize: '0.8rem', color: '#555' }}>{props.sub}</div>
      <div style={{ lineHeight: 0, margin: '6px 0' }}>
        <QrImage data={props.data} size={300} />
      </div>
      <div style={{ fontFamily: 'monospace', letterSpacing: '0.2em', fontWeight: 700 }}>{props.code}</div>
    </div>
  );
}

function PrintSheet({ ship, onBack }: { ship: Ship; onBack: () => void }) {
  const [busy, setBusy] = useState<'' | 'teilen' | 'laden'>('');
  const pdf = useRef<Blob | null>(null);
  const getPdf = async () => (pdf.current ??= await buildQrPdf(ship));

  const run = async (kind: 'teilen' | 'laden') => {
    if (busy) return;
    setBusy(kind);
    try {
      const blob = await getPdf();
      const name = pdfFileName(ship);
      if (kind === 'teilen') {
        const r = await sharePdf(blob, name);
        if (r === 'heruntergeladen') toast('Teilen geht hier nicht, PDF wurde heruntergeladen');
      } else {
        toast(await downloadPdf(blob, name));
      }
    } catch (e) {
      toast(`PDF ging nicht: ${(e as Error).message ?? e}`, true);
    } finally {
      setBusy('');
    }
  };

  return (
    <>
      <div class="no-print col">
        <TopBar title="QR-Codes drucken" onBack={onBack} />
        <p class="muted">
          Hänge die Raum-Codes in die Räume. Die beiden Leck-Codes an zwei weit entfernte Stellen. Den Papagei-Code
          klebst du an einen Gegenstand, den ihr vor dem Spiel versteckt.
        </p>
        <p class="muted">
          Am einfachsten: PDF per WhatsApp an dich selbst oder an jemanden mit Drucker schicken und dort ausdrucken.
        </p>
        <button onClick={() => run('teilen')} disabled={!!busy}>
          {busy === 'teilen' ? 'PDF wird erstellt …' : 'PDF teilen (WhatsApp, Mail …)'}
        </button>
        <button class="secondary" onClick={() => run('laden')} disabled={!!busy}>
          {busy === 'laden' ? 'PDF wird erstellt …' : 'PDF herunterladen'}
        </button>
        {/* In der Android-App tut window.print() nichts, dort nur PDF anbieten. */}
        {!Capacitor.isNativePlatform() && (
          <button class="secondary" onClick={() => window.print()}>
            Direkt drucken
          </button>
        )}
      </div>
      <style>{`.print-grid img{width:100%;height:auto;max-width:180px}`}</style>
      <div class="print-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(150px,1fr))', gap: '10px' }}>
        {printCards(ship).map((c) => (
          <PrintCard {...c} />
        ))}
      </div>
    </>
  );
}
