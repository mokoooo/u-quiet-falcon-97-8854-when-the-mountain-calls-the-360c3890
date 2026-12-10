// engine.js — the turn rules. Every player action (step, strike, gear,
// retreat) is answered by the foes in the region, whose next move is always
// telegraphed first: an ordinary encounter is a choice you can read —
// take the high ground, break the line, ring the bell, or run — and each
// choice really changes how the encounter ends. Pure and DOM-free.

import { makeRng } from './rng.js';
import { W, H, GEAR, TERRAIN } from './data.js';
import { generateWorld, neighbours, gateTile, arrivalTile, makeEnemy } from './world.js';

const OPPOSITE = { north: 'south', south: 'north', east: 'west', west: 'east' };
const dist = (ax, ay, bx, by) => Math.abs(ax - bx) + Math.abs(ay - by);

export function createGame(seed) {
  const world = generateWorld(seed);
  const state = {
    world, seed, region: 0, x: Math.floor(W / 2), y: H - 4,
    hp: 14, maxHp: 14, breath: 5, maxBreath: 5,
    gear: [], salves: 0, turns: 0, kills: 0,
    phase: 'play', questDone: false, changed: false, defending: false,
    log: [], notice: '', banner: '', blockedGates: new Set(),
    rng: makeRng('play:' + seed),
  };
  world.regions[0].visited = true;
  say(state, `The mountain calls. Quest: ${world.quest.title}.`);
  say(state, world.quest.clue);
  say(state, 'Climb the nine regions, do the deed, and come back down alive.');
  return state;
}

export function say(state, text) {
  state.log.push(text);
  if (state.log.length > 40) state.log.shift();
}
export const regionOf = (state) => state.world.regions[state.region];
export const tileAt = (state, x, y) => regionOf(state).grid[y]?.[x] ?? '#';
export const enemyAt = (state, x, y) => regionOf(state).enemies.find((e) => e.x === x && e.y === y);
export const hasGear = (state, gear) => state.gear.includes(gear);
export const visitedCount = (state) => state.world.regions.filter((r) => r.visited).length;

export function grantGear(state, gear) {
  if (gear === 'salve') state.salves++;
  else if (!hasGear(state, gear)) state.gear.push(gear);
}
export function placePlayer(state, region, x, y) {
  state.region = region; state.x = x; state.y = y;
  regionOf(state).visited = true;
  computeIntents(state);
}

function lineClear(state, e) {
  const dx = Math.sign(state.x - e.x), dy = Math.sign(state.y - e.y);
  let x = e.x + dx, y = e.y + dy;
  while (x !== state.x || y !== state.y) {
    const t = tileAt(state, x, y);
    if (t === '#' || t === 'T' || t === 'X') return false;
    x += dx; y += dy;
  }
  return true;
}
const aligned = (state, e) => e.x === state.x || e.y === state.y;

export function computeIntents(state) {
  for (const e of regionOf(state).enemies) {
    const d = dist(e.x, e.y, state.x, state.y);
    if (e.flee > 0) e.intent = { kind: 'flee', text: 'is fleeing from you' };
    else if ((e.type === 'wolf' || e.type === 'beast') && aligned(state, e) && d >= 2 && d <= (e.type === 'beast' ? 4 : 3) && lineClear(state, e))
      e.intent = { kind: 'lunge', dmg: e.dmg, text: `will ${e.type === 'beast' ? 'CHARGE' : 'LUNGE'} ${e.x === state.x ? (state.y > e.y ? 'south' : 'north') : (state.x > e.x ? 'east' : 'west')} for ${e.dmg} — break the line, take ^/T, or brace` };
    else if (e.type === 'brigand' && aligned(state, e) && d >= 2 && d <= 5 && lineClear(state, e))
      e.intent = { kind: 'shot', dmg: e.dmg, text: `is AIMING at you for ${e.dmg} — step off the line or into cover` };
    else if (d === 1)
      e.intent = { kind: 'bite', dmg: e.type === 'beast' ? 3 : 2, text: e.type === 'shade' ? 'will DRAIN you for 2 — lantern drives it off' : `will bite for ${e.type === 'beast' ? 3 : 2}` };
    else e.intent = { kind: 'stalk', text: 'is closing in on you' };
  }
}

