// data.js — the pass in words: region names, the three quests the seed can
// deal, the gear that gates danger, enemy kinds and terrain meanings.

export const COLS = 3;
export const ROWS = 3;
export const W = 36; // tiles per region, east-west
export const H = 17; // tiles per region, north-south

// Region index layout (north at top):
//   6 7 8      summit row — the quest objective waits up here
//   3 4 5
//   0 1 2      0 is the trailhead you start from and must return to
export const REGION_POOL = {
  start: ['Trailhead Pines', 'Gatehouse Flats', 'First Cairn'],
  low: ['Mossy Steps', 'Shepherds Hollow', 'Birch Ford', 'Old Toll Yard'],
  mid: ['Windcut Shelf', 'Echo Gully', 'Stone Shepherd', 'Raven Stair'],
  dark: ['Gloam Hollow', 'The Sunless Cut', 'Lanternless Deep'],
  chasm: ['The Split', 'Widows Leap', 'Broken Bridge'],
  high: ['Cloud Pasture', 'Icefall Terrace', 'The White Stair'],
  summit: ['Summit Shrine', 'The Listening Peak', 'Crown of the Pass'],
};

export const QUESTS = {
  relic: {
    title: 'Recover the Sun Relic',
    verb: 'take the Sun Relic (*) from its shrine',
    done: 'The Sun Relic is in your pack. Now get back down to the trailhead.',
  },
  curse: {
    title: 'Break the Pass Curse',
    verb: 'shatter the curse stone (O) at the shrine',
    done: 'The curse stone cracks and the wind changes. Return to the trailhead.',
  },
  beast: {
    title: 'Drive Out the Great Beast',
    verb: 'drive the Great Beast (B) from its den — wound it, or ring the bell',
    done: 'The Great Beast flees over the ridge. Return to the trailhead.',
  },
};

export const GEAR = {
  rope:    { glyph: '%', name: 'climbing rope', use: 'cross chasms (:) and scree safely' },
  lantern: { glyph: '$', name: 'storm lantern', use: 'enter dark regions; shades fear it' },
  bell:    { glyph: '&', name: 'iron bell',     use: 'ring (3): beasts flee from the sound' },
  axe:     { glyph: '/', name: 'climbing axe',  use: 'strike harder; bite into scree (^)' },
  salve:   { glyph: '+', name: 'pine salve',    use: 'drink (3 when hurt): heal 6' },
};

export const ENEMIES = {
  wolf:    { glyph: 'w', name: 'pass wolf',   hp: 5,  dmg: 4, kind: 'beast',
             tell: 'will LUNGE in a straight line' },
  shade:   { glyph: 's', name: 'gloam shade', hp: 4,  dmg: 2, kind: 'shade',
             tell: 'will DRAIN you if it touches you' },
  brigand: { glyph: 'b', name: 'toll brigand', hp: 6, dmg: 3, kind: 'human',
             tell: 'is AIMING a shot down the line' },
  beast:   { glyph: 'B', name: 'Great Beast', hp: 12, dmg: 5, kind: 'beast',
             tell: 'will CHARGE in a straight line' },
};

export const TERRAIN = {
  '#': { name: 'rock',        color: '#8d99ae' },
  '.': { name: 'path',        color: '#c9b896' },
  ',': { name: 'grass',       color: '#7fae5a' },
  'T': { name: 'pines (cover: -2 damage taken)', color: '#3f9e4d' },
  '^': { name: 'scree / high ground (+1 strike, -2 damage taken)', color: '#e0a458' },
  '~': { name: 'stream (slow: costs breath; foes flounder)', color: '#4db8e8' },
  ':': { name: 'chasm (needs rope)', color: '#b388ff' },
  '=': { name: 'gate to the next region', color: '#ffd166' },
  '*': { name: 'the Sun Relic', color: '#ffe45e' },
  'O': { name: 'curse stone', color: '#ff5d8f' },
};
