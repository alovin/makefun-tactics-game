// Lanternfall Tactics — canvas rendering: dusk battlefield, procedural terrain, drawn units.
import { W, H, COLS, ROWS, TILE, BX, BY, tileCX, tileCY, MAPS } from './config.js';
import { tileHash } from './rng.js';
import { key, living, byId, tileChar } from './logic.js';

const px = x => BX + x * TILE, py = y => BY + y * TILE;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
export { roundRect };

export function drawBackdrop(ctx, state) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#141b30'); g.addColorStop(0.55, '#10182b'); g.addColorStop(1, '#0a0f1e');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // Distant ridge silhouettes + early stars.
  ctx.fillStyle = 'rgba(46,58,92,0.55)';
  ctx.beginPath(); ctx.moveTo(0, 64);
  for (let x = 0; x <= W; x += 80) ctx.lineTo(x, 30 + tileHash(x, 3, 9) * 30);
  ctx.lineTo(W, 64); ctx.closePath(); ctx.fill();
  for (let i = 0; i < 70; i++) {
    const x = tileHash(i, 1, 4) * W, y = tileHash(i, 2, 4) * 58;
    ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(state.t * 0.7 + i));
    ctx.fillStyle = '#dfe8ff'; ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
  // Moon.
  const mg = ctx.createRadialGradient(1216, 34, 4, 1216, 34, 46);
  mg.addColorStop(0, 'rgba(246,232,196,0.9)'); mg.addColorStop(0.35, 'rgba(246,232,196,0.25)'); mg.addColorStop(1, 'rgba(246,232,196,0)');
  ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(1216, 34, 46, 0, 7); ctx.fill();
  ctx.fillStyle = '#f6e8c4'; ctx.beginPath(); ctx.arc(1216, 34, 15, 0, 7); ctx.fill();
  ctx.fillStyle = '#e4d2a4'; ctx.beginPath(); ctx.arc(1210, 29, 3.4, 0, 7); ctx.arc(1221, 39, 2.6, 0, 7); ctx.fill();
}

