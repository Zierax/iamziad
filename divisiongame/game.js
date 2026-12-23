/* ============================================================
   MALWARS engine v2 — a 2D pixel platformer on a 384x208 canvas.
   Hero: hoodie + laptop. Enemies: malware. Boss: ransomware.
   ============================================================ */
(() => {
  'use strict';
  const MALWARS = window.MALWARS;
  const S = MALWARS.SPRITES;
  const A = MALWARS.AUDIO;
  const LV = MALWARS.LEVELS;

  const $ = id => document.getElementById(id);

  const T = 16;
  const W = 384;
  const H = 208;
  const ROWS = LV.ROWS;
  const COLS = W / T;
  const STEP = 1000 / 60;

  const RUN = 2.5;
  const ACCEL = 0.44;
  const AIR_ACCEL = 0.3;
  const FRICTION = 0.55;
  const GRAV = 0.45;
  const GRAV_FALL = 0.6;
  const MAX_FALL = 9;
  const JUMP_V = -7.4;
  const COYOTE = 7;
  const BUFFER = 8;
  const MAX_HEARTS = 5;

  const canvas = $('game');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const approach = (v, target, step) => (v < target ? Math.min(v + step, target) : Math.max(v - step, target));
  const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

  let best = 0;
  try { best = parseInt(localStorage.getItem('malwars.best') || '0', 10) || 0; } catch (_) {}

  const input = { left: false, right: false, up: false, down: false, jump: false, fire: false, jumpPressed: false, dashPressed: false };

  const THEMES = [
    { glyph: '01', accent: '#86dba6', wm: '01', sky: '#0f1a14' },
    { glyph: '#$%&{}[]', accent: '#b18cff', wm: '02', sky: '#14101f' },
    { glyph: '</|\\=+>', accent: '#5cc0ea', wm: '03', sky: '#0d1721' },
    { glyph: '{}[]<>', accent: '#ffd166', wm: '04', sky: '#1a150c' },
    { glyph: '!@#%^&*;', accent: '#ff6b3d', wm: '05', sky: '#1a0f0a' },
    { glyph: '()[]{}', accent: '#f472b6', wm: '06', sky: '#180d15' },
    { glyph: '<>{}()', accent: '#4fd1c5', wm: '07', sky: '#0b1919' },
    { glyph: '0x1F', accent: '#e0b53c', wm: '08', sky: '#191408' },
    { glyph: '0101XX36', accent: '#d9ee4c', wm: '36', sky: '#141407' }
  ];

  const rgba = (hex, a) => {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  };

  const game = {
    mode: 'title',
    sector: 0,
    score: 0,
    hearts: 3,
    power: 0,
    frame: 0,
    freeze: 0,
    flash: 0,
    flashColor: '#ff6b3d',
    shake: 0,
    camX: 0,
    combo: 0,
    comboT: 0,
    runTime: 0,
    deaths: 0,
    ng: 0,
    dataGot: 0,
    dataTotal: 0,
    texts: [],
    cmd: null,
    glitch: 0,
    poundWave: null,
    coffee: 0,
    chaseWall: null,
    banner: null,
    up: null,
    upCount: {},
    style: 0,
    styleT: 0,
    styleTier: 0,
    armor: 0,
    level: null,
    player: null,
    spawn: { x: 40, bottom: 176 },
    checkpoint: null,
    ents: [],
    bolts: [],
    darts: [],
    blocks: [],
    parts: [],
    boss: null,
    arena: { gateCol: -1, gateCol2: -1, startX: 0, active: false, cleared: false, warn: 0 }
  };

  /* ---------------- tiles ---------------- */

  function tileAt(c, r) {
    if (c < 0 || c >= game.level.width) return '#';
    if (r < 0 || r >= ROWS) return '-';
    return game.level.tiles[r][c];
  }

  function isSolid(c, r) {
    const ch = tileAt(c, r);
    if (ch === '#' || ch === '>' || ch === '<') return true;
    if (ch === '?') return corruptSolid();
    if (ch === 'G') return game.arena.active && !game.arena.cleared;
    return false;
  }

  function touchesTile(ent, ch) {
    const c0 = Math.floor((ent.x + 3) / T);
    const c1 = Math.floor((ent.x + ent.w - 4) / T);
    const r0 = Math.floor((ent.y + 3) / T);
    const r1 = Math.floor((ent.y + ent.h - 3) / T);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (tileAt(c, r) === ch) return true;
    return false;
  }

  function laserPhase() {
    const cycle = Math.max(160, 240 - (game.sector || 0) * 12);
    const t = game.frame % cycle;
    if (t < cycle * 0.54) return 'off';
    if (t < cycle * 0.62) return 'warn';
    return 'on';
  }

  function corruptSolid() {
    return game.frame % 160 < 100;
  }

  function cmdActive(kind) {
    return game.cmd && game.cmd.kind === kind && game.cmd.t > 0;
  }

  /* ---------------- physics ---------------- */

  function push(ent, dx) {
    const ox = ent.x;
    ent.x += dx;
    const r0 = Math.floor(ent.y / T);
    const r1 = Math.floor((ent.y + ent.h - 1) / T);
    const c = dx > 0 ? Math.floor((ent.x + ent.w - 1) / T) : Math.floor(ent.x / T);
    for (let r = r0; r <= r1; r++) if (isSolid(c, r)) { ent.x = ox; return; }
  }

  function moveX(ent) {
    ent.x += ent.vx;
    let hit = false;
    const r0 = Math.floor(ent.y / T);
    const r1 = Math.floor((ent.y + ent.h - 1) / T);
    if (ent.vx > 0) {
      const c = Math.floor((ent.x + ent.w - 1) / T);
      for (let r = r0; r <= r1; r++) if (isSolid(c, r)) { ent.x = c * T - ent.w; ent.vx = 0; hit = true; break; }
    } else if (ent.vx < 0) {
      const c = Math.floor(ent.x / T);
      for (let r = r0; r <= r1; r++) if (isSolid(c, r)) { ent.x = (c + 1) * T; ent.vx = 0; hit = true; break; }
    }
    return hit;
  }

  function moveY(ent, prevBottom, oneWayOk = true) {
    ent.y += ent.vy;
    ent.onGround = false;
    const c0 = Math.floor(ent.x / T);
    const c1 = Math.floor((ent.x + ent.w - 1) / T);
    if (ent.vy > 0) {
      const r = Math.floor((ent.y + ent.h - 1) / T);
      for (let c = c0; c <= c1; c++) {
        const ch = tileAt(c, r);
        const ow = oneWayOk && ch === '=' && prevBottom <= r * T + 2;
        if (isSolid(c, r) || ow) { ent.y = r * T - ent.h; ent.vy = 0; ent.onGround = true; break; }
      }
    } else if (ent.vy < 0) {
      const r = Math.floor(ent.y / T);
      let blocked = false;
      for (let c = c0; c <= c1; c++) if (isSolid(c, r)) { blocked = true; break; }
      if (blocked && ent.corner) {
        for (const dx of [4, -4, 8, -8]) {
          const nc0 = Math.floor((ent.x + dx) / T);
          const nc1 = Math.floor((ent.x + ent.w - 1 + dx) / T);
          let free = true;
          for (let c = nc0; c <= nc1; c++) if (isSolid(c, r)) { free = false; break; }
          if (free) { ent.x += dx; blocked = false; break; }
        }
      }
      if (blocked) { ent.y = (r + 1) * T; ent.vy = 0; }
    }
  }

  /* ---------------- level loading ---------------- */

  function loadLevel(idx, opts = {}) {
    const def = LV.LEVELS[idx];
    const built = LV.build(def);
    game.level = { def, tiles: built.tiles, width: built.width, wpx: built.width * T, theme: def.theme };
    game.ents = [];
    game.parts = [];
    game.bolts = [];
    game.darts = [];
    game.blocks = [];
    game.boss = null;
    game.arena = { gateCol: -1, gateCol2: -1, startX: 0, active: false, cleared: false, warn: 0 };
    game.checkpoint = opts.checkpoint || null;
    game.power = opts.power || 0;
    game.hearts = opts.hearts || 3;
    game.combo = 0;
    game.comboT = 0;
    game.texts = [];
    game.dataGot = 0;
    game.cmd = null;
    game.glitch = 0;
    game.coffee = 0;
    game.poundWave = null;
    game.chaseWall = null;
    let spawn = { x: 40, bottom: 176 };

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < game.level.width; c++) {
        const ch = game.level.tiles[r][c];
        if (ch === 'G') {
          if (game.arena.gateCol < 0 || c < game.arena.gateCol) game.arena.gateCol = c;
          if (c > game.arena.gateCol2) game.arena.gateCol2 = c;
          continue;
        }
        if (ch === '-' || ch === '#' || ch === '=' || ch === '^' || ch === 'V' || ch === '>' || ch === '<' || ch === '%' || ch === 'B' || ch === '?') continue;
        game.level.tiles[r][c] = '-';
        const x = c * T;
        const y = r * T;
        switch (ch) {
          case 'P': spawn = { x: x + 2, bottom: (r + 1) * T }; break;
          case 'o': game.ents.push({ type: 'chip', x: x + 4, y: y + 4, w: 12, h: 12, t: Math.floor(Math.random() * 30), vy: 0, mag: false }); break;
          case '*': game.ents.push({ type: 'chip', x: x + 4, y: y + 4, w: 12, h: 12, t: Math.floor(Math.random() * 30), vy: 0, mag: false, hidden: true }); break;
          case 'v': game.ents.push(makeWalker('virus', c, r)); break;
          case 'w': game.ents.push(makeWalker('worm', c, r)); break;
          case 't': game.ents.push(makeWalker('trojan', c, r)); break;
          case 'q': game.ents.push(makeWalker('adware', c, r)); break;
          case 'r': game.ents.push(makeWalker('rootkit', c, r)); break;
          case 'p': game.ents.push({ type: 'phish', x: x + 4, y: y + 4, w: 12, h: 12, t: 0 }); break;
          case 's': game.ents.push(makeSpy(c, r)); break;
          case '1': case '2': case '3': case '4':
            game.ents.push({ type: 'cmd', kind: ['sudo', 'kill', 'top', 'grep'][+ch - 1], x: x + 1, y: y + 1, w: 14, h: 14, t: 0 });
            break;
          case 'U': game.ents.push({ type: 'patch', x: x + 1, y: y + 1, w: 14, h: 14, t: 0, vy: 0 }); break;
          case 'F': game.ents.push({ type: 'firewall', x: x + 1, y: y + 1, w: 14, h: 14, t: 0, vy: 0 }); break;
          case 'H': game.ents.push({ type: 'heart', x: x + 2, y: y + 3, w: 12, h: 10, t: 0, vy: 0 }); break;
          case 'C': game.ents.push({ type: 'coffee', x: x + 2, y: y + 1, w: 12, h: 14, t: 0 }); break;
          case 'W': game.ents.push({ type: 'chaseTrigger', x: x + 2, y: y + 2, w: 12, h: 12, t: 0 }); break;
          case 'E': game.ents.push({ type: 'door', x: x - 1, y: (r + 1) * T - 32, w: 18, h: 32, t: 0 }); break;
          case 'K': game.ents.push({ type: 'checkpoint', x: x, y: (r + 1) * T - 30, w: 16, h: 30, on: false }); break;
          case 'h': game.ents.push({ type: 'platform', x: x - 8, y: y, w: 32, h: 6, baseX: x - 8, baseY: y, dir: 1, axis: 'x', range: 40, speed: 0.55, oldX: x - 8, oldY: y }); break;
          case 'j': game.ents.push({ type: 'platform', x: x - 8, y: y, w: 32, h: 6, baseX: x - 8, baseY: y, dir: 1, axis: 'y', range: 28, speed: 0.5, oldX: x - 8, oldY: y }); break;
        }
      }
    }

    game.dataTotal = game.ents.filter(e => e.type === 'chip').length;
    game.spawn = spawn;
    const cp = game.checkpoint;
    const bottom = cp ? cp.bottom : spawn.bottom;
    const big = game.power > 0;
    game.player = {
      x: cp ? cp.x : spawn.x,
      y: bottom - (big ? 24 : 16),
      w: big ? 12 : 10,
      h: big ? 24 : 16,
      vx: 0, vy: 0,
      onGround: false,
      corner: true,
      facing: 1,
      coyote: 0,
      buffer: 0,
      invuln: cp ? 90 : 0,
      fireCd: 0,
      dropT: 0,
      walkT: 0,
      standingOn: null,
      dashT: 0,
      dashCd: 0,
      airDash: false,
      airJump: false,
      keepVx: 0,
      wallT: 0,
      wallDir: 0,
      wallLock: 0,
      pound: false,
      poundCd: 0,
      chain: 0,
      sqX: 1,
      sqY: 1
    };
    game.camX = clamp(game.player.x - W / 2, 0, Math.max(0, game.level.wpx - W));
    game.banner = { text: `SECTOR ${String(idx + 1).padStart(2, '0')} // ${def.name}${game.ng ? ' · NG+' + game.ng : ''}`, sub: def.sub, t: 170 };
    input.jumpPressed = false;
  }

  function makeWalker(type, c, r) {
    const spec = {
      virus: { w: 14, h: 12, speed: 0.55, hp: 1, score: 100 },
      worm: { w: 18, h: 8, speed: 0.95, hp: 1, score: 150 },
      trojan: { w: 14, h: 14, speed: 1.15, hp: 2, score: 250 },
      adware: { w: 12, h: 10, speed: 0.5, hp: 1, score: 200, fly: true },
      rootkit: { w: 14, h: 13, speed: 1.2, hp: 2, score: 300 },
      bit: { w: 8, h: 5, speed: 1.5, hp: 1, score: 50 }
    }[type];
    const diff = 1.12 + game.sector * 0.07 + (game.ng || 0) * 0.15;
    spec.speed *= diff;
    return {
      type, spec,
      x: c * T + (T - spec.w) / 2,
      y: (r + 1) * T - spec.h,
      w: spec.w, h: spec.h,
      vx: 0, vy: 0,
      dir: Math.random() < 0.5 ? -1 : 1,
      onGround: false,
      hp: spec.hp,
      t: Math.floor(Math.random() * 20),
      flash: 0,
      awake: type !== 'trojan'
    };
  }

  function makeSpy(c, r) {
    return {
      type: 'spy',
      x: c * T + 1, y: r * T + 1, w: 14, h: 10,
      baseY: r * T + 1,
      dir: -1, speed: 0.45, t: 0,
      spec: { score: 150 }
    };
  }

  /* ---------------- run upgrades + style ---------------- */

  const UPGRADES = {
    heal: { name: 'PATCH HEART', desc: '+2 integrity, right now', max: 99 },
    firerate: { name: 'FASTER FIREWALL', desc: 'shoot 30% faster', max: 2 },
    double: { name: 'DUAL SOCKET', desc: 'two bolts per shot', max: 1 },
    pierce: { name: 'DEEP PACKET', desc: 'bolts pierce one more enemy', max: 2 },
    magnet: { name: 'CHIP MAGNET', desc: 'collect data from further away', max: 1 },
    speed: { name: 'OVERCLOCK', desc: 'run 12% faster', max: 2 },
    bounce: { name: 'SPRING LOADER', desc: 'bounce higher off malware', max: 1 },
    lucky: { name: 'LUCKY BYTE', desc: 'chips are worth +5', max: 2 },
    armor: { name: 'CHECKSUM', desc: 'absorb one hit', max: 1 },
    airjump: { name: 'AIR PATCH', desc: 'jump once more in mid-air', max: 1 }
  };

  function resetUp() {
    game.up = { fireCd: 15, double: false, pierce: 0, magnet: 34, speed: 1, bounce: 6.6, lucky: 0, airJump: false };
    game.upCount = {};
    game.armor = 0;
    game.style = 0;
    game.styleT = 0;
    game.styleTier = 0;
  }

  function applyUpgrade(id, quiet = false) {
    game.upCount[id] = (game.upCount[id] || 0) + 1;
    switch (id) {
      case 'heal': game.hearts = Math.min(MAX_HEARTS, game.hearts + 2); break;
      case 'firerate': game.up.fireCd = Math.max(8, game.up.fireCd - 4); break;
      case 'double': game.up.double = true; break;
      case 'pierce': game.up.pierce++; break;
      case 'magnet': game.up.magnet = 60; break;
      case 'speed': game.up.speed += 0.12; break;
      case 'bounce': game.up.bounce = 8; break;
      case 'lucky': game.up.lucky += 5; break;
      case 'armor': game.armor++; break;
      case 'airjump': game.up.airJump = true; break;
    }
    if (!quiet) A.sfx.power();
  }

  function spawnUpgrades() {
    const row = $('upgrade-row');
    row.innerHTML = '';
    const pool = Object.keys(UPGRADES).filter(id => (game.upCount[id] || 0) < UPGRADES[id].max);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const opts = pool.slice(0, 3);
    if (!opts.length) {
      const b = document.createElement('button');
      b.className = 'ov-btn up-card';
      b.textContent = 'NEXT SECTOR →';
      b.addEventListener('click', () => { if (game.mode === 'clear') nextSector(); });
      row.appendChild(b);
      return;
    }
    opts.forEach((id, i) => {
      const b = document.createElement('button');
      b.className = 'ov-btn up-card';
      const num = document.createElement('span');
      num.className = 'up-num';
      num.textContent = i + 1;
      const small = document.createElement('small');
      small.textContent = UPGRADES[id].desc;
      b.append(num, ' ' + UPGRADES[id].name, small);
      b.addEventListener('click', () => { if (game.mode !== 'clear') return; applyUpgrade(id); nextSector(); });
      row.appendChild(b);
    });
    const owned = Object.keys(game.upCount).filter(id => game.upCount[id]).map(id => UPGRADES[id].name);
    $('up-hint').textContent = 'installed: ' + (owned.length ? owned.join(' · ') : 'none');
  }

  function styleMult() {
    return 1 + Math.min(4, Math.floor(game.style / 5));
  }

  function addStyle(n) {
    game.style = Math.min(25, game.style + n);
    game.styleT = 150;
    const tier = Math.floor(game.style / 5);
    if (tier > game.styleTier) {
      game.styleTier = tier;
      const words = ['', 'NICE', 'L33T', 'PWNED', 'R00T', 'GODMODE'];
      const pl = game.player;
      floatText(pl.x + pl.w / 2, pl.y - 8, words[Math.min(tier, 5)] + ' x' + styleMult(), '#d9ee4c');
    }
  }

  function addScore(base) {
    const val = base * styleMult();
    game.score += val;
    return val;
  }

  function drawStyle() {
    if (game.style <= 0) return;
    const mult = styleMult();
    ctx.font = '10px Silkscreen, monospace';
    ctx.fillStyle = '#d9ee4c';
    ctx.textAlign = 'right';
    ctx.fillText('x' + mult, W - 8, 32);
    ctx.fillStyle = 'rgba(217,238,76,.25)';
    ctx.fillRect(W - 58, 36, 50, 3);
    ctx.fillStyle = '#d9ee4c';
    const fill = clamp((game.style - (mult - 1) * 5) / 5, 0, 1);
    ctx.fillRect(W - 58, 36, 50 * fill, 3);
    ctx.textAlign = 'left';
  }

  /* ---------------- particles ---------------- */

  function burst(x, y, color, n = 8, spread = 1.5) {
    for (let i = 0; i < n; i++) {
      if (game.parts.length > 240) break;
      game.parts.push({
        x, y,
        vx: (Math.random() - 0.5) * spread * 2,
        vy: (Math.random() - 0.7) * spread,
        life: 18 + Math.random() * 16,
        max: 34,
        color,
        size: Math.random() < 0.4 ? 3 : 2
      });
    }
  }

  function updateParticles() {
    for (const p of game.parts) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.06;
      p.vx *= 0.98;
      p.life--;
    }
    game.parts = game.parts.filter(p => p.life > 0);
  }

  function floatText(x, y, txt, color) {
    game.texts.push({ x, y, txt, color, t: 0, life: 50 });
  }

  function updateTexts() {
    for (const t of game.texts) { t.t++; t.y -= 0.5; }
    game.texts = game.texts.filter(t => t.t < t.life);
  }

  function drawTexts() {
    ctx.font = '8px Silkscreen, monospace';
    for (const t of game.texts) {
      ctx.globalAlpha = Math.max(0, 1 - t.t / t.life);
      ctx.fillStyle = t.color;
      ctx.fillText(t.txt, Math.round(t.x - t.txt.length * 2), Math.round(t.y));
    }
    ctx.globalAlpha = 1;
  }

  /* ---------------- player ---------------- */

  function updatePlayer() {
    const p = game.player;
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);

    if (p.dashCd > 0) p.dashCd--;
    if (p.keepVx > 0) p.keepVx--;
    if (p.wallLock > 0) p.wallLock--;
    if (p.dropT > 0) p.dropT--;
    if (p.poundCd > 0) p.poundCd--;

    if (input.dashPressed && p.dashCd === 0 && p.dashT === 0 && (p.onGround || !p.airDash)) {
      if (!p.onGround) p.airDash = true;
      p.dashT = 9;
      p.dashCd = 40;
      p.pound = false;
      p.vy = 0;
      p.vx = p.facing * 6.5;
      A.sfx.dash();
      burst(p.x + p.w / 2, p.y + p.h / 2, '#5cc0ea', 6, 1.2);
    }

    if (p.dashT > 0) {
      p.dashT--;
      p.keepVx = 8;
      p.vx = p.facing * 6.5;
      p.vy = 0;
      if (game.frame % 2 === 0) burst(p.x + p.w / 2, p.y + p.h / 2, 'rgba(92,192,234,.6)', 1, 0.4);
      if (input.jumpPressed) {
        p.dashT = 0;
        p.keepVx = 20;
        p.vy = JUMP_V;
        p.buffer = 0;
        A.sfx.jump();
      }
    } else {
      if (dir && p.wallLock <= 0) {
        p.facing = dir;
        p.vx += dir * (p.onGround ? ACCEL : AIR_ACCEL);
        if (p.keepVx <= 0) {
          const boost = game.coffee > 0 ? 1.25 : 1;
          p.vx = clamp(p.vx, -RUN * game.up.speed * boost, RUN * game.up.speed * boost);
        }
      } else if (p.onGround) {
        p.vx = approach(p.vx, 0, FRICTION);
      } else {
        p.vx = approach(p.vx, 0, 0.05);
      }

      if (input.down && !p.onGround && !p.pound && p.poundCd === 0) {
        p.pound = true;
        p.vy = 9;
        p.vx = 0;
        A.sfx.pound();
      }

      const fast = input.down && !p.onGround && !p.pound;
      const g = p.vy < 0 ? GRAV : GRAV_FALL * (fast ? 1.5 : 1) * (p.pound ? 2.2 : 1);
      const apex = Math.abs(p.vy) < 1.2 ? 0.72 : 1;
      p.vy = Math.min(p.vy + g * apex, p.pound ? MAX_FALL * 1.6 : fast ? MAX_FALL * 1.3 : MAX_FALL);

      p.wallDir = 0;
      if (p.onGround) p.wallT = 0;
      if (!p.onGround && dir !== 0 && p.vy > 0 && !p.pound) {
        const wc = dir > 0 ? Math.floor((p.x + p.w + 1) / T) : Math.floor((p.x - 1) / T);
        const wr0 = Math.floor(p.y / T);
        const wr1 = Math.floor((p.y + p.h - 1) / T);
        let wall = false;
        for (let r = wr0; r <= wr1; r++) if (isSolid(wc, r)) { wall = true; break; }
        if (wall) {
          p.wallDir = dir;
          p.wallT = 10;
          p.vy = Math.min(p.vy, 1.6);
          if (game.frame % 8 === 0) burst(p.x + (dir > 0 ? p.w : 0), p.y + p.h / 2, 'rgba(238,230,215,.35)', 1, 0.5);
        }
      }
      if (p.wallT > 0) p.wallT--;

      if (input.jumpPressed) p.buffer = BUFFER;
      if (p.onGround) { p.coyote = COYOTE; p.airDash = false; p.airJump = false; }
      else p.coyote = Math.max(0, p.coyote - 1);
      p.buffer = Math.max(0, p.buffer - 1);

      if (p.buffer > 0) {
        if (p.wallT > 0 && !p.onGround) {
          p.vy = JUMP_V;
          p.vx = -p.wallDir * 3.4;
          p.facing = -p.wallDir;
          p.wallLock = 9;
          p.buffer = 0;
          p.airDash = false;
          A.sfx.jump();
          burst(p.x + (p.wallDir > 0 ? p.w : 0), p.y + p.h / 2, '#86dba6', 5, 1);
        } else if (p.coyote > 0) {
          const onOneWay = standingOnOneWay(p);
          const onPlatform = p.standingOn && p.standingOn.type === 'platform';
          if (input.down && (onOneWay || onPlatform)) {
            p.dropT = 12;
            p.buffer = 0;
            if (onOneWay) p.y += 2;
          } else {
            p.vy = JUMP_V;
            p.buffer = 0;
            p.coyote = 0;
            p.onGround = false;
            p.sqX = 0.82; p.sqY = 1.18;
            A.sfx.jump();
            burst(p.x + p.w / 2, p.y + p.h, 'rgba(238,230,215,.55)', 4, 0.7);
          }
        } else if (game.up.airJump && !p.airJump) {
          p.airJump = true;
          p.vy = JUMP_V * 0.92;
          p.buffer = 0;
          A.sfx.jump();
          burst(p.x + p.w / 2, p.y + p.h, '#5cc0ea', 6, 1);
        }
      }
      if (!input.jump && p.vy < -2.4) p.vy *= 0.55;
    }

    const wasAir = !p.onGround;
    const prevBottom = p.y + p.h;
    const preVy = p.vy;
    moveX(p);
    moveY(p, prevBottom, p.dropT <= 0);

    if (p.pound && p.onGround) {
      p.pound = false;
      p.poundCd = 8;
      addShake(4);
      A.sfx.pound();
      burst(p.x + p.w / 2, p.y + p.h, '#eee6d7', 14, 2.2);
      game.poundWave = { x: p.x + p.w / 2, y: p.y + p.h, t: 14 };
      for (const e of game.ents) {
        if (e.dead) continue;
        if (!['virus', 'worm', 'trojan', 'adware', 'rootkit', 'spy'].includes(e.type)) continue;
        if (Math.abs((e.x + e.w / 2) - (p.x + p.w / 2)) < 48 && Math.abs((e.y + e.h) - (p.y + p.h)) < 28) {
          e.hp -= 2;
          e.flash = 20;
          if (e.hp <= 0) killEnemy(e);
          burst(e.x + e.w / 2, e.y + e.h / 2, '#ff6b3d', 8, 1.6);
        }
      }
      breakCrates(p);
    }

    p.standingOn = null;
    if (p.vy >= 0 && p.dropT <= 0) {
      for (const e of game.ents) {
        if (e.type !== 'platform') continue;
        const py = e.y;
        if (p.x + p.w > e.x && p.x < e.x + e.w && prevBottom <= py + 2 && p.y + p.h >= py && p.y + p.h <= py + e.h + 10) {
          p.y = py - p.h;
          p.vy = 0;
          p.onGround = true;
          p.standingOn = e;
        }
      }
    }
    if (p.standingOn) {
      p.x += p.standingOn.x - p.standingOn.oldX;
      if (p.standingOn.oldY !== undefined) {
        const dy = p.standingOn.y - p.standingOn.oldY;
        if (dy < 0) p.y += dy;
      }
    }

    if (p.onGround) {
      const br = Math.floor((p.y + p.h + 1) / T);
      const bc = Math.floor((p.x + p.w / 2) / T);
      const bch = tileAt(bc, br);
      if (bch === '>') push(p, 0.9);
      else if (bch === '<') push(p, -0.9);
    }

    if (p.onGround && wasAir && preVy > 3) {
      burst(p.x + p.w / 2, p.y + p.h, 'rgba(238,230,215,.4)', 5, 1);
      p.sqX = 1.22; p.sqY = 0.78;
    }
    if (p.onGround) p.chain = 0;
    p.sqX += (1 - p.sqX) * 0.2;
    p.sqY += (1 - p.sqY) * 0.2;
    if (p.onGround && Math.abs(p.vx) > 2 && game.frame % 6 === 0) burst(p.x + p.w / 2, p.y + p.h, 'rgba(238,230,215,.25)', 1, 0.5);

    p.walkT += Math.abs(p.vx);

    if (game.comboT > 0) { game.comboT--; if (game.comboT === 0) game.combo = 0; }

    if (touchesTile(p, '^') || touchesTile(p, 'V')) hurtPlayer(null);
    if (laserPhase() === 'on' && touchesTile(p, '%')) hurtPlayer(null);

    for (const e of game.ents) {
      if (e.dead) continue;
      if (!overlap(p, e)) continue;
      switch (e.type) {
        case 'chip': {
          e.dead = true;
          game.combo++;
          game.comboT = 90;
          const val = addScore(10 + game.up.lucky);
          game.dataGot++;
          addStyle(1);
          A.sfx.coin(game.combo);
          floatText(e.x + e.w / 2, e.y, '+' + val, '#d9ee4c');
          burst(e.x + e.w / 2, e.y + e.h / 2, '#d9ee4c', 6, 1.1);
          break;
        }
        case 'patch': e.dead = true; gainPower(1); break;
        case 'chaseTrigger':
          e.dead = true;
          if (!game.chaseWall) {
            game.chaseWall = { x: game.player.x - 90, t: 0 };
            A.sfx.bossHit();
            addShake(4);
            floatText(game.player.x, game.player.y - 10, 'CORRUPTION SPREADING', '#ff6b3d');
          }
          break;
        case 'coffee':
          e.dead = true;
          game.coffee = 600;
          A.sfx.power();
          floatText(e.x + e.w / 2, e.y, '> espresso', '#ffd166');
          break;
        case 'firewall': e.dead = true; gainPower(2); break;
        case 'heart':
          e.dead = true;
          if (game.hearts < MAX_HEARTS) { game.hearts++; A.sfx.power(); }
          else { game.score += 200; A.sfx.coin(4); }
          break;
        case 'door': levelClear(); break;
        case 'checkpoint':
          if (!e.on) {
            e.on = true;
            game.checkpoint = { x: e.x, bottom: e.y + e.h };
            A.sfx.checkpoint();
            burst(e.x + e.w / 2, e.y + 8, '#d9ee4c', 8, 1.4);
          }
          break;
        case 'virus':
        case 'worm':
        case 'trojan':
        case 'adware':
        case 'spy':
        case 'rootkit':
          hitEnemy(e, prevBottom, preVy);
          break;
        case 'cmd': {
          e.dead = true;
          const labels = { sudo: '> sudo granted', kill: '> kill -9', top: '> top --slow', grep: '> grep -r malware' };
          const durations = { sudo: 620, kill: 1, top: 500, grep: 500 };
          game.cmd = { kind: e.kind, t: durations[e.kind] };
          A.sfx.power();
          floatText(e.x + e.w / 2, e.y, labels[e.kind], '#86dba6');
          if (e.kind === 'kill') {
            for (const en of game.ents) {
              if (['virus', 'worm', 'spy', 'trojan', 'adware', 'rootkit'].includes(en.type) &&
                  en.x > game.camX - 20 && en.x < game.camX + W + 20) {
                en.dead = true;
                game.score += en.spec.score;
                burst(en.x + en.w / 2, en.y + en.h / 2, '#ff6b3d', 10, 2);
              }
            }
            game.glitch = 14;
            A.sfx.boom();
          }
          break;
        }
      }
    }

    if (p.y > H + 24) { fallDeath(); return; }

    p.fireCd = Math.max(0, p.fireCd - 1);
    if (input.fire && game.power === 2 && p.fireCd === 0) {
      p.fireCd = game.coffee > 0 ? Math.max(4, Math.floor(game.up.fireCd / 2)) : game.up.fireCd;
      const bx = p.x + p.w / 2 + p.facing * 10;
      game.bolts.push({ x: bx, y: p.y + 8, w: 9, h: 5, vx: p.facing * 5.2, t: 0, pierce: game.up.pierce });
      if (game.up.double) game.bolts.push({ x: bx, y: p.y + 2, w: 9, h: 5, vx: p.facing * 5.2, t: 0, pierce: game.up.pierce });
      A.sfx.fire();
    }

    if (p.invuln > 0) p.invuln--;
  }

  function breakCrates(p) {
    const c0 = Math.floor((p.x - 16) / T);
    const c1 = Math.floor((p.x + p.w + 16) / T);
    const r0 = Math.floor((p.y + p.h - 22) / T);
    const r1 = Math.floor((p.y + p.h + 8) / T);
    let broke = 0;
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        if (tileAt(c, r) !== 'B') continue;
        game.level.tiles[r][c] = '-';
        broke++;
        burst(c * T + 8, r * T + 8, '#ffd166', 8, 1.5);
        game.ents.push({ type: 'chip', x: c * T + 4, y: r * T + 2, w: 12, h: 12, t: 0, vy: 0, mag: false });
      }
    }
    if (broke) { A.sfx.stomp(); addShake(2); }
  }

  function standingOnOneWay(p) {
    const r = Math.floor((p.y + p.h + 1) / T);
    const c0 = Math.floor((p.x + 2) / T);
    const c1 = Math.floor((p.x + p.w - 3) / T);
    for (let c = c0; c <= c1; c++) if (tileAt(c, r) === '=') return true;
    return false;
  }

  function killEnemy(e) {
    if (e.dead) return;
    e.dead = true;
    game.ents.push({ type: 'corpse', sprite: e.type, x: e.x, y: e.y, w: e.w, h: e.h, life: 12, dir: e.dir });
    addStyle(2);
    const val = addScore(e.spec.score);
    floatText(e.x + e.w / 2, e.y, '+' + val, '#eee6d7');
    if (e.type === 'worm') {
      for (const dir of [-1, 1]) {
        const bit = makeWalker('bit', 0, 0);
        bit.x = e.x + e.w / 2 - 4 + dir * 5;
        bit.y = e.y + e.h - bit.h;
        bit.dir = dir;
        game.ents.push(bit);
      }
      A.sfx.click();
    }
  }

  function hitEnemy(e, prevBottom, preVy) {
    const p = game.player;
    if (preVy > 0 && prevBottom <= e.y + 12) {
      e.hp--;
      p.vy = -game.up.bounce;
      p.y = e.y - p.h;
      p.sqX = 0.85; p.sqY = 1.15;
      p.chain++;
      A.sfx.stomp();
      game.freeze = Math.max(game.freeze, 2);
      if (p.chain >= 2) {
        const bonus = addScore(50 * p.chain);
        floatText(p.x + p.w / 2, p.y - 6, 'CHAIN x' + p.chain + ' +' + bonus, '#5cc0ea');
        A.sfx.coin(p.chain + 2);
      }
      const col = { virus: '#86dba6', worm: '#b18cff', trojan: '#ffd166', adware: '#eee6d7', spy: '#5cc0ea' }[e.type] || '#eee6d7';
      burst(e.x + e.w / 2, e.y, col, 8, 1.4);
      if (e.hp <= 0) killEnemy(e);
      else e.flash = 30;
    } else {
      hurtPlayer(e.x + e.w / 2);
    }
  }

  function setPower(n) {
    const p = game.player;
    const wasBig = game.power > 0;
    const willBig = n > 0;
    game.power = n;
    if (willBig && !wasBig) { p.h = 24; p.w = 12; p.y -= 8; }
    if (!willBig && wasBig) { p.h = 16; p.w = 10; p.y += 8; }
  }

  function gainPower(n) {
    const p = game.player;
    if (n > game.power) {
      setPower(n);
      A.sfx.power();
      game.flash = 4;
      game.flashColor = '#d9ee4c';
      burst(p.x + p.w / 2, p.y + p.h / 2, '#d9ee4c', 12, 1.6);
    } else {
      game.score += 200;
      A.sfx.coin(4);
    }
  }

  function hurtPlayer(srcX) {
    const p = game.player;
    if (game.mode !== 'play') return;
    if (p.invuln > 0) return;
    if (cmdActive('sudo')) return;
    if (game.armor > 0) {
      game.armor--;
      p.invuln = 60;
      A.sfx.powerdown();
      floatText(p.x + p.w / 2, p.y, 'CHECKSUM OK', '#86dba6');
      return;
    }
    game.glitch = Math.max(game.glitch, 6);
    addShake(3);
    burst(p.x + p.w / 2, p.y + p.h / 2, '#ff6b3d', 10, 1.8);
    if (game.power > 0) {
      setPower(game.power - 1);
      p.invuln = 100;
      A.sfx.powerdown();
    } else {
      game.hearts--;
      p.invuln = 110;
      p.vy = -3.5;
      p.vx = srcX != null ? (p.x < srcX ? -2.8 : 2.8) : 0;
      A.sfx.hurt();
      game.flash = 6;
      game.flashColor = '#ff6b3d';
      if (game.hearts <= 0) die();
    }
  }

  function fallDeath() {
    game.hearts--;
    if (game.hearts <= 0) { die(); return; }
    respawn();
  }

  function respawn() {
    const p = game.player;
    const bottom = game.checkpoint ? game.checkpoint.bottom : game.spawn.bottom;
    p.x = game.checkpoint ? game.checkpoint.x : game.spawn.x;
    p.y = bottom - p.h;
    p.vx = 0;
    p.vy = 0;
    p.invuln = 90;
    game.chaseWall = null;
  }

  /* ---------------- entities ---------------- */

  function updateEnts() {
    for (const e of game.ents) {
      e.t = (e.t || 0) + 1;
      if (e.flash > 0) e.flash--;
      switch (e.type) {
        case 'virus':
        case 'worm':
        case 'trojan':
        case 'adware':
        case 'rootkit':
          updateWalker(e);
          break;
        case 'spy':
          updateSpy(e);
          break;
        case 'phish': {
          const p = game.player;
          if (Math.hypot(p.x - e.x, p.y - e.y) < 56) {
            e.dead = true;
            game.ents.push(makeWalker('virus', Math.floor((e.x + 6) / T), Math.floor((e.y + e.h) / T) - 1));
            floatText(e.x, e.y, 'PHISHED!', '#ff6b3d');
            A.sfx.hurt();
            burst(e.x + 6, e.y + 6, '#ff6b3d', 8, 1.5);
          }
          break;
        }
        case 'chip':
          updateChip(e);
          break;
        case 'taunt':
          if (e.t > 140) e.dead = true;
          break;
        case 'corpse':
          if (--e.life <= 0) e.dead = true;
          break;
        case 'platform':
          e.oldX = e.x;
          e.oldY = e.y;
          if (e.axis === 'x') {
            e.x += e.dir * e.speed;
            if (Math.abs(e.x - e.baseX) > e.range) e.dir *= -1;
            e.y = e.baseY;
          } else {
            e.y += e.dir * e.speed;
            if (Math.abs(e.y - e.baseY) > e.range) e.dir *= -1;
            e.x = e.baseX;
          }
          break;
      }
    }
    game.ents = game.ents.filter(e => !e.dead);
  }

  function updateChip(e) {
    const p = game.player;
    const dx = p.x + p.w / 2 - (e.x + e.w / 2);
    const dy = p.y + p.h / 2 - (e.y + e.h / 2);
    const dist = Math.hypot(dx, dy);
    if (dist < game.up.magnet) {
      e.mag = true;
      e.x += dx * 0.22;
      e.y += dy * 0.22;
    }
  }

  function updateWalker(e) {
    const p = game.player;
    if (e.type === 'trojan') {
      if (!e.awake) {
        if (Math.abs(p.x - e.x) < 80) { e.awake = true; A.sfx.click(); }
        return;
      }
      e.dir = p.x < e.x ? -1 : 1;
    }
    const slow = cmdActive('top') ? 0.45 : 1;
    if (e.type === 'adware') {
      e.vx = e.dir * e.spec.speed * slow;
      const hitWall = moveX(e);
      if (hitWall) e.dir *= -1;
      if (Math.abs(p.x - e.x) < 150) e.x += Math.sign(p.x - e.x) * 0.3;
      e.y = (e.baseY !== undefined ? e.baseY : (e.baseY = e.y)) + Math.sin(e.t * 0.05) * 10;
      if (e.shootCd === undefined) e.shootCd = 100;
      if (e.shootCd > 0) e.shootCd--;
      else if (Math.abs(p.x - e.x) < 130 && Math.abs(p.y - e.y) < 44) {
        e.shootCd = 140;
        game.darts.push({ x: e.x + e.w / 2, y: e.y + e.h / 2, w: 7, h: 7, vx: Math.sign(p.x - e.x) * 1.8, vy: 0, t: 0, kind: 'popup' });
        A.sfx.click();
      }
      return;
    }
    let spd = e.spec.speed;
    if (e.type === 'trojan') {
      if (e.charge === undefined) { e.charge = 0; e.chargeCd = 80; }
      if (e.charge < 0) {
        e.charge++;
        spd = 0;
        if (e.charge === 0) { e.charge = 26; A.sfx.dash(); }
      } else if (e.charge > 0) {
        e.charge--;
        spd = 3.2;
      } else if (e.chargeCd > 0) {
        e.chargeCd--;
      } else if (Math.abs(p.x - e.x) < 120 && Math.abs(p.y - e.y) < 48) {
        e.charge = -24;
        e.chargeCd = 130;
        e.flash = 20;
      }
    }
    e.vx = e.dir * spd * slow;
    e.vy = Math.min(e.vy + GRAV_FALL, MAX_FALL);
    const hitWall = moveX(e);
    const prevBottom = e.y + e.h;
    moveY(e, prevBottom);
    if (hitWall) e.dir *= -1;
    if (e.onGround) {
      const fx = e.dir > 0 ? e.x + e.w + 1 : e.x - 1;
      const below = Math.floor((e.y + e.h + 2) / T);
      const front = Math.floor(fx / T);
      if (!isSolid(front, below) && tileAt(front, below) !== '=') e.dir *= -1;
    }
    if (e.y > H + 40) e.dead = true;
  }

  function updateSpy(e) {
    const p = game.player;
    const dx = (p.x + p.w / 2) - (e.x + e.w / 2);
    const dy = (p.y + p.h / 2) - (e.y + e.h / 2);
    if (e.state === undefined) e.state = 'patrol';
    if (e.state === 'patrol') {
      e.x += e.dir * e.speed;
      const ahead = e.dir > 0 ? Math.floor((e.x + e.w + 1) / T) : Math.floor((e.x - 1) / T);
      const mid = Math.floor((e.y + e.h / 2) / T);
      if (isSolid(ahead, mid)) e.dir *= -1;
      e.y = e.baseY + Math.sin(e.t * 0.06) * 8;
      if (Math.abs(dx) < 90 && Math.abs(dy) < 70) { e.state = 'wind'; e.timer = 22; }
    } else if (e.state === 'wind') {
      e.timer--;
      if (e.timer <= 0) {
        e.state = 'dive';
        e.timer = 34;
        e.dvx = Math.sign(dx) * 2.2;
        e.dvy = Math.sign(dy) * 1.7;
      }
    } else if (e.state === 'dive') {
      e.x += e.dvx;
      e.y = Math.min(e.y + e.dvy, 156);
      e.timer--;
      if (e.timer <= 0) { e.state = 'back'; e.timer = 70; }
    } else if (e.state === 'back') {
      e.y += (e.baseY - e.y) * 0.08;
      e.x += e.dir * e.speed * 0.5;
      e.timer--;
      if (e.timer <= 0) e.state = 'patrol';
    }
  }

  /* ---------------- boss ---------------- */

  function spawnBoss() {
    const a = game.arena;
    const mini = game.level.def.boss === 'mini';
    const x = clamp(a.startX + W / 2 - 20, a.startX + 30, game.level.wpx - 60);
    const hp = mini ? 6 : 10 + 3 * (game.ng || 0);
    game.boss = {
      type: 'boss', x, y: -70,
      w: mini ? 28 : 38, h: mini ? 38 : 34,
      vx: 0, vy: 0, onGround: false,
      hp, maxHp: hp,
      state: 'drop', timer: 0, invuln: 0,
      facing: -1, hops: 0, phase: 1, deadTimer: 0, heartDropped: false,
      mini,
      sprite: mini ? 'rootkit' : 'boss',
      scale: mini ? 3 : 2,
      tauntT: 300
    };
  }

  function updateBoss() {
    const b = game.boss;
    if (!b) return;
    const p = game.player;
    if (b.invuln > 0) b.invuln--;
    b.timer++;

    if (b.state === 'dead') {
      b.deadTimer--;
      if (b.deadTimer <= 0) {
        if (b.mini) {
          game.boss = null;
          A.playMusic('s' + (game.sector + 1));
        } else {
          win();
        }
      }
      return;
    }

    if (b.state === 'drop' || b.state === 'hop') {
      b.vy = Math.min(b.vy + 0.35, MAX_FALL);
      b.vx = clamp(b.vx, -1.8, 1.8);
      const hitWall = moveX(b);
      if (hitWall) b.vx *= -0.5;
      const prevBottom = b.y + b.h;
      moveY(b, prevBottom, false);
      if (b.onGround) {
        if (b.state === 'drop') {
          b.state = 'idle';
          b.timer = 30;
          addShake(6);
          A.sfx.boom();
          burst(b.x + b.w / 2, b.y + b.h, '#ff6b3d', 16, 2.4);
        } else {
          b.state = 'stun';
          b.timer = 0;
          b.vx = 0;
          addShake(3);
          burst(b.x + b.w / 2, b.y + b.h, '#c43206', 8, 1.8);
          if (!b.mini && b.phase >= 2) spawnEncrypted();
          b.hops++;
          if (b.hops % (b.mini ? 2 : b.phase === 3 ? 1 : b.phase === 2 ? 2 : 3) === 0) bossVolley();
        }
      }
    } else if (b.state === 'stun') {
      if (b.timer > (b.mini ? 26 : b.phase === 3 ? 22 : b.phase === 2 ? 34 : 50)) { b.state = 'idle'; b.timer = 0; }
    } else if (b.state === 'idle') {
      const wait = b.mini ? 30 : b.phase === 3 ? 20 : b.phase === 2 ? 34 : 60;
      if (b.timer > wait) {
        b.state = 'hop';
        b.vy = -6.2;
        b.vx = Math.sign(p.x - b.x) * (b.phase === 2 ? 1.5 : 1.1);
        b.facing = b.vx < 0 ? -1 : 1;
      }
    }

    if (b.hp <= b.maxHp / 4 && b.phase === 2) {
      b.phase = 3;
      game.darts = [];
      addShake(6);
      A.sfx.bossHit();
      floatText(b.x + b.w / 2, b.y, 'FINAL ENCRYPTION', '#ff6b3d');
    }

    if (b.hp <= b.maxHp / 2 && b.phase === 1) {
      b.phase = 2;
      if (!b.heartDropped) {
        b.heartDropped = true;
        game.ents.push({ type: 'heart', x: b.x + b.w / 2 - 6, y: b.y - 20, w: 12, h: 10, t: 0, vy: 0 });
      }
      if (!b.mini) {
        const ly = 6 * T;
        game.ents.push({ type: 'lock', x: game.arena.startX + 40, y: ly, w: 14, h: 14, hp: 2, t: 0, flash: 0 });
        game.ents.push({ type: 'lock', x: game.arena.startX + W - 60, y: ly, w: 14, h: 14, hp: 2, t: 0, flash: 0 });
        floatText(b.x + b.w / 2, b.y, 'ENCRYPTION KEYS EXPOSED', '#d9ee4c');
      }
      A.sfx.bossHit();
    }

    if (b.tauntT === undefined) b.tauntT = 300;
    b.tauntT--;
    if (b.tauntT <= 0 && b.state !== 'dead') {
      b.tauntT = 420;
      const lines = ['YOUR FILES ARE MINE', 'PAY UP, OPERATOR', '404 SKILL NOT FOUND', 'I OWN THE KERNEL'];
      game.ents.push({ type: 'taunt', text: lines[(b.hops + (b.tauntT / 420 | 0)) % lines.length], x: game.arena.startX + 60, y: 60, w: 112, h: 20, t: 0 });
    }

    if (overlap(p, b)) {
      if (p.vy > 0 && p.y + p.h - p.vy <= b.y + 12) {
        p.vy = -6.5;
        p.y = b.y - p.h;
        hitBoss();
      } else {
        hurtPlayer(b.x + b.w / 2);
      }
    }
  }

  function spawnEncrypted() {
    if (game.blocks.length > 4) return;
    const p = game.player;
    const n = game.boss.phase === 3 ? 3 : game.boss.phase === 2 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const x = clamp(p.x + (i === 0 ? -30 : 30) + (Math.random() - 0.5) * 20, game.arena.startX + 8, game.level.wpx - 24);
      game.blocks.push({ x, y: -14, w: 14, h: 14, vy: 0, t: 0, warn: 45 });
    }
  }

  function bossVolley() {
    const b = game.boss;
    const p = game.player;
    const dir = p.x < b.x ? -1 : 1;
    b.facing = dir;
    const n = b.phase + 1;
    for (let i = 0; i < n; i++) {
      const y = clamp(p.y + p.h / 2 - 10 + i * 14, b.y, b.y + b.h);
      game.darts.push({ x: b.x + b.w / 2, y, w: 9, h: 5, vx: dir * 2.5, vy: 0, t: 0 });
    }
    A.sfx.fire();
  }

  function hitBoss(force = false) {
    const b = game.boss;
    if (!b || b.state === 'dead') return;
    if (!force && b.invuln > 0) return;
    b.hp--;
    b.invuln = force ? 16 : 38;
    game.glitch = Math.max(game.glitch, 8);
    addShake(4);
    A.sfx.bossHit();
    game.freeze = 3;
    burst(b.x + b.w / 2, b.y + b.h / 2, '#d9ee4c', 10, 2);
    if (b.hp <= 0) killBoss();
  }

  function killBoss() {
    const b = game.boss;
    b.state = 'dead';
    b.deadTimer = 110;
    addShake(10);
    game.freeze = 26;
    game.glitch = 20;
    A.sfx.boom();
    burst(b.x + b.w / 2, b.y + b.h / 2, '#ff6b3d', 44, 4);
    burst(b.x + b.w / 2, b.y + b.h / 2, '#d9ee4c', 32, 3.2);
    burst(b.x + b.w / 2, b.y + b.h / 2, '#eee6d7', 24, 2.4);
    game.darts = [];
    game.blocks = [];
    if (b.mini) {
      game.arena.cleared = true;
      game.ents.push({ type: 'heart', x: b.x + b.w / 2 - 6, y: b.y + 12, w: 12, h: 10, t: 0, vy: 0 });
      floatText(b.x + b.w / 2, b.y, 'PROCESS TERMINATED', '#d9ee4c');
    }
  }

  /* ---------------- projectiles ---------------- */

  function updateProjectiles() {
    for (const bolt of game.bolts) {
      bolt.t++;
      bolt.x += bolt.vx;
      const c = Math.floor((bolt.x + bolt.w / 2) / T);
      const r = Math.floor((bolt.y + bolt.h / 2) / T);
      if (isSolid(c, r)) {
        bolt.dead = true;
        burst(bolt.x, bolt.y, '#d9ee4c', 4, 1);
        continue;
      }
      for (const e of game.ents) {
        if (e.dead) continue;
        if (e.type === 'lock') {
          if (!bolt.dead && overlap(bolt, e)) {
            bolt.dead = true;
            e.hp--;
            e.flash = 20;
            A.sfx.stomp();
            burst(e.x + e.w / 2, e.y + e.h / 2, '#ff6b3d', 6, 1.4);
            if (e.hp <= 0) {
              e.dead = true;
              burst(e.x + e.w / 2, e.y + e.h / 2, '#d9ee4c', 14, 2);
              addShake(4);
              hitBoss(true);
            }
          }
          continue;
        }
        if (!['virus', 'worm', 'spy', 'trojan', 'adware', 'rootkit'].includes(e.type)) continue;
        if (overlap(bolt, e)) {
          if (bolt.pierce > 0) { bolt.pierce--; bolt.x += 6; } else bolt.dead = true;
          e.hp--;
          A.sfx.stomp();
          burst(e.x + e.w / 2, e.y, '#d9ee4c', 6, 1.3);
          if (e.hp <= 0) killEnemy(e);
          break;
        }
      }
      for (const bl of game.blocks) {
        if (!bolt.dead && !bl.dead && overlap(bolt, bl)) {
          bolt.dead = true;
          bl.dead = true;
          game.score += 50;
          A.sfx.stomp();
          burst(bl.x + bl.w / 2, bl.y + bl.h / 2, '#ff6b3d', 8, 1.6);
        }
      }
      const b = game.boss;
      if (!bolt.dead && b && b.state !== 'dead' && overlap(bolt, b)) {
        bolt.dead = true;
        hitBoss();
      }
      if (bolt.t > 60) bolt.dead = true;
    }
    game.bolts = game.bolts.filter(b => !b.dead);

    for (const d of game.darts) {
      d.t++;
      d.x += d.vx;
      d.y += d.vy;
      if (overlap(d, game.player)) { d.dead = true; hurtPlayer(d.x); }
      const c = Math.floor((d.x + d.w / 2) / T);
      const r = Math.floor((d.y + d.h / 2) / T);
      if (isSolid(c, r)) { d.dead = true; burst(d.x, d.y, '#ff6b3d', 5, 1); }
      if (d.t > 240) d.dead = true;
    }
    game.darts = game.darts.filter(d => !d.dead);

    for (const bl of game.blocks) {
      bl.t++;
      if (bl.warn > 0) { bl.warn--; continue; }
      bl.vy = Math.min(bl.vy + 0.25, 6.5);
      bl.y += bl.vy;
      if (overlap(bl, game.player)) { bl.dead = true; hurtPlayer(bl.x + bl.w / 2); burst(bl.x + bl.w / 2, bl.y + bl.h, '#c43206', 8, 1.6); continue; }
      const r = Math.floor((bl.y + bl.h) / T);
      const c = Math.floor((bl.x + bl.w / 2) / T);
      if (isSolid(c, r) || bl.y > H) {
        bl.dead = true;
        burst(bl.x + bl.w / 2, bl.y + bl.h, '#c43206', 8, 1.6);
        addShake(1);
        const minions = game.ents.filter(en => (en.type === 'virus' || en.type === 'worm' || en.type === 'adware') && en.x > game.arena.startX).length;
        if (bl.y <= H && minions < 2) {
          game.ents.push(makeWalker('virus', Math.floor((bl.x + bl.w / 2) / T), Math.max(0, Math.floor((bl.y + bl.h) / T) - 1)));
          A.sfx.click();
        }
      }
    }
    game.blocks = game.blocks.filter(bl => !bl.dead);
  }

  /* ---------------- camera / arena ---------------- */

  function updateChase() {
    const cw = game.chaseWall;
    if (!cw) return;
    cw.t++;
    cw.x += 1.5;
    if (cw.t % 5 === 0) burst(cw.x + 8 + Math.random() * 18, Math.random() * H, Math.random() < 0.5 ? '#ff6b3d' : '#b18cff', 1, 1);
    if (overlap({ x: cw.x, y: 0, w: 26, h: H }, game.player)) hurtPlayer(cw.x + 60);
    if (cw.x > game.level.wpx) game.chaseWall = null;
  }

  function drawChase() {
    const cw = game.chaseWall;
    if (!cw) return;
    const x = Math.round(cw.x);
    ctx.fillStyle = 'rgba(196,50,6,.3)';
    ctx.fillRect(x, 0, 26, H);
    for (let i = 0; i < 16; i++) {
      const h = hash(i + Math.floor(game.frame / 3));
      ctx.fillStyle = h < 0.5 ? 'rgba(255,107,61,.6)' : 'rgba(177,140,255,.45)';
      ctx.fillRect(x + 2 + h * 20, (h * 977) % H, 3 + h * 4, 2 + h * 5);
    }
    ctx.fillStyle = '#ff6b3d';
    ctx.fillRect(x + 25, 0, 1, H);
  }

  function updateCamera() {
    const a = game.arena;
    const p = game.player;
    let target = p.x + p.w / 2 - W / 2 + p.facing * 14;
    let min = 0;
    let max = Math.max(0, game.level.wpx - W);
    if (a.active) min = a.startX;
    target = clamp(target, min, max);
    game.camX += (target - game.camX) * 0.14;
    if (Math.abs(target - game.camX) < 0.1) game.camX = target;
  }

  function updateArena() {
    const a = game.arena;
    if (a.warn > 0) a.warn--;
    if (a.gateCol < 0 || a.active) return;
    const gateX = a.gateCol * T;
    if (game.player.x > gateX + 44) {
      a.active = true;
      a.startX = gateX;
      a.warn = 110;
      addShake(6);
      spawnBoss();
      A.playMusic('boss');
      A.sfx.bossHit();
    }
  }

  function addShake(n) {
    game.shake = Math.max(game.shake, n);
  }

  /* ---------------- state ---------------- */

  function update() {
    game.frame++;
    if (game.shake > 0) game.shake *= 0.86;
    if (game.shake < 0.4) game.shake = 0;
    if (game.flash > 0) game.flash--;
    if (game.banner && game.banner.t > 0) game.banner.t--;

    if (game.freeze > 0) { game.freeze--; return; }

    if (game.mode === 'title') {
      updateEnts();
      updateParticles();
      const span = Math.max(0, game.level.wpx - W);
      game.camX = span * (0.5 + 0.5 * Math.sin(game.frame * 0.0016));
      return;
    }
    if (game.mode !== 'play') return;

    game.runTime++;
    if (game.cmd) { game.cmd.t--; if (game.cmd.t <= 0) game.cmd = null; }
    if (game.coffee > 0) game.coffee--;
    if (game.styleT > 0) game.styleT--;
    else if (game.style > 0 && game.frame % 30 === 0) {
      game.style = Math.max(0, game.style - 1);
      game.styleTier = Math.floor(game.style / 5);
    }
    updatePlayer();
    if (game.mode !== 'play') return;
    updateEnts();
    updateBoss();
    updateProjectiles();
    updateParticles();
    updateTexts();
    updateCamera();
    updateArena();
    updateChase();
    input.jumpPressed = false;
    input.dashPressed = false;
  }

  /* ---------------- rendering ---------------- */

  const tileCache = {};

  function makeTile(kind, accent) {
    const c = document.createElement('canvas');
    c.width = T;
    c.height = T;
    const g = c.getContext('2d');
    if (kind === 'groundTop') {
      g.fillStyle = '#221c15';
      g.fillRect(0, 0, T, T);
      g.fillStyle = '#eee6d7';
      g.fillRect(0, 0, T, 2);
      g.fillStyle = accent || '#d9ee4c';
      g.fillRect(3, 3, 3, 1);
      g.fillRect(11, 3, 2, 1);
      g.fillStyle = '#15120e';
      g.fillRect(0, 3, T, 1);
      g.fillStyle = 'rgba(0,0,0,.32)';
      g.fillRect(0, 10, T, 1);
      g.fillRect(7, 4, 1, 6);
      g.fillRect(2, 11, 1, 5);
      g.fillRect(T - 1, 0, 1, T);
      g.fillRect(0, T - 1, T, 1);
      g.fillStyle = 'rgba(238,230,215,.09)';
      g.fillRect(4, 6, 2, 2);
      g.fillRect(11, 13, 2, 2);
    } else if (kind === 'groundFill') {
      g.fillStyle = '#1b1611';
      g.fillRect(0, 0, T, T);
      g.fillStyle = 'rgba(0,0,0,.35)';
      g.fillRect(0, 0, T, 1);
      g.fillRect(0, 0, 1, T);
      g.fillRect(0, 8, T, 1);
      g.fillRect(8, 8, 1, 8);
      g.fillStyle = 'rgba(238,230,215,.05)';
      g.fillRect(4, 4, 2, 2);
      g.fillRect(11, 12, 2, 2);
    } else if (kind === 'platform') {
      g.fillStyle = '#d9ee4c';
      g.fillRect(0, 0, T, 2);
      g.fillStyle = '#15120e';
      g.fillRect(0, 2, T, 3);
      g.fillStyle = '#eee6d7';
      g.fillRect(1, 3, 1, 1);
      g.fillRect(T - 2, 3, 1, 1);
      g.fillStyle = 'rgba(217,238,76,.22)';
      g.fillRect(0, 5, T, 1);
    } else if (kind === 'spike' || kind === 'spikeDown') {
      const down = kind === 'spikeDown';
      g.fillStyle = '#eee6d7';
      g.beginPath();
      if (down) { g.moveTo(0, 0); g.lineTo(4, T - 4); g.lineTo(8, 0); }
      else { g.moveTo(0, T); g.lineTo(4, 4); g.lineTo(8, T); }
      g.closePath();
      g.fill();
      g.beginPath();
      if (down) { g.moveTo(8, 0); g.lineTo(12, T - 4); g.lineTo(16, 0); }
      else { g.moveTo(8, T); g.lineTo(12, 4); g.lineTo(16, T); }
      g.closePath();
      g.fill();
      g.fillStyle = '#ff6b3d';
      g.fillRect(3, down ? 8 : 4, 2, 6);
      g.fillRect(11, down ? 8 : 4, 2, 6);
    } else if (kind === 'crate') {
      g.fillStyle = '#ffd166';
      g.fillRect(0, 0, T, T);
      g.fillStyle = '#8a5a1f';
      g.fillRect(0, 6, T, 2);
      g.fillRect(6, 0, 2, T);
      g.fillStyle = '#15120e';
      g.strokeRect(0.5, 0.5, T - 1, T - 1);
      g.fillRect(2, 2, 2, 2);
      g.fillRect(12, 2, 2, 2);
      g.fillRect(2, 12, 2, 2);
      g.fillRect(12, 12, 2, 2);
      g.fillStyle = '#c43206';
      g.fillRect(9, 3, 1, 4);
      g.fillRect(8, 7, 1, 3);
      g.fillRect(10, 10, 1, 3);
    } else if (kind === 'gate') {
      g.fillStyle = 'rgba(196,50,6,.35)';
      g.fillRect(0, 0, T, T);
      g.fillStyle = 'rgba(217,238,76,.55)';
      for (let y = -T; y < T; y += 8) {
        g.beginPath();
        g.moveTo(0, y + 8);
        g.lineTo(T, y);
        g.lineTo(T, y + 2);
        g.lineTo(0, y + 10);
        g.closePath();
        g.fill();
      }
      g.strokeStyle = '#ff6b3d';
      g.strokeRect(0.5, 0.5, T - 1, T - 1);
    }
    return c;
  }

  function tile(kind, accent) {
    const key = kind + (accent || '');
    if (!tileCache[key]) tileCache[key] = makeTile(kind, accent);
    return tileCache[key];
  }

  const hash = n => {
    const s = Math.sin(n * 127.1) * 43758.5453;
    return s - Math.floor(s);
  };

  function theme() {
    return THEMES[(game.level ? game.level.theme : 0) % THEMES.length];
  }

  const THEME_GLYPHS = [
    ['>_', '01', '101'],
    ['{}', '[]', 'KEY'],
    ['</>', '::', 'PING'],
    ['!#', 'K', '0x0'],
    ['36', '0x', 'LOCK']
  ];

  let vignette = null;

  function drawVignette() {
    if (!vignette) {
      vignette = ctx.createRadialGradient(W / 2, H / 2, H * 0.5, W / 2, H / 2, H * 1.05);
      vignette.addColorStop(0, 'rgba(0,0,0,0)');
      vignette.addColorStop(1, 'rgba(0,0,0,.38)');
    }
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);
  }

  function drawThemeLayer(cam) {
    const ti = (game.level ? game.level.theme : 0) % THEME_GLYPHS.length;
    const set = THEME_GLYPHS[ti];
    ctx.fillStyle = rgba(THEMES[ti].accent, 0.06);
    ctx.font = '44px Silkscreen, monospace';
    for (let i = 0; i < 6; i++) {
      const h = hash(i * 7 + ti * 13 + 3);
      const gx = ((h * 1500 - cam * 0.25) % (W + 120) + W + 120) % (W + 120) - 60;
      const gy = 50 + hash(i * 3 + ti) * (H - 80);
      ctx.fillText(set[i % set.length], gx, gy);
    }
    if (ti === 2) {
      ctx.strokeStyle = 'rgba(92,192,234,.09)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 8; i++) {
        const h = hash(i + 40);
        const nx = ((h * 900 - cam * 0.3) % (W + 80) + W + 80) % (W + 80) - 40;
        const ny = 20 + hash(i + 90) * (H - 40);
        ctx.strokeRect(Math.round(nx) + 0.5, Math.round(ny) + 0.5, 3, 3);
        ctx.beginPath();
        ctx.moveTo(Math.round(nx) + 4, Math.round(ny) + 2);
        ctx.lineTo(Math.round(nx) + 26, Math.round(ny) + 2);
        ctx.stroke();
      }
    }
    if (ti === 4) {
      ctx.font = '9px Silkscreen, monospace';
      ctx.fillStyle = 'rgba(217,238,76,.08)';
      for (let i = 0; i < 10; i++) {
        const h = hash(i + 7);
        const col = ((h * 700 - cam * 0.4) % (W + 60) + W + 60) % (W + 60) - 30;
        const off = (game.frame * (0.3 + h * 0.5) + h * 100) % (H + 40);
        for (let j = 0; j < 5; j++) {
          const ch = '01'[(i + j + Math.floor(game.frame / 20)) % 2];
          ctx.fillText(ch, col, (off + j * 9) % (H + 20) - 10);
        }
      }
    }
  }

  const glowCache = {};

  function drawBackground() {
    const cam = game.camX;
    const th = theme();
    const ti = (game.level ? game.level.theme : 0) % THEMES.length;
    ctx.fillStyle = th.sky;
    ctx.fillRect(0, 0, W, H);

    if (!glowCache[ti]) {
      const hg = ctx.createLinearGradient(0, H - 90, 0, H);
      hg.addColorStop(0, rgba(th.accent, 0));
      hg.addColorStop(1, rgba(th.accent, 0.10));
      glowCache[ti] = hg;
    }
    ctx.fillStyle = glowCache[ti];
    ctx.fillRect(0, H - 90, W, 90);

    ctx.strokeStyle = 'rgba(238,230,215,.05)';
    ctx.lineWidth = 1;
    const gs = 24;
    const off = ((cam * 0.2) % gs + gs) % gs;
    for (let x = -off; x < W; x += gs) {
      ctx.beginPath();
      ctx.moveTo(Math.round(x) + 0.5, 0);
      ctx.lineTo(Math.round(x) + 0.5, H);
      ctx.stroke();
    }
    for (let y = 0; y < H; y += gs) {
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(W, y + 0.5);
      ctx.stroke();
    }

    ctx.strokeStyle = rgba(th.accent, 0.08);
    ctx.font = '110px Silkscreen, monospace';
    const wx = 40 - (((cam * 0.1) % 340) + 340) % 340;
    ctx.strokeText(th.wm, wx, 130);
    ctx.strokeText(th.wm, wx + 340, 130);

    drawThemeLayer(cam);

    ctx.strokeStyle = rgba(th.accent, 0.12);
    ctx.setLineDash([4, 12]);
    ctx.lineDashOffset = -cam * 0.5;
    for (let i = 0; i < 3; i++) {
      const y = 36 + i * 56;
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(W, y + 0.5);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    ctx.font = '10px Silkscreen, monospace';
    ctx.fillStyle = rgba(th.accent, 0.24);
    for (let i = 0; i < 26; i++) {
      const h = hash(i + 1);
      const gx = ((h * 997 - cam * 0.5) % (W + 40) + W + 40) % (W + 40) - 20;
      const gy = 12 + (h * 8.3 % 1) * (H - 30);
      const gi = Math.floor((h * 13 + game.frame / 40) % th.glyph.length);
      ctx.fillText(th.glyph[gi], gx, gy);
    }
  }

  function drawLaser(x, y) {
    const phase = laserPhase();
    ctx.fillStyle = '#2a241d';
    ctx.fillRect(x, y, T, T);
    ctx.fillStyle = '#8c8174';
    ctx.fillRect(x, y + 2, 2, 5);
    ctx.fillRect(x + T - 2, y + 2, 2, 5);
    ctx.fillRect(x, y + T - 7, 2, 5);
    ctx.fillRect(x + T - 2, y + T - 7, 2, 5);
    if (phase === 'on') {
      ctx.fillStyle = 'rgba(255,107,61,.25)';
      ctx.fillRect(x, y + 5, T, 7);
      ctx.fillStyle = '#ff6b3d';
      ctx.fillRect(x, y + 7, T, 3);
      ctx.fillStyle = '#eee6d7';
      ctx.fillRect(x, y + 8, T, 1);
    } else if (phase === 'warn' && Math.floor(game.frame / 6) % 2 === 0) {
      ctx.fillStyle = '#ff6b3d';
      ctx.fillRect(x + 2, y + 8, T - 4, 1);
    }
  }

  function drawConveyor(ch, x, y) {
    ctx.drawImage(tile('groundFill'), x, y);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, T, T);
    ctx.clip();
    ctx.strokeStyle = '#d9ee4c';
    ctx.lineWidth = 1;
    const ph = Math.floor(game.frame / 2) % 8;
    for (let i = -1; i < 3; i++) {
      const bx = x + i * 8 + ph;
      ctx.beginPath();
      if (ch === '>') {
        ctx.moveTo(bx, y + 4);
        ctx.lineTo(bx + 4, y + 8);
        ctx.lineTo(bx, y + 12);
      } else {
        ctx.moveTo(bx + 4, y + 4);
        ctx.lineTo(bx, y + 8);
        ctx.lineTo(bx + 4, y + 12);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawTiles() {
    const c0 = Math.max(0, Math.floor(game.camX / T) - 1);
    const c1 = Math.min(game.level.width - 1, c0 + COLS + 3);
    for (let r = 0; r < ROWS; r++) {
      for (let c = c0; c <= c1; c++) {
        const ch = game.level.tiles[r][c];
        if (ch === '-') continue;
        const x = c * T;
        const y = r * T;
        if (ch === '#') {
          const above = tileAt(c, r - 1);
          ctx.drawImage(above === '#' ? tile('groundFill') : tile('groundTop', theme().accent), x, y);
        } else if (ch === '=') {
          ctx.drawImage(tile('platform'), x, y);
        } else if (ch === '^') {
          ctx.drawImage(tile('spike'), x, y);
        } else if (ch === 'V') {
          ctx.drawImage(tile('spikeDown'), x, y);
        } else if (ch === 'B') {
          ctx.drawImage(tile('crate'), x, y);
        } else if (ch === '?') {
          const solid = corruptSolid();
          const cyc = game.frame % 160;
          if (solid && cyc > 140 && Math.floor(game.frame / 4) % 2 === 0) continue;
          ctx.fillStyle = solid ? '#2a241d' : 'rgba(42,36,29,.35)';
          ctx.fillRect(x, y, T, T);
          ctx.strokeStyle = solid ? '#b18cff' : 'rgba(177,140,255,.4)';
          ctx.strokeRect(x + 0.5, y + 0.5, T - 1, T - 1);
          ctx.fillStyle = solid ? '#b18cff' : 'rgba(177,140,255,.5)';
          ctx.font = '9px Silkscreen, monospace';
          ctx.fillText('?', x + 5, y + 12);
        } else if (ch === '>' || ch === '<') {
          drawConveyor(ch, x, y);
        } else if (ch === '%') {
          drawLaser(x, y);
        } else if (ch === 'G' && game.arena.active) {
          ctx.drawImage(tile('gate'), x, y);
        }
      }
    }
  }

  function drawEnts() {
    for (const e of game.ents) {
      if (e.flash > 0 && Math.floor(e.flash / 4) % 2 === 0) continue;
      switch (e.type) {
        case 'chip': {
          if (e.hidden && !cmdActive('grep')) {
            const dx = e.x - (game.player.x + game.player.w / 2);
            const dy = e.y - (game.player.y + game.player.h / 2);
            if (Math.hypot(dx, dy) > 56) break;
            ctx.globalAlpha = 0.35;
          }
          const bob = Math.sin(e.t / 18) * 1.5;
          S.draw(ctx, 'chip', Math.floor(e.t / 16), e.x + e.w / 2, e.y + e.h + bob);
          ctx.globalAlpha = 1;
          break;
        }
        case 'phish': {
          S.draw(ctx, 'chip', Math.floor(e.t / 10), e.x + e.w / 2, e.y + e.h + Math.sin(e.t / 14) * 2);
          break;
        }
        case 'corpse':
          S.draw(ctx, e.sprite, 0, e.x + e.w / 2, e.y + e.h, e.dir < 0, 1, { x: 1.25, y: 0.35 });
          break;
        case 'coffee':
          S.draw(ctx, 'coffee', 0, e.x + e.w / 2, e.y + e.h + Math.sin(e.t / 20) * 1.5);
          break;
        case 'lock': {
          if (e.flash > 0 && Math.floor(e.flash / 4) % 2 === 0) break;
          const bob = Math.sin(e.t * 0.08) * 2;
          S.draw(ctx, 'eblock', 0, e.x + e.w / 2, e.y + e.h + bob);
          ctx.fillStyle = '#d9ee4c';
          ctx.font = '7px Silkscreen, monospace';
          ctx.fillText(String(e.hp), e.x + 4, e.y - 3 + bob);
          break;
        }
        case 'taunt': {
          const alpha = Math.min(1, (140 - e.t) / 20, e.t / 8);
          ctx.globalAlpha = Math.max(0, alpha);
          ctx.fillStyle = '#eee6d7';
          ctx.fillRect(e.x, e.y, e.w, e.h);
          ctx.strokeStyle = '#15120e';
          ctx.strokeRect(e.x + 0.5, e.y + 0.5, e.w - 1, e.h - 1);
          ctx.fillStyle = '#c43206';
          ctx.fillRect(e.x + 1, e.y + 1, e.w - 2, 5);
          ctx.fillStyle = '#15120e';
          ctx.font = '7px Silkscreen, monospace';
          ctx.fillText(e.text, e.x + 4, e.y + 14);
          ctx.globalAlpha = 1;
          break;
        }
        case 'rootkit': {
          const near = Math.abs(game.player.x - e.x) < 90;
          ctx.globalAlpha = near ? 1 : 0.3 + 0.12 * Math.sin(e.t * 0.2);
          S.draw(ctx, 'rootkit', Math.floor(e.t / 14) % 2, e.x + e.w / 2, e.y + e.h, e.dir < 0);
          ctx.globalAlpha = 1;
          break;
        }
        case 'cmd': {
          S.draw(ctx, 'cmd', 0, e.x + e.w / 2, e.y + e.h + Math.sin(e.t / 16) * 1.5);
          const col = { sudo: '#d9ee4c', kill: '#ff6b3d', top: '#5cc0ea', grep: '#86dba6' }[e.kind];
          ctx.fillStyle = col;
          ctx.fillRect(Math.round(e.x), Math.round(e.y + e.h + 3), e.w, 2);
          break;
        }
        case 'patch':
          S.draw(ctx, 'patch', 0, e.x + e.w / 2, e.y + e.h + Math.sin(e.t / 20) * 1.5);
          break;
        case 'firewall':
          S.draw(ctx, 'firewall', 0, e.x + e.w / 2, e.y + e.h + Math.sin(e.t / 20 + 1) * 1.5);
          break;
        case 'heart':
          S.draw(ctx, 'heart', 0, e.x + e.w / 2, e.y + e.h + Math.sin(e.t / 24) * 1.5);
          break;
        case 'virus':
        case 'worm':
        case 'spy':
        case 'adware':
        case 'trojan': {
          let frame = Math.floor(e.t / 12) % 2;
          if (e.type === 'trojan') frame = e.awake ? 1 : 0;
          S.draw(ctx, e.type, frame, e.x + e.w / 2, e.y + e.h, e.dir < 0);
          break;
        }
        case 'door':
          S.draw(ctx, 'door', 0, e.x + e.w / 2, e.y + e.h);
          break;
        case 'checkpoint':
          S.draw(ctx, e.on ? 'check_on' : 'check_off', 0, e.x + e.w / 2, e.y + e.h);
          break;
        case 'platform':
          ctx.fillStyle = '#d9ee4c';
          ctx.fillRect(Math.round(e.x), Math.round(e.y), e.w, 3);
          ctx.fillStyle = '#15120e';
          ctx.fillRect(Math.round(e.x), Math.round(e.y) + 3, e.w, 3);
          ctx.fillStyle = 'rgba(255,107,61,.9)';
          ctx.fillRect(Math.round(e.x) + 2, Math.round(e.y) + 1, 2, 1);
          ctx.fillRect(Math.round(e.x) + e.w - 4, Math.round(e.y) + 1, 2, 1);
          break;
      }
    }
  }

  function drawPlayer() {
    const p = game.player;
    if (!p) return;
    if (p.invuln > 0 && Math.floor(game.frame / 4) % 2 === 0) return;
    const big = game.power > 0;
    const moving = Math.abs(p.vx) > 0.25;
    let name;
    let frame = 0;
    if (!p.onGround) name = big ? 'hero_big_fall' : 'hero_fall';
    else if (moving) {
      name = big ? 'hero_big_run' : 'hero_run';
      frame = Math.floor(p.walkT / 9) % 4;
    } else {
      name = big ? 'hero_big_idle' : 'hero_idle';
      frame = Math.floor(game.frame / 40) % 2;
    }
    if (big && game.power === 2 && input.fire && p.fireCd > 8) name = 'hero_big_shoot';
    S.draw(ctx, name, frame, p.x + p.w / 2, p.y + p.h, p.facing < 0, 1, { x: p.sqX, y: p.sqY });
    if (cmdActive('sudo')) {
      ctx.strokeStyle = `rgba(217,238,76,${0.4 + 0.35 * Math.sin(game.frame * 0.2)})`;
      ctx.lineWidth = 1;
      ctx.strokeRect(Math.round(p.x - 2) + 0.5, Math.round(p.y - 2) + 0.5, p.w + 4, p.h + 4);
    }
  }

  function drawBoss() {
    const b = game.boss;
    if (!b) return;
    if (b.invuln > 0 && Math.floor(b.invuln / 4) % 2 === 0) return;
    let frame = 0;
    if (b.mini) frame = Math.floor(game.frame / 10) % 2;
    else if (b.phase === 3) frame = Math.floor(game.frame / 6) % 3;
    else if (b.phase === 2) frame = 1;
    else if (b.state === 'idle' && b.timer > 60) frame = 2;
    S.draw(ctx, b.sprite, frame, b.x + b.w / 2, b.y + b.h, b.facing < 0, b.scale);
  }

  function drawProjectiles() {
    for (const bolt of game.bolts) S.draw(ctx, 'bolt', 0, bolt.x + bolt.w / 2, bolt.y + bolt.h);
    for (const d of game.darts) {
      if (d.kind === 'popup') {
        const px = Math.round(d.x);
        const py = Math.round(d.y);
        ctx.fillStyle = '#eee6d7';
        ctx.fillRect(px, py, 7, 7);
        ctx.fillStyle = '#15120e';
        ctx.fillRect(px + 1, py + 1, 5, 1);
        ctx.fillStyle = '#c43206';
        ctx.fillRect(px + 2, py + 3, 1, 1);
        ctx.fillRect(px + 4, py + 3, 1, 1);
      } else {
        S.draw(ctx, 'packet', 0, d.x + d.w / 2, d.y + d.h);
      }
    }
    for (const bl of game.blocks) {
      if (bl.warn > 0) {
        if (Math.floor(bl.warn / 6) % 2 === 0) {
          ctx.fillStyle = 'rgba(255,107,61,.5)';
          ctx.fillRect(Math.round(bl.x + 2), 176, 10, 2);
          ctx.fillStyle = '#ff6b3d';
          ctx.font = '8px Silkscreen, monospace';
          ctx.fillText('!', Math.round(bl.x + 5), 172);
        }
        continue;
      }
      S.draw(ctx, 'eblock', 0, bl.x + bl.w / 2, bl.y + bl.h);
    }
  }

  function drawParticles() {
    for (const p of game.parts) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawBossBar() {
    const b = game.boss;
    if (!b || b.state === 'dead') return;
    const gw = 170;
    const x = W / 2 - gw / 2;
    const y = 40;
    ctx.fillStyle = 'rgba(21,18,14,.85)';
    ctx.fillRect(x - 6, y - 13, gw + 12, 27);
    ctx.strokeStyle = '#eee6d7';
    ctx.strokeRect(x - 6.5, y - 13.5, gw + 13, 28);
    ctx.fillStyle = '#eee6d7';
    ctx.font = '8px Silkscreen, monospace';
    ctx.fillText(b.mini ? 'ROOTKIT WARDEN // HIDDEN PROCESS' : 'RANSOMWARE // ENCRYPTION CORE', x, y - 3);
    const seg = (gw - (b.maxHp - 1)) / b.maxHp;
    for (let i = 0; i < b.maxHp; i++) {
      ctx.fillStyle = i < b.hp ? (i < 3 ? '#ff6b3d' : '#d9ee4c') : 'rgba(238,230,215,.15)';
      ctx.fillRect(x + i * (seg + 1), y + 3, seg, 7);
    }
  }

  function drawWarning() {
    if (game.arena.warn <= 0) return;
    if (Math.floor(game.arena.warn / 8) % 2 === 0) return;
    ctx.fillStyle = '#ff6b3d';
    ctx.font = '16px Silkscreen, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('WARNING', W / 2, H / 2 - 10);
    ctx.fillStyle = '#eee6d7';
    ctx.font = '8px Silkscreen, monospace';
    ctx.fillText('RANSOMWARE DETECTED // KERNEL BREACH', W / 2, H / 2 + 8);
    ctx.textAlign = 'left';
  }

  function drawBanner() {
    const bn = game.banner;
    if (!bn || bn.t <= 0) return;
    const inT = Math.min(1, (170 - bn.t) / 20);
    const outT = Math.min(1, bn.t / 20);
    const alpha = Math.min(inT, outT);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(21,18,14,.85)';
    ctx.fillRect(0, 26, W, 26);
    ctx.fillStyle = '#d9ee4c';
    ctx.font = '10px Silkscreen, monospace';
    ctx.fillText(bn.text, 10, 39);
    ctx.fillStyle = '#8c8174';
    ctx.font = '7px Silkscreen, monospace';
    ctx.fillText(bn.sub, 10, 48);
    ctx.globalAlpha = 1;
  }

  function drawHud() {
    const y = 7;
    let x = 6;
    for (let i = 0; i < MAX_HEARTS; i++) {
      if (i < game.hearts) S.draw(ctx, 'heart', 0, x + 6, y + 9);
      else { ctx.globalAlpha = 0.16; S.draw(ctx, 'heart', 0, x + 6, y + 9); ctx.globalAlpha = 1; }
      x += 13;
    }
    if (game.armor > 0) {
      ctx.strokeStyle = '#86dba6';
      ctx.strokeRect(x + 2.5, y + 2.5, 6, 6);
      x += 12;
    }
    ctx.font = '7px Silkscreen, monospace';
    ctx.fillStyle = game.power ? '#d9ee4c' : 'rgba(238,230,215,.45)';
    ctx.fillText(['PATCH NONE', 'PATCH UPDATED', 'PATCH FIREWALL'][game.power], x + 3, y + 8);
    const pl = game.player;
    if (pl) {
      ctx.fillStyle = 'rgba(92,192,234,.22)';
      ctx.fillRect(6, 22, 34, 3);
      ctx.fillStyle = '#5cc0ea';
      ctx.fillRect(6, 22, 34 * clamp(1 - pl.dashCd / 40, 0, 1), 3);
    }
    if (game.coffee > 0) {
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(46, 20, 6, 5);
      ctx.fillRect(52, 21, 2, 2);
      ctx.fillStyle = 'rgba(255,209,102,.25)';
      ctx.fillRect(57, 22, 26, 3);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(57, 22, 26 * clamp(game.coffee / 600, 0, 1), 3);
    }

    ctx.textAlign = 'right';
    ctx.font = '8px Silkscreen, monospace';
    ctx.fillStyle = '#eee6d7';
    ctx.fillText('DATA ' + String(game.score).padStart(6, '0'), W - 6, y + 7);
    ctx.font = '7px Silkscreen, monospace';
    ctx.fillStyle = 'rgba(238,230,215,.55)';
    ctx.fillText('SECTOR ' + Math.min(game.sector + 1, LV.LEVELS.length) + '/' + LV.LEVELS.length + '  ' + formatTime(game.runTime), W - 6, y + 18);
    ctx.textAlign = 'left';
  }

  function render() {
    ctx.save();
    drawBackground();
    const sx = game.shake > 0 ? (Math.random() - 0.5) * game.shake * 2 : 0;
    const sy = game.shake > 0 ? (Math.random() - 0.5) * game.shake : 0;
    ctx.translate(Math.round(-game.camX + sx), Math.round(sy));
    drawTiles();
    drawChase();
    drawEnts();
    drawBoss();
    drawPlayer();
    drawProjectiles();
    drawParticles();
    drawTexts();
    if (game.poundWave) {
      const pw = game.poundWave;
      ctx.strokeStyle = `rgba(238,230,215,${pw.t / 14})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(pw.x, pw.y, (14 - pw.t) * 6 + 6, (14 - pw.t) * 2 + 2, 0, 0, Math.PI * 2);
      ctx.stroke();
      pw.t--;
      if (pw.t <= 0) game.poundWave = null;
    }
    ctx.restore();
    drawVignette();
    drawHud();

    if (game.arena.active) drawBossBar();
    drawWarning();
    drawBanner();
    drawCmd();
    drawStyle();

    if (game.flash > 0) {
      ctx.globalAlpha = game.flash / 8;
      ctx.fillStyle = game.flashColor;
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
    }

    if (game.glitch > 0) {
      for (let i = 0; i < 3; i++) {
        const y = Math.floor(Math.random() * (H - 16));
        const h = 4 + Math.floor(Math.random() * 14);
        const dx = Math.round((Math.random() - 0.5) * 24);
        ctx.drawImage(canvas, 0, y, W, h, dx, y, W, h);
        if (Math.random() < 0.5) {
          ctx.fillStyle = Math.random() < 0.5 ? 'rgba(217,238,76,.14)' : 'rgba(255,107,61,.14)';
          ctx.fillRect(dx, y, W, h);
        }
      }
      game.glitch--;
    }
  }

  function drawCmd() {
    const c = game.cmd;
    if (!c) return;
    const labels = { sudo: 'sudo', kill: 'kill -9', top: 'top', grep: 'grep' };
    const max = { sudo: 620, kill: 1, top: 500, grep: 500 };
    const bw = 132;
    ctx.fillStyle = 'rgba(21,18,14,.85)';
    ctx.fillRect(6, H - 23, bw, 17);
    ctx.strokeStyle = '#86dba6';
    ctx.strokeRect(6.5, H - 22.5, bw - 1, 16);
    ctx.fillStyle = '#86dba6';
    ctx.font = '8px Silkscreen, monospace';
    ctx.fillText('> ' + labels[c.kind], 11, H - 11);
    const w = Math.max(0, Math.min(1, c.t / (max[c.kind] || 500))) * 40;
    ctx.fillStyle = 'rgba(134,219,166,.3)';
    ctx.fillRect(bw - 46, H - 16, 40, 4);
    ctx.fillStyle = '#86dba6';
    ctx.fillRect(bw - 46, H - 16, w, 4);
  }

  /* ---------------- HUD / overlays ---------------- */

  function formatTime(frames) {
    const sec = Math.floor(frames / 60);
    return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
  }

  const OVERLAYS = ['title', 'pause', 'clear', 'gameover', 'win'];

  function setOverlay(name) {
    for (const o of OVERLAYS) $('ov-' + o).hidden = o !== name;
  }

  function saveBest() {
    if (game.score > best) {
      best = game.score;
      try { localStorage.setItem('malwars.best', String(best)); } catch (_) {}
    }
  }

  function saveRun() {
    try {
      localStorage.setItem('malwars.save', JSON.stringify({
        sector: game.sector, score: game.score, hearts: game.hearts,
        upCount: game.upCount, runTime: game.runTime, deaths: game.deaths, ng: game.ng
      }));
    } catch (_) {}
  }

  function clearSave() {
    try { localStorage.removeItem('malwars.save'); } catch (_) {}
    const btn = $('btn-continue');
    if (btn) btn.hidden = true;
  }

  function hasSave() {
    try { return !!localStorage.getItem('malwars.save'); } catch (_) { return false; }
  }

  function continueRun() {
    let sv = null;
    try { sv = JSON.parse(localStorage.getItem('malwars.save') || 'null'); } catch (_) {}
    if (!sv) { startRun(); return; }
    resetUp();
    for (const [id, n] of Object.entries(sv.upCount || {})) for (let i = 0; i < n; i++) applyUpgrade(id, true);
    game.sector = sv.sector || 0;
    game.score = sv.score || 0;
    game.runTime = sv.runTime || 0;
    game.deaths = sv.deaths || 0;
    game.ng = sv.ng || 0;
    game.checkpoint = null;
    game.power = 0;
    A.init();
    loadLevel(game.sector, { hearts: sv.hearts || 3 });
    game.mode = 'play';
    setOverlay(null);
    A.playMusic('s' + (game.sector + 1));
  }

  function startRun() {
    clearSave();
    game.sector = 0;
    game.score = 0;
    game.checkpoint = null;
    game.power = 0;
    game.runTime = 0;
    game.deaths = 0;
    resetUp();
    A.init();
    loadLevel(0, { hearts: 3 });
    game.mode = 'play';
    setOverlay(null);
    A.playMusic('s1');
  }

  function nextSector() {
    game.sector++;
    if (game.sector >= LV.LEVELS.length) { win(); return; }
    saveRun();
    A.init();
    loadLevel(game.sector, { power: game.power, hearts: Math.max(2, game.hearts), checkpoint: null });
    game.mode = 'play';
    setOverlay(null);
    A.playMusic('s' + (game.sector + 1));
  }

  function retry() {
    A.init();
    loadLevel(game.sector, { checkpoint: game.checkpoint, hearts: 3, power: 0 });
    game.mode = 'play';
    setOverlay(null);
    A.playMusic(game.arena.active ? 'boss' : 's' + (game.sector + 1));
  }

  function toTitle() {
    game.mode = 'title';
    game.sector = 0;
    game.score = 0;
    game.ng = 0;
    game.runTime = 0;
    game.deaths = 0;
    loadLevel(0);
    setOverlay('title');
    $('btn-continue').hidden = !hasSave();
    A.playMusic('title');
  }

  function levelClear() {
    if (game.mode !== 'play') return;
    game.mode = 'clear';
    if (game.dataTotal > 0 && game.dataGot >= game.dataTotal) game.score += 500;
    $('clear-name').textContent = game.level.def.name;
    $('clear-score').textContent = String(game.score).padStart(6, '0');
    $('clear-data').textContent = game.dataGot + '/' + game.dataTotal;
    $('clear-time').textContent = formatTime(game.runTime);
    setOverlay('clear');
    spawnUpgrades();
    A.stopMusic();
    A.sfx.power();
  }

  function die() {
    game.deaths++;
    game.mode = 'gameover';
    $('go-score').textContent = String(game.score).padStart(6, '0');
    setOverlay('gameover');
    A.stopMusic();
    A.sfx.over();
    saveBest();
  }

  function rankFor(deaths, seconds) {
    if (deaths <= 1 && seconds < 360) return 'S';
    if (deaths <= 4 && seconds < 600) return 'A';
    if (deaths <= 9) return 'B';
    return 'C';
  }

  function win() {
    if (game.mode === 'win') return;
    game.mode = 'win';
    clearSave();
    saveBest();
    const rank = rankFor(game.deaths, game.runTime / 60);
    let bestT = 0;
    try { bestT = parseInt(localStorage.getItem('malwars.bestTime') || '0', 10) || 0; } catch (_) {}
    if (!bestT || game.runTime < bestT) {
      bestT = game.runTime;
      try { localStorage.setItem('malwars.bestTime', String(bestT)); } catch (_) {}
    }
    $('win-score').textContent = String(game.score).padStart(6, '0');
    $('win-best').textContent = String(best).padStart(6, '0');
    $('win-time').textContent = formatTime(game.runTime);
    $('win-besttime').textContent = formatTime(bestT);
    $('win-deaths').textContent = String(game.deaths);
    $('win-rank').textContent = rank;
    setOverlay('win');
    A.stopMusic();
    A.sfx.win();
  }

  function newGamePlus() {
    game.ng++;
    startRun();
  }

  function togglePause() {
    if (game.mode === 'play') {
      game.mode = 'paused';
      setOverlay('pause');
      A.stopMusic();
    } else if (game.mode === 'paused') {
      game.mode = 'play';
      setOverlay(null);
      A.playMusic(game.arena.active ? 'boss' : 's' + (game.sector + 1));
    }
  }

  function toggleFullscreen() {
    const el = $('screen');
    if (!document.fullscreenElement) {
      const req = el.requestFullscreen || el.webkitRequestFullscreen;
      if (req) Promise.resolve(req.call(el)).catch(() => {});
    } else if (document.exitFullscreen) {
      document.exitFullscreen();
    }
  }

  function toggleMute() {
    A.init();
    const m = A.toggleMute();
    $('btn-mute').textContent = m ? '✕' : '♪';
    $('btn-mute').setAttribute('aria-label', m ? 'Unmute' : 'Mute');
  }

  /* ---------------- input ---------------- */

  const GAME_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'];
  const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'KeyB', 'KeyA'];
  let konamiIdx = 0;

  window.addEventListener('keydown', e => {
    const k = e.code;
    const onButton = e.target && e.target.tagName === 'BUTTON';
    if (GAME_KEYS.includes(k) && !onButton) e.preventDefault();
    if (e.repeat) return;

    if (k === 'ArrowLeft' || k === 'KeyA') input.left = true;
    else if (k === 'ArrowRight' || k === 'KeyD') input.right = true;
    else if (k === 'ArrowUp' || k === 'KeyW') { input.up = true; input.jump = true; input.jumpPressed = true; }
    else if (k === 'ArrowDown' || k === 'KeyS') input.down = true;
    else if (k === 'Space') { input.jump = true; input.jumpPressed = true; }
    else if (k === 'KeyZ' || k === 'KeyJ') input.fire = true;
    else if (k === 'KeyX' || k === 'ShiftLeft' || k === 'ShiftRight') input.dashPressed = true;
    else if (k === 'KeyP' || k === 'Escape') togglePause();
    else if (k === 'KeyM') toggleMute();
    else if (k === 'KeyF') toggleFullscreen();

    if (k === 'Enter' || k === 'Space') {
      if (game.mode === 'title') startRun();
      else if (game.mode === 'gameover') retry();
      else if (game.mode === 'win') startRun();
      else if (game.mode === 'paused' && k === 'Enter') togglePause();
    }
    if (k === 'KeyR' && (game.mode === 'gameover' || game.mode === 'play')) retry();

    if (game.mode === 'clear' && ['Digit1', 'Digit2', 'Digit3'].includes(k)) {
      const btns = document.querySelectorAll('#upgrade-row .up-card');
      const b = btns[+k.slice(-1) - 1];
      if (b) b.click();
    }

    if (k === KONAMI[konamiIdx]) {
      konamiIdx++;
      if (konamiIdx === KONAMI.length) {
        konamiIdx = 0;
        A.init();
        game.cmd = { kind: 'sudo', t: 900 };
        floatText(game.player.x, game.player.y - 10, '> sudo konami', '#86dba6');
        A.sfx.power();
      }
    } else {
      konamiIdx = k === KONAMI[0] ? 1 : 0;
    }
  });

  window.addEventListener('keyup', e => {
    const k = e.code;
    if (k === 'ArrowLeft' || k === 'KeyA') input.left = false;
    else if (k === 'ArrowRight' || k === 'KeyD') input.right = false;
    else if (k === 'ArrowUp' || k === 'KeyW') { input.up = false; input.jump = false; }
    else if (k === 'ArrowDown' || k === 'KeyS') input.down = false;
    else if (k === 'Space') input.jump = false;
    else if (k === 'KeyZ' || k === 'KeyJ') input.fire = false;
  });

  window.addEventListener('blur', () => {
    input.left = input.right = input.up = input.down = input.jump = input.fire = false;
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.mode === 'play') togglePause();
  });

  document.querySelectorAll('[data-k]').forEach(btn => {
    const key = btn.dataset.k;
    const press = e => {
      e.preventDefault();
      btn.classList.add('down');
      A.init();
      if (key === 'jump') { input.jump = true; input.jumpPressed = true; }
      else input[key] = true;
      if (key === 'left' || key === 'right') {
        const now = performance.now();
        if (btn._tap && btn._dir === key && now - btn._tap < 260) input.dashPressed = true;
        btn._tap = now;
        btn._dir = key;
      }
      if (game.mode === 'title') startRun();
    };
    const release = e => {
      if (e) e.preventDefault();
      btn.classList.remove('down');
      if (key === 'jump') input.jump = false;
      else input[key] = false;
    };
    btn.addEventListener('pointerdown', press);
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('pointerleave', release);
    btn.addEventListener('contextmenu', e => e.preventDefault());
  });

  $('btn-start').addEventListener('click', startRun);
  $('btn-resume').addEventListener('click', togglePause);
  $('btn-quit').addEventListener('click', toTitle);
  $('btn-retry').addEventListener('click', retry);
  $('btn-title').addEventListener('click', toTitle);
  $('btn-again').addEventListener('click', newGamePlus);
  $('btn-pause').addEventListener('click', togglePause);
  $('btn-mute').addEventListener('click', toggleMute);
  $('btn-full').addEventListener('click', toggleFullscreen);
  $('btn-continue').addEventListener('click', continueRun);
  document.addEventListener('fullscreenchange', () => {
    const btn = $('btn-full');
    if (btn) btn.textContent = document.fullscreenElement ? 'EXIT FS' : 'FULLSCREEN';
  });

  /* ---------------- main loop ---------------- */

  let last = performance.now();
  let acc = 0;

  function loop(now) {
    requestAnimationFrame(loop);
    let dt = now - last;
    last = now;
    if (dt > 100) dt = 100;
    acc += dt;
    let steps = 0;
    while (acc >= STEP && steps < 5) {
      update();
      acc -= STEP;
      steps++;
    }
    render();
  }

  MALWARS.debug = {
    game, input,
    loadLevel, startRun, nextSector, retry,
    step: n => { for (let i = 0; i < n; i++) update(); },
    render: () => render()
  };

  resetUp();
  loadLevel(0);
  setOverlay('title');
  $('btn-continue').hidden = !hasSave();
  requestAnimationFrame(loop);
})();
