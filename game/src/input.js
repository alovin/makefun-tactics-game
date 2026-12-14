// Lanternfall Tactics — mouse + keyboard input, mapped into canvas coordinates.
import { W, H, TILE, BX, BY, COLS, ROWS } from './config.js';

export function makeInput(canvas, handlers) {
  const toCanvas = e => {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (W / r.width), y: (e.clientY - r.top) * (H / r.height) };
  };
  canvas.addEventListener('pointermove', e => handlers.hover(toCanvas(e)));
  canvas.addEventListener('pointerdown', e => { e.preventDefault(); handlers.click(toCanvas(e)); });
  canvas.addEventListener('contextmenu', e => { e.preventDefault(); handlers.cancel(); });
  window.addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'tab'].includes(k)) e.preventDefault();
    if (k === 'arrowup' || k === 'w') handlers.cursorMove(0, -1);
    else if (k === 'arrowdown' || k === 's') handlers.cursorMove(0, 1);
    else if (k === 'arrowleft' || k === 'a') handlers.cursorMove(-1, 0);
    else if (k === 'arrowright' || k === 'd') handlers.cursorMove(1, 0);
    else if (k === 'enter') handlers.confirm();
    else if (k === ' ') handlers.wait();
    else if (k === 'tab') handlers.nextHero();
    else if (k === 'escape') handlers.cancel();
    else if (k === 'e') handlers.endTurn();
    else if (k === 'u') handlers.undo();
    else if (k === 'q') handlers.ability();
    else if (k === 'h') handlers.help();
    else if (k === 'r') handlers.restart();
    else if (['1', '2', '3', '4'].includes(k)) handlers.selectHero(Number(k) - 1);
  });
  return {
    tileAt(p) {
      const x = Math.floor((p.x - BX) / TILE), y = Math.floor((p.y - BY) / TILE);
      return x >= 0 && y >= 0 && x < COLS && y < ROWS ? { x, y } : null;
    },
  };
}