function hurtPlayer(state, raw, source) {
  const ground = tileAt(state, state.x, state.y);
  let dmg = raw;
  const notes = [];
  if (ground === 'T') { dmg -= 2; notes.push('pines cover'); }
  if (ground === '^') { dmg -= 2; notes.push('high ground'); }
  if (state.defending) { dmg = Math.floor(dmg / 2); notes.push('braced'); }
  dmg = Math.max(0, dmg);
  state.hp -= dmg;
  say(state, dmg === 0
    ? `${source} — but ${notes.join(' + ') || 'your guard'} turns it aside. No harm.`
    : `${source} for ${dmg}${notes.length ? ` (${notes.join(' + ')} blunted it from ${raw})` : ''}. HP ${Math.max(0, state.hp)}/${state.maxHp}.`);
  if (state.hp <= 0) {
    state.hp = 0; state.phase = 'dead';
    say(state, 'The pass keeps you. The run ends here.');
  }
  return dmg;
}

function strikeDamage(state) {
  return (hasGear(state, 'axe') ? 3 : 2) + (tileAt(state, state.x, state.y) === '^' ? 1 : 0);
}

function strike(state, e) {
  const dmg = strikeDamage(state);
  e.hp -= dmg;
  say(state, `You strike the ${e.name} for ${dmg}${tileAt(state, state.x, state.y) === '^' ? ' (high ground)' : ''}. (${Math.max(0, e.hp)}/${e.maxHp} HP)`);
  if (e.type === 'beast' && state.world.quest.type === 'beast' && e.hp <= 3 && e.hp > 0) {
    removeEnemy(state, e);
    say(state, 'Wounded, the Great Beast breaks and flees over the ridge!');
    completeQuest(state);
    return;
  }
  if (e.hp <= 0) {
    removeEnemy(state, e);
    state.kills++;
    say(state, `The ${e.name} is down. The way is clearer.`);
    if (e.type === 'beast' && state.world.quest.type === 'beast') completeQuest(state);
  }
}
function removeEnemy(state, e) {
  const r = regionOf(state);
  r.enemies = r.enemies.filter((other) => other !== e);
}

export function completeQuest(state) {
  if (state.questDone) return;
  state.questDone = true;
  say(state, state.world.quest.done);
  applyReturnChange(state);
}

// The way back is not the way up: rockfalls seal gates (never the last way
// home), the streams rise, and fresh wolves hunt the lower pass.
function applyReturnChange(state) {
  state.changed = true;
  const world = state.world;
  const connected = (blocked) => {
    const seen = new Set([state.region]), queue = [state.region];
    while (queue.length) {
      const cur = queue.pop();
      if (cur === 0) return true;
      for (const n of neighbours(cur)) {
        if (blocked.has(`${cur}:${n.dir}`) || seen.has(n.to)) continue;
        seen.add(n.to); queue.push(n.to);
      }
    }
    return false;
  };
  const sealed = [];
  for (const [from, dir] of [[world.questRegion, 'south'], [4, 'north'], [world.questRegion, 'west'], [7, 'south']]) {
    const to = neighbours(from).find((n) => n.dir === dir)?.to;
    if (to === undefined || state.blockedGates.has(`${from}:${dir}`)) continue;
    const trial = new Set([...state.blockedGates, `${from}:${dir}`, `${to}:${OPPOSITE[dir]}`]);
    if (!connected(trial)) continue;
    state.blockedGates = trial;
    for (const [region, d] of [[from, dir], [to, OPPOSITE[dir]]]) {
      const [gx, gy] = gateTile(d);
      world.regions[region].grid[gy][gx] = 'X';
    }
    sealed.push(`${world.regions[from].name} → ${world.regions[to].name}`);
    if (sealed.length >= 2) break;
  }
  let flooded = 0;
  for (const i of [1, 4]) {
    const g = world.regions[i].grid;
    for (let y = 2; y < H - 2 && flooded < 26; y++)
      for (let x = 2; x < W - 2; x++)
        if ((g[y][x] === '.' || g[y][x] === ',') && state.rng.chance(0.16)) { g[y][x] = '~'; flooded++; }
  }
  for (const i of [4, 2]) {
    const r = world.regions[i];
    r.enemies.push(makeEnemy('wolf', 6 + state.rng.int(8), 4 + state.rng.int(6)));
  }
  state.banner = `THE PASS HAS CHANGED — rockfall seals ${sealed.join(' and ') || 'the high gates'}; streams rise; wolves hunt below. Find another way down.`;
  say(state, state.banner);
}

