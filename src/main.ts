import { loadAllAssets } from './AssetManager';
import { CitadelGame } from './citadel/CitadelGame';
import { Game } from './Game';

type AppMode = 'classic' | 'citadel';

interface ActiveInstance {
  destroy: () => void;
}

function getInitialMode(): AppMode {
  const params = new URLSearchParams(window.location.search);
  const modeParam = params.get('mode');
  if (modeParam === 'citadel' || window.location.hash === '#citadel') {
    return 'citadel';
  }
  return 'classic';
}

function syncUrlMode(mode: AppMode): void {
  const url = new URL(window.location.href);
  if (mode === 'citadel') {
    url.searchParams.set('mode', 'citadel');
  } else {
    url.searchParams.delete('mode');
  }
  if (url.hash === '#citadel' && mode === 'classic') {
    url.hash = '';
  }
  window.history.replaceState(null, '', url.pathname + url.search + url.hash);
}

async function bootstrap(): Promise<void> {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  const ctx = canvas.getContext('2d')!;

  // Loading screen
  ctx.fillStyle = '#141824';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#ffe299';
  ctx.font = '800 42px Nunito, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Loading Elemental Guardians...', canvas.width * 0.5, canvas.height * 0.5);

  const assets = await loadAllAssets();
  const win = window as unknown as { __game?: Game; __citadelGame?: CitadelGame };
  let active: ActiveInstance | null = null;

  const mountMode = (mode: AppMode): void => {
    if (active) {
      active.destroy();
      active = null;
    }
    syncUrlMode(mode);

    if (mode === 'citadel') {
      const citadel = new CitadelGame(canvas, assets, {
        onSwitchToClassic: () => mountMode('classic'),
      });
      win.__citadelGame = citadel;
      win.__game = undefined;
      active = citadel;
      citadel.start();
    } else {
      const game = new Game(canvas, assets, () => mountMode('citadel'));
      win.__game = game;
      win.__citadelGame = undefined;
      active = game;
      game.start();
    }
  };

  mountMode(getInitialMode());
}

bootstrap().catch((err) => {
  console.error(err);
});
