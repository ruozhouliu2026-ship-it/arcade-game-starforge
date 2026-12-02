// STARFORGE — every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends
// on the screen size. You are the Starforge, a little forge-ship skimming the skyline:
// catch falling star shards to forge points, blast the void meteors before they reach
// you, and chain catches and kills into a combo. One rule in ten seconds, a hundred
// waves to master.

export const FIELD = { width: 1280, height: 720, groundY: 668 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  width: 68,
  height: 34,
  speed: 620,
  invulnerable: 1.6,
};

export const LIVES = 3;

export const SHARD = {
  size: 26,
  speed: 200,
  speedPerWave: 16,
  interval: 1.05,
  intervalScale: 0.92,
  minInterval: 0.45,
  points: 10,
};

export const METEOR = {
  minSize: 34,
  maxSize: 62,
  speed: 250,
  speedPerWave: 26,
  speedJitter: 90,
  interval: 0.95,
  intervalScale: 0.9,
  minInterval: 0.3,
  killPoints: 25,
};

export const WRAITH = {
  size: 40,
  speed: 300,
  speedPerWave: 24,
  sway: 150,
  interval: 2.6,
  killPoints: 40,
  firstWave: 2,
};

export const SPLITTER = {
  size: 54,
  speed: 210,
  speedPerWave: 20,
  interval: 4.2,
  killPoints: 30,
  firstWave: 3,
};

export const BOLT = { speed: 980, cooldown: 0.22, width: 6, height: 18 };

export const POWER = {
  size: 30,
  speed: 170,
  interval: 17,
  /** Seconds a shield, slow-time or double-score power lasts once caught. */
  shieldSeconds: 12,
  slowSeconds: 6,
  doubleSeconds: 10,
};

/** Seconds of play per wave, and the last wave: speeds and spawn rates stop growing there. */
export const WAVE = { seconds: 15, max: 10 };

/** Combo: every 5 chained catches/kills raises the multiplier by one, up to x5. */
export const COMBO = { perStep: 5, maxMult: 5 };

export const POOL_SIZE = 96;
export const BOLT_POOL = 24;
export const PARTICLE_POOL = 160;

export const PALETTE = {
  backdrop: '#070512',
  skyTop: '#12082e',
  skyBottom: '#2b0f4d',
  ground: '#1c0f33',
  groundLine: '#ff9de2',
  player: '#4df3ff',
  playerCore: '#eafcff',
  shard: '#ffd94d',
  shardCore: '#fff6c9',
  meteor: '#ff4d6d',
  meteorCore: '#ff9db1',
  wraith: '#b388ff',
  splitter: '#ff8a3d',
  bolt: '#7dffce',
  shield: '#4dd8ff',
  slow: '#c77dff',
  double: '#ff5df2',
  panel: '#170b2ef2',
  panelEdge: '#ff9de2',
  text: '#f4f0ff',
  muted: '#b9a8e8',
  danger: '#ff5d7a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'starforge.best';
