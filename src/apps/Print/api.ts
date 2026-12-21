import { minecraftApiBase } from '../GameserverManager/minecraftApiBase';

export const statuses = { OPEN: 'Offen', IN_PROGRESS: 'In Bearbeitung', REJECTED: 'Abgelehnt' };
export const scans = {
  PENDING: 'Prüfung ausstehend',
  SCANNING: 'Prüfung läuft',
  CLEAN: 'Freigegeben',
  ERROR: 'Prüfung fehlgeschlagen',
  REJECTED: 'Datei abgelehnt',
};
export const results = {
  CHECK_FAILED: 'Technischer Fehler. Bitte die Verwaltung kontaktieren.',
  AV_FOUND: 'Scanner hat die Datei gesperrt.',
  INVALID_STL: 'STL-Struktur oder Geometrie unzulässig.',
  AV_STL_OK: 'Virenscan und STL-Prüfung bestanden.',
};
export const warnings = {
  DEGENERATE: 'Dreiecke ohne Fläche',
  FLAT: 'Flaches Modell',
  LARGE: 'Große Abmessungen',
};
export type Status = keyof typeof statuses;
export interface ModelFile {
  originalName: string;
  size: number;
  scan: keyof typeof scans;
  result: keyof typeof results | null;
  checkedAt: string | null;
  format: string;
  dimensions: number[];
  triangles: number;
  warnings: Array<keyof typeof warnings>;
}
export interface Order {
  id: string;
  name: string;
  owner: { name: string; id: string };
  status: Status;
  createdAt: string;
  updatedAt: string;
  description?: string;
  link?: string;
  files: [ModelFile];
  rightsConfirmedAt: string;
}
export interface Entry {
  id: string;
  authorId: string;
  name: string;
  kind: 'status' | 'message';
  text: string;
  role: string;
  previous?: Status;
  status: Status;
  createdAt: string;
}
export interface Page<T> {
  items: T[];
  more: boolean;
}
function endpoint(path: string) {
  const base = minecraftApiBase();
  if (!base) throw new Error('Druckdienst ist nicht konfiguriert.');
  return base + '/api/v1/print/' + path;
}
function failure(status: number) {
  return new Error(
    (
      {
        400: 'Eingaben und Dateinamen prüfen.',
        401: 'Bitte erneut anmelden.',
        403: 'Keine Berechtigung.',
        404: 'Auftrag nicht gefunden.',
        409: 'Speicherquote erreicht oder Auftrag geändert. Bitte aktualisieren.',
        413: 'Datei zu groß.',
        429: 'Zu viele Anfragen. Bitte später erneut versuchen.',
      } as Record<number, string>
    )[status] || 'Druckdienst nicht erreichbar. Bitte später erneut versuchen.',
  );
}
export async function api<T>(path: string, signal?: AbortSignal, body?: object): Promise<T> {
  const request = new AbortController();
  const stop = () => request.abort();
  if (signal?.aborted) stop();
  signal?.addEventListener('abort', stop, { once: true });
  const timer = setTimeout(stop, 30000);
  try {
    const res = await fetch(endpoint(path), {
      signal: request.signal,
      credentials: 'include',
      cache: 'no-store',
      redirect: 'error',
      ...(body
        ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
        : {}),
    });
    if (!res.ok) throw failure(res.status);
    return await res.json();
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', stop);
  }
}
export async function model(path: string, signal: AbortSignal) {
  const res = await fetch(endpoint(path + '/file'), {
    signal,
    credentials: 'include',
    cache: 'no-store',
    redirect: 'error',
  });
  if (!res.ok || !res.headers.get('Content-Type')?.startsWith('model/stl')) throw failure(res.status);
  return res.blob();
}
export function upload(file: File, fields: object, signal: AbortSignal, progress: (value: number) => void) {
  return new Promise<string>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', endpoint('orders'));
    xhr.withCredentials = true;
    xhr.timeout = 250000;
    xhr.responseType = 'json';
    const header = btoa(
      Array.from(new TextEncoder().encode(JSON.stringify({ ...fields, filename: file.name })), (v) =>
        String.fromCharCode(v),
      ).join(''),
    );
    if (header.length > 8000) throw new Error('Beschreibung oder Link bitte kürzen.');
    xhr.setRequestHeader('X-Print-Order', header);
    xhr.setRequestHeader('Content-Type', 'application/octet-stream');
    xhr.upload.onprogress = (e) => progress(Math.min(100, Math.round((e.loaded * 100) / file.size)));
    xhr.onload = () =>
      xhr.status === 201 && xhr.response?.id ? resolve(xhr.response.id) : reject(failure(xhr.status));
    xhr.onerror = xhr.ontimeout = xhr.onabort = () => reject(failure(0));
    const stop = () => xhr.abort();
    signal.addEventListener('abort', stop, { once: true });
    xhr.onloadend = () => signal.removeEventListener('abort', stop);
    xhr.send(file);
  });
}
export const date = (value: string) =>
  new Date(value).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' });
export const size = (n: number) =>
  n < 1024 ? n + ' Byte' : (n / 1048576).toLocaleString('de-DE', { maximumFractionDigits: 3 }) + ' MiB';
export const errorText = (e: unknown) =>
  e instanceof Error && !(e instanceof TypeError)
    ? e.message
    : 'Verbindung fehlgeschlagen. Bitte erneut versuchen.';
