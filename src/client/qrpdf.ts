// QR-Bogen als PDF erzeugen, herunterladen oder teilen (z. B. per WhatsApp).
// Jede Karte wird auf ein Canvas gezeichnet und als Bild ins PDF gelegt. So
// funktionieren Umlaute und Emoji, ohne Schriften ins PDF einzubetten.
import QRCode from 'qrcode';
import { Capacitor } from '@capacitor/core';
import type { Ship } from '../shared/types';
import { QR_LEAK, QR_PARROT, QR_ROOM } from '../shared/game';

export interface PrintCardData {
  title: string;
  sub: string;
  data: string;
  code: string;
  accent: string;
}

export function printCards(ship: Ship): PrintCardData[] {
  return [
    ...ship.decks.flatMap((d) =>
      d.rooms.map((r) => ({ title: r.name, sub: `${ship.name} · ${d.name}`, data: QR_ROOM + r.code, code: r.code, accent: '#1c3a57' })),
    ),
    { title: 'Leck A', sub: 'Bei Leck-Alarm scannen', data: QR_LEAK + ship.leakCodes[0], code: ship.leakCodes[0], accent: '#c0392b' },
    { title: 'Leck B', sub: 'Bei Leck-Alarm scannen', data: QR_LEAK + ship.leakCodes[1], code: ship.leakCodes[1], accent: '#c0392b' },
    { title: '🦜 Papagei', sub: 'Verstecken!', data: QR_PARROT + ship.parrotCode, code: ship.parrotCode, accent: '#3fa66b' },
  ];
}

const CW = 600;
const CH = 720;

function fitFont(ctx: CanvasRenderingContext2D, text: string, font: (px: number) => string, start: number, maxW: number) {
  let px = start;
  ctx.font = font(px);
  while (px > 14 && ctx.measureText(text).width > maxW) {
    px -= 2;
    ctx.font = font(px);
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = src;
  });
}

async function drawCard(c: PrintCardData): Promise<string> {
  const canvas = document.createElement('canvas');
  canvas.width = CW;
  canvas.height = CH;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, CW, CH);
  ctx.strokeStyle = c.accent;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.roundRect(5, 5, CW - 10, CH - 10, 28);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#111111';
  fitFont(ctx, c.title, (px) => `bold ${px}px Georgia, serif`, 52, CW - 60);
  ctx.fillText(c.title, CW / 2, 72);

  ctx.fillStyle = '#555555';
  fitFont(ctx, c.sub, (px) => `${px}px sans-serif`, 28, CW - 60);
  ctx.fillText(c.sub, CW / 2, 112);

  const qrSize = 470;
  const qr = await loadImage(await QRCode.toDataURL(c.data, { margin: 1, width: qrSize, errorCorrectionLevel: 'M' }));
  ctx.drawImage(qr, (CW - qrSize) / 2, 132, qrSize, qrSize);

  ctx.fillStyle = '#111111';
  ctx.font = 'bold 44px monospace';
  ctx.fillText(c.code.split('').join(' '), CW / 2, 670);
  return canvas.toDataURL('image/png');
}

/** A4 hochkant, 2 × 3 Karten pro Seite. */
export async function buildQrPdf(ship: Ship): Promise<Blob> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
  const cols = 2;
  const rows = 3;
  const gap = 6;
  const cardH = (297 - 2 * 10 - (rows - 1) * gap) / rows;
  const cardW = (cardH * CW) / CH;
  const left = (210 - cols * cardW - (cols - 1) * gap) / 2;
  const top = (297 - rows * cardH - (rows - 1) * gap) / 2;

  const cards = printCards(ship);
  for (let i = 0; i < cards.length; i++) {
    const slot = i % (cols * rows);
    if (i > 0 && slot === 0) doc.addPage();
    const x = left + (slot % cols) * (cardW + gap);
    const y = top + Math.floor(slot / cols) * (cardH + gap);
    doc.addImage(await drawCard(cards[i]), 'PNG', x, y, cardW, cardH, undefined, 'FAST');
  }
  return doc.output('blob');
}

export function pdfFileName(ship: Ship) {
  const safe = ship.name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'Schiff';
  return `Meuterei-QR-${safe}.pdf`;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(',')[1]);
    r.onerror = rej;
    r.readAsDataURL(blob);
  });
}

function isAbort(e: unknown) {
  const msg = String((e as { message?: string })?.message ?? e).toLowerCase();
  return (e as { name?: string })?.name === 'AbortError' || msg.includes('cancel') || msg.includes('abbr');
}

/** Öffnet das Teilen-Menü des Handys (WhatsApp, Mail, Drive …). Ohne Teilen-Menü wird heruntergeladen. */
export async function sharePdf(blob: Blob, name: string): Promise<'geteilt' | 'abgebrochen' | 'heruntergeladen'> {
  try {
    if (Capacitor.isNativePlatform()) {
      const { Filesystem, Directory } = await import('@capacitor/filesystem');
      const { Share } = await import('@capacitor/share');
      const { uri } = await Filesystem.writeFile({ path: name, data: await blobToBase64(blob), directory: Directory.Cache });
      await Share.share({ title: name, files: [uri], dialogTitle: 'QR-Codes teilen' });
      return 'geteilt';
    }
    const file = new File([blob], name, { type: 'application/pdf' });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: name });
      return 'geteilt';
    }
  } catch (e) {
    if (isAbort(e)) return 'abgebrochen';
    throw e;
  }
  await downloadPdf(blob, name);
  return 'heruntergeladen';
}

/** Speichert das PDF. In der Android-App landet es im Ordner „Dokumente“. */
export async function downloadPdf(blob: Blob, name: string): Promise<string> {
  if (Capacitor.isNativePlatform()) {
    const { Filesystem, Directory } = await import('@capacitor/filesystem');
    try {
      await Filesystem.requestPermissions();
    } catch {
      // Ab Android 11 nicht nötig.
    }
    await Filesystem.writeFile({ path: name, data: await blobToBase64(blob), directory: Directory.Documents });
    return `Gespeichert unter Dokumente/${name}`;
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return 'PDF heruntergeladen';
}
