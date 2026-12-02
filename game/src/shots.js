// The screenshot scenes behind ?shot=start|play|wave|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot
// (look ahead each way the ship could move, keep clear of meteors, chase the lowest shard
// when that is safe, and fire at anything dangerous overhead), so the frame is what a
// short game really looks like and the same seed always gives the same frame.

import { FIELD, PLAYER, STEP } from './config.js';
import { EVENT_OVER, KIND_METEOR, KIND_SHARD, KIND_SPLITTER, KIND_WRAITH } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 26;
const WAVE_SECONDS = 52;
const END_LIMIT_SECONDS = 600;
/**
 * How far ahead, in seconds, the autopilot checks each way it could move: the play and
 * wave scenes' pilot looks well ahead and keeps all its lives; the end scene's looks only
 * a moment ahead and never fires, so it is caught out once the sky speeds up, as a
 * hurried player is.
 */
const HORIZON_PLAY = 0.8;
const HORIZON_END = 0.22;
const SAMPLE = 1 / 30;
const DIRECTIONS = [0, -1, 1];
/** Extra room, each side, it keeps between the ship and a dangerous thing. */
const MARGIN = 12;

function isDangerous(kind) {
  return kind === KIND_METEOR || kind === KIND_WRAITH || kind === KIND_SPLITTER;
}

/** Seconds until moving in `direction` (-1, 0, 1) runs the ship into something dangerous; Infinity when it never does. */
function timeToHit(state, direction, horizon) {
  const player = state.player;
  for (let t = SAMPLE; t <= horizon; t += SAMPLE) {
    const x = Math.min(FIELD.width - player.width, Math.max(0, player.x + direction * PLAYER.speed * t));
    for (let index = 0; index < state.items.length; index += 1) {
      const item = state.items[index];
      if (!item.active || !isDangerous(item.kind)) continue;
      const y = item.y + item.speed * t;
      if (y + item.height > player.y && y < player.y + player.height && item.x < x + player.width + MARGIN && item.x + item.width > x - MARGIN) return t;
    }
  }
  return Infinity;
}

/** Of the safe ways to move, the one toward the lowest shard (or the centre); else the one that is hit last. */
function autopilot(state, horizon) {
  const player = state.player;
  let shard = null;
  for (let index = 0; index < state.items.length; index += 1) {
    const item = state.items[index];
    if (item.active && item.kind === KIND_SHARD && (shard === null || item.y > shard.y)) shard = item;
  }
  const target = shard === null ? FIELD.width / 2 : shard.x + shard.width / 2;
  const centre = player.x + player.width / 2;
  const wanted = target > centre + 8 ? 1 : target < centre - 8 ? -1 : 0;
  let best = wanted;
  let bestTime = timeToHit(state, wanted, horizon);
  for (let index = 0; index < DIRECTIONS.length && bestTime !== Infinity; index += 1) {
    const time = timeToHit(state, DIRECTIONS[index], horizon);
    if (time > bestTime) {
      bestTime = time;
      best = DIRECTIONS[index];
    }
  }
  return best;
}

/** Fire when something dangerous is roughly overhead, so the play scenes show bolts in flight. */
function shouldFire(state) {
  const player = state.player;
  const cx = player.x + player.width / 2;
  for (let index = 0; index < state.items.length; index += 1) {
    const item = state.items[index];
    if (!item.active || !isDangerous(item.kind)) continue;
    const ix = item.x + item.width / 2;
    if (Math.abs(ix - cx) < 46 && item.y < player.y) return true;
  }
  return false;
}

/**
 * Set `world` to the named scene (start, play, wave or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'wave' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, 0, false, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const seconds = name === 'end' ? END_LIMIT_SECONDS : name === 'wave' ? WAVE_SECONDS : PLAY_SECONDS;
  const horizon = name === 'end' ? HORIZON_END : HORIZON_PLAY;
  const firing = name !== 'end';
  for (let index = 0; index < seconds / STEP; index += 1) {
    const state = world.state;
    const events = world.step(
      STEP,
      autopilot(state, horizon),
      firing && shouldFire(state),
      false,
    );
    if (events & EVENT_OVER) break;
  }
  const over = world.state.lives === 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
