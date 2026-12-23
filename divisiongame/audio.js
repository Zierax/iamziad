/* ============================================================
   MALWARS audio v2 — a chiptune engine on Web Audio.
   Square leads with echo, harmony, triangle bass, noise drums.
   Five sector themes, a boss theme and a title theme. No files.
   ============================================================ */
(() => {
  'use strict';
  const MALWARS = (window.MALWARS = window.MALWARS || {});

  let actx = null;
  let master = null;
  let musicBus = null;
  let sfxBus = null;
  let echo = null;
  let noiseBuf = null;
  let muted = false;

  let musicTimer = null;
  let musicStep = 0;
  let musicNext = 0;
  let musicName = null;

  const midi = n => 440 * Math.pow(2, (n - 69) / 12);
  const H = pat => Array.from({ length: 32 }, (_, i) => +pat[i % pat.length]);

  function init() {
    if (actx) {
      if (actx.state === 'suspended') actx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    actx = new AC();

    master = actx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    const lp = actx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 9500;
    master.connect(lp);
    lp.connect(actx.destination);

    musicBus = actx.createGain();
    musicBus.gain.value = 0.22;
    musicBus.connect(master);

    sfxBus = actx.createGain();
    sfxBus.gain.value = 0.5;
    sfxBus.connect(master);

    echo = actx.createDelay();
    echo.delayTime.value = 0.21;
    const fb = actx.createGain();
    fb.gain.value = 0.28;
    const wet = actx.createGain();
    wet.gain.value = 0.16;
    musicBus.connect(echo);
    echo.connect(fb);
    fb.connect(echo);
    echo.connect(wet);
    wet.connect(master);
  }

  function tone(freq, dur, type = 'square', vol = 0.2, when = 0, bus = null, to = 0) {
    if (!actx) return;
    const t = actx.currentTime + when;
    const o = actx.createOscillator();
    const g = actx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(20, freq), t);
    if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(bus || sfxBus);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function noise(dur, vol = 0.2, when = 0, bus = null, cutoff = 1800) {
    if (!actx) return;
    if (!noiseBuf) {
      noiseBuf = actx.createBuffer(1, actx.sampleRate, actx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t = actx.currentTime + when;
    const src = actx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const f = actx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = cutoff;
    const g = actx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(bus || sfxBus);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  let jumpN = 0;

  const sfx = {
    jump() {
      jumpN = (jumpN + 1) % 2;
      tone(jumpN ? 240 : 262, 0.13, 'square', 0.15, 0, null, jumpN ? 520 : 560);
    },
    coin(n = 0) {
      const b = 88 + Math.min(n, 7);
      tone(midi(b), 0.05, 'square', 0.13);
      tone(midi(b + 7), 0.11, 'square', 0.13, 0.05);
    },
    stomp() { noise(0.08, 0.18, 0, null, 900); tone(170, 0.1, 'square', 0.14, 0, null, 70); },
    fire() { tone(940, 0.07, 'square', 0.1, 0, null, 300); },
    dash() { noise(0.09, 0.12, 0, null, 3000); tone(620, 0.08, 'sawtooth', 0.08, 0, null, 180); },
    pound() { tone(140, 0.16, 'square', 0.16, 0, null, 40); noise(0.1, 0.14, 0, null, 600); },
    hurt() { tone(320, 0.28, 'sawtooth', 0.2, 0, null, 60); noise(0.12, 0.1, 0, null, 1200); },
    power() { [72, 76, 79, 84].forEach((n, i) => tone(midi(n), 0.1, 'square', 0.15, i * 0.07)); },
    powerdown() { [84, 79, 76, 72].forEach((n, i) => tone(midi(n), 0.09, 'square', 0.14, i * 0.06)); },
    checkpoint() { tone(midi(72), 0.08, 'square', 0.14); tone(midi(79), 0.18, 'square', 0.14, 0.08); },
    bossHit() { noise(0.12, 0.22, 0, null, 1400); tone(90, 0.16, 'square', 0.18, 0, null, 45); },
    boom() { noise(0.5, 0.28, 0, null, 700); tone(110, 0.5, 'sawtooth', 0.18, 0, null, 28); },
    click() { tone(660, 0.05, 'square', 0.1); },
    win() { [72, 76, 79, 84, 79, 84, 88, 91].forEach((n, i) => tone(midi(n), i === 7 ? 0.6 : 0.12, 'square', 0.15, i * 0.12)); },
    over() { [64, 60, 55, 48].forEach((n, i) => tone(midi(n), 0.28, 'triangle', 0.2, i * 0.22)); }
  };

  const SONGS = {
    title: {
      bpm: 92,
      lead: [69, 0, 0, 0, 76, 0, 0, 0, 72, 0, 0, 0, 74, 0, 0, 0, 65, 0, 0, 0, 72, 0, 0, 0, 69, 0, 0, 0, 67, 0, 0, 0],
      bass: [45, 0, 0, 0, 45, 0, 0, 0, 41, 0, 0, 0, 41, 0, 0, 0, 48, 0, 0, 0, 48, 0, 0, 0, 43, 0, 0, 0, 43, 0, 0, 0],
      hat: H('1000')
    },
    s1: {
      bpm: 140,
      lead: [69, 0, 72, 0, 76, 0, 72, 0, 69, 0, 76, 0, 72, 0, 69, 0, 65, 0, 69, 0, 72, 0, 69, 0, 65, 0, 72, 0, 69, 0, 65, 0],
      lead2: [69, 0, 72, 0, 76, 0, 72, 0, 79, 0, 76, 0, 72, 0, 69, 0, 65, 0, 69, 0, 72, 0, 74, 0, 76, 0, 72, 0, 69, 0, 67, 0],
      harm: [0, 0, 0, 0, 72, 0, 0, 0, 0, 0, 72, 0, 0, 0, 0, 0, 60, 0, 0, 0, 69, 0, 0, 0, 0, 0, 69, 0, 0, 0, 0, 0],
      bass: [45, 0, 45, 0, 52, 0, 45, 0, 41, 0, 41, 0, 48, 0, 41, 0, 48, 0, 48, 0, 55, 0, 48, 0, 43, 0, 43, 0, 50, 0, 43, 0],
      hat: H('10101011')
    },
    s2: {
      bpm: 124,
      lead: [74, 0, 77, 0, 81, 0, 77, 0, 74, 0, 81, 0, 77, 0, 74, 0, 72, 0, 74, 0, 77, 0, 74, 0, 72, 0, 77, 0, 74, 0, 72, 0],
      harm: [0, 0, 0, 0, 0, 0, 0, 0, 69, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 69, 0, 0, 0, 0, 0, 0, 0],
      bass: [38, 0, 38, 0, 45, 0, 38, 0, 36, 0, 36, 0, 43, 0, 36, 0, 41, 0, 41, 0, 48, 0, 41, 0, 38, 0, 38, 0, 45, 0, 38, 0],
      hat: H('10011010')
    },
    s3: {
      bpm: 144,
      lead: [76, 0, 79, 0, 83, 0, 79, 0, 76, 0, 83, 0, 79, 0, 76, 0, 74, 0, 76, 0, 79, 0, 76, 0, 74, 0, 79, 0, 76, 0, 74, 0],
      harm: [0, 0, 0, 0, 0, 0, 0, 0, 71, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 71, 0, 0, 0, 0, 0, 0, 0],
      bass: [40, 40, 0, 40, 47, 0, 40, 0, 38, 38, 0, 38, 45, 0, 38, 0, 43, 43, 0, 43, 50, 0, 43, 0, 40, 40, 0, 40, 47, 0, 40, 0],
      hat: H('10110110')
    },
    s4: {
      bpm: 132,
      lead: [72, 0, 75, 0, 79, 0, 75, 0, 72, 0, 79, 0, 75, 0, 72, 0, 70, 0, 72, 0, 75, 0, 72, 0, 70, 0, 75, 0, 72, 0, 70, 0],
      harm: [0, 0, 0, 0, 0, 0, 0, 0, 67, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 67, 0, 0, 0, 0, 0, 0, 0],
      bass: [36, 0, 36, 0, 43, 0, 36, 0, 34, 0, 34, 0, 41, 0, 34, 0, 39, 0, 39, 0, 46, 0, 39, 0, 36, 0, 36, 0, 43, 0, 36, 0],
      hat: H('10101011')
    },
    s5: {
      bpm: 118,
      lead: [64, 0, 0, 63, 64, 0, 67, 0, 64, 0, 0, 63, 62, 0, 64, 0, 64, 0, 0, 63, 64, 0, 70, 0, 69, 0, 67, 0, 64, 0, 62, 0],
      lead2: [64, 0, 0, 63, 64, 0, 67, 0, 64, 0, 0, 63, 62, 0, 64, 0, 64, 0, 0, 63, 64, 0, 70, 0, 72, 0, 70, 0, 67, 0, 64, 0],
      harm: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 59, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      bass: [28, 0, 28, 0, 28, 0, 34, 0, 28, 0, 28, 0, 33, 0, 28, 0, 28, 0, 28, 0, 35, 0, 28, 0, 33, 0, 31, 0, 28, 0, 26, 0],
      hat: H('10001000')
    },
    boss: {
      bpm: 156,
      lead: [64, 0, 64, 67, 0, 64, 63, 0, 64, 0, 67, 0, 70, 0, 67, 0, 64, 0, 64, 67, 0, 64, 62, 0, 64, 0, 67, 0, 63, 0, 61, 0],
      harm: [0, 0, 0, 0, 59, 0, 0, 0, 0, 0, 0, 0, 0, 0, 59, 0, 0, 0, 0, 0, 58, 0, 0, 0, 0, 0, 0, 0, 0, 0, 57, 0],
      bass: [40, 40, 0, 40, 40, 0, 40, 40, 40, 40, 0, 40, 40, 0, 40, 40, 38, 38, 0, 38, 38, 0, 38, 38, 36, 36, 0, 36, 36, 0, 36, 36],
      arp: [59, 0, 0, 59, 62, 0, 0, 62, 59, 0, 0, 59, 64, 0, 0, 64, 58, 0, 0, 58, 62, 0, 0, 62, 57, 0, 0, 57, 61, 0, 0, 61],
      hat: H('11011101')
    }
  };

  SONGS.s6 = {
    bpm: 136,
    lead: [77, 0, 81, 0, 84, 0, 81, 0, 77, 0, 84, 0, 81, 0, 77, 0, 76, 0, 77, 0, 81, 0, 77, 0, 76, 0, 81, 0, 77, 0, 76, 0],
    harm: [0, 0, 0, 0, 0, 0, 0, 0, 72, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 72, 0, 0, 0, 0, 0, 0, 0],
    bass: [38, 0, 38, 0, 45, 0, 38, 0, 36, 0, 36, 0, 43, 0, 36, 0, 41, 0, 41, 0, 48, 0, 41, 0, 38, 0, 38, 0, 45, 0, 38, 0],
    hat: H('10101011')
  };

  SONGS.s7 = {
    bpm: 108,
    lead: [64, 0, 0, 0, 67, 0, 0, 0, 64, 0, 0, 0, 63, 0, 0, 0, 62, 0, 0, 0, 67, 0, 0, 0, 70, 0, 0, 0, 69, 0, 0, 0],
    bass: [28, 0, 0, 0, 28, 0, 0, 0, 33, 0, 0, 0, 33, 0, 0, 0, 31, 0, 0, 0, 31, 0, 0, 0, 26, 0, 0, 0, 26, 0, 0, 0],
    hat: H('1000')
  };

  SONGS.s8 = {
    bpm: 128,
    lead: [81, 0, 79, 0, 76, 0, 79, 0, 81, 0, 84, 0, 79, 0, 76, 0, 74, 0, 76, 0, 79, 0, 76, 0, 74, 0, 71, 0, 74, 0, 76, 0],
    harm: [0, 0, 0, 0, 0, 0, 0, 0, 72, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 67, 0, 0, 0, 0, 0, 0, 0],
    bass: [45, 0, 45, 0, 52, 0, 45, 0, 41, 0, 41, 0, 48, 0, 41, 0, 43, 0, 43, 0, 50, 0, 43, 0, 45, 0, 45, 0, 52, 0, 45, 0],
    hat: H('10011010')
  };

  SONGS.s9 = {
    bpm: 100,
    lead: [62, 0, 0, 0, 65, 0, 0, 0, 69, 0, 0, 0, 67, 0, 0, 0, 62, 0, 0, 0, 65, 0, 0, 0, 70, 0, 0, 0, 69, 0, 0, 0],
    bass: [38, 0, 0, 0, 38, 0, 0, 0, 34, 0, 0, 0, 34, 0, 0, 0, 36, 0, 0, 0, 36, 0, 0, 0, 31, 0, 0, 0, 31, 0, 0, 0],
    hat: H('1000')
  };

  function scheduler() {
    if (!actx || !musicName) return;
    const song = SONGS[musicName];
    const stepDur = 60 / song.bpm / 2;
    while (musicNext < actx.currentTime + 0.12) {
      const s = musicStep % 32;
      const loop = Math.floor(musicStep / 32) % 2;
      const when = musicNext - actx.currentTime;
      const leadPat = loop === 1 && song.lead2 ? song.lead2 : song.lead;
      const lead = leadPat[s];
      if (lead) tone(midi(lead), stepDur * 0.9, 'square', 0.09, when, musicBus);
      const harm = song.harm && song.harm[s];
      if (harm) tone(midi(harm), stepDur * 0.8, 'triangle', 0.1, when, musicBus);
      const bass = song.bass[s];
      if (bass) tone(midi(bass), stepDur * 0.95, 'triangle', 0.2, when, musicBus);
      const arp = song.arp && song.arp[s];
      if (arp) tone(midi(arp + 12), stepDur * 0.35, 'square', 0.03, when, musicBus);
      if (song.hat[s]) noise(0.02, 0.03, when, musicBus, 6500);
      musicStep++;
      musicNext += stepDur;
    }
  }

  function playMusic(name) {
    if (!actx || !SONGS[name]) return;
    if (musicName === name && musicTimer) return;
    stopMusic();
    musicName = name;
    musicStep = 0;
    musicNext = actx.currentTime + 0.06;
    musicTimer = setInterval(scheduler, 25);
    scheduler();
  }

  function stopMusic() {
    if (musicTimer) clearInterval(musicTimer);
    musicTimer = null;
    musicName = null;
  }

  function toggleMute() {
    muted = !muted;
    if (master) master.gain.value = muted ? 0 : 0.5;
    return muted;
  }

  MALWARS.AUDIO = { init, sfx, playMusic, stopMusic, toggleMute, get muted() { return muted; } };
})();
