// Lanternfall Tactics — pure rules: movement, line of sight, forecasts, enemy intent & planning.
import { COLS, ROWS, TERRAIN, MAPS } from './config.js';

export const key = (x, y) => x + ',' + y;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const terrainAt = (state, x, y) => TERRAIN[MAPS[state.mapIdx].rows[y][x]];
export const tileChar = (state, x, y) => MAPS[state.mapIdx].rows[y][x];
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const living = state => state.units.filter(u => u.hp > 0);
export const unitAt = (state, x, y) => living(state).find(u => u.x === x && u.y === y);
export const byId = (state, id) => state.units.find(u => u.id === id);

// Dijkstra over terrain costs. Enemies block passage; allies may be passed through but not ended on.
export function reachable(state, unit, budget = unit.move) {
  const start = key(unit.x, unit.y);
  const best = new Map([[start, { x: unit.x, y: unit.y, cost: 0, prev: null }]]);
  const queue = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    if (cur.cost > best.get(key(cur.x, cur.y)).cost) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBounds(x, y)) continue;
      const t = terrainAt(state, x, y);
      if (t.blocked) continue;
      const occ = unitAt(state, x, y);
      if (occ && occ.side !== unit.side) continue;
      const cost = cur.cost + t.cost;
      if (cost > budget) continue;
      const k = key(x, y);
      if (!best.has(k) || cost < best.get(k).cost) {
        best.set(k, { x, y, cost, prev: key(cur.x, cur.y) });
        queue.push({ x, y, cost });
      }
    }
  }
  // Cannot end on an occupied tile (other than own start).
  for (const [k, node] of [...best]) {
    const occ = unitAt(state, node.x, node.y);
    if (occ && occ.id !== unit.id) best.delete(k);
  }
  return best;
}

export function pathTo(reach, x, y) {
  const path = [];
  let k = key(x, y);
  while (k) { const n = reach.get(k); if (!n) return null; path.unshift({ x: n.x, y: n.y }); k = n.prev; }
  return path;
}

// Bresenham sightline; standing stones block ranged shots.
export function hasLOS(state, a, b) {
  let x0 = a.x, y0 = a.y;
  const dx = Math.abs(b.x - a.x), dy = Math.abs(b.y - a.y);
  const sx = a.x < b.x ? 1 : -1, sy = a.y < b.y ? 1 : -1;
  let err = dx - dy, guard = 0;
  while (!(x0 === b.x && y0 === b.y) && guard++ < 40) {
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x0 += sx; }
    if (e2 < dx) { err += dx; y0 += sy; }
    if (x0 === b.x && y0 === b.y) break;
    if (terrainAt(state, x0, y0).blocksSight) return false;
  }
  return true;
}

export function forecast(state, att, def, opts = {}) {
  const attT = terrainAt(state, att.x, att.y), defT = terrainAt(state, def.x, def.y);
  let hit = att.hit + (opts.hitMod || 0);
  const notes = [];
  if (attT.high) { hit += 10; notes.push('high ground +10'); }
  if (defT.cover && !opts.ignoreCover) { hit -= defT.cover; notes.push('pinewood cover −20'); }
  if (opts.ignoreCover && defT.cover) notes.push('cover pierced');
  hit = Math.max(30, Math.min(98, hit));
  const dmg = att.dmg + (opts.dmgMod || 0) + (attT.high ? 1 : 0);
  return { hit, dmg, crit: 10, notes, lethal: dmg >= def.hp };
}

export function attackTargets(state, unit, rMin = unit.rMin, rMax = unit.rMax) {
  return living(state).filter(u => {
    if (u.side === unit.side) return false;
    const d = dist(unit, u);
    return d >= rMin && d <= rMax && (d <= 1 || hasLOS(state, unit, u));
  });
}

export function abilityTargets(state, unit) {
  switch (unit.kind) {
    case 'blade': return living(state).filter(u => u.side !== unit.side && dist(unit, u) === 1);
    case 'archer': return attackTargets(state, unit, 2, 4);
    case 'warden': return living(state).filter(u => u.side === unit.side && dist(unit, u) <= 3 && u.hp < u.maxHp);
    case 'lancer': return attackTargets(state, unit, 1, 2);
    default: return [];
  }
}

// Telegraphed intent: who each foe means to hurt, decided before your turn begins.
export function computeIntents(state) {
  const heroes = living(state).filter(u => u.side === 'p');
  for (const foe of living(state).filter(u => u.side === 'e')) {
    if (foe.healer) {
      const hurt = living(state).filter(u => u.side === 'e' && u.hp < u.maxHp * 0.55)
        .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
      if (hurt) { foe.intent = { kind: 'heal', targetId: hurt.id, text: `mend ${hurt.name}` }; continue; }
    }
    if (foe.boss && state.turn % 3 === 0) {
      foe.intent = { kind: 'nova', targetId: null, text: 'EMBER NOVA — clear his side!' };
      continue;
    }
    const target = [...heroes].sort((a, b) =>
      (dist(foe, a) + a.hp * 0.12) - (dist(foe, b) + b.hp * 0.12))[0];
    if (!target) { foe.intent = null; continue; }
    const reach = reachable(state, foe);
    const canReach = [...reach.values()].some(n => {
      const d = Math.abs(n.x - target.x) + Math.abs(n.y - target.y);
      return d >= foe.rMin && d <= foe.rMax;
    });
    foe.intent = {
      kind: canReach ? 'attack' : 'advance', targetId: target.id,
      text: canReach ? `→ ${target.name} · ${foe.dmg} dmg` : `advancing on ${target.name}`,
    };
  }
}

// Plan one foe's activation: heal, nova, move into range and strike, or advance.
export function aiPlan(state, foe) {
  const heroes = living(state).filter(u => u.side === 'p');
  if (!heroes.length) return { type: 'wait' };
  if (foe.boss && state.turn % 3 === 0) {
    const adj = heroes.filter(h => dist(foe, h) <= 1);
    if (adj.length) return { type: 'nova', targets: adj };
  }
  if (foe.healer) {
    const hurt = living(state).filter(u => u.side === 'e' && u.id !== foe.id && u.hp < u.maxHp * 0.55 && dist(foe, u) <= 3)
      .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    if (hurt) return { type: 'heal', target: hurt };
  }
  const target = (foe.intent?.targetId && byId(state, foe.intent.targetId)?.hp > 0)
    ? byId(state, foe.intent.targetId)
    : [...heroes].sort((a, b) => dist(foe, a) - dist(foe, b))[0];
  const reach = reachable(state, foe);
  let bestNode = null, bestScore = Infinity;
  for (const node of reach.values()) {
    const d = Math.abs(node.x - target.x) + Math.abs(node.y - target.y);
    const inRange = d >= foe.rMin && d <= foe.rMax && (d <= 1 || hasLOS(state, node, target));
    const t = terrainAt(state, node.x, node.y);
    // Prefer: can attack > close > cover/high ground > short walk.
    const score = (inRange ? 0 : 100 + d * 4) - (t.cover ? 3 : 0) - (t.high ? 2 : 0) + node.cost * 0.2;
    if (score < bestScore) { bestScore = score; bestNode = node; }
  }
  const path = bestNode ? pathTo(reach, bestNode.x, bestNode.y) : null;
  const endPos = bestNode || foe;
  const dEnd = Math.abs(endPos.x - target.x) + Math.abs(endPos.y - target.y);
  const canAttack = dEnd >= foe.rMin && dEnd <= foe.rMax && (dEnd <= 1 || hasLOS(state, endPos, target));
  return { type: canAttack ? 'attack' : 'advance', target, path };
}
