import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { api, upload } from './api';
import PrintApp from './PrintApp';
import { Create } from './Create';

jest.mock('./api', () => ({ ...jest.requireActual('./api'), api: jest.fn(), upload: jest.fn() }));
const user = { id: 'a', name: 'Beispiel', role: 'ADMIN' as const, email: 'a@example.org' };
beforeEach(() => {
  jest.resetAllMocks();
  Object.defineProperty(global, 'crypto', { configurable: true, value: { randomUUID: () => 'request' } });
});

test('guest drops stay local and submitting requires login', () => {
  const onLogin = jest.fn();
  render(<PrintApp admin={false} minimized={false} onLogin={onLogin} />);
  fireEvent.click(screen.getByText('Neuer Auftrag …'));
  const input = screen.getByLabelText(/Eine STL/);
  fireEvent.drop(input, { dataTransfer: { files: [new File(['test'], 'model.stl')] } });
  expect(screen.getByText(/model\.stl/)).toBeVisible();
  expect(screen.getByRole('status')).toHaveTextContent('Bitte melden Sie sich an, um die STL-Datei an den Server zu übertragen.');
  fireEvent.submit(screen.getByRole('form', { name: 'Neuer Druckauftrag' }));
  expect(onLogin).toHaveBeenCalledTimes(1);
  expect(api).not.toHaveBeenCalled();
  expect(upload).not.toHaveBeenCalled();
});

test('rejects invalid files and shows upload progress and failure', async () => {
  (api as jest.Mock).mockResolvedValue({ maxBytes: 1000 });
  (upload as jest.Mock).mockImplementation((_file, _meta, _signal, progress) => {
    progress(45);
    return new Promise((_res, reject) =>
      setTimeout(() => reject(new Error('Übertragung fehlgeschlagen')), 100),
    );
  });
  render(<Create open={jest.fn()} cancel={jest.fn()} signedIn onLogin={jest.fn()} />);
  const choose = screen.getByLabelText(/Eine STL/);
  fireEvent.change(choose, { target: { files: [new File(['test'], 'model.exe')] } });
  expect(screen.getByRole('alert')).toHaveTextContent('STL');
  fireEvent.change(choose, { target: { files: [new File(['test'], 'model.stl')] } });
  fireEvent.change(screen.getByLabelText(/Auftragsname/), { target: { value: 'Modell' } });
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(screen.getByText('Auftrag senden'));
  expect(await screen.findByRole('progressbar')).toHaveAttribute('value', '45');
  expect(screen.getByText('Auftrag senden')).toBeDisabled();
  expect(await screen.findByRole('alert')).toHaveTextContent('Übertragung fehlgeschlagen');
});
test('admin history renders messages as text and gates rejection and preview', async () => {
  const order = {
    id: '1',
    owner: user,
    status: 'OPEN',
    name: 'Testdruck',
    files: [{ originalName: 'model.stl', size: 50, scan: 'PENDING' }],
  };
  (api as jest.Mock).mockImplementation(async (path: string) =>
    path.includes('/events')
      ? {
          items: [
            { id: 'a', authorId: 'b', kind: 'message', role: 'USER', text: '<img src=x>' },
            { id: 'b', authorId: 'a', kind: 'status', previous: 'OPEN', status: 'IN_PROGRESS' },
          ],
        }
      : path.includes('/1')
        ? order
        : { items: [order] },
  );
  render(<PrintApp admin user={user} minimized={false} onLogin={jest.fn()} />);
  fireEvent.click(await screen.findByText('Testdruck'));
  expect(await screen.findByText('<img src=x>')).toBeVisible();
  expect(screen.getByText('Offen → In Bearbeitung')).toBeVisible();
  expect(screen.queryByText('3D-Vorschau')).toBeNull();
  expect(screen.queryByText('STL herunterladen')).toBeNull();
  fireEvent.change(screen.getByLabelText(/Neuer Status/), { target: { value: 'REJECTED' } });
  expect(screen.getByText('Status ändern')).toBeDisabled();
  fireEvent.change(screen.getByLabelText(/Begründung/), { target: { value: 'zu groß' } });
  jest.spyOn(window, 'confirm').mockReturnValueOnce(true);
  fireEvent.click(screen.getByText('Status ändern'));
  await waitFor(() =>
    expect(api).toHaveBeenCalledWith('admin/orders/1/status', undefined, {
      status: 'REJECTED',
      reason: 'zu groß',
    }),
  );
});