function pickupAt(state) {
  const r = regionOf(state);
  const item = r.items.find((it) => it.x === state.x && it.y === state.y);
  if (!item) return;
  r.items = r.items.filter((it) => it !== item);
  grantGear(state, item.gear);
  say(state, `Picked up the ${GEAR[item.gear].name} (${item.glyph}) — ${GEAR[item.gear].use}.`);
}

function enterRegion(state, dir) {
  const dest = neighbours(state.region).find((n) => n.dir === dir);
  if (!dest) return false;
  const target = state.world.regions[dest.to];
  if (target.dark && !hasGear(state, 'lantern')) {
    state.notice = `${target.name} is pitch dark. Without a storm lantern ($) you dare not enter — find one below.`;
    say(state, state.notice);
    return false;
  }
  state.region = dest.to;
  [state.x, state.y] = arrivalTile(dir);
  target.visited = true;
  state.notice = '';
  say(state, `You enter ${target.name} (region ${dest.to + 1}/9)${target.dark ? ' — your lantern pushes back the dark' : ''}${target.chasm ? ' — a chasm splits this ground' : ''}.`);
  if (state.questDone && dest.to === 0) {
    state.phase = 'won';
    say(state, 'You reach the trailhead with the deed done. The mountain lets you go.');
  }
  return true;
}

// One step. Returns true when the step (or bump) spent the turn.
function stepTo(state, nx, ny) {
  const t = tileAt(state, nx, ny);
  const foe = enemyAt(state, nx, ny);
  if (foe) { strike(state, foe); return true; }
  if (t === '*' || t === 'O') {
    regionOf(state).grid[ny][nx] = '.';
    say(state, t === '*' ? 'You lift the Sun Relic from its shrine. It is warm as noon.' : 'You strike the curse stone and it splits with a sound like ice.');
    completeQuest(state);
    return true;
  }
  if (t === '#' || t === 'X') {
    state.notice = t === 'X' ? 'Rockfall seals this gate. The pass has changed — find another way.' : 'Solid rock. No way through.';
    return false;
  }
  if (t === ':' && !hasGear(state, 'rope')) {
    state.notice = 'A chasm (:) yawns here. Without a climbing rope (%) there is no crossing — detour or fetch one.';
    say(state, state.notice);
    return false;
  }
  if (t === '=') {
    const dir = ny === 0 ? 'north' : ny === H - 1 ? 'south' : nx === 0 ? 'west' : 'east';
    if (state.blockedGates.has(`${state.region}:${dir}`)) {
      state.notice = 'Rockfall seals this gate. Find another way.';
      return false;
    }
    return enterRegion(state, dir);
  }
  state.x = nx; state.y = ny; state.notice = '';
  if (t === '~') { state.breath = Math.max(0, state.breath - 1); say(state, 'You wade the cold stream (~). Breath spent.'); }
  if (t === '^' && !hasGear(state, 'axe') && !hasGear(state, 'rope') && state.rng.chance(0.3))
    hurtPlayer(state, 1, 'Loose scree (^) slides under your boots');
  if (t === ':' ) say(state, 'Your rope (%) holds. You cross the chasm hand over hand.');
  pickupAt(state);
  return true;
}

