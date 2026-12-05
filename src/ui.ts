// Everything you read or click: the score and the clock at the top, the two toggles at the bottom right, and the
// sheets that cover the street on the title screen, between streets and at the end.

import { clamp } from './draw';
import type { Snapshot } from './game';

export type UiCallbacks = {
  onPrimary(): void;
  onSky(): void;
  onSnow(): void;
};

const skyWord = (mode: Snapshot['skyMode']): string => (mode === 'auto' ? 'moving sky' : mode === 'day' ? 'day' : 'night');

export class Ui {
  private readonly hud: HTMLElement;
  private readonly streetName: HTMLElement;
  private readonly parcels: HTMLElement;
  private readonly score: HTMLElement;
  private readonly combo: HTMLElement;
  private readonly time: HTMLElement;
  private readonly skyLabel: HTMLElement;
  private readonly timerBar: HTMLElement;
  private readonly timer: HTMLElement;

  private readonly title: HTMLElement;
  private readonly between: HTMLElement;
  private readonly over: HTMLElement;
  private readonly betweenText: HTMLElement;
  private readonly overText: HTMLElement;

  private readonly skyButton: HTMLButtonElement;
  private readonly snowButton: HTMLButtonElement;
  private readonly paused: HTMLElement;

  constructor(parent: HTMLElement, private readonly callbacks: UiCallbacks) {
    const layer = (className: string): HTMLElement => {
      const node = document.createElement('div');
      node.className = `layer ${className}`;
      parent.append(node);
      return node;
    };

    this.hud = layer('hud');

    const left = document.createElement('div');
    left.className = 'card street';
    this.streetName = document.createElement('div');
    const tally = document.createElement('small');
    tally.textContent = 'presents on doorsteps';
    this.parcels = document.createElement('div');
    this.parcels.className = 'parcels';
    left.append(this.streetName, tally, this.parcels);

    const middle = document.createElement('div');
    middle.className = 'card clock';
    this.time = document.createElement('b');
    this.skyLabel = document.createElement('small');
    this.timer = document.createElement('div');
    this.timer.className = 'timer';
    this.timerBar = document.createElement('i');
    this.timer.append(this.timerBar);
    middle.append(this.time, this.skyLabel, this.timer);

    const right = document.createElement('div');
    right.className = 'card tally';
    this.score = document.createElement('div');
    this.score.className = 'score';
    this.combo = document.createElement('div');
    this.combo.className = 'combo';
    right.append(this.score, this.combo);

    this.hud.append(left, middle, right);

    // Toggles.
    const controls = document.createElement('div');
    controls.className = 'controls';
    this.skyButton = document.createElement('button');
    this.skyButton.className = 'toggle';
    this.skyButton.type = 'button';
    this.skyButton.innerHTML = 'Sky <b></b> <kbd>T</kbd>';
    this.skyButton.addEventListener('click', () => this.callbacks.onSky());
    this.snowButton = document.createElement('button');
    this.snowButton.className = 'toggle';
    this.snowButton.type = 'button';
    this.snowButton.innerHTML = 'Snow <b></b> <kbd>W</kbd>';
    this.snowButton.addEventListener('click', () => this.callbacks.onSnow());
    controls.append(this.skyButton, this.snowButton);

    this.paused = document.createElement('div');
    this.paused.className = 'paused';
    this.paused.hidden = true;
    this.paused.textContent = 'Paused — press P to carry on';
    parent.append(this.paused);

    const hint = document.createElement('div');
    hint.className = 'hint';
    hint.innerHTML = '<kbd>↑</kbd> <kbd>↓</kbd> lob · <kbd>space</kbd> or click to throw · <kbd>P</kbd> pause';

    // Sheets.
    this.title = this.sheet(
      parent,
      `<h1><em>Advent of AI Slop · day 5</em>Pelican on a bike</h1>
       <p>A pelican in a Santa hat rides a bicycle down a snowy street, throwing Christmas presents onto the
       doorsteps of the neighbours who asked for one.</p>
       <ul>
         <li><kbd>↑</kbd> <kbd>↓</kbd> or drag — change the lob</li>
         <li><kbd>space</kbd> or click — throw a present</li>
         <li><kbd>T</kbd> time of day · <kbd>W</kbd> snow · <kbd>P</kbd> pause</li>
       </ul>
       <p>Houses with lights along the eaves are on the list. The arc always lands at the same distance for a given
       lob, so throw while the house drifts into the mark — the mark turns gold when a throw would land.</p>`,
      'Start riding',
    );

    this.between = this.sheet(parent, '<h1>Street done</h1><p class="between-text"></p>', 'On to the next street');
    this.betweenText = this.between.querySelector('.between-text') as HTMLElement;

    this.over = this.sheet(parent, '<h1>The bag is empty</h1><p class="over-text"></p>', 'Ride again');
    this.overText = this.over.querySelector('.over-text') as HTMLElement;

    parent.append(controls, hint);
  }

