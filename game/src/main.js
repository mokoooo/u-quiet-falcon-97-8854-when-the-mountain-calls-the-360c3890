// main.js — boot, keyboard, and the deterministic shot scenes. A shot scene
// is not a picture of the game: it drives the game's own engine into a real
// state (a telegraphed wolf, a dark gate refused, the changed pass, the
// walk home) and lets the normal renderer draw it.

import {
  createGame, playerMove, playerWait, playerInteract, chooseOption,
  grantGear, placePlayer, completeQuest, say, tileAt,
} from './engine.js';
import { render } from './render.js';
import { W, H } from './data.js';

const params = new URLSearchParams(location.search);
const seed = params.get('seed') ?? '7';
const state = createGame(seed);
const els = {
  title: document.getElementById('title'),
  regionLine: document.getElementById('regionLine'),
  map: document.getElementById('map'),
  banner: document.getElementById('banner'),
  log: document.getElementById('log'),
  panel: document.getElementById('panel'),
  overlay: document.getElementById('overlay'),
};
const draw = () => render(state, els);

// A shot scene represents a run already in progress: gear shown as carried
// is taken off the ground where the world placed it, not duplicated.
function collectGear(gear) {
  for (const region of state.world.regions) {
    const i = region.items.findIndex((it) => it.gear === gear);
    if (i >= 0) { region.items.splice(i, 1); break; }
  }
  grantGear(state, gear);
}

function visitRegions(list) {
  for (const i of list) state.world.regions[i].visited = true;
}

// Cover: mid-encounter, a wolf telegraphing its lunge down a clear line,
// the player holding bell, lantern and rope, high ground one step away.
function shotCover() {
  collectGear('rope'); collectGear('lantern'); collectGear('bell');
  state.hp = 11; state.turns = 23;
  visitRegions([0, 1, 2, 3, 4]);
  outer:
  for (const region of [3, 4, 5, 6, 7, 8, 1, 2].map((i) => state.world.regions[i])) {
    if (region.dark || region.index === 0) continue;
    for (const foe of region.enemies) {
      if (foe.type !== 'wolf') continue;
      for (const [dx, dy] of [[-3, 0], [3, 0], [0, -3], [0, 3]]) {
        const px = foe.x + dx, py = foe.y + dy;
        if (px < 2 || py < 2 || px > W - 3 || py > H - 3) continue;
        placePlayer(state, region.index, px, py);
        const ground = tileAt(state, px, py);
        const nearTerrain = [[0, -1], [0, 1], [-1, 0], [1, 0]]
          .some(([ox, oy]) => ['^', 'T'].includes(tileAt(state, px + ox, py + oy)));
        if ((ground === '.' || ground === ',') && nearTerrain
            && foe.intent?.kind === 'lunge') break outer;
      }
    }
  }
  say(state, 'You picked up the iron bell (&) below — beasts hate its voice.');
  say(state, 'A pass wolf drops its head and lines up its lunge. Your move.');
}

// Map/quest: standing at the dark region's gate without a lantern, refused.
function shotMap() {
  collectGear('rope');
  state.turns = 9;
  visitRegions([0, 1, 2, 3]);
  const dark = state.world.darkRegion;
  const below = dark - 3;
  placePlayer(state, below, Math.floor(W / 2), 1);
  say(state, 'The rope (%) is on your shoulder. The dark ahead is another matter.');
  playerMove(state, 0, -1); // step through the gate: the engine refuses, in words
}

// Return: the deed is done, rockfall seals the gate home, banner up.
function shotReturn() {
  collectGear('rope'); collectGear('lantern'); collectGear('bell'); collectGear('axe');
  state.salves = 1; state.hp = 9; state.turns = 61;
  visitRegions([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  const q = state.world.questRegion;
  const obj = state.world.objective;
  placePlayer(state, q, obj.x, obj.y + 2);
  if (state.world.quest.type === 'beast') {
    const beast = state.world.regions[q].enemies.find((e) => e.type === 'beast');
    if (beast) { beast.x = obj.x; beast.y = obj.y + 1; }
    chooseOption(state, 3); // ring the bell: the beast flees, quest completes
  } else {
    playerMove(state, 0, -1);
    playerInteract(state); // take the relic / shatter the stone
  }
  placePlayer(state, q, Math.floor(W / 2), H - 3); // at the sealed south gate
  state.notice = '';
  say(state, 'Below you, fresh rockfall chokes the gate you climbed through.');
}

// End: walk through the last gate into the trailhead with the deed done.
function shotEnd() {
  collectGear('rope'); collectGear('lantern'); collectGear('bell'); collectGear('axe');
  state.salves = 1; state.hp = 8; state.turns = 87; state.kills = 4;
  visitRegions([0, 1, 2, 3, 4, 5, 6, 7]);
  const q = state.world.questRegion;
  placePlayer(state, q, state.world.objective.x, state.world.objective.y + 2);
  completeQuest(state);
  placePlayer(state, 1, 1, Math.floor(H / 2));
  playerMove(state, -1, 0); // through the west gate, home
}

const shot = params.get('shot');
if (shot === 'cover') shotCover();
else if (shot === 'map') shotMap();
else if (shot === 'return') shotReturn();
else if (shot === 'end') shotEnd();
draw();

const MOVES = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
};
function newSeed() {
  const next = Math.floor(Math.random() * 90000) + 1;
  location.search = `?seed=${next}`;
}
document.getElementById('newseed').addEventListener('click', newSeed);
els.panel.addEventListener('click', (event) => {
  const opt = event.target.closest('[data-opt]');
  if (opt) { chooseOption(state, opt.dataset.opt); draw(); }
});
addEventListener('keydown', (event) => {
  const key = event.key;
  if (key === 'r' || key === 'R') { newSeed(); return; }
  if (MOVES[key]) { event.preventDefault(); playerMove(state, ...MOVES[key]); }
  else if (key === '.' || key === ' ') { event.preventDefault(); playerWait(state); }
  else if (key === 'e' || key === 'E') playerInteract(state);
  else if (['1', '2', '3', '4'].includes(key)) chooseOption(state, key);
  else return;
  draw();
});