function drawTile(ctx, state, x, y) {
  const c = tileChar(state, x, y), X = px(x), Y = py(y), h = tileHash(x, y, state.mapIdx);
  const checker = (x + y) % 2 === 0;
  if (c === 'W') {
    const g = ctx.createLinearGradient(X, Y, X, Y + TILE);
    g.addColorStop(0, '#1d4e6e'); g.addColorStop(1, '#123a58');
    ctx.fillStyle = g; ctx.fillRect(X, Y, TILE, TILE);
    ctx.strokeStyle = 'rgba(150,205,240,0.5)'; ctx.lineWidth = 1.6;
    for (let i = 0; i < 3; i++) {
      const wy = Y + 14 + i * 20 + Math.sin(state.t * 1.6 + x * 1.3 + i * 2) * 2.5;
      ctx.beginPath();
      for (let s = 0; s <= 4; s++) ctx.lineTo(X + 6 + s * 14, wy + Math.sin(s * 1.7 + state.t * 2 + i) * 2.2);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,214,140,0.20)';
    ctx.fillRect(X + 8 + h * 40, Y + 8 + ((h * 97) % 48), 14, 2.4); // lantern glints
    return;
  }
  // Ground base: dusk meadow, warmer on hills, cooler in pinewood.
  const base = c === 'H' ? (checker ? '#5d5a3c' : '#555237')
    : c === 'F' ? (checker ? '#2c4634' : '#27402f')
    : (checker ? '#3d5240' : '#37503d');
  ctx.fillStyle = base; ctx.fillRect(X, Y, TILE, TILE);
  // Mottling.
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = `rgba(${20 + h * 40},${40 + h * 30},26,0.18)`;
    ctx.beginPath();
    ctx.ellipse(X + 8 + tileHash(x, y, i) * 54, Y + 8 + tileHash(y, x, i + 9) * 54, 7 + tileHash(x, i, y) * 9, 4 + h * 4, h * 3, 0, 7);
    ctx.fill();
  }
  // Grass blades.
  ctx.strokeStyle = 'rgba(140,190,130,0.4)'; ctx.lineWidth = 1.3;
  for (let i = 0; i < 7; i++) {
    const gx = X + 6 + tileHash(x, y, 20 + i) * 58, gy = Y + 12 + tileHash(y, x, 30 + i) * 52;
    const sway = Math.sin(state.t * 1.8 + gx * 0.08) * 1.6;
    ctx.beginPath(); ctx.moveTo(gx, gy); ctx.quadraticCurveTo(gx + sway, gy - 5, gx + sway * 1.7, gy - 8); ctx.stroke();
  }
  if (c === 'B') {
    ctx.fillStyle = '#1d4e6e'; ctx.fillRect(X, Y, TILE, 9); ctx.fillRect(X, Y + TILE - 9, TILE, 9);
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? '#7a5a38' : '#86643f';
      ctx.fillRect(X + 2, Y + 8 + i * 11, TILE - 4, 9);
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(X + 2, Y + 8 + i * 11 + 7, TILE - 4, 2);
    }
    ctx.fillStyle = '#5d4226';
    ctx.fillRect(X + 1, Y + 4, 5, TILE - 8); ctx.fillRect(X + TILE - 6, Y + 4, 5, TILE - 8);
    ctx.fillStyle = '#3f2c17';
    for (const [nx, ny] of [[4, 12], [TILE - 7, 12], [4, TILE - 14], [TILE - 7, TILE - 14]]) {
      ctx.beginPath(); ctx.arc(X + nx, Y + ny, 1.8, 0, 7); ctx.fill();
    }
  }
  if (c === 'H') {
    ctx.strokeStyle = 'rgba(232,214,160,0.4)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(X + TILE / 2, Y + TILE / 2 + 6, 28 - i * 8, 17 - i * 4.6, 0, Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,226,160,0.75)';
    ctx.font = 'bold 13px Georgia, serif'; ctx.textAlign = 'right';
    ctx.fillText('▲', X + TILE - 6, Y + 17);
  }
  if (c === 'F') {
    const trees = [[20, 44, 1], [46, 38, 0.85], [34, 56, 0.7]];
    for (const [tx, ty, s] of trees) drawPine(ctx, X + tx + (h - 0.5) * 6, Y + ty, s);
  }
  if (c === 'R') {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(X + 36, Y + 60, 22, 6, 0, 0, 7); ctx.fill();
    const rock = [[18, 60], [22, 26], [34, 10], [48, 16], [54, 44], [52, 60]];
    ctx.fillStyle = '#6d7686'; ctx.beginPath();
    rock.forEach(([rx, ry], i) => i ? ctx.lineTo(X + rx, Y + ry) : ctx.moveTo(X + rx, Y + ry));
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8a94a8'; ctx.beginPath();
    ctx.moveTo(X + 22, Y + 26); ctx.lineTo(X + 34, Y + 10); ctx.lineTo(X + 40, Y + 34); ctx.lineTo(X + 30, Y + 58); ctx.lineTo(X + 20, Y + 58);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(30,36,50,0.6)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(X + 34, Y + 12); ctx.lineTo(X + 38, Y + 32); ctx.lineTo(X + 33, Y + 48); ctx.stroke();
    ctx.fillStyle = 'rgba(120,180,120,0.55)';
    ctx.beginPath(); ctx.ellipse(X + 26, Y + 22, 7, 3.4, -0.5, 0, 7); ctx.fill(); // moss
  }
  if (c === 'L') drawLanternPost(ctx, state, X + TILE / 2, Y + TILE / 2, 1);
}

function drawPine(ctx, x, y, s) {
  ctx.fillStyle = '#4a3520'; ctx.fillRect(x - 2.4 * s, y - 8 * s, 4.8 * s, 9 * s);
  const layers = [[17, 0], [13.5, -13], [9.5, -25]];
  layers.forEach(([w, dy], i) => {
    ctx.fillStyle = ['#1e4030', '#26503a', '#2f6044'][i];
    ctx.beginPath();
    ctx.moveTo(x - w * s, y - 6 * s + dy * s);
    ctx.lineTo(x + w * s, y - 6 * s + dy * s);
    ctx.lineTo(x, y - 24 * s + dy * s);
    ctx.closePath(); ctx.fill();
  });
  ctx.fillStyle = 'rgba(255,214,140,0.5)';
  ctx.beginPath(); ctx.arc(x + 6 * s, y - 18 * s, 1.6 * s, 0, 7); ctx.fill(); // caught lantern light
}

