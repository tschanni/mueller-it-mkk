import React from 'react';
import { Taskbar } from '../Taskbar/Taskbar';
import { WindowArea } from '../Window/WindowArea';
import './desktop.css';
import { AppIcon } from '../AppIcon/AppIcon';
import { useWindowManager } from '../../state/WindowManagerContext';
import { AuthWindows } from '../../auth/AuthWindows';
import { useAuth } from '../../auth/AuthContext';
import { useAuthWindow } from '../../auth/useAuthWindow';
import { ProfileImage } from '../../auth/ProfileImage';
import { usePrintWindow } from '../../apps/Print/usePrintWindow';

export const Desktop: React.FC = () => {
  const { session } = useAuth();
  const openAuthWindow = useAuthWindow();
  const openPrint = usePrintWindow();
  const { openWindow, windows, restoreWindow, closeWindow } = useWindowManager();

  React.useEffect(() => {
    for (const w of windows) {
      if (w.app === 'print-admin' && session?.user.role !== 'ADMIN') closeWindow(w.id);
      if (w.app === 'grom' && !session) closeWindow(w.id);
    }
  }, [windows, session, closeWindow]);

  const openCompany = () =>
    openWindow({ title: 'Müller IT MKK', app: 'company', x: 120, y: 100 });
  const openGallery = () => openWindow({ title: 'Bilder', app: 'gallery', x: 220, y: 120 });
  const openCalculator = () => openWindow({ title: 'Taschenrechner', app: 'calculator', x: 320, y: 140, width: 530, height: 230 });
  const openPong = () => openWindow({ title: 'Pong', app: 'pong', x: 160, y: 160, width: 800, height: 700 });
  const openGrom = () => {
    if (!session) return;
    const existing = windows.find(w => w.app === 'grom');
    if (existing) { restoreWindow(existing.id); return; }
    openWindow({ app: 'grom', title: 'GROM', x: 24, y: 24, width: Math.min(1280, window.innerWidth - 48),
      height: Math.min(760, window.innerHeight - 96), isMaximized: true });
  };
  const openMusic = () => openWindow({ title: 'Musik', app: 'music', x: 180, y: 180, width: 640, height: 520 });

  const openGameservers = () => {
    const existing = windows.find(w => w.app === 'gameservers');
    if (existing) { restoreWindow(existing.id); return; }
    openWindow({ id: 'gameserver-manager', title: 'Gameserver-Manager – Müller IT MKK', app: 'gameservers', x: Math.min(160, Math.max(0, window.innerWidth - 820)), y: 110, width: 800, height: 580 });
  };

  return (
    <div className="desktop">
      <div className="icons">
        {session ? (
          <AppIcon
            title="Profil"
            icon={<ProfileImage image={session.user.image} name={session.user.name || 'Benutzer'} />}
            onOpen={() => openAuthWindow('auth-account')}
          />
        ) : (
          <AppIcon title="Anmelden" icon="/retro-login.svg" onOpen={() => openAuthWindow('auth-login')} />
        )}
        <AppIcon title="Müller IT MKK" icon="/retro-browser.png" onOpen={openCompany} />
        <AppIcon title="Bilder" icon="/retro-folder.png" onOpen={openGallery} />
        <AppIcon title="Taschenrechner" icon="/retro-calc.svg" onOpen={openCalculator} />
        <AppIcon title="Pong" icon="/game1.png" onOpen={openPong} />
        {session && <AppIcon title="GROM" icon="/retro-grom.svg" onOpen={openGrom} />}
        <AppIcon title="Musik" icon="/music.png" onOpen={openMusic} />
        <AppIcon title="Gameserver-Manager" icon="/retro-server.svg" onOpen={openGameservers} />
        <AppIcon title="3D-Druck-Service" icon="/retro-print.svg" onOpen={() => openPrint('print')} />
        {session?.user.role === 'ADMIN' && <AppIcon title="3D-Druck-Verwaltung" icon="/retro-print-admin.svg" onOpen={() => openPrint('print-admin')} />}
      </div>
      <WindowArea />
      <AuthWindows />
      <Taskbar />
    </div>
  );
};
