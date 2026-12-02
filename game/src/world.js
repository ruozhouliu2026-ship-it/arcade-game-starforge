// The game's rules and state, with no drawing and no browser in it: the forge-ship, the
// pools of falling shards, meteors, wraiths, splitters and power-ups, the player's bolts,
// spawning, collisions, score, combo, lives and waves. step() advances one fixed step and
// returns what happened as bit flags, so the caller can react (sounds, announcements)
// without the world knowing about screens or sound. Nothing here allocates after
// createWorld returns.
//
// Risk pays: catching a shard is worth 10, blasting a meteor 25, a wraith 40, a splitter
// 30 (plus its children). Every 5 chained catches and kills without a hit or a dropped
// shard raises the multiplier, up to x5; double-score doubles it again. A hit, or a shard
// hitting the ground uncaught, breaks the chain.

import {
  BOLT, BOLT_POOL, COMBO, FIELD, LIVES, METEOR, PARTICLE_POOL, PLAYER, POOL_SIZE, POWER,
  SHARD, SPLITTER, WAVE, WRAITH,
} from './config.js';

export const KIND_SHARD = 0;
export const KIND_METEOR = 1;
export const KIND_WRAITH = 2;
export const KIND_SPLITTER = 3;
export const KIND_POWER = 4;

export const POWER_SHIELD = 0;
export const POWER_SLOW = 1;
export const POWER_DOUBLE = 2;