  /** A sheet with a heading, some text and one button; Space and click both press it. */
  private sheet(parent: HTMLElement, html: string, label: string): HTMLElement {
    const overlay = document.createElement('div');
    overlay.className = 'overlay';
    overlay.hidden = true;
    const sheetBox = document.createElement('div');
    sheetBox.className = 'sheet';
    sheetBox.innerHTML = html;
    const button = document.createElement('button');
    button.className = 'go';
    button.type = 'button';
    button.textContent = label;
    button.addEventListener('click', (event) => {
      event.stopPropagation();
      this.callbacks.onPrimary();
    });
    sheetBox.append(button);
    overlay.append(sheetBox);
    overlay.addEventListener('click', () => this.callbacks.onPrimary());
    parent.append(overlay);
    return overlay;
  }

  /** Refreshes the numbers. Called every frame; the writes are cheap and idempotent. */
  update(state: Snapshot): void {
    this.streetName.textContent = `${state.streetName} · street ${state.street}`;
    this.score.textContent = String(state.score);
    this.combo.textContent = state.multiplier > 1 ? `×${state.multiplier} streak` : '';
    this.combo.classList.toggle('hot', state.multiplier > 2);

    if (this.parcels.childElementCount !== state.quota) {
      this.parcels.textContent = '';
      for (let i = 0; i < state.quota; i++) {
        const parcel = document.createElement('span');
        parcel.className = 'parcel';
        this.parcels.append(parcel);
      }
    }
    for (let i = 0; i < this.parcels.childElementCount; i++) {
      const parcel = this.parcels.children[i] as HTMLElement;
      parcel.classList.toggle('done', i < state.delivered);
    }

    this.time.textContent = `${state.clockLabel} · ${Math.ceil(state.clock)}s`;
    this.skyLabel.textContent = state.skyLabel;
    const left = clamp(state.clock / state.clockMax, 0, 1);
    this.timerBar.style.transform = `scaleX(${left.toFixed(3)})`;
    this.timer.classList.toggle('low', left < 0.25);

    this.paused.hidden = !state.paused;

    const sky = this.skyButton.querySelector('b');
    if (sky !== null) sky.textContent = skyWord(state.skyMode);
    const snow = this.snowButton.querySelector('b');
    if (snow !== null) snow.textContent = state.snow ? 'on' : 'off';
  }

  show(phase: Snapshot['phase'], state: Snapshot): void {
    this.title.hidden = phase !== 'title';
    this.between.hidden = phase !== 'between';
    this.over.hidden = phase !== 'over';
    if (phase === 'between') {
      this.betweenText.innerHTML = `Every present on the list is on a doorstep. Time left on the clock was worth
        <b>+${state.lastBonus}</b>, which takes you to <b>${state.score}</b>. The next street is longer and faster.`;
    }
    if (phase === 'over') {
      this.overText.innerHTML = `You reached <b>street ${state.street}</b> with <b>${state.score}</b> points, and put
        <b>${state.total}</b> presents on doorsteps tonight. <span class="footnote">Press R, or click, to ride again.</span>`;
    }
  }
}