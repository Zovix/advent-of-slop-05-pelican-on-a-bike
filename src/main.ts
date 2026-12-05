// The page. Builds the scene, the head-up display and the game, and keeps the two in step.

import './style.css';
import { Game, type Snapshot } from './game';
import { Ui } from './ui';

const app = document.querySelector<HTMLElement>('#app');
if (app === null) throw new Error('Missing #app in index.html');

let ui: Ui | null = null;

const game = new Game(
  app,
  {
    onPhase: (phase, snapshot) => ui?.show(phase, snapshot),
  },
  Number(new URLSearchParams(location.search).get('seed')) || Math.floor(Math.random() * 1e9),
);

ui = new Ui(app, {
  onPrimary: () => game.primary(),
  onSky: () => game.cycleSky(),
  onSnow: () => game.toggleSnow(),
});

// The game is already on its title screen by the time the head-up display exists, so tell it once.
ui.show(game.state.phase, game.state);

game.start();

// The head-up display follows the game every frame rather than on every change: the clock and the score are the only
// things that move, and writing a handful of strings is cheaper than finding out what changed.
const follow = (): void => {
  const state: Snapshot = game.state;
  ui?.update(state);
  requestAnimationFrame(follow);
};
requestAnimationFrame(follow);

// ?debug puts the game state on window, so a headless browser can drive and check the page.
if (new URLSearchParams(location.search).has('debug')) {
  Object.assign(window, { __pelican: game });
}