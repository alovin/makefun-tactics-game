// Lanternfall Tactics — entry point: campaign state, turn flow, animation, screenshot states.
import { W, H, HEROES, FOES, MAPS, BUTTONS, inRect, tileCX, tileCY } from './config.js';
import { makeRng } from './rng.js';
import { living, unitAt, byId, reachable, pathTo, key, dist, forecast, attackTargets, abilityTargets, computeIntents, aiPlan, terrainAt } from './logic.js';
import { drawBackdrop, drawBoard } from './render.js';
import { drawHud } from './hud.js';
import { makeAudio } from './audio.js';
import { makeInput } from './input.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const audio = makeAudio();
const shotName = new URLSearchParams(location.search).get('shot');
const sleep = ms => new Promise(r => setTimeout(r, shotName ? 0 : ms));

let rng = makeRng(20261214);
let nextId = 1;
let state;

function makeUnit(spec, side, x, y, kind) {
  return {
    id: nextId++, side, kind, name: spec.name, title: spec.title || '',
    x, y, px: tileCX(x), py: tileCY(y),
    hp: spec.hp, maxHp: spec.hp, move: spec.move, dmg: spec.dmg, hit: spec.hit,
    rMin: spec.rMin, rMax: spec.rMax, color: spec.color, cloak: spec.cloak,
    ability: spec.ability || null, cd: 0, healer: !!spec.healer, boss: !!spec.boss,
    moved: false, acted: false, done: false, face: side === 'p' ? 1 : -1,
    flash: 0, lunge: 0, intent: null,
  };
}

function newCampaign() {
  return {
    mapIdx: 0, turn: 1, phase: 'title', units: [], selId: null, mode: 'idle',
    cursor: { x: 1, y: 3 }, mouse: null, reach: null, targets: null, pathPreview: null,
    forecastInfo: null, log: [], floats: [], particles: [], projectiles: [],
    t: 0, shake: 0, busy: false, help: false, undoSnap: null,
    message: '', banner: '', bannerAge: 99, bannerColor: '#f2d492',
    stats: { kills: 0, turns: 0 }, heroHp: null,
  };
}

function startMap(mapIdx, keepHp) {
  const prev = state;
  state = newCampaign();
  state.mapIdx = mapIdx;
  state.stats = prev?.stats || { kills: 0, turns: 0 };
  state.phase = 'player';
  const map = MAPS[mapIdx];
  HEROES.forEach((spec, i) => {
    const [x, y] = map.heroes[i];
    const u = makeUnit(spec, 'p', x, y, spec.kind);
    if (keepHp && keepHp[i] !== undefined) u.hp = Math.max(1, Math.min(u.maxHp, keepHp[i]));
    state.units.push(u);
  });
  for (const [kind, x, y] of map.foes) state.units.push(makeUnit(FOES[kind], 'e', x, y, kind));
  state.message = 'Your move — select a hero, read the red intent lines.';
  state.log = [`${map.name} — the lanterns are lit.`];
  computeIntents(state);
  selectHero(living(state).find(u => u.side === 'p'));
  banner(map.name.toUpperCase(), '#f2d492');
  status.textContent = `${map.name}. Your move.`;
}

function banner(text, color = '#f2d492') { state.banner = text; state.bannerColor = color; state.bannerAge = 0; }
function log(s) { state.log.push(s); if (state.log.length > 30) state.log.shift(); }
function float(x, y, text, color = '#fff', size = 21) {
  state.floats.push({ x, y, text, color, size, age: 0, life: 1.15 });
}
function burst(x, y, color, n = 12, speed = 90) {
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2, v = speed * (0.35 + rng() * 0.85);
    state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 34, r: 1.8 + rng() * 2.6, color, age: 0, life: 0.45 + rng() * 0.4 });
  }
}

const sel = () => (state.selId ? byId(state, state.selId) : null);

