// render.js — draws the pass as coloured ASCII and keeps the whole story
// on one screen: seed, region, quest and its true clue, gear, telegraphed
// enemy intents with the concrete options they invite, and the log.

import { W, H, GEAR } from './data.js';
import { regionOf, optionsFor, outcome, visitedCount, hasGear } from './engine.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const GLYPH_CLASS = {
  '#': 'rock', '.': 'path', ',': 'grass', 'T': 'pine', '^': 'scree', '~': 'stream',
  ':': 'chasm', '=': 'gate', '*': 'relic', 'O': 'curse', 'X': 'rockfall',
};

function mapHtml(state) {
  const region = regionOf(state);
  const danger = new Set(); // tiles a telegraphed lunge/shot will cross
  for (const e of region.enemies) {
    if (!e.intent || (e.intent.kind !== 'lunge' && e.intent.kind !== 'shot')) continue;
    const dx = Math.sign(state.x - e.x), dy = Math.sign(state.y - e.y);
    let x = e.x + dx, y = e.y + dy;
    while (x !== state.x || y !== state.y) { danger.add(x + ',' + y); x += dx; y += dy; }
  }
  let html = '';
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const foe = region.enemies.find((e) => e.x === x && e.y === y);
      const item = region.items.find((it) => it.x === x && it.y === y);
      let glyph, cls;
      if (x === state.x && y === state.y) { glyph = '@'; cls = 'player'; }
      else if (foe) { glyph = foe.glyph; cls = foe.type === 'beast' ? 'beast' : 'foe'; }
      else if (item) { glyph = item.glyph; cls = 'item'; }
      else { glyph = region.grid[y][x]; cls = GLYPH_CLASS[glyph] ?? 'path'; }
      if (danger.has(x + ',' + y)) cls += ' danger';
      html += `<span class="${cls}">${esc(glyph)}</span>`;
    }
    html += '\n';
  }
  return html;
}

function minimapHtml(state) {
  let html = '';
  for (let row = 2; row >= 0; row--) {
    for (let col = 0; col < 3; col++) {
      const i = row * 3 + col;
      const r = state.world.regions[i];
      const marks = [
        i === state.region ? '@ YOU' : '',
        i === state.world.questRegion && !state.questDone ? '! QUEST' : '',
        r.dark ? '$ dark' : '', r.chasm ? ': chasm' : '',
        i === 0 ? '⌂ home' : '',
      ].filter(Boolean).join(' · ');
      html += `<div class="mini${i === state.region ? ' here' : ''}${r.visited ? '' : ' unseen'}">
        <b>${i + 1}. ${esc(r.name)}</b><span>${esc(marks || '·')}</span></div>`;
    }
  }
  return html;
}

