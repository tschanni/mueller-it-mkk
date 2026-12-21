import React, { useEffect, useRef, useState } from 'react';
import { api, errorText, size, upload } from './api';

type Props = {
  open: (id: string) => void;
  cancel: () => void;
  signedIn: boolean;
  onLogin: () => void;
};

export function Create({ open, cancel, signedIn, onLogin }: Props) {
  const [file, setFile] = useState<File>();
  const [max, setMax] = useState(50 * 1048576);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState<number>();
  const controller = useRef<AbortController | undefined>(undefined);
  const key = useRef('');
  const busy = progress !== undefined;
  useEffect(() => {
    if (!signedIn) return;
    const request = new AbortController();
    api<{ maxBytes: number }>('limits', request.signal)
      .then((r) => setMax(r.maxBytes))
      .catch(() => {});
    return () => {
      request.abort();
      controller.current?.abort();
    };
  }, [signedIn]);
  function choose(files: FileList | null) {
    key.current = '';
    const f = files?.length === 1 ? files[0] : undefined;
    const message = !f
      ? 'Genau eine STL-Datei auswählen.'
      : !f.size || f.size > max
        ? 'Zulässig sind nicht leere Dateien bis ' + size(max) + '.'
        : !/^[\p{L}\p{N} _().+-]+\.stl$/iu.test(f.name) || f.name.includes('..') || f.name.length > 160
          ? 'STL-Datei mit einfachem Namen ohne Sonderzeichen auswählen.'
          : '';
    setError(message);
    setFile(message ? undefined : f);
  }
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!signedIn) return onLogin();
    if (controller.current) return;
    const form = new FormData(e.currentTarget);
    const field = (k: string) => String(form.get(k) || '').trim();
    const link = field('link');
    if (!file || file.size > max || !field('name') || !form.has('rights'))
      return setError('Auftragsname, gültige STL und Rechtebestätigung sind erforderlich.');
    if (
      link &&
      !/^https:\/\/(?:www\.)?(?:makerworld\.com|printables\.com|thingiverse\.com|thangs\.com)\/[^\s\\]+$/i.test(
        link,
      )
    )
      return setError('Bitte einen HTTPS-Modelllink der genannten Plattformen verwenden.');
    setProgress(0);
    setError('');
    const request = (controller.current = new AbortController());
    try {
      if (!key.current) key.current = crypto.randomUUID();
      const id = await upload(
        file,
        {
          requestId: key.current,
          name: field('name'),
          description: field('description'),
          rights: true,
          link,
        },
        request.signal,
        setProgress,
      );
      if (!request.signal.aborted) open(id);
    } catch (e) {
      if (!request.signal.aborted) setError(errorText(e));
    } finally {
      controller.current = undefined;
      setProgress(undefined);
    }
  }
  return (
    <form
      aria-label="Neuer Druckauftrag"
      onSubmit={submit}
      onChange={() => {
        key.current = '';
      }}
      aria-busy={busy}
    >
      <fieldset disabled={busy}>
        <legend>Neuer Druckauftrag</legend>
        <label>
          Auftragsname *<input name="name" required maxLength={100} autoFocus />
        </label>
        <label>
          Beschreibung
          <textarea rows={3} name="description" maxLength={1500} />
        </label>
        <label>
          Modell-Link (optional)
          <input type="url" name="link" maxLength={500} placeholder="https://makerworld.com/…" />
        </label>
        <small>MakerWorld, Printables, Thingiverse oder Thangs. Der Link dient nur als Referenz.</small>
        <div
          className="print-drop"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (!busy) choose(e.dataTransfer.files);
          }}
        >
          <label>
            Eine STL-Datei ablegen oder auswählen * (max. {size(max)})
            <input
              type="file"
              aria-describedby="print-choice"
              accept=".stl"
              onChange={(e) => {
                choose(e.target.files);
                e.target.value = '';
              }}
            />
          </label>
          <strong id="print-choice">
            {file ? file.name + ' · ' + size(file.size) : 'Keine Datei ausgewählt'}
          </strong>
          {!signedIn && (
            <div role="status">
              {file && 'Die Datei ist nur lokal ausgewählt. '}
              Bitte melden Sie sich an, um die STL-Datei an den Server zu übertragen.
            </div>
          )}
        </div>
        <div className="field-row">
          <input required type="checkbox" id="print-rights" name="rights" />
          <label htmlFor="print-rights">
            Ich habe die erforderlichen Nutzungsrechte für die Übermittlung und den beauftragten Druck dieses
            Modells. *
          </label>
        </div>
        <p>Die Datei bleibt bis zum Abschluss der technischen Prüfung gesperrt.</p>
      </fieldset>
      {busy && (
        <label>
          Übertragung {progress} %<progress value={progress} max="100" />
        </label>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="print-bar">
        {signedIn ? (
          <button type="submit" disabled={busy}>Auftrag senden</button>
        ) : (
          <button type="button" onClick={onLogin}>Anmelden</button>
        )}
        <button type="button" disabled={busy} onClick={cancel}>
          Abbrechen
        </button>
      </div>
    </form>
  );
}
