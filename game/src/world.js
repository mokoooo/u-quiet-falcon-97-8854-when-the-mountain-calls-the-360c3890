// world.js — builds the nine-region pass from a seed. Pure and DOM-free:
// the same seed always yields the same regions, quest, clue, gear and foes,
// which is what makes the on-screen seed a promise the game keeps.

import { makeRng } from './rng.js';
import { COLS, ROWS, W, H, REGION_POOL, QUESTS, GEAR, ENEMIES } from './data.js';

export const idx = (col, row) => row * COLS + col;
export const colOf = (i) => i % COLS;
export const rowOf = (i) => Math.floor(i / COLS); // row 0 = south (trailhead), row 2 = summit

export function neighbours(i) {
  const c = colOf(i), r = rowOf(i), out = [];
  if (r < ROWS - 1) out.push({ dir: 'north', to: idx(c, r + 1) });
  if (r > 0) out.push({ dir: 'south', to: idx(c, r - 1) });
  if (c < COLS - 1) out.push({ dir: 'east', to: idx(c + 1, r) });
  if (c > 0) out.push({ dir: 'west', to: idx(c - 1, r) });
  return out;
}

// Gate tile on region i's border facing `dir`, and where you arrive opposite.
export function gateTile(dir) {
  const mx = Math.floor(W / 2), my = Math.floor(H / 2);
  return { north: [mx, 0], south: [mx, H - 1], west: [0, my], east: [W - 1, my] }[dir];
}
export function arrivalTile(fromDir) {
  const mx = Math.floor(W / 2), my = Math.floor(H / 2);
  return { north: [mx, H - 2], south: [mx, 1], west: [W - 2, my], east: [1, my] }[fromDir];
}

function scatter(rng, grid, glyph, count, avoid) {
  let placed = 0, guard = 0;
  while (placed < count && guard++ < 400) {
    const x = rng.range(2, W - 3), y = rng.range(2, H - 3);
    if (grid[y][x] !== '.' && grid[y][x] !== ',') continue;
    if (avoid.some(([ax, ay]) => Math.abs(ax - x) + Math.abs(ay - y) < 3)) continue;
    grid[y][x] = glyph; placed++;
  }
}

function buildRegion(rng, i, role) {
  const grid = [];
  for (let y = 0; y < H; y++) {
    const row = [];
    for (let x = 0; x < W; x++) {
      const border = x === 0 || y === 0 || x === W - 1 || y === H - 1;
      row.push(border ? '#' : (rng.chance(0.35) ? ',' : '.'));
    }
    grid.push(row);
  }
  const gates = neighbours(i).map((n) => gateTile(n.dir));
  for (const [gx, gy] of gates) grid[gy][gx] = '=';
  const mx = Math.floor(W / 2), my = Math.floor(H / 2);
  // A worn path cross so gates always connect through the region.
  for (let x = 1; x < W - 1; x++) if (grid[my][x] === ',') grid[my][x] = '.';
  for (let y = 1; y < H - 1; y++) if (grid[y][mx] === ',') grid[y][mx] = '.';
  const avoid = [...gates, [mx, my]];
  scatter(rng, grid, 'T', rng.range(10, 16), avoid);
  scatter(rng, grid, '^', rng.range(5, 9), avoid);
  scatter(rng, grid, '#', rng.range(3, 6), avoid);
  if (role === 'stream' || rng.chance(0.4)) {
    // A stream wanders down the region; it slows everyone who wades it.
    let x = rng.range(6, W - 7);
    for (let y = 1; y < H - 1; y++) {
      if (y !== my) grid[y][x] = '~';
      x = Math.max(2, Math.min(W - 3, x + rng.range(-1, 1)));
    }
  }
  if (role === 'chasm') {
    // A chasm splits the region; only a rope gets you across it.
    const cx = mx - 1;
    for (let y = 1; y < H - 1; y++) grid[y][cx] = ':';
  }
  return grid;
}

function freeTile(rng, grid, taken) {
  for (let guard = 0; guard < 500; guard++) {
    const x = rng.range(3, W - 4), y = rng.range(2, H - 3);
    const g = grid[y][x];
    if ((g === '.' || g === ',') && !taken.some(([tx, ty]) => tx === x && ty === y)) return [x, y];
  }
  return [Math.floor(W / 2), Math.floor(H / 2)];
}

