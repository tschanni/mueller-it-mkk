import { useWindowManager } from '../../state/WindowManagerContext';

export function usePrintWindow() {
  const { windows, restoreWindow, openWindow } = useWindowManager();
  return (app: 'print' | 'print-admin') => {
    const existing = windows.find(w => w.app === app);
    if (existing) {
      restoreWindow(existing.id);
      return;
    }
    const admin = app === 'print-admin';
    openWindow({
      app,
      title: admin ? '3D-Druck-Verwaltung' : '3D-Druck-Service',
      x: Math.min(admin ? 180 : 120, Math.max(0, window.innerWidth - 880)),
      y: Math.min(95, Math.max(0, window.innerHeight - 670)),
      width: 880,
      height: 620,
    });
  };
}