export function playerMove(state, dx, dy) {
  if (state.phase !== 'play') return;
  if (stepTo(state, state.x + dx, state.y + dy)) endTurn(state);
  else computeIntents(state);
}
export function playerWait(state) {
  if (state.phase !== 'play') return;
  state.breath = Math.min(state.maxBreath, state.breath + 2);
  say(state, 'You wait, breathing slow, watching what the foe intends.');
  endTurn(state);
}
export function playerInteract(state) {
  if (state.phase !== 'play') return;
  for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
    const t = tileAt(state, state.x + dx, state.y + dy);
    if (t === '*' || t === 'O') { if (stepTo(state, state.x + dx, state.y + dy)) endTurn(state); return; }
  }
  const ground = tileAt(state, state.x, state.y);
  say(state, `Underfoot: ${TERRAIN[ground]?.name ?? 'open ground'}. ${state.world.quest.clue}`);
  endTurn(state);
}

// The encounter panel: concrete options with their consequences, rebuilt
// from the live state every turn. Choosing one is a real action.
export function optionsFor(state) {
  const foes = regionOf(state).enemies
    .map((e) => ({ e, d: dist(e.x, e.y, state.x, state.y) }))
    .sort((a, b) => a.d - b.d);
  const near = foes[0] && foes[0].d <= 8 ? foes[0] : null;
  const opts = [];
  if (near && near.d === 1)
    opts.push({ key: '1', id: 'strike', label: `Strike the ${near.e.name} — ${strikeDamage(state)} dmg (${near.e.hp} HP left)${near.e.type === 'beast' ? '; wound it to 3 HP and it flees' : ''}` });
  else if (near)
    opts.push({ key: '1', id: 'close', label: `Close in on the ${near.e.name} (${near.d} tiles)` });
  else
    opts.push({ key: '1', id: 'wait', label: 'Wait and breathe (+2 breath)' });

  const terrainStep = [[0, -1], [0, 1], [-1, 0], [1, 0]]
    .map(([dx, dy]) => ({ x: state.x + dx, y: state.y + dy, t: tileAt(state, state.x + dx, state.y + dy) }))
    .find((s) => (s.t === '^' || s.t === 'T') && !enemyAt(state, s.x, s.y));
  if (terrainStep && near)
    opts.push({ key: '2', id: 'terrain', label: terrainStep.t === '^'
      ? 'Take the high ground (^) — blow blunted by 2, strike +1'
      : 'Slip into the pines (T) — cover: blow blunted by 2, line broken',
      x: terrainStep.x, y: terrainStep.y });
  else
    opts.push({ key: '2', id: 'brace', label: 'Hold ground and brace — halve the next hit' });

  const beastNear = foes.some(({ e, d }) => e.kind === 'beast' && d <= 7);
  const shadeNear = foes.some(({ e, d }) => e.type === 'shade' && d <= 7);
  if (hasGear(state, 'bell') && beastNear)
    opts.push({ key: '3', id: 'bell', label: 'Ring the iron bell (&) — beasts flee for 3 turns' });
  else if (hasGear(state, 'lantern') && shadeNear)
    opts.push({ key: '3', id: 'lantern', label: 'Raise the storm lantern ($) — shades flee the light' });
  else if (state.salves > 0 && state.hp < state.maxHp)
    opts.push({ key: '3', id: 'salve', label: `Drink pine salve (+) — heal 6 (have ${state.salves})` });
  else if (hasGear(state, 'bell'))
    opts.push({ key: '3', id: 'bell', label: 'Ring the iron bell (&) — no beast near; the sound rolls away' });
  else
    opts.push({ key: '3', id: 'examine', label: 'Examine ground & re-read the clue' });

  opts.push({ key: '4', id: 'retreat', label: near
    ? `Retreat toward the gate — 2 steps from the ${near.e.name} (1 breath)`
    : 'Head toward the nearest gate — 2 steps (1 breath)' });
  return opts;
}