function selectHero(u) {
  if (!u) { state.selId = null; state.mode = 'idle'; state.reach = null; state.targets = null; return; }
  state.selId = u.id;
  state.cursor = { x: u.x, y: u.y };
  refreshMode();
}
function refreshMode() {
  const u = sel();
  state.forecastInfo = null; state.pathPreview = null;
  if (!u || u.done || state.phase !== 'player') { state.mode = 'idle'; state.reach = null; state.targets = null; return; }
  if (!u.acted) {
    const targets = attackTargets(state, u);
    if (targets.length && u.moved) { state.mode = 'target'; state.targets = targets; state.reach = null; return; }
    if (!u.moved) {
      state.mode = 'move';
      state.reach = reachable(state, u);
      state.targets = targets; // foes already in range can be struck without moving
      return;
    }
  }
  if (!u.moved) { state.mode = 'move'; state.reach = reachable(state, u); state.targets = null; return; }
  state.mode = 'idle'; state.reach = null; state.targets = null;
}

function updateForecast() {
  state.forecastInfo = null; state.pathPreview = null;
  const u = sel();
  if (!u || state.phase !== 'player' || !state.cursor) return;
  if (state.mode === 'move' && state.reach?.has(key(state.cursor.x, state.cursor.y))) {
    state.pathPreview = pathTo(state.reach, state.cursor.x, state.cursor.y);
  }
  const t = unitAt(state, state.cursor.x, state.cursor.y);
  if (t && state.targets?.some(x => x.id === t.id)) {
    const opts = state.mode === 'ability'
      ? (u.kind === 'archer' ? { dmgMod: 3, ignoreCover: true }
        : u.kind === 'lancer' ? { dmgMod: 3 }
        : u.kind === 'blade' ? { dmgMod: -2, hitMod: -5 } : {})
      : {};
    if (u.kind === 'warden' && state.mode === 'ability') {
      state.forecastInfo = { target: t, hit: 100, dmg: -9, crit: 0, notes: ['mend: restores 9 HP'], lethal: false };
    } else {
      state.forecastInfo = { target: t, ...forecast(state, u, t, opts) };
    }
  }
}

async function animateMove(u, path) {
  if (!path || path.length < 2) return;
  for (let i = 1; i < path.length; i++) {
    const from = { x: u.px, y: u.py };
    const to = { x: tileCX(path[i].x), y: tileCY(path[i].y) };
    u.face = to.x >= from.x ? 1 : -1;
    audio.step();
    const steps = shotName ? 1 : 7;
    for (let s = 1; s <= steps; s++) {
      u.px = from.x + (to.x - from.x) * (s / steps);
      u.py = from.y + (to.y - from.y) * (s / steps) - Math.sin((s / steps) * Math.PI) * 5;
      await sleep(24);
    }
    u.x = path[i].x; u.y = path[i].y; u.px = to.x; u.py = to.y;
  }
}

async function strike(att, def, opts = {}) {
  const fc = forecast(state, att, def, opts);
  att.face = def.px >= att.px ? 1 : -1;
  const ranged = dist(att, def) > 1;
  if (ranged) {
    audio.bow();
    const p = { x1: att.px + 14 * att.face, y1: att.py - 12, x2: def.px, y2: def.py - 12, t: 0, kind: att.side === 'e' ? 'ember' : 'arrow' };
    state.projectiles.push(p);
    const steps = shotName ? 1 : 11;
    for (let s = 1; s <= steps; s++) { p.t = s / steps; await sleep(26); }
    state.projectiles = state.projectiles.filter(x => x !== p);
  } else {
    audio.swing();
    att.lunge = 0.01;
    const steps = shotName ? 1 : 6;
    for (let s = 1; s <= steps; s++) { att.lunge = s / steps; await sleep(30); }
    att.lunge = 0;
  }
  const roll = rng() * 100;
  if (roll > fc.hit) {
    audio.miss();
    float(def.px, def.py - 44, 'MISS', '#c9d4e8', 19);
    log(`${att.name} strikes at ${def.name} — missed (${fc.hit}%).`);
    return false;
  }
  const crit = rng() * 100 < fc.crit;
  const dmg = crit ? Math.ceil(fc.dmg * 1.5) : fc.dmg;
  def.hp -= dmg; def.flash = 0.22;
  state.shake = crit ? 0.65 : 0.34;
  crit ? audio.crit() : audio.hit();
  float(def.px, def.py - 46, crit ? `CRIT ${dmg}!` : `−${dmg}`, crit ? '#ffd24a' : '#ff8a7a', crit ? 27 : 22);
  burst(def.px, def.py - 14, crit ? '#ffd24a' : '#e85a4b', crit ? 20 : 12);
  log(`${att.name} hits ${def.name} for ${dmg}${crit ? ' — a critical blow!' : ''}.`);
  if (def.hp <= 0) await kill(def, att);
  return true;
}

