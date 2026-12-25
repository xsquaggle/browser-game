import './page.css';
import { showLetter } from '../interface/index.ts';
import { browserStore } from '../storage/index.ts';
import { noWebGL } from '../words/index.ts';
import { Game } from './game.ts';

function start(): Game | null {
  const canvas = document.querySelector<HTMLCanvasElement>('#scene');
  const interfaceRoot = document.querySelector<HTMLElement>('#interface');
  if (!canvas || !interfaceRoot) throw new Error('index.html lacks #scene or #interface');

  if (!document.createElement('canvas').getContext('webgl2')) {
    showLetter(interfaceRoot, noWebGL);
    return null;
  }

  const game = new Game(canvas, interfaceRoot, browserStore());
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