function greedyStep(state, tx, ty, avoidGate = true) {
  const here = dist(state.x, state.y, tx, ty);
  let best = null;
  for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
    const nx = state.x + dx, ny = state.y + dy, t = tileAt(state, nx, ny);
    if (t === '#' || t === 'X' || t === '*' || t === 'O' || enemyAt(state, nx, ny)) continue;
    if (t === ':' && !hasGear(state, 'rope')) continue;
    if (avoidGate && t === '=') continue;
    const d = dist(nx, ny, tx, ty);
    if (d < here && (!best || d < best.d)) best = { nx, ny, d };
  }
  if (best) { state.x = best.nx; state.y = best.ny; pickupAt(state); return true; }
  return false;
}

export function chooseOption(state, n) {
  if (state.phase !== 'play') return;
  const opt = optionsFor(state).find((o) => o.key === String(n));
  if (!opt) return;
  const foes = regionOf(state).enemies
    .map((e) => ({ e, d: dist(e.x, e.y, state.x, state.y) })).sort((a, b) => a.d - b.d);
  const near = foes[0]?.e;
  let spent = true;
  if (opt.id === 'strike' && near) strike(state, near);
  else if (opt.id === 'close' && near) { if (!greedyStep(state, near.x, near.y)) say(state, 'No clear step closer.'); }
  else if (opt.id === 'terrain') spent = stepTo(state, opt.x, opt.y);
  else if (opt.id === 'brace') { state.defending = true; say(state, 'You plant your feet and brace for what comes.'); }
  else if (opt.id === 'bell') {
    let fled = 0;
    for (const e of [...regionOf(state).enemies]) {
      if (e.kind !== 'beast') continue;
      if (e.type === 'beast' && state.world.quest.type === 'beast') {
        removeEnemy(state, e); say(state, 'The bell\'s iron voice breaks the Great Beast\'s nerve — it flees the den!');
        completeQuest(state);
      } else { e.flee = 3; fled++; }
    }
    say(state, fled ? `The bell rings out — ${fled} beast${fled > 1 ? 's flee' : ' flees'} from the sound.` : 'The bell rings out over the pass.');
  } else if (opt.id === 'lantern') {
    let fled = 0;
    for (const e of regionOf(state).enemies) if (e.type === 'shade') { e.flee = 3; fled++; }
    say(state, fled ? `Lantern light flares — ${fled} shade${fled > 1 ? 's recoil' : ' recoils'} into the dark.` : 'You raise the lantern. The dark steps back.');
  } else if (opt.id === 'salve') {
    state.salves--; state.hp = Math.min(state.maxHp, state.hp + 6);
    say(state, `Pine salve burns sweet. HP ${state.hp}/${state.maxHp}.`);
  } else if (opt.id === 'retreat') {
    state.breath = Math.max(0, state.breath - 1);
    const gates = neighbours(state.region)
      .filter((nb) => !state.blockedGates.has(`${state.region}:${nb.dir}`))
      .map((nb) => gateTile(nb.dir))
      .sort((a, b) => dist(state.x, state.y, a[0], a[1]) - dist(state.x, state.y, b[0], b[1]));
    const [gx, gy] = gates[0] ?? [state.x, state.y];
    let moved = 0;
    if (greedyStep(state, gx, gy)) moved++;
    if (greedyStep(state, gx, gy)) moved++;
    say(state, moved ? 'You give ground toward the gate, eyes on the foe.' : 'Nowhere to retreat — the ground holds you.');
  } else if (opt.id === 'examine') {
    const ground = tileAt(state, state.x, state.y);
    say(state, `Underfoot: ${TERRAIN[ground]?.name ?? 'open ground'}. ${state.world.quest.clue}`);
  } else if (opt.id === 'wait') {
    state.breath = Math.min(state.maxBreath, state.breath + 2);
    say(state, 'You wait, breathing slow.');
  }
  if (spent && state.phase === 'play') endTurn(state);
  else computeIntents(state);
}