async function kill(u, by) {
  u.hp = 0; u.deadFade = 0;
  audio.death();
  burst(u.px, u.py - 16, u.side === 'e' ? '#b8b0a4' : '#ffd98a', 22, 110);
  float(u.px, u.py - 58, u.side === 'e' ? 'FELLED' : 'DOWN!', u.side === 'e' ? '#f2d492' : '#ff8a7a', 20);
  if (u.side === 'e') state.stats.kills++;
  log(u.side === 'e' ? `${u.name} crumbles to ash.` : `${u.name} has fallen!`);
  await sleep(340);
  void by;
}

function checkEnd() {
  const heroes = living(state).filter(u => u.side === 'p');
  const foes = living(state).filter(u => u.side === 'e');
  if (!heroes.length) {
    state.phase = 'lost'; audio.defeat();
    status.textContent = 'Defeat. Press R to retry.';
    return true;
  }
  if (!foes.length) {
    state.phase = state.mapIdx >= MAPS.length - 1 ? 'campaign' : 'won';
    audio.victory();
    status.textContent = 'Victory.';
    return true;
  }
  return false;
}

function finishHero(u) {
  u.done = true;
  state.undoSnap = null;
  if (checkEnd()) return;
  const next = living(state).find(x => x.side === 'p' && !x.done);
  if (next) { selectHero(next); state.message = `${next.name} awaits orders.`; }
  else { state.selId = null; state.mode = 'idle'; state.reach = null; state.targets = null; state.message = 'All heroes have acted — end the turn (E) when ready.'; }
}

async function doMove(u, tx, ty) {
  const path = pathTo(state.reach, tx, ty);
  if (!path) return;
  state.undoSnap = { unitId: u.id, x: u.x, y: u.y };
  state.busy = true;
  await animateMove(u, path);
  u.moved = true;
  state.busy = false;
  const t = terrainAt(state, u.x, u.y);
  state.message = u.acted
    ? `${u.name} repositions. Space to finish, or Tab for the next hero.`
    : `${u.name} on ${t.name.toLowerCase()}. ${attackTargets(state, u).length ? 'A foe is in range — click red to strike.' : 'No foe in reach; Space to wait.'}`;
  refreshMode(); updateForecast();
}

async function doAttack(u, target) {
  state.busy = true;
  await strike(u, target);
  u.acted = true;
  state.busy = false;
  if (checkEnd()) return;
  if (!u.moved) { state.message = `${u.name} may still move. Blue tiles are open.`; refreshMode(); }
  else finishHero(u);
}

