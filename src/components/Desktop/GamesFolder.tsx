import React from 'react';
import { useAuth } from '../../auth/AuthContext';
import { useWindowManager } from '../../state/WindowManagerContext';
import { AppIcon } from '../AppIcon/AppIcon';

export function GamesFolder() {
  const { session } = useAuth();
  const { windows, restoreWindow, openWindow } = useWindowManager();

  function launch(app: 'pong' | 'grom') {
    const existing = windows.find(w => w.app === app);
    if (existing) {
      restoreWindow(existing.id);
    } else if (app === 'pong') {
      openWindow({ app, title: 'Pong', x: 160, y: 160, width: 800, height: 700 });
    } else if (session) {
      openWindow({ app, title: 'GROM', x: 24, y: 24, width: Math.min(1280, window.innerWidth - 48),
        height: Math.min(760, window.innerHeight - 96), isMaximized: true });
    }
  }

  return (
    <div className="games-folder">
      <AppIcon title="Pong" icon="/game1.png" onOpen={() => launch('pong')} />
      {session && <AppIcon title="GROM" icon="/grom.ico" onOpen={() => launch('grom')} />}
    </div>
  );
}
