// Lanternfall Tactics — HUD: top bar, command panel, forecast card, overlays.
import { W, H, BUTTONS, MAPS, inRect } from './config.js';
import { living, byId, terrainAt, forecast } from './logic.js';
import { roundRect, drawUnit, drawLanternPost } from './render.js';

const SERIF = 'Georgia, "Times New Roman", serif';
function text(ctx, s, x, y, size, color, align = 'left', bold = false, italic = false) {
  ctx.font = `${italic ? 'italic ' : ''}${bold ? 'bold ' : ''}${size}px ${SERIF}`;
  ctx.fillStyle = color; ctx.textAlign = align;
  ctx.fillText(s, x, y);
}
function wrap(ctx, s, x, y, maxW, size, color, lh = size + 5, italic = false) {
  ctx.font = `${italic ? 'italic ' : ''}${size}px ${SERIF}`;
  const words = s.split(' '); let line = '', yy = y;
  for (const w of words) {
    if (ctx.measureText(line + w).width > maxW && line) {
      text(ctx, line.trim(), x, yy, size, color, 'left', false, italic); yy += lh; line = '';
    }
    line += w + ' ';
  }
  if (line.trim()) { text(ctx, line.trim(), x, yy, size, color, 'left', false, italic); yy += lh; }
  return yy;
}
function panel(ctx, x, y, w, h, fill = 'rgba(16,22,40,0.88)') {
  ctx.fillStyle = fill; roundRect(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(232,179,75,0.35)'; ctx.lineWidth = 1.6;
  roundRect(ctx, x, y, w, h, 12); ctx.stroke();
}

export function drawHud(ctx, state) {
  const map = MAPS[state.mapIdx];
  // Top bar.
  panel(ctx, 16, 10, W - 32, 52, 'rgba(13,18,34,0.92)');
  drawLanternPost(ctx, state, 48, 48, 0.62);
  text(ctx, 'LANTERNFALL TACTICS', 74, 34, 21, '#f2d492', 'left', true);
  text(ctx, map.name, 74, 53, 13.5, '#aebad4', 'left', false, true);
  const foes = living(state).filter(u => u.side === 'e').length;
  const heroes = living(state).filter(u => u.side === 'p').length;
  const phaseLabel = state.phase === 'player' ? 'Your move' : state.phase === 'enemy' ? 'Enemy phase…' : '';
  text(ctx, `Turn ${state.turn}`, 700, 34, 18, '#eef2fb', 'center', true);
  text(ctx, phaseLabel, 700, 53, 13, state.phase === 'player' ? '#9fe8a8' : '#ff9a8a', 'center');
  text(ctx, `⚔ ${heroes} heroes   ☠ ${foes} foes`, 930, 34, 16, '#e8ecf6', 'center', true);
  text(ctx, 'H — help', 930, 53, 12.5, '#8b98b4', 'center');
  text(ctx, `Map ${state.mapIdx + 1} / 3`, 1150, 34, 16, '#f2d492', 'center', true);
  text(ctx, `${state.stats.kills} felled · ${state.stats.turns} turns total`, 1150, 53, 12.5, '#8b98b4', 'center');

  drawSidePanel(ctx, state);
  // Bottom strip under the board.
  panel(ctx, 16, 644, 888, 140, 'rgba(13,18,34,0.9)');
  let msg = state.message || '';
  ctx.font = `bold 17px ${SERIF}`;
  while (ctx.measureText(msg).width > 508 && msg.length > 4) msg = msg.slice(0, -2).trimEnd() + '…';
  text(ctx, msg, 36, 676, 17, '#ffe9bd', 'left', true);
  wrap(ctx, map.objective, 36, 700, 850, 14.5, '#c3cde2', 20, true);
  text(ctx, 'Click a hero, then a blue tile to move · click a red foe to strike · Q ability · U undo · Tab next hero · E end turn · arrows + Enter also work', 36, 752, 13, '#8492ad');
  // Hero readiness chips.
  living(state).filter(u => u.side === 'p').forEach((u, i) => {
    const x = 560 + i * 84, y = 658;
    ctx.fillStyle = u.done ? 'rgba(50,58,80,0.9)' : 'rgba(96,70,28,0.95)';
    roundRect(ctx, x, y, 76, 26, 8); ctx.fill();
    ctx.strokeStyle = state.selId === u.id ? '#ffe2a0' : 'rgba(232,179,75,0.4)'; ctx.lineWidth = state.selId === u.id ? 2.4 : 1.2;
    roundRect(ctx, x, y, 76, 26, 8); ctx.stroke();
    text(ctx, `${i + 1} ${u.name}${u.done ? ' ✓' : ''}`, x + 38, y + 18, 13, u.done ? '#93a0ba' : '#ffe9bd', 'center', true);
  });

  if (state.banner && state.bannerAge < 1.6) {
    const a = Math.min(1, state.bannerAge * 4) * Math.min(1, (1.6 - state.bannerAge) * 2.4);
    ctx.globalAlpha = Math.max(0, a);
    ctx.fillStyle = 'rgba(8,11,22,0.72)'; ctx.fillRect(0, 330, 920, 84);
    ctx.fillStyle = state.bannerColor || '#f2d492'; ctx.fillRect(0, 330, 920, 2.4); ctx.fillRect(0, 411.6, 920, 2.4);
    text(ctx, state.banner, 460, 384, 40, state.bannerColor || '#f2d492', 'center', true);
    ctx.globalAlpha = 1;
  }
  if (state.help) drawHelp(ctx);
  if (state.phase === 'title') drawTitle(ctx, state);
  if (state.phase === 'won' || state.phase === 'campaign') drawVictory(ctx, state);
  if (state.phase === 'lost') drawDefeat(ctx, state);
}

function drawSidePanel(ctx, state) {
  panel(ctx, 920, 74, 344, 710, 'rgba(14,20,38,0.92)');
  const sel = state.selId ? byId(state, state.selId) : null;
  const hoverUnit = state.cursor ? living(state).find(u => u.x === state.cursor.x && u.y === state.cursor.y) : null;
  const focus = hoverUnit && hoverUnit.side === 'e' ? hoverUnit : sel;

  text(ctx, 'COMMAND', 940, 102, 13, '#c9a24f', 'left', true);
  if (focus) {
    // Portrait.
    ctx.fillStyle = 'rgba(30,40,66,0.9)'; roundRect(ctx, 940, 114, 86, 96, 10); ctx.fill();
    ctx.strokeStyle = focus.color; ctx.lineWidth = 1.8; roundRect(ctx, 940, 114, 86, 96, 10); ctx.stroke();
    drawUnit(ctx, state, focus, { x: 983, y: 168, scale: 1.12, still: true, noBars: true });
    text(ctx, focus.name, 1040, 138, 22, '#f4ecd8', 'left', true);
    text(ctx, focus.title || (focus.side === 'e' ? 'Servant of the Ash' : ''), 1040, 158, 13, '#aebad4', 'left', false, true);
    const frac = Math.max(0, focus.hp / focus.maxHp);
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; roundRect(ctx, 1040, 168, 200, 13, 5); ctx.fill();
    ctx.fillStyle = frac > 0.5 ? '#7fd67f' : frac > 0.28 ? '#e8b34b' : '#e85a4b';
    if (frac > 0) { roundRect(ctx, 1040, 168, 200 * frac, 13, 5); ctx.fill(); }
    text(ctx, `HP ${Math.max(0, focus.hp)} / ${focus.maxHp}`, 1141, 180, 12.5, 'rgba(0,0,0,0.75)', 'center', true);
    text(ctx, `HP ${Math.max(0, focus.hp)} / ${focus.maxHp}`, 1140, 179, 12.5, '#ffffff', 'center', true);
    text(ctx, `Move ${focus.move} · Dmg ${focus.dmg} · Hit ${focus.hit}% · Range ${focus.rMin}–${focus.rMax}`, 1040, 202, 13.5, '#dbe3f2');
    if (focus.ability) {
      const ready = focus.cd <= 0;
      text(ctx, `✦ ${focus.ability.name}${ready ? ' — ready' : ` — ${focus.cd} turn${focus.cd > 1 ? 's' : ''}`}`, 940, 232, 15, ready ? '#ffd98a' : '#8b98b4', 'left', true);
      wrap(ctx, focus.ability.desc, 940, 252, 304, 13, '#b9c4da', 17.5);
    } else if (focus.intent) {
      text(ctx, `Intent: ${focus.intent.text}`, 940, 232, 14.5, '#ffab9d', 'left', true);
    }
  } else {
    wrap(ctx, 'Select a hero to give orders. The red dashed lines show who each foe means to hurt — plan around them.', 940, 128, 304, 14, '#b9c4da', 19);
  }

  // Forecast card when a target is hovered in targeting mode.
  let y = 292;
  const fc = state.forecastInfo;
  if (fc && sel) {
    ctx.fillStyle = 'rgba(64,30,28,0.92)'; roundRect(ctx, 940, y, 304, 104, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(255,120,100,0.7)'; ctx.lineWidth = 1.8; roundRect(ctx, 940, y, 304, 104, 10); ctx.stroke();
    text(ctx, `${sel.name}  →  ${fc.target.name}`, 956, y + 28, 17, '#ffe3d8', 'left', true);
    text(ctx, `${fc.hit}%`, 1228, y + 40, 34, fc.hit >= 75 ? '#9fe8a8' : fc.hit >= 55 ? '#ffd98a' : '#ff9a8a', 'right', true);
    text(ctx, fc.dmg < 0 ? `restores ${-fc.dmg} HP` : `to hit · ${fc.dmg} damage · ${fc.crit}% crit${fc.lethal ? ' · LETHAL' : ''}`, 956, y + 54, 14.5, '#f0d9d2');
    text(ctx, fc.notes.length ? fc.notes.join(' · ') : 'clean shot, no modifiers', 956, y + 76, 12.5, '#c8a89e', 'left', false, true);
    text(ctx, 'Click again to confirm · Esc to cancel', 956, y + 94, 12, '#a88880');
    y += 116;
  } else if (state.cursor) {
    const t = terrainAt(state, state.cursor.x, state.cursor.y);
    ctx.fillStyle = 'rgba(26,36,60,0.9)'; roundRect(ctx, 940, y, 304, 66, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(140,165,210,0.4)'; ctx.lineWidth = 1.4; roundRect(ctx, 940, y, 304, 66, 10); ctx.stroke();
    text(ctx, t.name, 956, y + 26, 16, '#e6edfa', 'left', true);
    wrap(ctx, t.desc, 956, y + 46, 276, 12.5, '#aebad4', 16);
    y += 78;
  }

  // Enemy intents.
  text(ctx, 'ENEMY INTENT', 940, y + 16, 13, '#c9a24f', 'left', true);
  y += 26;
  for (const foe of living(state).filter(u => u.side === 'e')) {
    if (y > 548) break;
    const danger = foe.intent?.kind === 'attack' || foe.intent?.kind === 'nova';
    ctx.fillStyle = danger ? '#ff8a7a' : '#c8a878';
    ctx.beginPath(); ctx.arc(948, y + 4, 3.6, 0, 7); ctx.fill();
    text(ctx, `${foe.name} (${foe.hp} HP)`, 960, y + 9, 13.5, '#e8ecf6', 'left', true);
    text(ctx, foe.intent?.text || '…', 1244, y + 9, 12.5, danger ? '#ffb3a6' : '#aebad4', 'right');
    y += 19;
  }
  // Log.
  y = Math.max(y + 6, 528);
  text(ctx, 'CHRONICLE', 940, y, 13, '#c9a24f', 'left', true);
  y += 8;
  for (const line of state.log.slice(-3)) {
    y = wrap(ctx, line, 940, y + 15, 304, 12.5, '#93a3bf', 16);
  }

  // Buttons.
  for (const [name, r] of Object.entries(BUTTONS)) {
    const enabled = state.phase === 'player' && !state.busy && (
      name === 'endTurn' || (sel && sel.side === 'p' && !sel.done && (
        name === 'wait' || (name === 'undo' && state.undoSnap) ||
        (name === 'ability' && sel.ability && sel.cd <= 0 && !sel.acted))));
    const hover = state.mouse && inRect(r, state.mouse.x, state.mouse.y);
    ctx.fillStyle = enabled ? (hover ? 'rgba(150,106,40,0.98)' : 'rgba(104,74,30,0.95)') : 'rgba(42,50,72,0.85)';
    roundRect(ctx, r.x, r.y, r.w, r.h, 10); ctx.fill();
    ctx.strokeStyle = enabled ? '#e8b34b' : 'rgba(140,155,185,0.35)'; ctx.lineWidth = 1.8;
    roundRect(ctx, r.x, r.y, r.w, r.h, 10); ctx.stroke();
    const label = name === 'ability' && sel?.ability ? `✦ ${sel.ability.name}` : r.label;
    text(ctx, label, r.x + r.w / 2, r.y + 28, 15, enabled ? '#fff0d0' : '#7d8aa6', 'center', true);
  }
  void forecast;
}

function overlay(ctx, w, h) {
  ctx.fillStyle = 'rgba(6,9,18,0.62)'; ctx.fillRect(0, 0, W, H);
  const x = (W - w) / 2, y = (H - h) / 2;
  panel(ctx, x, y, w, h, 'rgba(15,21,40,0.97)');
  ctx.strokeStyle = 'rgba(242,212,146,0.8)'; ctx.lineWidth = 2.4;
  roundRect(ctx, x + 7, y + 7, w - 14, h - 14, 10); ctx.stroke();
  return { x, y };
}

function drawTitle(ctx, state) {
  const { x, y } = overlay(ctx, 760, 560);
  drawLanternPost(ctx, state, x + 380, y + 128, 1.5);
  text(ctx, 'LANTERNFALL', x + 380, y + 212, 58, '#f2d492', 'center', true);
  text(ctx, 'T A C T I C S', x + 380, y + 250, 26, '#c9a24f', 'center', true);
  wrap(ctx, 'The ash came down the river road and put out every light but four. Mira, Tomas, Sela and Rook carry the last lanterns home — across the bridge, through the sunken court, and up the ember stair to face the Warden of Ash.', x + 90, y + 292, 580, 16, '#d5ddef', 23);
  const lines = [
    'Each hero may move once and act once, in either order.',
    'Pinewood gives cover (−20% to be hit). High ground gives +10% and +1 damage.',
    'Red dashed lines telegraph every foe’s intent. Out-plan them.',
    'Abilities cool down over turns. Undo a move with U before acting.',
  ];
  lines.forEach((l, i) => text(ctx, '·  ' + l, x + 380, y + 388 + i * 25, 14.5, '#aebad4', 'center'));
  const pulse = 0.75 + 0.25 * Math.sin(state.t * 3.2);
  ctx.globalAlpha = pulse;
  text(ctx, 'Click or press Enter to light the lanterns', x + 380, y + 522, 19, '#ffe9bd', 'center', true);
  ctx.globalAlpha = 1;
}

function drawVictory(ctx, state) {
  const campaign = state.phase === 'campaign';
  const { x, y } = overlay(ctx, 680, 440);
  drawLanternPost(ctx, state, x + 340, y + 104, 1.3);
  text(ctx, campaign ? 'DAWN, AT LAST' : 'THE WAY IS OPEN', x + 340, y + 182, 42, '#f2d492', 'center', true);
  const heroesLeft = living(state).filter(u => u.side === 'p').length;
  wrap(ctx, campaign
    ? 'The Warden of Ash kneels, and his ember crown goes out like a snuffed candle. Down the river road, one by one, the village lanterns come back on.'
    : `${MAPS[state.mapIdx].name} is yours. The lanterns burn a little brighter; the road ahead, a little darker. Heroes recover half their wounds.`,
    x + 80, y + 222, 520, 15.5, '#d5ddef', 22);
  text(ctx, `${heroesLeft} of 4 heroes standing · ${state.stats.kills} foes felled · ${state.stats.turns} turns`, x + 340, y + 322, 16, '#ffe9bd', 'center', true);
  const stars = heroesLeft === 4 ? '★ ★ ★' : heroesLeft === 3 ? '★ ★ ☆' : '★ ☆ ☆';
  text(ctx, stars, x + 340, y + 362, 30, '#ffd98a', 'center');
  text(ctx, campaign ? 'Press R to walk the road again' : 'Click or press Enter to march on', x + 340, y + 404, 17, '#ffe9bd', 'center', true);
}

function drawDefeat(ctx, state) {
  const { x, y } = overlay(ctx, 640, 380);
  text(ctx, 'THE LANTERNS GO OUT', x + 320, y + 110, 38, '#ff9a8a', 'center', true);
  wrap(ctx, 'Ash settles over the road, soft as first snow. Somewhere behind you, a door closes. But a story told at a hearth can always be told again, and told better.', x + 80, y + 156, 480, 15.5, '#d5ddef', 22);
  text(ctx, `Fell on ${MAPS[state.mapIdx].name} · turn ${state.turn} · ${state.stats.kills} foes felled`, x + 320, y + 262, 15, '#aebad4', 'center');
  text(ctx, 'Press R (or click) to relight and retry this map', x + 320, y + 322, 17, '#ffe9bd', 'center', true);
}

function drawHelp(ctx) {
  const { x, y } = overlay(ctx, 720, 520);
  text(ctx, 'HOW TO COMMAND', x + 360, y + 58, 30, '#f2d492', 'center', true);
  const rows = [
    ['Select / move / strike', 'Click (or arrows + Enter). Blue tiles are reachable; red foes are in range.'],
    ['Forecast', 'Hover a red foe: hit chance, damage and crit are shown before you commit.'],
    ['Ability', 'Q or the ✦ button. Whirlwind, Piercing Shot, Mend and Skewer, each on a cooldown.'],
    ['Undo move', 'U — take back a move any time before that hero acts.'],
    ['Wait / next hero', 'Space ends a hero’s turn; Tab (or 1–4) selects the next ready hero.'],
    ['End turn', 'E or Enter with nothing selected. Foes then act on their telegraphed intent.'],
    ['Terrain', 'Pinewood: cover −20%, cost 2. High ground ▲: +10% hit, +1 dmg, cost 2.'],
    ['', 'Stones block sight. Rivers are impassable except at bridges. Lanterns heal 3 HP.'],
    ['The Warden', 'Every third turn he telegraphs EMBER NOVA — nobody should be standing beside him.'],
  ];
  rows.forEach(([a, b], i) => {
    text(ctx, a, x + 56, y + 104 + i * 42, 15, '#ffe9bd', 'left', true);
    wrap(ctx, b, x + 56, y + 124 + i * 42, 608, 13.5, '#b9c4da', 17);
  });
  text(ctx, 'Press H or Esc to return', x + 360, y + 492, 15, '#8b98b4', 'center');
}