async function doAbility(u, target) {
  state.busy = true;
  u.cd = u.ability.cd; u.acted = true;
  if (u.kind === 'blade') {
    audio.swing(); u.lunge = 0.5;
    float(u.px, u.py - 58, 'WHIRLWIND', '#ffd98a', 20);
    for (const t of abilityTargets(state, u)) { await strike(u, t, { dmgMod: -2, hitMod: -5 }); await sleep(90); }
    u.lunge = 0;
  } else if (u.kind === 'archer') {
    float(u.px, u.py - 58, 'PIERCING SHOT', '#b8e8a8', 19);
    await strike(u, target, { dmgMod: 3, ignoreCover: true });
  } else if (u.kind === 'warden') {
    audio.heal();
    const healed = Math.min(9, target.maxHp - target.hp);
    target.hp += healed;
    float(target.px, target.py - 50, `+${healed}`, '#9fe8a8', 23);
    burst(target.px, target.py - 18, '#9fe8a8', 16, 60);
    log(`Sela mends ${target.name} for ${healed} HP.`);
    await sleep(360);
  } else if (u.kind === 'lancer') {
    float(u.px, u.py - 58, 'SKEWER', '#b8c8f0', 20);
    const hit = await strike(u, target, { dmgMod: 3 });
    if (hit && target.hp > 0) {
      const dx = Math.sign(target.x - u.x), dy = Math.sign(target.y - u.y);
      const nx = target.x + dx, ny = target.y + dy;
      if (nx >= 0 && ny >= 0 && nx < 12 && ny < 8 && !terrainAt(state, nx, ny).blocked && !unitAt(state, nx, ny)) {
        await animateMove(target, [{ x: target.x, y: target.y }, { x: nx, y: ny }]);
        log(`${target.name} is shoved back!`);
      } else {
        target.hp -= 2; float(target.px, target.py - 70, '−2 slammed', '#ffb3a6', 17);
        if (target.hp <= 0) await kill(target, u);
      }
    }
  }
  state.busy = false;
  if (checkEnd()) return;
  if (!u.moved) { state.message = `${u.name} may still move.`; refreshMode(); }
  else finishHero(u);
}

async function endTurn() {
  if (state.phase !== 'player' || state.busy) return;
  state.phase = 'enemy'; state.selId = null; state.mode = 'idle'; state.reach = null; state.targets = null; state.forecastInfo = null;
  state.busy = true;
  banner('ENEMY PHASE', '#ff9a8a');
  audio.enemyTurn();
  state.message = 'The ash stirs…';
  await sleep(780);
  for (const foe of living(state).filter(u => u.side === 'e')) {
    if (foe.hp <= 0) continue;
    if (checkEnd()) { state.busy = false; return; }
    const plan = aiPlan(state, foe);
    if (plan.type === 'nova') {
      float(foe.px, foe.py - 66, 'EMBER NOVA!', '#ff9a4a', 24);
      state.shake = 0.8; audio.crit();
      burst(foe.px, foe.py - 16, '#ff9a4a', 34, 150);
      for (const h of plan.targets) {
        h.hp -= 8; h.flash = 0.22;
        float(h.px, h.py - 48, '−8', '#ff9a4a', 23);
        log(`Ember Nova scorches ${h.name} for 8.`);
        if (h.hp <= 0) await kill(h, foe);
      }
      await sleep(520);
    } else if (plan.type === 'heal') {
      audio.heal();
      const healed = Math.min(7, plan.target.maxHp - plan.target.hp);
      plan.target.hp += healed;
      float(plan.target.px, plan.target.py - 50, `+${healed}`, '#e8b8d8', 21);
      log(`${foe.name} knits ${plan.target.name} back together (+${healed}).`);
      await sleep(420);
    } else {
      if (plan.path?.length > 1) await animateMove(foe, plan.path);
      if (plan.type === 'attack' && plan.target.hp > 0) {
        await sleep(140);
        await strike(foe, plan.target);
        await sleep(220);
      } else await sleep(110);
    }
    if (checkEnd()) { state.busy = false; return; }
  }
  // New player turn.
  state.turn++; state.stats.turns++;
  state.phase = 'player'; state.busy = false;
  for (const u of living(state)) {
    if (u.side === 'p') {
      u.moved = false; u.acted = false; u.done = false;
      if (u.cd > 0) u.cd--;
      if (terrainAt(state, u.x, u.y).name === 'Way-lantern' && u.hp < u.maxHp) {
        const healed = Math.min(3, u.maxHp - u.hp);
        u.hp += healed;
        float(u.px, u.py - 50, `+${healed} lantern`, '#ffd98a', 17);
      }
    }
  }
  computeIntents(state);
  banner(`TURN ${state.turn}`, '#f2d492');
  audio.turn();
  const first = living(state).find(u => u.side === 'p' && !u.done);
  selectHero(first);
  state.message = `Turn ${state.turn}. Read the red lines, then give orders.`;
  status.textContent = `Turn ${state.turn}. Your move.`;
}

