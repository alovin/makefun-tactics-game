// Lanternfall Tactics — constants, terrain, unit roster, and the three maps.
export const W = 1280, H = 800;
export const COLS = 12, ROWS = 8, TILE = 70;
export const BX = 24, BY = 74;                 // board origin
export const tileCX = x => BX + x * TILE + TILE / 2;
export const tileCY = y => BY + y * TILE + TILE / 2;

export const TERRAIN = {
  '.': { name: 'Meadow',    cost: 1, cover: 0,  desc: 'Open ground.' },
  'F': { name: 'Pinewood',  cost: 2, cover: 20, desc: 'Cover: attackers suffer −20% to hit. Costs 2 to enter.' },
  'H': { name: 'High ground', cost: 2, cover: 0, high: true, desc: 'High ground: +10% to hit, +1 damage. Costs 2 to enter.' },
  'W': { name: 'River',     cost: 99, cover: 0, blocked: true, desc: 'Deep water. Impassable.' },
  'B': { name: 'Bridge',    cost: 1, cover: 0, desc: 'A narrow bridge. Whoever holds it, holds the river.' },
  'R': { name: 'Standing stone', cost: 99, cover: 0, blocked: true, blocksSight: true, desc: 'Blocks movement and ranged line of sight.' },
  'L': { name: 'Way-lantern', cost: 1, cover: 0, desc: 'Stand here at the start of your turn to recover 3 HP.' },
};

export const HEROES = [
  { kind: 'blade',  name: 'Mira',  title: 'Blade of the Ford', hp: 29, move: 4, dmg: 9, hit: 90, rMin: 1, rMax: 1,
    color: '#e8b34b', cloak: '#8a3b2e',
    ability: { name: 'Whirlwind', cd: 3, desc: 'Strike every adjacent enemy for 6 damage (85% each).' } },
  { kind: 'archer', name: 'Tomas', title: 'Lantern Archer',    hp: 21, move: 4, dmg: 8, hit: 86, rMin: 2, rMax: 3,
    color: '#7fc97f', cloak: '#2e5d3a',
    ability: { name: 'Piercing Shot', cd: 3, desc: 'Range 2–4, +3 damage, ignores pinewood cover.' } },
  { kind: 'warden', name: 'Sela',  title: 'Ward-Medic',        hp: 23, move: 4, dmg: 6, hit: 86, rMin: 1, rMax: 1,
    color: '#f2e3c9', cloak: '#31517d',
    ability: { name: 'Mend', cd: 2, desc: 'Restore 9 HP to an ally within 3 tiles (or herself).' } },
  { kind: 'lancer', name: 'Rook',  title: 'Bridge Lancer',     hp: 27, move: 5, dmg: 8, hit: 88, rMin: 1, rMax: 2,
    color: '#9db8e8', cloak: '#4a3566',
    ability: { name: 'Skewer', cd: 3, desc: 'Range 1–2, +3 damage, and shove the target one tile back.' } },
];

export const FOES = {
  husk:    { name: 'Husk',          hp: 15, move: 4, dmg: 6, hit: 82, rMin: 1, rMax: 1, color: '#b8b0a4', cloak: '#3a3f4a' },
  spitter: { name: 'Ash Spitter',   hp: 13, move: 4, dmg: 5, hit: 82, rMin: 2, rMax: 3, color: '#d98a5a', cloak: '#5d3423' },
  brute:   { name: 'Bell Brute',    hp: 26, move: 3, dmg: 9, hit: 78, rMin: 1, rMax: 1, color: '#c96a6a', cloak: '#4a2430' },
  acolyte: { name: 'Cinder Acolyte', hp: 16, move: 4, dmg: 5, hit: 84, rMin: 1, rMax: 2, color: '#e0a458', cloak: '#63331f', healer: true },
  boss:    { name: 'Warden of Ash', hp: 30, move: 4, dmg: 9, hit: 84, rMin: 1, rMax: 2, color: '#ffcf7d', cloak: '#2b1d33', boss: true },
};

export const MAPS = [
  {
    name: 'I · The Lantern Bridge',
    objective: 'Rout the husks. Hold the bridge — it is the only way across.',
    rows: [
      '..F...WW..F.',
      '.F....WW.H..',
      '....H.WW...F',
      '..F...BB..H.',
      '.....HBB.F..',
      '.H....WW....',
      '...F..WW.FH.',
      '..F...WW....',
    ],
    heroes: [[1, 3], [0, 2], [0, 5], [1, 4]],
    foes: [['husk', 9, 3], ['husk', 10, 4], ['spitter', 10, 2], ['husk', 9, 5], ['spitter', 11, 6]],
  },
  {
    name: 'II · The Sunken Court',
    objective: 'The court lantern still burns. Use the stones to break their sightlines.',
    rows: [
      '.F..R....F..',
      '..WW...R....',
      '.WW..F...H..',
      '....R.L.....',
      '..H...R..F..',
      '....F...WW..',
      '.R......WWF.',
      '..F..H....R.',
    ],
    heroes: [[1, 3], [0, 2], [0, 5], [1, 4]],
    foes: [['husk', 9, 3], ['spitter', 10, 1], ['acolyte', 10, 4], ['husk', 8, 5], ['brute', 10, 6], ['spitter', 11, 3]],
  },
  {
    name: 'III · The Ember Stair',
    objective: 'The Warden of Ash waits on the high steps. Take the hill from him.',
    rows: [
      '..F.....HH..',
      '.F...F..HHH.',
      '....R...HH..',
      '..H....L.H..',
      '.....F...HH.',
      '.F...R...HF.',
      '...H.....HH.',
      '..F......H..',
    ],
    heroes: [[1, 3], [0, 2], [0, 5], [1, 4]],
    foes: [['husk', 8, 2], ['spitter', 9, 1], ['brute', 8, 5], ['spitter', 10, 6], ['boss', 9, 3]],
  },
];

export const BUTTONS = {
  endTurn: { x: 936, y: 700, w: 150, h: 44, label: 'End Turn  ⏎' },
  undo:    { x: 1096, y: 700, w: 150, h: 44, label: 'Undo Move  U' },
  ability: { x: 936, y: 646, w: 150, h: 44, label: 'Ability  Q' },
  wait:    { x: 1096, y: 646, w: 150, h: 44, label: 'Wait  Space' },
};
export const inRect = (r, x, y) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
