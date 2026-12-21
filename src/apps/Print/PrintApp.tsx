import React, { useEffect, useState } from 'react';
import { AuthUser } from '../../auth/client';
import {
  api,
  Entry,
  errorText,
  Page,
  Order,
  Status,
  statuses,
  date,
  scans,
  results,
  warnings,
  size,
  model,
} from './api';
import { Create } from './Create';
import './print.css';

type ViewProps = { admin: boolean; minimized: boolean };
type Props = ViewProps & { user?: AuthUser; onLogin: () => void };
const choices = (values: Record<string, string>) =>
  Object.entries(values).map(([v, t]) => (
    <option key={v} value={v}>
      {t}
    </option>
  ));
function useRead<T>(url: string, paused: boolean, version = 0) {
  const [state, set] = useState<{ url: string; data?: T; error?: string }>({ url: '' });
  useEffect(() => {
    if (paused) return;
    const controller = new AbortController();
    const signal = controller.signal;
    let timer: number;
    async function load() {
      try {
        if (!document.hidden) {
          const data = await api<T>(url, signal);
          if (!signal.aborted) set({ url, data });
        }
      } catch (e) {
        if (!signal.aborted) set({ url, error: errorText(e) });
      } finally {
        if (!signal.aborted) timer = window.setTimeout(load, 15000);
      }
    }
    load();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [url, paused, version]);
  return state.url === url ? state : { url, data: undefined, error: undefined };
}
function Pages({ page, more, change }: { page: number; more: boolean; change: (n: number) => void }) {
  return page || more ? (
    <div className="print-bar">
      <button disabled={!page} onClick={() => change(page - 1)}>
        Zurück
      </button>
      Seite {page + 1}
      <button disabled={!more} onClick={() => change(page + 1)}>
        Weiter
      </button>
    </div>
  ) : null;
}
export default function PrintApp(props: Props) {
  const userId = props.user?.id;
  const [scope, setScope] = useState({ userId, key: 0 });
  // Keep the local draft on sign-in, clear all private state on logout or account switch.
  if (scope.userId !== userId) {
    setScope({ userId, key: scope.userId === undefined ? scope.key : scope.key + 1 });
  }
  if (props.admin && props.user?.role !== 'ADMIN') return null;
  return <PrintService key={scope.key} {...props} />;
}

function PrintService({ user, admin, minimized, onLogin }: Props) {
  const [id, open] = useState('');
  const [page, setPage] = useState(0);
  const [filters, setFilters] = useState('');
  const [version, refresh] = useState(0);
  const base = admin ? 'admin/orders' : 'orders';
  const { data, error } = useRead<Page<Order>>(base + '?page=' + page + filters, !user || !!id || minimized, version);
  const back = () => {
    open('');
    refresh((v) => v + 1);
  };
  return (
    <section className="print-app" aria-label={admin ? 'Druckverwaltung' : 'Druckservice'}>
      {!user && !id && (
        <fieldset>
          <legend>3D-Druck-Service</legend>
          <p>Sie können einen Druckauftrag vorbereiten. Melden Sie sich an, um Ihre bisherigen Aufträge zu sehen.</p>
          <div className="print-bar">
            <button onClick={() => open('new')}>Neuer Auftrag …</button>
            <button onClick={onLogin}>Anmelden</button>
          </div>
        </fieldset>
      )}
      {user && <div hidden={!!id}>
        <div className="print-bar">
          {!admin && <button onClick={() => open('new')}>Neuer Auftrag …</button>}
          <button onClick={() => refresh((v) => v + 1)}>Aktualisieren</button>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const params = new URLSearchParams();
            new FormData(e.currentTarget).forEach((value, k) => {
              if (value) params.set(k, String(value));
            });
            setFilters('&' + params);
            setPage(0);
            refresh((v) => v + 1);
          }}
        >
          <fieldset className="print-bar">
            <legend>{admin ? 'Alle Aufträge' : 'Meine Aufträge'}</legend>
            <label>
              {admin ? 'Name oder Auftraggeber' : 'Auftragsname'}
              <input type="search" name="q" maxLength={100} />
            </label>
            <label>
              Status
              <select name="status">
                <option value="">Alle</option>
                {choices(statuses)}
              </select>
            </label>
            {admin && (
              <>
                <label>
                  Dateiprüfung
                  <select name="scan">
                    <option value="">Alle</option>
                    {choices(scans)}
                  </select>
                </label>
                <label>
                  Erstellt am (UTC)
                  <input type="date" name="day" />
                </label>
              </>
            )}
            <label>
              Sortieren nach
              <select name="sort">
                <option value="updatedAt">Letzte Änderung</option>
                <option value="createdAt">Erstellung</option>
              </select>
            </label>
            <label>
              Reihenfolge
              <select name="direction">
                <option value="desc">Neueste zuerst</option>
                <option value="asc">Älteste zuerst</option>
              </select>
            </label>
            <button>Suchen</button>
          </fieldset>
        </form>
        {error ? (
          <p role="alert">{error}</p>
        ) : !data ? (
          <p role="status">Lade Aufträge …</p>
        ) : !data.items.length ? (
          <p className="sunken-panel print-empty">Keine passenden Druckaufträge vorhanden.</p>
        ) : (
          <>
            <div className="sunken-panel print-list">
              <table>
                <thead>
                  <tr>
                    <th>Auftrag</th>
                    {admin && <th>Auftraggeber</th>}
                    <th>Status</th>
                    <th>Dateiprüfung</th>
                    <th>Erstellt</th>
                    <th>Geändert</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((o) => (
                    <tr key={o.id}>
                      <td>
                        <button className="print-link" onClick={() => open(o.id)}>
                          {o.name}
                        </button>
                      </td>
                      {admin && <td>{o.owner.name}</td>}
                      <td>{statuses[o.status]}</td>
                      <td>{scans[o.files[0].scan]}</td>
                      <td>{date(o.createdAt)}</td>
                      <td>{date(o.updatedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pages page={page} change={setPage} more={data.more} />
          </>
        )}
      </div>}
      {id === 'new' && !admin ? (
        <Create open={open} cancel={back} signedIn={!!user} onLogin={onLogin} />
      ) : (
        user && id && <Details path={base + '/' + id} admin={admin} user={user} minimized={minimized} back={back} />
      )}
    </section>
  );
}

type DetailsProps = ViewProps & { user: AuthUser; path: string; back: () => void };
function Details({ path, admin, user, minimized, back }: DetailsProps) {
  const [version, refresh] = useState(0);
  const [page, setPage] = useState(0);
  const order = useRead<Order>(path, minimized, version);
  const events = useRead<Page<Entry>>(path + '/events?page=' + page, minimized, version);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status | ''>('');
  const [viewer, show] = useState(false);
  const [message, setMessage] = useState('');
  const [reason, setReason] = useState('');
  const [history, filter] = useState(false);
  const [unread, mark] = useState(false);
  const lastEvent = React.useRef<string>('');
  useEffect(() => {
    if (page !== 0) return;
    const items = events.data?.items;
    const latest = items?.[items.length - 1];
    if (!latest) return;
    if (lastEvent.current && lastEvent.current !== latest.id && latest.authorId !== user.id) mark(true);
    lastEvent.current = latest.id;
  }, [events.data, page, user.id]);
  const o = order.data;
  const f = o?.files[0];
  async function action(run: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await run();
      setPage(0);
      refresh((v) => v + 1);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  async function download() {
    const blob = await model(path, AbortSignal.timeout(120000));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = f!.originalName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }
  return (
    <>
      <div className="print-bar">
        <button onClick={back}>« Übersicht</button>
        <button onClick={() => refresh((v) => v + 1)}>Aktualisieren</button>
      </div>
      {order.error ? (
        <p role="alert">{order.error}</p>
      ) : !o || !f ? (
        <p role="status">Lade Details …</p>
      ) : (
        <>
          <fieldset>
            <legend>
              {o.name} · {statuses[o.status]}
            </legend>
            <p>
              {o.owner.name} · Erstellt {date(o.createdAt)} · Geändert {date(o.updatedAt)}
            </p>
            {admin && <p>Rechte bestätigt am {date(o.rightsConfirmedAt)}</p>}
            {o.description && <p className="print-text">{o.description}</p>}
            {o.link && (
              <a href={o.link} target="_blank" rel="noopener noreferrer nofollow">
                Modell auf {new URL(o.link).hostname} öffnen ↗
              </a>
            )}
          </fieldset>
          <fieldset>
            <legend>Modelldatei</legend>
            <div role="status">
              <b>{scans[f.scan]}</b> · {f.originalName} · {size(f.size)}
              {f.result && (
                <p>
                  {results[f.result]} {f.checkedAt && date(f.checkedAt)}
                </p>
              )}
            </div>
            {f.scan === 'CLEAN' && (
              <>
                <p>
                  {f.format} · {f.triangles.toLocaleString('de-DE')} Dreiecke ·{' '}
                  {f.dimensions.map((x) => +x.toFixed(3)).join(' × ')} mm (angenommen)
                </p>
                {f.warnings.map((w) => (
                  <p key={w}>Hinweis – {warnings[w]}</p>
                ))}
                <div className="print-bar">
                  <button disabled={busy} onClick={() => action(download)}>
                    STL herunterladen
                  </button>
                  {f.triangles <= 250000 && f.size <= 20 * 1048576 ? (
                    <button aria-expanded={viewer} onClick={() => show(!viewer)}>
                      {viewer ? 'Vorschau schließen' : '3D-Vorschau'}
                    </button>
                  ) : (
                    'Modell zu groß für die Vorschau.'
                  )}
                </div>
                {viewer && !minimized && <Preview path={path} triangles={f.triangles} />}
              </>
            )}
          </fieldset>
          {admin && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (status && window.confirm('Status auf „' + statuses[status] + '“ setzen?'))
                  action(async () => {
                    await api(path + '/status', undefined, { status, reason });
                    setStatus('');
                    setReason('');
                  });
              }}
            >
              <fieldset className="print-bar">
                <legend>Bearbeitung</legend>
                <label>
                  Neuer Status
                  <select required value={status} onChange={(e) => setStatus(e.target.value as Status)}>
                    <option value="">Auswählen …</option>
                    {choices(statuses)}
                  </select>
                </label>
                <label>
                  Begründung {status === 'REJECTED' ? '*' : ''}
                  <input
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    maxLength={1000}
                    required={status === 'REJECTED'}
                  />
                </label>
                <button
                  disabled={
                    busy || !status || status === o.status || (status === 'REJECTED' && !reason.trim())
                  }
                >
                  Status ändern
                </button>
              </fieldset>
            </form>
          )}
          {error && <p role="alert">{error}</p>}
          <fieldset>
            <legend>Kommunikation und Statushistorie</legend>
            {unread && (
              <div role="status" className="print-bar">
                Neuer Eintrag im Verlauf{' '}
                <button
                  onClick={() => {
                    mark(false);
                    filter(false);
                    setPage(0);
                  }}
                >
                  Als gelesen markieren
                </button>
              </div>
            )}
            <div className="print-bar">
              <button aria-pressed={history} onClick={() => filter(!history)}>
                {history ? 'Alle Einträge' : 'Nur Statusänderungen'}
              </button>
              {page > 0 && <button onClick={() => setPage(page - 1)}>Neuere</button>}
              {events.data?.more && <button onClick={() => setPage(page + 1)}>Ältere</button>}
            </div>
            {events.error ? (
              <p role="alert">{events.error}</p>
            ) : !events.data ? (
              <p>Lade Verlauf …</p>
            ) : (
              <ol className="print-events" aria-live="polite">
                {events.data.items
                  .filter((e) => !history || e.kind === 'status')
                  .map((e) => (
                    <li
                      key={e.id}
                      className={e.kind === 'status' ? 'system' : e.authorId === user.id ? 'mine' : ''}
                    >
                      <b>{e.name}</b> · {date(e.createdAt)} ·{' '}
                      {e.kind === 'status' ? (
                        <strong>
                          {e.previous && statuses[e.previous] + ' → '}
                          {statuses[e.status]}
                        </strong>
                      ) : (
                        { ADMIN: 'Administration', MAINTAINER: 'Wartung', USER: 'Benutzer' }[e.role]
                      )}
                      {e.text && <div className="print-text">{e.text}</div>}
                    </li>
                  ))}
              </ol>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                action(async () => {
                  await api(path + '/messages', undefined, { text: message });
                  setMessage('');
                  filter(false);
                });
              }}
            >
              <label>
                Nachricht
                <textarea
                  required
                  maxLength={2000}
                  value={message}
                  disabled={busy}
                  onChange={(e) => setMessage(e.target.value)}
                />
              </label>
              <button disabled={busy || !message.trim()}>Nachricht senden</button>
            </form>
          </fieldset>
        </>
      )}
    </>
  );
}

function Preview({ path, triangles }: { path: string; triangles: number }) {
  const host = React.useRef<HTMLDivElement>(null);
  const [error, set] = useState('');
  const [reset, ready] = useState<() => void>();
  useEffect(() => {
    const request = new AbortController();
    let dispose: (() => void) | undefined;
    Promise.all([import('./viewer'), model(path, request.signal)])
      .then(async ([viewer, file]) => {
        const bytes = await file.arrayBuffer();
        if (request.signal.aborted || !host.current) return;
        const scene = viewer.create(host.current, bytes, triangles);
        dispose = scene.dispose;
        ready(() => scene.reset);
      })
      .catch(() => {
        if (!request.signal.aborted) set('Vorschau nicht verfügbar. WebGL und Verbindung prüfen.');
      });
    return () => {
      request.abort();
      dispose?.();
    };
  }, [path, triangles]);
  return error ? (
    <p role="alert">{error}</p>
  ) : (
    <>
      <div ref={host} className="print-view" />
      {reset ? (
        <div className="print-bar">
          <button onClick={reset}>Kamera zurücksetzen</button> Ziehen zum Drehen, Mausrad zum Zoomen, rechts
          ziehen zum Verschieben. Tastatur im Bild – Pfeile, Umschalt + Pfeile und +/−.
        </div>
      ) : (
        <p role="status">Lade Vorschau …</p>
      )}
    </>
  );
}