function undoMove() {
  const u = sel(), snap = state.undoSnap;
  if (!u || !snap || snap.unitId !== u.id || u.acted || state.busy) { audio.denied(); return; }
  u.x = snap.x; u.y = snap.y; u.px = tileCX(u.x); u.py = tileCY(u.y);
  u.moved = false; state.undoSnap = null;
  state.message = `${u.name} steps back. Choose another path.`;
  audio.select(); refreshMode(); updateForecast();
}

function startAbility() {
  const u = sel();
  if (!u || u.acted || !u.ability || state.phase !== 'player' || state.busy) return;
  if (u.cd > 0) { audio.denied(); state.message = `${u.ability.name} needs ${u.cd} more turn${u.cd > 1 ? 's' : ''}.`; return; }
  const targets = abilityTargets(state, u);
  if (u.kind === 'blade') {
    if (!targets.length) { audio.denied(); state.message = 'Whirlwind needs an adjacent foe.'; return; }
    doAbility(u, null); return;
  }
  if (!targets.length) {
    audio.denied();
    state.message = u.kind === 'warden' ? 'Nobody wounded within 3 tiles to mend.' : `No target in ${u.ability.name} range.`;
    return;
  }
  state.mode = 'ability'; state.targets = targets; state.reach = null;
  state.message = `${u.ability.name}: choose a target. Esc to cancel.`;
  audio.select(); updateForecast();
}

function handleTile(tile) {
  if (state.phase !== 'player' || state.busy) return;
  state.cursor = tile;
  const u = sel();
  const clicked = unitAt(state, tile.x, tile.y);
  if ((state.mode === 'target' || state.mode === 'ability') && clicked && state.targets?.some(t => t.id === clicked.id)) {
    state.mode === 'ability' ? doAbility(u, clicked) : doAttack(u, clicked);
    return;
  }
  if (state.mode === 'move' && clicked && clicked.side === 'e' && state.targets?.some(t => t.id === clicked.id)) {
    doAttack(u, clicked); return;
  }
  if (clicked && clicked.side === 'p') {
    if (clicked.done) { state.message = `${clicked.name} has already acted this turn.`; audio.denied(); return; }
    selectHero(clicked); audio.select();
    state.message = `${clicked.name}, ${clicked.title}. ${clicked.ability.name}${clicked.cd > 0 ? ` in ${clicked.cd}` : ' ready'} (Q).`;
    updateForecast(); return;
  }
  if (u && state.mode === 'move' && state.reach?.has(key(tile.x, tile.y)) && !(tile.x === u.x && tile.y === u.y)) {
    doMove(u, tile.x, tile.y); return;
  }
  updateForecast();
}