export function render(state, els) {
  const region = regionOf(state);
  const world = state.world;
  els.title.innerHTML = `WHEN THE MOUNTAIN CALLS <span>· the ASCII roguelike · seed ${esc(state.seed)} · turn ${state.turns}</span>`;
  els.regionLine.innerHTML =
    `REGION ${state.region + 1}/9 — <b>${esc(region.name)}</b>` +
    (region.dark ? ' <span class="tag">$ dark: lantern lit</span>' : '') +
    (region.chasm ? ' <span class="tag">: chasm — rope crosses</span>' : '') +
    (state.questDone ? ' <span class="tag gold">RETURN HOME ↓</span>' : '');
  els.map.innerHTML = mapHtml(state);
  els.banner.textContent = state.notice || state.banner || '';
  els.banner.className = state.notice ? 'notice' : 'changed';
  els.log.innerHTML = state.log.slice(state.notice || state.banner ? -3 : -4).map((l) => `<div>${esc(l)}</div>`).join('');

  const hpBlocks = '█'.repeat(Math.max(0, state.hp)) + '░'.repeat(Math.max(0, state.maxHp - state.hp));
  const gearList = state.gear.length || state.salves
    ? [...state.gear.map((g) => `${GEAR[g].glyph} ${GEAR[g].name}`),
       ...(state.salves ? [`+ pine salve x${state.salves}`] : [])].join(' · ')
    : 'none yet — search the low regions';
  const foes = region.enemies
    .map((e) => ({ e, d: Math.abs(e.x - state.x) + Math.abs(e.y - state.y) }))
    .filter(({ d }) => d <= 8).sort((a, b) => a.d - b.d).slice(0, 3);
  const foeLines = foes.length
    ? foes.map(({ e }) => `<div class="foe-line"><b>${e.glyph} ${esc(e.name)}</b> (${e.hp} HP) ${esc(e.intent?.text ?? '')}</div>`).join('')
    : '<div class="dim">No foe in sight. The wind, pines, and your own breathing.</div>';
  const opts = optionsFor(state)
    .map((o) => `<div class="opt" data-opt="${o.key}"><b>${o.key}</b> ${esc(o.label)}</div>`).join('');

  els.panel.innerHTML = `
    <section class="vitals">
      <div>HP <span class="hp">${hpBlocks}</span> <b>${state.hp}/${state.maxHp}</b>
      &nbsp; BREATH <b>${state.breath}/${state.maxBreath}</b> &nbsp; SEED <b>${esc(state.seed)}</b></div>
    </section>
    <section>
      <h2>QUEST — ${esc(world.quest.title)}</h2>
      <div>${state.questDone ? 'Done. <b>Return to the trailhead (region 1)</b> — the pass has changed.'
        : `Climb to <b>${esc(world.regions[world.questRegion].name)}</b> and ${esc(world.quest.verb)}.`}</div>
      <div class="clue">CLUE: ${esc(world.quest.clue)}</div>
      <div class="dim">Danger gates: ${esc(world.regions[world.darkRegion].name)} needs lantern ($); ${esc(world.regions[world.chasmRegion].name)} chasm (:) needs rope (%).</div>
    </section>
    <section><h2>THE PASS — nine regions</h2><div class="minimap">${minimapHtml(state)}</div></section>
    <section><h2>GEAR CARRIED</h2><div>${gearList}</div></section>
    <section class="encounter"><h2>ENCOUNTER — read the intent, choose</h2>${foeLines}${opts}</section>
    <section class="controls">Move: arrows / WASD (bump to strike) · <b>1–4</b> options ·
      <b>.</b> wait · <b>E</b> examine/interact · <b>R</b> new seed<br>
      <span class="dim">Terrain: ^ high ground · T pines cover · ~ stream slows · : chasm · = gate · X rockfall</span></section>
    <footer>Original ASCII art &amp; code; no third-party assets.</footer>`;

  if (state.phase !== 'play') {
    const o = outcome(state);
    els.overlay.hidden = false;
    els.overlay.innerHTML = `<div class="endcard">
      <h1>${esc(o.result)}</h1>
      <div class="endquest">${esc(o.quest)} · seed ${esc(o.seed)}</div>
      <table>
        <tr><td>Turns taken</td><td>${o.turns}</td></tr>
        <tr><td>Regions visited</td><td>${o.regions} / 9</td></tr>
        <tr><td>Foes felled</td><td>${o.kills}</td></tr>
        <tr><td>Health left</td><td>${o.hp} / ${state.maxHp}</td></tr>
        <tr><td>Gear carried home</td><td>${esc(o.gear.join(', ') || 'none')}</td></tr>
      </table>
      <p>${state.phase === 'won'
        ? 'You answered the mountain, did the deed, and walked back down a changed pass.'
        : 'Death ends the run. The clue was true; the mountain was simply stronger this time.'}</p>
      <p class="again">Press <b>R</b> for a new seed — a new quest, a new pass.</p>
      <footer>Original ASCII art &amp; code; no third-party assets.</footer>
    </div>`;
  } else {
    els.overlay.hidden = true;
  }
}
