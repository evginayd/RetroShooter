# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Browser-based 2D top-down retro arcade shooter. Pure vanilla JS + HTML5 Canvas — no dependencies, no build step, no bundler.

## Running the Game

Open `index.html` directly in a browser (works via `file://` protocol). On Windows: `start index.html`.

## Architecture

Single-file game engine (`game.js`, ~950 lines) with all logic in ES6 classes:

- **Game** — Main class. Owns the game loop (`requestAnimationFrame` with delta time), state machine (`MENU → PLAYING → LEVEL_TRANSITION → GAME_OVER`), and all entity arrays.
- **InputManager** — Tracks keyboard (Set of active keys) and mouse (position + click state). Attached to canvas events.
- **Player** — Arrow/WASD movement, rotates toward mouse cursor, fires bullets from gun tip with cooldown.
- **Bullet** — Projectile that flies in a straight line from gun tip toward click position. Removed when off-screen.
- **Enemy** — Polymorphic via `ENEMY_TYPES` config object. All types chase the player; behavior varies by type (dasher has burst movement, splitter spawns mini-grunts on death).
- **EnemySpawner** — Reads from `LEVEL_CONFIGS` (levels 1-5 predefined), then procedurally scales. Spawns enemies from screen edges with warning indicators.
- **Particle** — Visual-only burst effects (muzzle flash, hit sparks, death explosions). Fade and shrink over lifetime.
- **HUD** — Draws score, level, and health bar as canvas overlays.

All rendering uses Canvas 2D primitives (no sprite sheets or image assets). Collision is circle-circle distance checks throughout.

## Key Constants and Config

- `COLORS` object at top of `game.js` — full color palette (NES/PICO-8 inspired)
- `ENEMY_TYPES` — defines HP, speed, radius, color, points, damage, and polygon sides for each enemy type
- `LEVEL_CONFIGS` — array of level definitions with wave compositions and spawn delays
- Font: "Press Start 2P" (Google Fonts) with Courier New fallback

## Git Workflow

**Always commit and push after making changes.** After completing any feature, fix, or meaningful edit, immediately:
1. Stage the changed files by name (avoid `git add .`)
2. Commit with a clean, concise message describing what changed and why
3. Push to `origin main` so work is never lost

This ensures we can always revert to a known-good state. Do not batch up multiple unrelated changes into one commit — keep commits focused and atomic. Always include the Co-Authored-By trailer for Claude in commit messages.

## Conventions

- No external dependencies — everything is vanilla JS drawn on a single `<canvas>` element
- All game entities have `update(dt, ...)` and `draw(ctx)` methods
- Entity lifecycle: set `.alive = false`, then remove from array in the Game update loop