const input = makeInput(canvas, {
  hover(p) {
    state.mouse = p;
    const tile = input.tileAt(p);
    if (tile && state.phase === 'player' && !state.busy) { state.cursor = tile; updateForecast(); }
  },
  click(p) {
    audio.unlock();
    if (state.help) { state.help = false; return; }
    if (state.phase === 'title') { startMap(0); return; }
    if (state.phase === 'won') { advanceMap(); return; }
    if (state.phase === 'lost') { retryMap(); return; }
    if (state.phase === 'campaign') return;
    for (const [name, r] of Object.entries(BUTTONS)) {
      if (inRect(r, p.x, p.y)) {
        if (name === 'endTurn') endTurn();
        else if (name === 'undo') undoMove();
        else if (name === 'ability') startAbility();
        else if (name === 'wait') waitHero();
        return;
      }
    }
    // Hero chips in the bottom strip.
    const heroes = living(state).filter(u => u.side === 'p');
    for (let i = 0; i < heroes.length; i++) {
      if (inRect({ x: 560 + i * 84, y: 658, w: 76, h: 26 }, p.x, p.y)) {
        if (!heroes[i].done) { selectHero(heroes[i]); audio.select(); }
        return;
      }
    }
    const tile = input.tileAt(p);
    if (tile) handleTile(tile);
  },
  cancel() {
    if (state.help) { state.help = false; return; }
    if (state.mode === 'ability' || state.mode === 'target') { refreshMode(); state.message = 'Orders revised.'; }
  },
  cursorMove(dx, dy) {
    if (state.phase !== 'player') return;
    state.cursor = {
      x: Math.max(0, Math.min(11, state.cursor.x + dx)),
      y: Math.max(0, Math.min(7, state.cursor.y + dy)),
    };
    updateForecast();
  },
  confirm() {
    audio.unlock();
    if (state.phase === 'title') { startMap(0); return; }
    if (state.phase === 'won') { advanceMap(); return; }
    if (state.phase === 'lost') { retryMap(); return; }
    if (state.phase === 'player' && !sel()) { endTurn(); return; }
    if (state.phase === 'player') handleTile(state.cursor);
  },
  wait() { waitHero(); },
  nextHero() {
    if (state.phase !== 'player' || state.busy) return;
    const ready = living(state).filter(u => u.side === 'p' && !u.done);
    if (!ready.length) return;
    const idx = ready.findIndex(u => u.id === state.selId);
    selectHero(ready[(idx + 1) % ready.length]);
    audio.select(); updateForecast();
  },
  endTurn() { endTurn(); },
  undo() { undoMove(); },
  ability() { startAbility(); },
  help() { state.help = !state.help; },
  restart() {
    if (state.phase === 'campaign' || state.phase === 'title') { rng = makeRng(Date.now() % 100000); startMap(0); }
    else if (state.phase === 'lost' || state.phase === 'player' || state.phase === 'won') retryMap();
  },
  selectHero(i) {
    const heroes = living(state).filter(u => u.side === 'p');
    if (heroes[i] && !heroes[i].done && state.phase === 'player') { selectHero(heroes[i]); audio.select(); updateForecast(); }
  },
});

function waitHero() {
  const u = sel();
  if (!u || state.phase !== 'player' || state.busy) return;
  log(`${u.name} holds position.`);
  audio.select();
  finishHero(u);
}
function advanceMap() {
  const keepHp = HEROES.map((_, i) => {
    const u = state.units.filter(x => x.side === 'p')[i];
    return u && u.hp > 0 ? u.hp + Math.ceil((u.maxHp - u.hp) / 2) : Math.ceil(HEROES[i].hp / 2);
  });
  startMap(state.mapIdx + 1, keepHp);
}
function retryMap() {
  const idx = state.mapIdx;
  startMap(idx);
  state.message = 'The lanterns are relit. ' + MAPS[idx].objective;
}

