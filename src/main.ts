import { loadAllAssets } from './AssetManager';
import { Game } from './Game';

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
  const game = new Game(canvas, assets);
  (window as unknown as { __game?: Game }).__game = game;
  game.start();
}

bootstrap().catch((err) => {
  console.error(err);
});