export function generateWorld(seed) {
  const rng = makeRng('mountain:' + seed);
  const questType = rng.pick(['relic', 'curse', 'beast']);
  const questRegion = rng.pick([6, 7, 8]);
  const darkRegion = rng.pick([4, 5]);
  const chasmRegion = rng.pick([4, 5, 7].filter((i) => i !== darkRegion && i !== questRegion));
  const names = new Array(9);
  const used = new Set();
  const take = (pool) => {
    const options = REGION_POOL[pool].filter((n) => !used.has(n));
    const name = rng.pick(options.length ? options : REGION_POOL[pool]);
    used.add(name); return name;
  };
  names[0] = take('start');
  for (const i of [1, 2]) names[i] = take('low');
  for (const i of [3, 4, 5]) names[i] = i === darkRegion ? take('dark') : i === chasmRegion ? take('chasm') : take('mid');
  for (const i of [6, 7, 8]) names[i] = i === questRegion ? take('summit') : i === chasmRegion ? take('chasm') : take('high');

  const regions = [];
  for (let i = 0; i < 9; i++) {
    const role = i === chasmRegion ? 'chasm' : (i === 1 || i === 4 ? 'stream' : 'plain');
    regions.push({
      index: i, name: names[i], grid: buildRegion(rng, i, role),
      dark: i === darkRegion, chasm: i === chasmRegion,
      enemies: [], items: [], visited: false,
    });
  }

  // Gear sits where a careful climber finds it before the danger it answers:
  // lantern low (before the dark), rope west (before the chasm), bell east,
  // axe mid-pass, salve where the hurt will be.
  const gearSpots = [
    ['lantern', 1], ['rope', 3], ['bell', 2], ['axe', 5], ['salve', 1], ['salve', 6 + rng.int(3)],
  ];
  for (const [gear, region] of gearSpots) {
    const r = regions[region];
    const [x, y] = freeTile(rng, r.grid, r.items.map((it) => [it.x, it.y]));
    r.items.push({ gear, glyph: GEAR[gear].glyph, x, y });
  }

  // The objective waits at a shrine clearing in the quest region.
  const qr = regions[questRegion];
  const ox = Math.floor(W / 2), oy = 3;
  for (let y = oy - 1; y <= oy + 1; y++)
    for (let x = ox - 2; x <= ox + 2; x++) qr.grid[y][x] = '.';
  qr.grid[oy - 1][ox] = questType === 'relic' ? '*' : questType === 'curse' ? 'O' : '.';
  const objective = { x: ox, y: oy - 1, region: questRegion };

  // Foes: none at the trailhead, more and worse the higher you climb.
  for (let i = 1; i < 9; i++) {
    const r = regions[i];
    const count = i === questRegion ? 2 : rng.range(1, Math.min(3, rowOf(i) + 2));
    for (let k = 0; k < count; k++) {
      let type;
      if (r.dark) type = 'shade';
      else if (rowOf(i) === 2) type = rng.pick(['wolf', 'brigand', 'wolf']);
      else type = rng.pick(['wolf', 'wolf', 'brigand']);
      const [x, y] = freeTile(rng, r.grid, r.enemies.map((e) => [e.x, e.y]));
      r.enemies.push(makeEnemy(type, x, y));
    }
  }
  if (questType === 'beast') qr.enemies.push(makeEnemy('beast', ox, oy));
  else qr.enemies.push(makeEnemy('wolf', ox - 3, oy + 1));

  const compass = ['north-west', 'due north', 'north-east'][colOf(questRegion)];
  const clueByQuest = {
    relic: `A goatherd swears: "The Sun Relic glints ${compass}, in ${names[questRegion]}."`,
    curse: `Carved on the gatepost: "The curse stone stands ${compass}, in ${names[questRegion]}."`,
    beast: `Claw marks and a warning: "The Great Beast dens ${compass}, in ${names[questRegion]}."`,
  };
  return {
    seed, regions, questRegion, darkRegion, chasmRegion, objective,
    quest: { type: questType, ...QUESTS[questType], clue: clueByQuest[questType] },
  };
}

export function makeEnemy(type, x, y) {
  const base = ENEMIES[type];
  return { type, glyph: base.glyph, name: base.name, kind: base.kind,
           x, y, hp: base.hp, maxHp: base.hp, dmg: base.dmg,
           intent: null, flee: 0, slow: false };
}
