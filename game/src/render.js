// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. A parallax starfield, a neon skyline, glowing shards and meteors, particles and
// floating score popups, and a HUD that always shows the score at the top, the lives in
// the top-left corner and the wave in the top-right.

import { FIELD, FONT, LIVES, PALETTE } from './config.js';
import { KIND_METEOR, KIND_POWER, KIND_SHARD, KIND_SPLITTER, KIND_WRAITH, POWER_DOUBLE, POWER_SHIELD, POWER_SLOW } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 640, top: 150, line: 32, bottom: 76 };

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const waveLabel = cachedLabel('WAVE ');
  const finalLabel = cachedLabel('FINAL SCORE ');
  const bestLabel = cachedLabel('BEST ');
  const comboLabel = cachedLabel('COMBO x');

  // The starfield and skyline are fixed for the life of the page: 90 stars, 26 rooftops.
  const stars = [];
  for (let i = 0; i < 90; i += 1) {
    stars.push({
      x: ((i * 137.5) % 1280), y: ((i * 89.3) % 620),
      r: 0.6 + ((i * 7) % 10) / 8, tw: (i % 5) * 0.7, depth: 0.3 + ((i % 4) * 0.2),
    });
  }
  const roofs = [];
  let rx = 0;
  for (let i = 0; i < 26; i += 1) {
    const w = 34 + ((i * 53) % 46);
    roofs.push({ x: rx, w, h: 26 + ((i * 37) % 70), lit: i % 3 === 0 });
    rx += w + 6;
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${weight || ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight || ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function glow(color, blur) {
    context.shadowColor = color;
    context.shadowBlur = blur;
  }

  function drawSky(time) {
    const grad = context.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, PALETTE.skyTop);
    grad.addColorStop(1, PALETTE.skyBottom);
    context.fillStyle = grad;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const star of stars) {
      const a = 0.35 + 0.55 * Math.abs(Math.sin(time * star.depth + star.tw));
      context.globalAlpha = a;
      context.fillStyle = '#ffffff';
      context.fillRect(star.x, star.y, star.r, star.r);
    }
    context.globalAlpha = 1;
    // A distant planet, low in the sky.
    context.fillStyle = '#3a1c66';
    context.beginPath();
    context.arc(1120, 118, 52, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#5b2d8f';
    context.beginPath();
    context.arc(1104, 106, 44, 0, Math.PI * 2);
    context.fill();
    // Skyline silhouettes along the ground.
    context.fillStyle = PALETTE.ground;
    for (const roof of roofs) {
      context.fillRect(roof.x, FIELD.groundY - roof.h, roof.w, roof.h);
      if (roof.lit) {
        context.fillStyle = '#ffd94d';
        context.fillRect(roof.x + roof.w / 2 - 3, FIELD.groundY - roof.h + 8, 6, 8);
        context.fillStyle = PALETTE.ground;
      }
    }
    context.fillStyle = PALETTE.groundLine;
    context.fillRect(0, FIELD.groundY, FIELD.width, 3);
  }

  function drawDiamond(x, y, r, color, core) {
    glow(color, 14);
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(x, y - r);
    context.lineTo(x + r * 0.72, y);
    context.lineTo(x, y + r);
    context.lineTo(x - r * 0.72, y);
    context.closePath();
    context.fill();
    glow('rgba(0,0,0,0)', 0);
    context.fillStyle = core;
    context.beginPath();
    context.moveTo(x, y - r * 0.45);
    context.lineTo(x + r * 0.32, y);
    context.lineTo(x, y + r * 0.45);
    context.lineTo(x - r * 0.32, y);
    context.closePath();
    context.fill();
  }

  function drawSpiky(x, y, r, color, core, time, spin) {
    context.save();
    context.translate(x, y);
    context.rotate(time * spin);
    glow(color, 16);
    context.fillStyle = color;
    context.beginPath();
    const spikes = 8;
    for (let i = 0; i < spikes * 2; i += 1) {
      const a = (i / (spikes * 2)) * Math.PI * 2;
      const rr = i % 2 === 0 ? r : r * 0.55;
      const px = Math.cos(a) * rr;
      const py = Math.sin(a) * rr;
      if (i === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    }
    context.closePath();
    context.fill();
    context.fillStyle = core;
    context.beginPath();
    context.arc(0, 0, r * 0.34, 0, Math.PI * 2);
    context.fill();
    context.restore();
    glow('rgba(0,0,0,0)', 0);
  }

  function drawField(state, time) {
    drawSky(time);
    for (const item of state.items) {
      if (!item.active) continue;
      const cx = item.x + item.width / 2;
      const cy = item.y + item.height / 2;
      if (item.kind === KIND_SHARD) {
        const pulse = 1 + 0.12 * Math.sin(time * 5 + item.phase);
        drawDiamond(cx, cy, (item.width / 2) * pulse, PALETTE.shard, PALETTE.shardCore);
      } else if (item.kind === KIND_METEOR) {
        drawSpiky(cx, cy, item.width / 2, PALETTE.meteor, PALETTE.meteorCore, time, item.small ? 2.4 : 1.1);
      } else if (item.kind === KIND_WRAITH) {
        glow(PALETTE.wraith, 16);
        context.fillStyle = PALETTE.wraith;
        context.beginPath();
        context.arc(cx, cy, item.width / 2, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = '#efe6ff';
        context.beginPath();
        context.arc(cx - 7, cy - 3, 4, 0, Math.PI * 2);
        context.arc(cx + 7, cy - 3, 4, 0, Math.PI * 2);
        context.fill();
        glow('rgba(0,0,0,0)', 0);
      } else if (item.kind === KIND_SPLITTER) {
        drawSpiky(cx, cy, item.width / 2, PALETTE.splitter, '#ffd9b0', time, 0.7);
        context.fillStyle = '#7a2d00';
        context.fillRect(cx - 2, cy - item.height / 4, 4, item.height / 2);
      } else if (item.kind === KIND_POWER) {
        const color = item.sub === POWER_SHIELD ? PALETTE.shield
          : item.sub === POWER_SLOW ? PALETTE.slow : PALETTE.double;
        const label = item.sub === POWER_SHIELD ? 'S' : item.sub === POWER_SLOW ? 'T' : 'x2';
        glow(color, 18);
        context.fillStyle = color;
        context.beginPath();
        context.arc(cx, cy, item.width / 2, 0, Math.PI * 2);
        context.fill();
        glow('rgba(0,0,0,0)', 0);
        text(label, cx, cy + 7, 20, '#0a0618', 'center', 'bold ');
      }
    }

    for (const bolt of state.bolts) {
      if (!bolt.active) continue;
      glow(PALETTE.bolt, 12);
      context.fillStyle = PALETTE.bolt;
      context.fillRect(bolt.x, bolt.y, bolt.width, bolt.height);
      context.fillStyle = '#ffffff';
      context.fillRect(bolt.x + 1, bolt.y, bolt.width - 2, bolt.height * 0.5);
      glow('rgba(0,0,0,0)', 0);
    }

    // The forge-ship: a little neon dart with a flame, blinking while invulnerable.
    const player = state.player;
    if (player.invulnerable === 0 || Math.floor(player.invulnerable * 10) % 2 === 1) {
      const cx = player.x + player.width / 2;
      const cy = player.y + player.height / 2;
      glow(PALETTE.player, 18);
      context.fillStyle = PALETTE.player;
      context.beginPath();
      context.moveTo(cx, player.y - 6);
      context.lineTo(player.x + player.width, player.y + player.height);
      context.lineTo(cx, player.y + player.height - 8);
      context.lineTo(player.x, player.y + player.height);
      context.closePath();
      context.fill();
      context.fillStyle = PALETTE.playerCore;
      context.beginPath();
      context.arc(cx, cy, 7, 0, Math.PI * 2);
      context.fill();
      glow('rgba(0,0,0,0)', 0);
      // Engine flame, flickering.
      const flame = 10 + Math.sin(time * 30) * 4;
      context.fillStyle = '#ff9d3d';
      context.beginPath();
      context.moveTo(cx - 6, player.y + player.height);
      context.lineTo(cx + 6, player.y + player.height);
      context.lineTo(cx, player.y + player.height + flame);
      context.closePath();
      context.fill();
      if (state.shield > 0) {
        context.strokeStyle = PALETTE.shield;
        context.lineWidth = 3;
        context.globalAlpha = 0.65 + 0.3 * Math.sin(time * 6);
        context.beginPath();
        context.arc(cx, cy, 52, 0, Math.PI * 2);
        context.stroke();
        context.globalAlpha = 1;
      }
    }

    for (const p of state.particles) {
      if (!p.active) continue;
      context.globalAlpha = Math.max(0, p.life / p.max);
      context.fillStyle = p.color;
      context.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    context.globalAlpha = 1;

    context.textBaseline = 'alphabetic';
    for (const p of state.popups) {
      if (!p.active) continue;
      context.globalAlpha = Math.max(0, p.life / 0.9);
      text(p.text, p.x, p.y, 22, '#ffffff', 'center', 'bold ');
    }
    context.globalAlpha = 1;
  }

  function drawHeart(x, y, size, filled) {
    context.fillStyle = filled ? '#ff5d7a' : '#3a2a55';
    glow(filled ? '#ff5d7a' : 'rgba(0,0,0,0)', filled ? 10 : 0);
    context.beginPath();
    context.moveTo(x, y + size * 0.32);
    context.bezierCurveTo(x, y, x - size * 0.5, y - size * 0.1, x - size * 0.5, y + size * 0.18);
    context.bezierCurveTo(x - size * 0.5, y + size * 0.55, x, y + size * 0.8, x, y + size * 0.95);
    context.bezierCurveTo(x, y + size * 0.8, x + size * 0.5, y + size * 0.55, x + size * 0.5, y + size * 0.18);
    context.bezierCurveTo(x + size * 0.5, y - size * 0.1, x, y, x, y + size * 0.32);
    context.fill();
    glow('rgba(0,0,0,0)', 0);
  }

  function drawHud(state) {
    context.textBaseline = 'top';
    // Score, dead centre at the top.
    text(scoreLabel(state.score), FIELD.width / 2, 14, 34, PALETTE.text, 'center', 'bold ');
    // Lives, top-left corner.
    text('LIVES', 24, 18, 20, PALETTE.muted, 'left', 'bold ');
    for (let life = 0; life < LIVES; life += 1) {
      drawHeart(96 + life * 30, 16, 20, life < state.lives);
    }
    // Wave, top-right corner.
    text(waveLabel(state.wave), FIELD.width - 24, 18, 24, PALETTE.text, 'right', 'bold ');
    // Combo and active powers, just under the score.
    if (state.mult > 1) {
      text(comboLabel(state.mult), FIELD.width / 2, 54, 22, PALETTE.shard, 'center', 'bold ');
    }
    let tagX = 24;
    const tagY = 52;
    if (state.shield > 0) {
      text('SHIELD', tagX, tagY, 18, PALETTE.shield, 'left', 'bold ');
      tagX += 84;
    }
    if (state.slow > 0) {
      text('SLOW', tagX, tagY, 18, PALETTE.slow, 'left', 'bold ');
      tagX += 66;
    }
    if (state.double > 0) {
      text('DOUBLE x2', tagX, tagY, 18, PALETTE.double, 'left', 'bold ');
    }
    if (state.waveBanner > 0) {
      context.globalAlpha = Math.min(1, state.waveBanner);
      text(`WAVE ${state.wave}`, FIELD.width / 2, 300, 64, PALETTE.text, 'center', 'bold ');
      text(`Wave bonus +${100 * state.wave}`, FIELD.width / 2, 352, 24, PALETTE.shard, 'center');
      context.globalAlpha = 1;
    }
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 52, PALETTE.text, 'center', 'bold ');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + PANEL.top + i * PANEL.line, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 24, PALETTE.shard, 'center', 'bold ');
  }

  const TITLE_LINES = [
    'Catch the gold star shards. Blast the red void meteors.',
    'Chain catches and kills to raise your combo — up to x5.',
    'A dropped shard breaks the chain. A meteor costs a life.',
    'Wraiths zigzag from Wave 2. Splitters burst apart from Wave 3.',
    'Grab S for a shield, T to slow time, x2 for double score.',
    'Move with ← → or A D, or steer with the mouse.',
    'Fire with Space or click. Pause with P.',
    '',
  ];
  const PAUSED_LINES = ['The sky will wait for you.'];
  const OVER_LINES = ['', '', ''];

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, time) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shake = state.shake > 0 ? state.shake * 10 : 0;
    const sx = shake ? (Math.random() - 0.5) * shake : 0;
    const sy = shake ? (Math.random() - 0.5) * shake : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + sx * view.scale, view.y + sy * view.scale);
    drawField(state, time);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[7] = best > 0 ? bestLabel(best) : 'No forge yet — be the first.';
      drawPanel('STARFORGE', TITLE_LINES, 'Press Space or click to start');
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PAUSED) drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = finalLabel(state.score);
      OVER_LINES[1] = bestLabel(best);
      OVER_LINES[2] = `WAVE ${state.wave}  ·  BEST COMBO x${state.bestMult}`;
      drawPanel('GAME OVER', OVER_LINES, 'Press Space or click to forge again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