export const EVENT_HIT = 1;
export const EVENT_CATCH = 2;
export const EVENT_KILL = 4;
export const EVENT_OVER = 8;
export const EVENT_WAVE = 16;
export const EVENT_POWER = 32;

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function createWorld(random) {
  const player = {
    x: 0, y: FIELD.groundY - PLAYER.height - 6, width: PLAYER.width, height: PLAYER.height,
    invulnerable: 0,
  };
  const items = [];
  for (let i = 0; i < POOL_SIZE; i += 1) {
    items.push({
      active: false, kind: KIND_SHARD, x: 0, y: 0, width: 0, height: 0, speed: 0,
      sway: 0, phase: 0, sub: 0, small: false,
    });
  }
  const bolts = [];
  for (let i = 0; i < BOLT_POOL; i += 1) {
    bolts.push({ active: false, x: 0, y: 0, width: BOLT.width, height: BOLT.height });
  }
  const particles = [];
  for (let i = 0; i < PARTICLE_POOL; i += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 3, color: '#fff' });
  }
  const popups = [];
  for (let i = 0; i < 12; i += 1) {
    popups.push({ active: false, x: 0, y: 0, life: 0, text: '' });
  }
  const state = {
    player, items, bolts, particles, popups,
    score: 0, lives: LIVES, wave: 1, elapsed: 0, combo: 0, mult: 1, bestMult: 1,
    shield: 0, slow: 0, double: 0, shake: 0, waveBanner: 0,
    shardTimer: 0, meteorTimer: 0, wraithTimer: 0, splitterTimer: 0, powerTimer: 0,
    boltCooldown: 0, timeScale: 1,
  };

  function reset() {
    player.x = (FIELD.width - player.width) / 2;
    player.invulnerable = 0;
    for (const item of items) item.active = false;
    for (const bolt of bolts) bolt.active = false;
    for (const p of particles) p.active = false;
    for (const p of popups) p.active = false;
    state.score = 0; state.lives = LIVES; state.wave = 1; state.elapsed = 0;
    state.combo = 0; state.mult = 1; state.bestMult = 1; state.shield = 0; state.slow = 0; state.double = 0;
    state.shake = 0; state.waveBanner = 0; state.timeScale = 1;
    state.shardTimer = SHARD.interval; state.meteorTimer = METEOR.interval;
    state.wraithTimer = WRAITH.interval; state.splitterTimer = SPLITTER.interval;
    state.powerTimer = POWER.interval; state.boltCooldown = 0;
  }

  function freeItem() {
    for (let i = 0; i < items.length; i += 1) if (!items[i].active) return items[i];
    return null;
  }

  function burst(x, y, color, count, speed) {
    let made = 0;
    for (let i = 0; i < particles.length && made < count; i += 1) {
      const p = particles[i];
      if (p.active) continue;
      p.active = true;
      p.x = x; p.y = y;
      const a = random() * Math.PI * 2;
      const v = speed * (0.4 + random() * 0.8);
      p.vx = Math.cos(a) * v; p.vy = Math.sin(a) * v - 40;
      p.max = 0.5 + random() * 0.4; p.life = p.max;
      p.size = 2 + random() * 4; p.color = color;
      made += 1;
    }
  }

  function popup(x, y, text) {
    for (let i = 0; i < popups.length; i += 1) {
      const p = popups[i];
      if (p.active) continue;
      p.active = true; p.x = x; p.y = y; p.life = 0.9; p.text = text;
      return;
    }
  }

  function addScore(base, x, y) {
    const gained = base * state.mult * (state.double > 0 ? 2 : 1);
    state.score += gained;
    if (x !== undefined) popup(x, y, `+${gained}`);
    return gained;
  }

  function chain() {
    state.combo += 1;
    state.mult = Math.min(COMBO.maxMult, 1 + Math.floor(state.combo / COMBO.perStep));
    if (state.mult > state.bestMult) state.bestMult = state.mult;
  }

  function breakChain() {
    state.combo = 0;
    state.mult = 1;
  }

  function spawnShard() {
    const item = freeItem();
    if (!item) return;
    item.active = true; item.kind = KIND_SHARD; item.small = false;
    item.width = SHARD.size; item.height = SHARD.size;
    item.x = random() * (FIELD.width - item.width); item.y = -item.height;
    item.speed = SHARD.speed + SHARD.speedPerWave * (state.wave - 1);
    item.sway = 0; item.phase = random() * Math.PI * 2;
  }

  function spawnMeteor(small, x, y) {
    const item = freeItem();
    if (!item) return;
    item.active = true; item.kind = KIND_METEOR; item.small = !!small;
    const size = small ? 24 : METEOR.minSize + random() * (METEOR.maxSize - METEOR.minSize);
    item.width = size; item.height = size;
    item.x = x !== undefined ? x : random() * (FIELD.width - item.width);
    item.y = y !== undefined ? y : -item.height;
    item.speed = (small ? METEOR.speed * 1.25 : METEOR.speed + METEOR.speedPerWave * (state.wave - 1))
      + random() * METEOR.speedJitter;
    item.sway = 0; item.phase = random() * Math.PI * 2;
  }

  function spawnWraith() {
    const item = freeItem();
    if (!item) return;
    item.active = true; item.kind = KIND_WRAITH; item.small = false;
    item.width = WRAITH.size; item.height = WRAITH.size;
    item.x = random() * (FIELD.width - item.width); item.y = -item.height;
    item.speed = WRAITH.speed + WRAITH.speedPerWave * (state.wave - 1);
    item.sway = WRAITH.sway; item.phase = random() * Math.PI * 2;
  }

  function spawnSplitter() {
    const item = freeItem();
    if (!item) return;
    item.active = true; item.kind = KIND_SPLITTER; item.small = false;
    item.width = SPLITTER.size; item.height = SPLITTER.size;
    item.x = random() * (FIELD.width - item.width); item.y = -item.height;
    item.speed = SPLITTER.speed + SPLITTER.speedPerWave * (state.wave - 1);
    item.sway = 0; item.phase = random() * Math.PI * 2;
  }

  function spawnPower() {
    const item = freeItem();
    if (!item) return;
    item.active = true; item.kind = KIND_POWER; item.small = false;
    item.width = POWER.size; item.height = POWER.size;
    item.x = random() * (FIELD.width - item.width); item.y = -item.height;
    item.speed = POWER.speed;
    item.sub = Math.floor(random() * 3);
    item.sway = 60; item.phase = random() * Math.PI * 2;
  }

  function fire() {
    if (state.boltCooldown > 0) return false;
    for (let i = 0; i < bolts.length; i += 1) {
      const bolt = bolts[i];
      if (bolt.active) continue;
      bolt.active = true;
      bolt.x = player.x + player.width / 2 - BOLT.width / 2;
      bolt.y = player.y - BOLT.height;
      state.boltCooldown = BOLT.cooldown;
      return true;
    }
    return false;
  }

  function destroyItem(item, byBolt) {
    const cx = item.x + item.width / 2;
    const cy = item.y + item.height / 2;
    item.active = false;
    if (item.kind === KIND_METEOR) {
      burst(cx, cy, '#ff4d6d', 14, 220);
      addScore(METEOR.killPoints, cx, cy);
    } else if (item.kind === KIND_WRAITH) {
      burst(cx, cy, '#b388ff', 16, 260);
      addScore(WRAITH.killPoints, cx, cy);
    } else if (item.kind === KIND_SPLITTER) {
      burst(cx, cy, '#ff8a3d', 16, 240);
      addScore(SPLITTER.killPoints, cx, cy);
      spawnMeteor(true, Math.max(0, cx - 40), cy);
      spawnMeteor(true, Math.min(FIELD.width - 24, cx + 16), cy);
    }
    chain();
    return EVENT_KILL;
  }

  /**
   * One fixed step. `direction` is -1, 0 or 1; `firing` holds the trigger down.
   * With `harmless` set (the title screen's backdrop) things fall but nothing touches
   * the player and nothing scores.
   */
  function step(dt, direction, firing, harmless) {
    let events = 0;
    const slowFactor = state.slow > 0 ? 0.55 : 1;
    state.timeScale = slowFactor;
    state.elapsed += dt;
    const wave = Math.min(WAVE.max, 1 + Math.floor(state.elapsed / WAVE.seconds));
    if (wave !== state.wave) {
      state.wave = wave;
      state.waveBanner = 2.2;
      addScore(100 * wave, FIELD.width / 2, 300);
      events |= EVENT_WAVE;
    }
    if (state.waveBanner > 0) state.waveBanner -= dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 2.2);
    if (state.shield > 0) state.shield -= dt;
    if (state.slow > 0) state.slow -= dt;
    if (state.double > 0) state.double -= dt;
    if (state.boltCooldown > 0) state.boltCooldown -= dt;

    player.x = Math.min(FIELD.width - player.width, Math.max(0, player.x + direction * PLAYER.speed * dt));
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);
    if (firing && !harmless) fire();

    const sdt = dt * slowFactor;
    state.shardTimer -= sdt;
    if (state.shardTimer <= 0) {
      spawnShard();
      state.shardTimer += Math.max(SHARD.minInterval, SHARD.interval * SHARD.intervalScale ** (state.wave - 1));
    }
    state.meteorTimer -= sdt;
    if (state.meteorTimer <= 0) {
      spawnMeteor(false);
      state.meteorTimer += Math.max(METEOR.minInterval, METEOR.interval * METEOR.intervalScale ** (state.wave - 1));
    }
    if (state.wave >= WRAITH.firstWave) {
      state.wraithTimer -= sdt;
      if (state.wraithTimer <= 0) {
        spawnWraith();
        state.wraithTimer += WRAITH.interval;
      }
    }
    if (state.wave >= SPLITTER.firstWave) {
      state.splitterTimer -= sdt;
      if (state.splitterTimer <= 0) {
        spawnSplitter();
        state.splitterTimer += SPLITTER.interval;
      }
    }
    state.powerTimer -= sdt;
    if (state.powerTimer <= 0) {
      spawnPower();
      state.powerTimer += POWER.interval;
    }

    for (let i = 0; i < bolts.length; i += 1) {
      const bolt = bolts[i];
      if (!bolt.active) continue;
      bolt.y -= BOLT.speed * dt;
      if (bolt.y + bolt.height < 0) {
        bolt.active = false;
        continue;
      }
      for (let j = 0; j < items.length; j += 1) {
        const item = items[j];
        if (!item.active || item.kind === KIND_SHARD || item.kind === KIND_POWER) continue;
        if (overlaps(bolt, item)) {
          bolt.active = false;
          events |= destroyItem(item, true);
          break;
        }
      }
    }

    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      if (!item.active) continue;
      item.y += item.speed * sdt;
      if (item.sway) item.x += Math.sin(item.phase + state.elapsed * 2.4) * item.sway * sdt;
      item.x = Math.max(0, Math.min(FIELD.width - item.width, item.x));
      if (item.y > FIELD.groundY) {
        item.active = false;
        if (item.kind === KIND_SHARD && !harmless) breakChain();
        continue;
      }
      if (harmless || !overlaps(item, player)) continue;
      const cx = item.x + item.width / 2;
      const cy = item.y + item.height / 2;
      if (item.kind === KIND_SHARD) {
        item.active = false;
        burst(cx, cy, '#ffd94d', 10, 180);
        addScore(SHARD.points, cx, cy);
        chain();
        events |= EVENT_CATCH;
      } else if (item.kind === KIND_POWER) {
        item.active = false;
        if (item.sub === POWER_SHIELD) {
          state.shield = POWER.shieldSeconds;
          popup(cx, cy, 'SHIELD!');
        } else if (item.sub === POWER_SLOW) {
          state.slow = POWER.slowSeconds;
          popup(cx, cy, 'SLOW TIME!');
        } else {
          state.double = POWER.doubleSeconds;
          popup(cx, cy, 'DOUBLE SCORE!');
        }
        burst(cx, cy, '#4dd8ff', 12, 200);
        events |= EVENT_POWER;
      } else if (player.invulnerable === 0) {
        if (state.shield > 0) {
          state.shield = 0;
          burst(cx, cy, '#4dd8ff', 18, 260);
          events |= destroyItem(item, false);
          state.shake = 0.35;
        } else {
          item.active = false;
          burst(cx, cy, '#ff4d6d', 22, 300);
          state.lives -= 1;
          player.invulnerable = PLAYER.invulnerable;
          state.shake = 0.6;
          breakChain();
          events |= EVENT_HIT;
          if (state.lives === 0) {
            events |= EVENT_OVER;
            break;
          }
        }
      }
    }

    for (let i = 0; i < particles.length; i += 1) {
      const p = particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 260 * dt;
    }
    for (let i = 0; i < popups.length; i += 1) {
      const p = popups[i];
      if (!p.active) continue;
      p.life -= dt;
      p.y -= 42 * dt;
      if (p.life <= 0) p.active = false;
    }
    return events;
  }

  reset();
  return { state, reset, step, fire };
}