export function drawLanternPost(ctx, state, x, y, s = 1) {
  const flicker = 0.9 + 0.1 * Math.sin(state.t * 7 + x);
  const glow = ctx.createRadialGradient(x, y - 16 * s, 2, x, y - 16 * s, 52 * s);
  glow.addColorStop(0, `rgba(255,196,96,${0.5 * flicker})`);
  glow.addColorStop(1, 'rgba(255,196,96,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y - 16 * s, 52 * s, 0, 7); ctx.fill();
  ctx.fillStyle = '#3a2c1c'; ctx.fillRect(x - 2 * s, y - 14 * s, 4 * s, 26 * s);
  ctx.fillStyle = '#241a10'; ctx.fillRect(x - 8 * s, y - 30 * s, 16 * s, 4 * s);
  ctx.beginPath(); ctx.moveTo(x - 10 * s, y - 30 * s); ctx.lineTo(x + 10 * s, y - 30 * s); ctx.lineTo(x, y - 39 * s); ctx.closePath(); ctx.fill();
  const lamp = ctx.createRadialGradient(x, y - 19 * s, 1, x, y - 19 * s, 9 * s);
  lamp.addColorStop(0, '#fff3cf'); lamp.addColorStop(0.6, '#ffc45e'); lamp.addColorStop(1, '#e08a2e');
  ctx.fillStyle = lamp;
  roundRect(ctx, x - 6.5 * s, y - 27 * s, 13 * s, 15 * s, 3 * s); ctx.fill();
  ctx.strokeStyle = '#241a10'; ctx.lineWidth = 1.6 * s;
  roundRect(ctx, x - 6.5 * s, y - 27 * s, 13 * s, 15 * s, 3 * s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x, y - 27 * s); ctx.lineTo(x, y - 12 * s); ctx.stroke();
}

function drawHighlights(ctx, state) {
  const sel = state.selId ? byId(state, state.selId) : null;
  if (state.phase === 'player' && sel && sel.side === 'p' && !sel.done) {
    if (state.mode === 'move' && state.reach) {
      for (const node of state.reach.values()) {
        if (node.x === sel.x && node.y === sel.y) continue;
        ctx.fillStyle = 'rgba(120,200,255,0.30)';
        roundRect(ctx, px(node.x) + 3, py(node.y) + 3, TILE - 6, TILE - 6, 8); ctx.fill();
        ctx.strokeStyle = 'rgba(170,225,255,0.55)'; ctx.lineWidth = 1.4;
        roundRect(ctx, px(node.x) + 3, py(node.y) + 3, TILE - 6, TILE - 6, 8); ctx.stroke();
      }
      // Path preview to cursor.
      if (state.pathPreview?.length > 1) {
        ctx.strokeStyle = 'rgba(255,240,190,0.95)'; ctx.lineWidth = 3.4; ctx.setLineDash([2, 7]); ctx.lineCap = 'round';
        ctx.beginPath();
        state.pathPreview.forEach((p, i) => i ? ctx.lineTo(tileCX(p.x), tileCY(p.y)) : ctx.moveTo(tileCX(p.x), tileCY(p.y)));
        ctx.stroke(); ctx.setLineDash([]);
      }
    }
    if ((state.mode === 'target' || state.mode === 'ability') && state.targets) {
      const col = state.mode === 'ability' && sel.kind === 'warden' ? '120,255,170' : '255,105,90';
      for (const t of state.targets) {
        const pulse = 0.5 + 0.28 * Math.sin(state.t * 5);
        ctx.fillStyle = `rgba(${col},${0.22 + pulse * 0.18})`;
        roundRect(ctx, px(t.x) + 3, py(t.y) + 3, TILE - 6, TILE - 6, 8); ctx.fill();
        ctx.strokeStyle = `rgba(${col},0.95)`; ctx.lineWidth = 2.4;
        roundRect(ctx, px(t.x) + 3, py(t.y) + 3, TILE - 6, TILE - 6, 8); ctx.stroke();
        // Corner ticks.
        ctx.lineWidth = 3.4;
        for (const [cx, cy, dx, dy] of [[0, 0, 1, 1], [1, 0, -1, 1], [0, 1, 1, -1], [1, 1, -1, -1]]) {
          const X = px(t.x) + 5 + cx * (TILE - 10), Y = py(t.y) + 5 + cy * (TILE - 10);
          ctx.beginPath(); ctx.moveTo(X + dx * 11, Y); ctx.lineTo(X, Y); ctx.lineTo(X, Y + dy * 11); ctx.stroke();
        }
      }
    }
  }
  // Cursor.
  if (state.phase === 'player' && state.cursor) {
    ctx.strokeStyle = 'rgba(255,236,180,0.9)'; ctx.lineWidth = 2;
    roundRect(ctx, px(state.cursor.x) + 1.5, py(state.cursor.y) + 1.5, TILE - 3, TILE - 3, 9); ctx.stroke();
  }
}

function drawIntents(ctx, state) {
  if (state.phase !== 'player') return;
  for (const foe of living(state).filter(u => u.side === 'e' && u.intent?.targetId)) {
    const target = byId(state, foe.intent.targetId);
    if (!target || target.hp <= 0) continue;
    const danger = foe.intent.kind === 'attack';
    ctx.strokeStyle = danger ? 'rgba(255,90,80,0.55)' : 'rgba(255,170,110,0.30)';
    ctx.lineWidth = danger ? 2.2 : 1.6;
    ctx.setLineDash([5, 6]); ctx.lineDashOffset = -state.t * 22;
    ctx.beginPath();
    ctx.moveTo(foe.px, foe.py - 26);
    ctx.quadraticCurveTo((foe.px + target.px) / 2, Math.min(foe.py, target.py) - 74, target.px, target.py - 30);
    ctx.stroke(); ctx.setLineDash([]);
    if (danger) {
      ctx.fillStyle = '#ff6a5e';
      ctx.beginPath();
      ctx.moveTo(target.px, target.py - 44 + Math.sin(state.t * 4) * 2);
      ctx.lineTo(target.px - 6, target.py - 56 + Math.sin(state.t * 4) * 2);
      ctx.lineTo(target.px + 6, target.py - 56 + Math.sin(state.t * 4) * 2);
      ctx.closePath(); ctx.fill();
    }
  }
}

const KIND_GLYPH = { blade: '⚔', archer: '➶', warden: '✚', lancer: '♞', husk: '☠', spitter: '✸', brute: '♜', acolyte: '♝', boss: '♛' };

export function drawUnit(ctx, state, u, opts = {}) {
  const x = opts.x ?? u.px, y = opts.y ?? u.py;
  const s = opts.scale ?? 1;
  const bob = u.hp > 0 && !opts.still ? Math.sin(state.t * 2.4 + u.id * 1.7) * 1.4 : 0;
  const alpha = u.deadFade !== undefined ? Math.max(0, 1 - u.deadFade) : 1;
  ctx.save();
  ctx.globalAlpha = alpha * (u.done && u.side === 'p' && state.phase === 'player' ? 0.62 : 1);
  ctx.translate(x, y + bob);
  ctx.scale((u.face || 1) * s, s);
  // Shadow + team ring.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 24, 19, 6, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = u.side === 'p' ? 'rgba(255,205,110,0.95)' : 'rgba(255,95,85,0.9)';
  ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.ellipse(0, 24, 20, 6.6, 0, 0, 7); ctx.stroke();
  const flash = u.flash > 0;
  const cloak = flash ? '#ffffff' : u.cloak, trim = flash ? '#ffe9a8' : u.color;
  // Cloak body.
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(-13, 24); ctx.quadraticCurveTo(-15, -2, -8, -14);
  ctx.lineTo(8, -14); ctx.quadraticCurveTo(15, -2, 13, 24);
  ctx.quadraticCurveTo(0, 28, -13, 24); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.moveTo(2, -14); ctx.lineTo(8, -14); ctx.quadraticCurveTo(15, -2, 13, 24); ctx.quadraticCurveTo(6, 26, 2, 24); ctx.closePath(); ctx.fill();
  // Belt + trim.
  ctx.fillStyle = trim; ctx.fillRect(-10, 6, 20, 3.4);
  ctx.beginPath(); ctx.moveTo(-8, -14); ctx.lineTo(0, -4); ctx.lineTo(8, -14); ctx.lineTo(5, -15); ctx.lineTo(0, -8); ctx.lineTo(-5, -15); ctx.closePath(); ctx.fill();
  // Head.
  ctx.fillStyle = u.side === 'p' ? '#eec39a' : '#cfc4ae';
  ctx.beginPath(); ctx.arc(0, -21, 8.6, 0, 7); ctx.fill();
  if (u.side === 'p') {
    // Hood / helm per role.
    ctx.fillStyle = cloak;
    ctx.beginPath(); ctx.arc(0, -23, 9.6, Math.PI * 0.95, Math.PI * 2.05); ctx.quadraticCurveTo(0, -32, -9.6, -23); ctx.closePath(); ctx.fill();
    ctx.fillStyle = trim; ctx.fillRect(-9.6, -24.5, 19.2, 2.6);
    ctx.fillStyle = '#2b2118';
    ctx.beginPath(); ctx.arc(3.2, -20.5, 1.25, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(90,55,35,0.8)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(2.6, -16.6, 2.6, 0.15 * Math.PI, 0.75 * Math.PI); ctx.stroke();
  } else {
    // Pale mask, ember eyes, horned cowl for the boss.
    ctx.fillStyle = '#e8e0cc';
    ctx.beginPath(); ctx.ellipse(1.5, -21, 7.4, 8.8, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#1c1420';
    ctx.beginPath(); ctx.ellipse(4.4, -22.5, 1.7, 2.5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#ff8a4a';
    ctx.beginPath(); ctx.arc(4.4, -22.5, 0.95, 0, 7); ctx.fill();
    ctx.strokeStyle = '#1c1420'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(2, -15.6); ctx.lineTo(6.4, -15.2); ctx.stroke();
    ctx.fillStyle = cloak;
    ctx.beginPath(); ctx.arc(-1, -25, 9.8, Math.PI * 0.9, Math.PI * 1.75); ctx.quadraticCurveTo(-11, -12, -8, -8); ctx.lineTo(-4, -16); ctx.closePath(); ctx.fill();
    if (u.boss) {
      ctx.strokeStyle = '#d8c9a0'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-6, -29); ctx.quadraticCurveTo(-15, -34, -16, -43); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(6, -29); ctx.quadraticCurveTo(15, -34, 16, -43); ctx.stroke();
    }
  }
  // Weapon by kind, held to the facing side.
  ctx.lineCap = 'round';
  const lunge = u.lunge > 0 ? Math.sin(Math.min(1, u.lunge) * Math.PI) * 9 : 0;
  ctx.translate(lunge, 0);
  if (u.kind === 'blade' || u.kind === 'husk') {
    ctx.strokeStyle = '#c9d4e4'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(11, 2); ctx.lineTo(24, -13); ctx.stroke();
    ctx.strokeStyle = '#e8eef8'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(24, -13); ctx.stroke();
    ctx.strokeStyle = '#8a6a34'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(8, 5); ctx.lineTo(12, 1); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(7, -1); ctx.lineTo(13, 5); ctx.stroke();
  } else if (u.kind === 'archer' || u.kind === 'spitter') {
    ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(13, -6, 15, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = 'rgba(240,240,230,0.85)'; ctx.lineWidth = 1.2;
    const bx = 13 + Math.cos(1.25) * 15, by = Math.sin(1.25) * 15;
    ctx.beginPath(); ctx.moveTo(bx, -6 - by); ctx.lineTo(bx - 4, -6); ctx.lineTo(bx, -6 + by); ctx.stroke();
    ctx.strokeStyle = '#d8c9a0'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(bx - 9, -6); ctx.lineTo(bx + 8, -6); ctx.stroke();
    ctx.fillStyle = '#e8eef8';
    ctx.beginPath(); ctx.moveTo(bx + 13, -6); ctx.lineTo(bx + 7, -8.6); ctx.lineTo(bx + 7, -3.4); ctx.closePath(); ctx.fill();
  } else if (u.kind === 'warden' || u.kind === 'acolyte') {
    ctx.strokeStyle = '#6a4a2a'; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(13, 20); ctx.lineTo(16, -26); ctx.stroke();
    const glow = ctx.createRadialGradient(16, -30, 1, 16, -30, 15);
    glow.addColorStop(0, 'rgba(255,220,150,0.95)'); glow.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(16, -30, 15, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd98a'; ctx.beginPath(); ctx.arc(16, -30, 4.6, 0, 7); ctx.fill();
    ctx.strokeStyle = '#3a2c1c'; ctx.lineWidth = 1.6;
    ctx.strokeRect(11.5, -35.5, 9, 11);
  } else if (u.kind === 'lancer' || u.kind === 'boss') {
    ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(6, 14); ctx.lineTo(27, -22); ctx.stroke();
    ctx.fillStyle = '#dfe8f4';
    ctx.beginPath(); ctx.moveTo(33, -29); ctx.lineTo(24, -27); ctx.lineTo(27, -19); ctx.closePath(); ctx.fill();
    ctx.fillStyle = trim;
    ctx.beginPath(); ctx.moveTo(24, -20); ctx.lineTo(14, -14); ctx.lineTo(22, -13); ctx.closePath(); ctx.fill(); // pennant
  } else if (u.kind === 'brute') {
    ctx.strokeStyle = '#5d4226'; ctx.lineWidth = 4.4;
    ctx.beginPath(); ctx.moveTo(10, 8); ctx.lineTo(20, -12); ctx.stroke();
    ctx.fillStyle = '#9aa4b4';
    roundRect(ctx, 13, -24, 15, 13, 3); ctx.fill();
    ctx.fillStyle = '#c3ccd9'; ctx.fillRect(15, -22, 11, 3);
  }
  ctx.restore();
  if (opts.noBars) return;
  drawBars(ctx, state, u, x, y);
}

export function drawBars(ctx, state, u, x = u.px, y = u.py) {
  // HP bar + name for heroes, glyph chip for foes.
  const bw = 46, bx = x - bw / 2, by = y + 32;
  ctx.fillStyle = 'rgba(8,10,18,0.72)';
  roundRect(ctx, bx - 1.5, by - 1.5, bw + 3, 8, 3.5); ctx.fill();
  const frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#7fd67f' : frac > 0.28 ? '#e8b34b' : '#e85a4b';
  if (frac > 0) { roundRect(ctx, bx, by, bw * frac, 5, 2.5); ctx.fill(); }
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(bx, by, bw * frac, 1.8);
  ctx.font = 'bold 10.5px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  const label = `${u.name} ${Math.max(0, u.hp)}`;
  ctx.fillText(label, x + 1, by + 17);
  ctx.fillStyle = u.side === 'p' ? '#ffe9bd' : '#f3c9c0';
  ctx.fillText(label, x, by + 16);
  // Role glyph chip.
  ctx.fillStyle = u.side === 'p' ? 'rgba(90,64,24,0.92)' : 'rgba(70,26,26,0.92)';
  ctx.beginPath(); ctx.arc(x - 24, y - 30, 9.5, 0, 7); ctx.fill();
  ctx.strokeStyle = u.color; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = '#fff2d8'; ctx.font = '11px Georgia, serif';
  ctx.fillText(KIND_GLYPH[u.kind] || '·', x - 24, y - 26);
  if (u.side === 'p' && u.ability && u.cd <= 0 && !u.done && state.phase === 'player') {
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath(); ctx.arc(x + 24, y - 30, 4.4 + Math.sin(state.t * 4 + u.id) * 0.8, 0, 7); ctx.fill();
  }
  if (state.selId === u.id && state.phase === 'player') {
    ctx.strokeStyle = 'rgba(255,224,150,0.95)'; ctx.lineWidth = 2.6;
    ctx.setLineDash([7, 5]); ctx.lineDashOffset = -state.t * 26;
    ctx.beginPath(); ctx.ellipse(x, y + 24, 27, 9.5, 0, 0, 7); ctx.stroke(); ctx.setLineDash([]);
  }
}

export function drawBoard(ctx, state) {
  ctx.save();
  if (state.shake > 0) ctx.translate((Math.random() - 0.5) * state.shake * 10, (Math.random() - 0.5) * state.shake * 8);
  // Board frame.
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  roundRect(ctx, BX - 8, BY - 8, COLS * TILE + 16, ROWS * TILE + 16, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(232,179,75,0.4)'; ctx.lineWidth = 2;
  roundRect(ctx, BX - 8, BY - 8, COLS * TILE + 16, ROWS * TILE + 16, 14); ctx.stroke();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTile(ctx, state, x, y);
  // Grid lines.
  ctx.strokeStyle = 'rgba(10,16,26,0.35)'; ctx.lineWidth = 1;
  for (let x = 0; x <= COLS; x++) { ctx.beginPath(); ctx.moveTo(px(x), BY); ctx.lineTo(px(x), BY + ROWS * TILE); ctx.stroke(); }
  for (let y = 0; y <= ROWS; y++) { ctx.beginPath(); ctx.moveTo(BX, py(y)); ctx.lineTo(BX + COLS * TILE, py(y)); ctx.stroke(); }
  drawHighlights(ctx, state);
  drawIntents(ctx, state);
  // Units back-to-front.
  const units = [...state.units].filter(u => u.hp > 0 || u.deadFade !== undefined).sort((a, b) => a.py - b.py);
  for (const u of units) drawUnit(ctx, state, u, { noBars: true });
  for (const u of units) if (u.hp > 0) drawBars(ctx, state, u);
  // Projectiles.
  for (const p of state.projectiles) {
    const ang = Math.atan2(p.y2 - p.y1, p.x2 - p.x1);
    const x = p.x1 + (p.x2 - p.x1) * p.t, y = p.y1 + (p.y2 - p.y1) * p.t - Math.sin(p.t * Math.PI) * 26;
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    if (p.kind === 'ember') {
      const g = ctx.createRadialGradient(0, 0, 1, 0, 0, 13);
      g.addColorStop(0, '#ffe9b0'); g.addColorStop(0.5, '#ff9a4a'); g.addColorStop(1, 'rgba(255,90,40,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 13, 0, 7); ctx.fill();
    } else {
      ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(9, 0); ctx.stroke();
      ctx.fillStyle = '#f4f7fc';
      ctx.beginPath(); ctx.moveTo(15, 0); ctx.lineTo(8, -3.4); ctx.lineTo(8, 3.4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#c95a4b';
      ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(-19, -4); ctx.lineTo(-17, 0); ctx.lineTo(-19, 4); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  // Particles.
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Floating combat text.
  ctx.textAlign = 'center';
  for (const f of state.floats) {
    const a = Math.max(0, 1 - f.age / f.life);
    ctx.globalAlpha = a;
    ctx.font = `bold ${f.size}px Georgia, serif`;
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillText(f.text, f.x + 2, f.y - f.age * 42 + 2);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y - f.age * 42);
  }
  ctx.globalAlpha = 1;
  // Fireflies drifting over the field.
  for (let i = 0; i < 16; i++) {
    const fx = BX + ((tileHash(i, 7, 3) * COLS * TILE + state.t * (6 + i)) % (COLS * TILE));
    const fy = BY + tileHash(i, 8, 3) * ROWS * TILE + Math.sin(state.t * 1.3 + i * 2.1) * 9;
    ctx.globalAlpha = 0.25 + 0.5 * Math.abs(Math.sin(state.t * 1.7 + i * 1.9));
    ctx.fillStyle = '#ffe2a0';
    ctx.beginPath(); ctx.arc(fx, fy, 1.9, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  void MAPS; void key;
}
