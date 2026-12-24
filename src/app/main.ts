import './page.css';
import { Game } from './game.ts';

function start(): Game | null {
  const canvas = document.querySelector<HTMLCanvasElement>('#scene');
  const interfaceRoot = document.querySelector<HTMLElement>('#interface');
  if (!canvas || !interfaceRoot) throw new Error('index.html lacks #scene or #interface');

  if (!document.createElement('canvas').getContext('webgl2')) {
    interfaceRoot.textContent =
      'This game needs WebGL 2, which this browser has switched off or does not support.';
    return null;
  }

  const game = new Game(canvas, interfaceRoot);
  // PLACEHOLDER opening scene.
  for (const bay of [1, 3]) {
    game.simulation.dispatch({ type: 'place', kind: 'test-machine', strip: 'near', run: 'stage', bay });
  }
  game.start();
  return game;
}

const game = start();

// Vite replaces DEV with false in a production build and removes the whole block,
// import included. scripts/check-production.ts checks that it is gone.
if (import.meta.env.DEV && game) {
  const { installTestInterface } = await import('../dev/test-interface.ts');
  installTestInterface(game);
}
