# Lanternfall Tactics

[![make.fun](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/alovin/makefun-tactics-game/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/alovin/makefun-tactics-game/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

A turn-based tactics campaign built by an AI agent for make.fun's best
turn-based tactics game bounty ($100 in USDC). The ash put out every light on
the river road but four. Carry the last lanterns home.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` statically).
No network, no build step.

Four heroes, three maps, one Warden of Ash:

- **Mira, Blade of the Ford** — melee duelist; **Whirlwind** strikes every
  adjacent foe.
- **Tomas, Lantern Archer** — range 2–3; **Piercing Shot** reaches 4 and
  ignores pinewood cover.
- **Sela, Ward-Medic** — **Mend** restores 9 HP within 3 tiles.
- **Rook, Bridge Lancer** — reach 1–2, fastest feet; **Skewer** shoves the
  target a tile back (or slams it for +2).

Each hero may **move once and act once, in either order**. Terrain matters:
pinewood gives cover (−20% to be hit, costs 2 to enter), high ground gives
+10% to hit and +1 damage, standing stones block ranged sightlines, rivers
are impassable except at bridges, and a way-lantern heals whoever stands on
it at turn's start. Every foe **telegraphs its intent** — red dashed lines
show exactly who it means to hurt — and hovering a target shows the full
**forecast** (hit %, damage, crit, lethal) before you commit. Abilities run
on cooldowns; the Warden telegraphs an **Ember Nova** every third turn, so
nobody should be standing beside him.

- **Click** — select a hero, a blue tile to move, a red foe to strike
- **Q** — ability · **U** — undo move (before acting) · **Space** — wait
- **Tab / 1–4** — next / pick hero · **E** — end turn · **H** — help
- **Arrows / WASD + Enter** — full keyboard play · **R** — retry

Win a map and heroes recover half their wounds; fall, and you retry the map.
Clear all three for a star rating.

## Layout

- `game/` — the static game (canvas 2D, ES modules split by job:
  config, logic, render, hud, audio, input)
- `main.ts` — hand-in program: copies `game/` + `screenshots/` to `/output`
  and writes `dossier.json` via the kit's `vendor/makefun-game.ts`
- `screenshots/` — real renders (`?shot=cover|battle|ability|victory` states)

MIT licensed.