function enemyStep(state, e, tx, ty) {
  const here = dist(e.x, e.y, tx, ty);
  let best = null;
  for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
    const nx = e.x + dx, ny = e.y + dy, t = tileAt(state, nx, ny);
    if (t === '#' || t === 'X' || t === ':' || t === '=' || t === '*' || t === 'O') continue;
    if (enemyAt(state, nx, ny) || (nx === state.x && ny === state.y)) continue;
    const d = dist(nx, ny, tx, ty);
    if (d < here && (!best || d < best.d)) best = { nx, ny, d };
  }
  if (best) { e.x = best.nx; e.y = best.ny; return true; }
  return false;
}

function endTurn(state) {
  state.turns++;
  if (state.phase !== 'play') { computeIntents(state); return; }
  for (const e of [...regionOf(state).enemies]) {
    if (state.phase !== 'play') break;
    const d = dist(e.x, e.y, state.x, state.y);
    if (e.flee > 0) {
      e.flee--;
      enemyStep(state, e, e.x + Math.sign(e.x - state.x) * 6, e.y + Math.sign(e.y - state.y) * 6);
      continue;
    }
    const intent = e.intent;
    if (intent?.kind === 'lunge') {
      if (aligned(state, e) && d >= 2 && d <= 4 && lineClear(state, e)) {
        const dx = Math.sign(state.x - e.x), dy = Math.sign(state.y - e.y);
        while (dist(e.x, e.y, state.x, state.y) > 1) { e.x += dx; e.y += dy; }
        hurtPlayer(state, intent.dmg, `The ${e.name} lunges down the line`);
      } else {
        say(state, `The ${e.name} lunges at where you stood — you broke its line. It misses.`);
        enemyStep(state, e, state.x, state.y);
      }
    } else if (intent?.kind === 'shot') {
      if (aligned(state, e) && d <= 5 && lineClear(state, e) && tileAt(state, state.x, state.y) !== 'T')
        hurtPlayer(state, intent.dmg, `The ${e.name}'s shot finds you`);
      else say(state, `The ${e.name}'s shot cracks past — line broken or cover held.`);
    } else if (d === 1) {
      hurtPlayer(state, e.type === 'beast' ? 3 : 2,
        e.type === 'shade' ? 'The gloam shade drains your warmth' : `The ${e.name} bites`);
    } else {
      if (tileAt(state, e.x, e.y) === '~' && e.slow) { e.slow = false; say(state, `The ${e.name} flounders in the stream (~).`); }
      else { e.slow = tileAt(state, e.x, e.y) === '~'; enemyStep(state, e, state.x, state.y); }
      if (dist(e.x, e.y, state.x, state.y) === 1 && e.type === 'shade')
        hurtPlayer(state, 2, 'The gloam shade brushes you and drains your warmth');
    }
  }
  state.defending = false;
  if (state.turns % 3 === 0) state.breath = Math.min(state.maxBreath, state.breath + 1);
  computeIntents(state);
}

export function outcome(state) {
  return {
    result: state.phase === 'won' ? 'VICTORY — you came back down'
      : state.phase === 'dead' ? 'DEATH — the pass keeps you' : 'THE CLIMB CONTINUES',
    quest: state.world.quest.title,
    seed: state.seed, turns: state.turns,
    gear: [...state.gear.map((g) => GEAR[g].name), ...(state.salves ? [`pine salve x${state.salves}`] : [])],
    regions: visitedCount(state), kills: state.kills, hp: state.hp,
  };
}
