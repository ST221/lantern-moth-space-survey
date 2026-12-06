// Sound, synthesised on the spot with Web Audio (no sound files): the engine's rumble while
// burning, the lantern's rising sweep tone, a chime when a find lands, a thud on impact —
// and a slow ambient score under it all (MUSIC below), sequenced live, never a sound file.

// The score: D dorian, 66 BPM, 4/4, an 8-bar loop (about 29 s). A pad chord per bar over a sine
// bass, and a sparse bell melody through a soft echo. Bars are scheduled one after another, and
// every pad swells in over the tail of the one before, so the loop has no seam.
const MUSIC = {
  bpm: 66,
  level: 0.3, // the music bus, against 1.0 for the sound effects (both under the master gain)
  duck: 0.5, // paused: the music drops to half
  // [bass, pad notes] in MIDI, one per bar.
  chords: [
    [38, [50, 53, 57, 60, 64]], // Dm9
    [34, [50, 53, 57, 58, 62]], // Bbmaj7 (add9 on top)
    [41, [53, 57, 60, 64]], // Fmaj7
    [36, [52, 55, 60, 62]], // Cadd9
    [38, [50, 53, 57, 60, 64]], // Dm9
    [43, [53, 55, 58, 62]], // Gm9 (no root on top)
    [34, [50, 53, 57, 64]], // Bbmaj7#11
    [33, [50, 52, 57]], // Asus4, which leans back into Dm9
  ],
  melody: null, // per bar, built from LOOP_TUNE below
};

// The lantern motif: five notes, a rising fifth that turns and settles on the ninth —
// D5 (dotted quarter) A5 (eighth) G5 (quarter) A5 (quarter) E5 (dotted half).
// [beat, semitones above D5, length in beats]. The score, the find sting and the bank chime
// are all built from it.
export const MOTIF = [[0, 0, 1.5], [1.5, 7, 0.5], [2, 5, 1], [3, 7, 1], [4, 2, 3]];
const D5 = 74;
const motif = (root, at, voice) => MOTIF.map(([b, n, len]) => [at + b, root + n, len, voice]);
// The 8-bar tune, in beats from the top of the loop: [beat, MIDI, beats, voice].
// 'lead' is the bell with a soft octave-down double, 'echo' a quieter, darker bell.
const LOOP_TUNE = [
  ...motif(D5, 0, 'lead'), // bars 1-2, Dm9 → Bbmaj7: the motif; its E5 rings as the #11
  ...motif(D5 - 2, 8, 'echo'), // bars 3-4, Fmaj7 → Cadd9: answered a step lower (C G F G D)
  ...motif(D5, 16, 'lead').slice(0, 4), // bars 5-6, Dm9 → Gm9: the head again ...
  [20, 86, 2, 'lead'], [22, 84, 1, 'lead'], [23, 81, 1, 'lead'], // ... lifting to D6 C6 A5
  [24, 77, 1.5, 'echo'], [25.5, 84, 0.5, 'echo'], [26, 81, 2, 'echo'], // bar 7: the head's rhythm, F5 C6 A5
  [30, 76, 2, 'echo'], // bar 8, Asus4: E5, leaning back to the motif's D5
];
// A find: the motif an octave up. Banking: the motif come home (E5 A5 G5 A5 D6).
const FIND_STING = MOTIF.map(([b, n, len]) => [b, D5 + 12 + n, len]);
const BANK_STING = [[0, D5 + 2, 1.5], [1.5, D5 + 7, 0.5], [2, D5 + 5, 1], [3, D5 + 7, 1], [4, D5 + 12, 3]];
MUSIC.melody = MUSIC.chords.map((_, bar) => LOOP_TUNE.filter(([b]) => b >= bar * 4 && b < bar * 4 + 4).map(([b, n, len, voice]) => [b - bar * 4, n, len, voice]));
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