// ---- Screenshot states: real game states, arranged deterministically. ----
function arrangeShot(name) {
  rng = makeRng(777);
  if (name === 'cover') {
    startMap(0);
    state.phase = 'title'; state.t = 3.2; state.bannerAge = 99;
    // A battle already joined behind the title card.
    const pos = [[5, 3], [4, 2], [3, 5], [6, 4]];
    state.units.filter(u => u.side === 'p').forEach((u, i) => { u.x = pos[i][0]; u.y = pos[i][1]; u.px = tileCX(u.x); u.py = tileCY(u.y); });
    const epos = [[7, 3], [8, 4], [9, 2], [8, 5], [10, 6]];
    state.units.filter(u => u.side === 'e').forEach((u, i) => { u.x = epos[i][0]; u.y = epos[i][1]; u.px = tileCX(u.x); u.py = tileCY(u.y); });
    return;
  }
  if (name === 'battle') {
    startMap(0);
    state.t = 5.6; state.turn = 3; state.bannerAge = 99;
    const heroes = state.units.filter(u => u.side === 'p');
    const pos = [[5, 3], [4, 1], [3, 5], [4, 4]];
    heroes.forEach((u, i) => { u.x = pos[i][0]; u.y = pos[i][1]; u.px = tileCX(u.x); u.py = tileCY(u.y); });
    heroes[0].hp = 19; heroes[3].hp = 21;
    const foes = state.units.filter(u => u.side === 'e');
    const epos = [[7, 3], [8, 4], [9, 2], [8, 5], [10, 6]];
    foes.forEach((u, i) => { u.x = epos[i][0]; u.y = epos[i][1]; u.px = tileCX(u.x); u.py = tileCY(u.y); });
    foes[0].hp = 9;
    state.stats = { kills: 2, turns: 2 };
    state.log = ['Tomas hits Ash Spitter for 7.', 'Husk hits Mira for 6.', 'Sela mends Rook for 9 HP.'];
    computeIntents(state);
    selectHero(heroes[0]);
    state.cursor = { x: 6, y: 3 };
    state.message = 'Mira holds the bridgehead — blue tiles are her reach.';
    updateForecast();
    return;
  }
  if (name === 'ability') {
    startMap(1);
    state.t = 7.1; state.turn = 4; state.bannerAge = 99;
    const heroes = state.units.filter(u => u.side === 'p');
    const pos = [[3, 3], [6, 3], [3, 5], [5, 4]];
    heroes.forEach((u, i) => { u.x = pos[i][0]; u.y = pos[i][1]; u.px = tileCX(u.x); u.py = tileCY(u.y); });
    heroes[1].hp = 14;
    const foes = state.units.filter(u => u.side === 'e');
    const epos = [[7, 3], [9, 4], [8, 4], [7, 5], [9, 6], [10, 3]];
    foes.forEach((u, i) => { u.x = epos[i][0]; u.y = epos[i][1]; u.px = tileCX(u.x); u.py = tileCY(u.y); });
    foes[1].hp = 6; // spitter in pinewood, in piercing range of Tomas on the lantern tile
    state.stats = { kills: 5, turns: 7 };
    state.log = ['Rook skewers Husk — shoved back!', 'Cinder Acolyte knits Bell Brute (+7).'];
    computeIntents(state);
    selectHero(heroes[1]); // Tomas
    startAbility();
    state.cursor = { x: 9, y: 4 };
    state.message = 'Piercing Shot ignores pinewood cover. The forecast says it all.';
    updateForecast();
    return;
  }
  if (name === 'victory') {
    startMap(2);
    state.t = 9.4; state.turn = 6; state.bannerAge = 99;
    const heroes = state.units.filter(u => u.side === 'p');
    const pos = [[8, 3], [7, 2], [7, 5], [8, 4]];
    heroes.forEach((u, i) => { u.x = pos[i][0]; u.y = pos[i][1]; u.px = tileCX(u.x); u.py = tileCY(u.y); });
    heroes[0].hp = 12; heroes[1].hp = 19; heroes[2].hp = 16; heroes[3].hp = 9;
    state.units = state.units.filter(u => u.side === 'p');
    state.stats = { kills: 16, turns: 14 };
    state.phase = 'campaign';
    state.message = 'The Warden of Ash is felled. Dawn is coming up the river road.';
    state.log = ['Mira hits Warden of Ash for 12 — a critical blow!', 'Warden of Ash crumbles to ash.'];
    return;
  }
  startMap(0);
}

state = newCampaign();
startMap(0);
state.phase = 'title';
state.bannerAge = 99;
if (shotName) arrangeShot(shotName);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shotName) {
    state.t += dt;
    state.bannerAge += dt;
    state.shake = Math.max(0, state.shake - dt * 2.2);
    for (const u of state.units) {
      u.flash = Math.max(0, u.flash - dt);
      if (u.deadFade !== undefined) u.deadFade += dt * 1.5;
    }
    for (const f of state.floats) f.age += dt;
    state.floats = state.floats.filter(f => f.age < f.life);
    for (const p of state.particles) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 190 * dt; }
    state.particles = state.particles.filter(p => p.age < p.life);
  }
  ctx.clearRect(0, 0, W, H);
  drawBackdrop(ctx, state);
  drawBoard(ctx, state);
  drawHud(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