export function createAudio(startMuted = false) {
  let ac = null, master = null, engine = null, engineGain = null;
  // Music: its bus, the echo, the scheduler and what it has queued (for the debug hook).
  let musicBus = null, echoIn = null, musicTimer = null, wantMusic = false, ducked = false;
  let nextBar = 0, barIndex = 0, notesQueued = 0, loops = 0, stings = 0;
  let muted = startMuted;
  const VOLUME = 0.35;
  function unlock() {
    if (ac) {
      if (ac.state === 'suspended') ac.resume();
      return;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    ac = new Ctx();
    master = ac.createGain();
    master.gain.value = muted ? 0 : VOLUME;
    master.connect(ac.destination);
    // Engine: filtered noise loop.
    const buffer = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    engine = ac.createBufferSource();
    engine.buffer = buffer;
    engine.loop = true;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 380;
    engineGain = ac.createGain();
    engineGain.gain.value = 0;
    engine.connect(filter).connect(engineGain).connect(master);
    engine.start();
    if (wantMusic) startMusic();
  }
  // ---- music ---------------------------------------------------------------------------------
  function musicGraph() {
    musicBus = ac.createGain();
    musicBus.gain.value = ducked ? MUSIC.level * MUSIC.duck : MUSIC.level;
    musicBus.connect(master);
    // A dark feedback echo for the bells: a dotted eighth, each repeat duller than the last.
    echoIn = ac.createGain();
    const delay = ac.createDelay(2);
    delay.delayTime.value = (60 / MUSIC.bpm) * 0.75;
    const feedback = ac.createGain();
    feedback.gain.value = 0.34;
    const tone = ac.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 2200;
    const wet = ac.createGain();
    wet.gain.value = 0.45;
    echoIn.connect(delay).connect(tone).connect(feedback).connect(delay);
    tone.connect(wet).connect(musicBus);
  }
  function startMusic() {
    if (!ac || musicTimer) return;
    if (!musicBus) musicGraph();
    nextBar = ac.currentTime + 0.15;
    barIndex = 0;
    musicTimer = setInterval(scheduleMusic, 200);
    scheduleMusic();
  }
  function scheduleMusic() {
    if (!ac || ac.state !== 'running') return;
    const now = ac.currentTime;
    // After a long stall (a hidden tab) start from here rather than catching up in a burst.
    if (nextBar < now - 0.5) nextBar = now + 0.1;
    const bar = (60 / MUSIC.bpm) * 4;
    while (nextBar < now + 1.5) {
      scheduleBar(barIndex, nextBar, bar);
      nextBar += bar;
      barIndex = (barIndex + 1) % MUSIC.chords.length;
      if (barIndex === 0) loops += 1;
    }
  }
  function scheduleBar(i, t, bar) {
    const [bass, pad] = MUSIC.chords[i];
    // Pad: two detuned saws per note under a slowly opening low-pass, swelling in over 1.6 s
    // and fading out 2.2 s into the next bar, so neighbouring chords cross-fade.
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 0.6;
    filter.frequency.setValueAtTime(520, t);
    filter.frequency.linearRampToValueAtTime(1150, t + bar * 0.6);
    filter.frequency.linearRampToValueAtTime(700, t + bar + 2.2);
    const env = ac.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(1, t + 1.6);
    env.gain.setValueAtTime(1, t + bar);
    env.gain.linearRampToValueAtTime(0.0001, t + bar + 2.2);
    filter.connect(env).connect(musicBus);
    const end = t + bar + 2.4;
    for (const n of pad) {
      for (const cents of [-7, 7]) {
        const o = ac.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = hz(n);
        o.detune.value = cents;
        const g = ac.createGain();
        g.gain.value = 0.035;
        o.connect(g).connect(filter);
        o.start(t);
        o.stop(end);
        notesQueued += 1;
      }
    }
    // Bass: a plain sine an octave under the chord, breathing in and out with it.
    const b = ac.createOscillator();
    b.type = 'sine';
    b.frequency.value = hz(bass);
    const bg = ac.createGain();
    bg.gain.setValueAtTime(0.0001, t);
    bg.gain.linearRampToValueAtTime(0.16, t + 0.8);
    bg.gain.setValueAtTime(0.16, t + bar - 0.4);
    bg.gain.linearRampToValueAtTime(0.0001, t + bar + 0.6);
    b.connect(bg).connect(musicBus);
    b.start(t);
    b.stop(t + bar + 0.7);
    // Bells: a sine with a quiet inharmonic partial, struck and left to ring, into the echo.
    const beat = 60 / MUSIC.bpm;
    for (const [at, n, len, voice] of MUSIC.melody[i]) {
      const s0 = t + at * beat, ring = Math.max(1.8, len * beat + 1.2);
      const partials = voice === 'lead' ? [[1, 0.1], [2.76, 0.02], [0.5, 0.035]] : [[1, 0.06], [2.76, 0.008]];
      for (const [mult, vol] of partials) {
        const o = ac.createOscillator();
        o.type = mult === 2.76 ? 'triangle' : 'sine';
        o.frequency.value = hz(n) * mult;
        const g = ac.createGain();
        g.gain.setValueAtTime(0.0001, s0);
        g.gain.linearRampToValueAtTime(vol, s0 + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, s0 + ring * (mult === 1 ? 1 : 0.35));
        o.connect(g);
        g.connect(musicBus);
        g.connect(echoIn);
        o.start(s0);
        o.stop(s0 + ring + 0.05);
        notesQueued += 1;
      }
    }
  }
  /** A struck note `at` seconds from now (the stings' motif notes). */
  function toneAt(freq, at, dur, type = 'sine', vol = 0.2) {
    if (!ac) return;
    const t = ac.currentTime + at;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  /** The motif as a sting: `notes` [beat, MIDI, beats], `beat` seconds long, from `delay` s. */
  function sting(notes, beat, delay = 0, vol = 0.16) {
    if (!ac) return;
    for (const [b, n, len] of notes) {
      toneAt(hz(n), delay + b * beat, Math.max(0.35, len * beat * 1.6), 'sine', vol);
      toneAt(hz(n) * 2, delay + b * beat, 0.25, 'triangle', vol * 0.18);
    }
    stings += 1;
  }
  function tone(freq, dur, type = 'sine', vol = 0.3, slide = 0) {
    if (!ac) return;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, ac.currentTime);
    if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, ac.currentTime + dur);
    g.gain.setValueAtTime(vol, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    o.connect(g).connect(master);
    o.start();
    o.stop(ac.currentTime + dur);
  }
  return {
    unlock,
    get muted() {
      return muted;
    },
    /** Start the score (after the first interaction; until then it waits for unlock). */
    music(on = true) {
      wantMusic = on;
      if (on) startMusic();
      else if (musicTimer) {
        clearInterval(musicTimer);
        musicTimer = null;
      }
    },
    /** Paused: let the music sink to half; back to full on resume. */
    musicDuck(on) {
      if (on === ducked) return;
      ducked = on;
      if (musicBus) musicBus.gain.setTargetAtTime(on ? MUSIC.level * MUSIC.duck : MUSIC.level, ac.currentTime, 0.3);
    },
    /** For tests (?debug): the audio graph's state, without touching it. */
    debug() {
      return {
        context: ac ? ac.state : 'none',
        time: ac ? +ac.currentTime.toFixed(3) : 0,
        master: master ? master.gain.value : null,
        musicBus: musicBus ? musicBus.gain.value : null,
        musicLevel: MUSIC.level,
        playing: !!musicTimer,
        bar: barIndex,
        nextBarAt: +nextBar.toFixed(3),
        loops,
        notesQueued,
        stings,
        motif: MOTIF.map(([b, n, len]) => [b, D5 + n, len]),
      };
    },
    /** Mute or unmute everything at once (the master gain), whether or not audio has started. */
    setMuted(value) {
      muted = value;
      if (master) master.gain.setTargetAtTime(muted ? 0 : VOLUME, ac.currentTime, 0.02);
    },
    engine(level) {
      if (engineGain) engineGain.gain.setTargetAtTime(level, ac.currentTime, 0.05);
    },
    sweep() {
      tone(330, 1.5, 'triangle', 0.12, 2.2);
    },
    chime(good) {
      // A find: the motif, quick and an octave up (D6 A6 G6 A6 E6).
      if (good) return sting(FIND_STING, 0.13);
      [392, 311, 233].forEach((f, i) => setTimeout(() => tone(f, 0.5, 'sine', 0.2), i * 90));
    },
    fanfare() {
      // A rare find: the find sting, then a held major chord with a shimmer on top.
      sting(FIND_STING, 0.13);
      setTimeout(() => {
        [523, 659, 784, 1046].forEach((f) => tone(f, 1.4, 'sine', 0.12));
        tone(2093, 1.2, 'sine', 0.04, 1.01);
      }, 900);
    },
    bank() {
      // Banking at Kestrel: the motif come home, rising from the ninth to land on the tonic
      // (E5 A5 G5 A5 D6), over a short run of soft coin ticks.
      for (let i = 0; i < 8; i += 1) setTimeout(() => tone(1200 + i * 60, 0.06, 'square', 0.025), 300 + i * 90);
      sting(BANK_STING, 0.15, 0.25, 0.14);
    },
    hit() {
      tone(90, 0.25, 'square', 0.2, 0.5);
      tone(55, 0.4, 'sawtooth', 0.12, 0.6);
    },
    pickup(chain = 1, big = false) {
      // A bright two-note sparkle that climbs with each link of a chain.
      const base = 660 * 2 ** (Math.min(6, chain - 1) / 12 * 2);
      tone(base, 0.12, 'triangle', 0.14);
      setTimeout(() => tone(base * 1.5, 0.22, 'sine', 0.12), 70);
      if (big) setTimeout(() => [1, 1.25, 1.5, 2].forEach((m, i) => setTimeout(() => tone(base * m, 0.4, 'sine', 0.1), i * 60)), 150);
    },
    rift() {
      // A falling roar into the tunnel, then a bright chord as the Moth surfaces.
      tone(220, 0.9, 'sawtooth', 0.12, 0.25);
      tone(110, 1.0, 'sine', 0.18, 0.4);
      setTimeout(() => {
        tone(60, 0.5, 'sine', 0.2, 3);
        [523, 659, 988].forEach((f, i) => setTimeout(() => tone(f, 0.7, 'triangle', 0.1), i * 70));
      }, 900);
    },
    blip() {
      tone(880, 0.08, 'square', 0.06);
    },
  };
}
