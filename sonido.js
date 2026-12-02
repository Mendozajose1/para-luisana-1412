/* Sonido del regalo: efectos y una canción original, todo sintetizado con Web Audio.
   No usa archivos de audio, así que no hay derechos de autor de terceros.
   Uso: SND.init() dentro de un toque del usuario; luego SND.music(), SND.fx.<efecto>(). */
window.SND = (() => {
  let ctx = null, master, musicBus, fxBus, verb, noiseBuf, muted = false, playing = false, timer = null;
  const mtof = m => 440 * 2 ** ((m - 69) / 12);
  const now = () => ctx.currentTime;

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
    try { ctx = new AC(); } catch (e) { return false; }
    master = ctx.createGain(); master.gain.value = 1;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 3;
    master.connect(comp).connect(ctx.destination);
    // reverberación generada (sala cálida)
    verb = ctx.createConvolver();
    const len = ctx.sampleRate * 2.6, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2.6; }
    verb.buffer = ir;
    const vg = ctx.createGain(); vg.gain.value = .32;
    verb.connect(vg).connect(master);
    musicBus = ctx.createGain(); musicBus.gain.value = 0;
    musicBus.connect(master);
    const ms = ctx.createGain(); ms.gain.value = .55; musicBus.connect(ms).connect(verb);
    fxBus = ctx.createGain(); fxBus.gain.value = .75;
    fxBus.connect(master);
    const fs = ctx.createGain(); fs.gain.value = .22; fxBus.connect(fs).connect(verb);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    document.addEventListener('visibilitychange', () => {
      if (!ctx) return;
      if (document.hidden) ctx.suspend(); else ctx.resume();
    });
    if (ctx.state === 'suspended') ctx.resume();
    return true;
  }

  /* ---------- piezas básicas ---------- */
  function tone(f, t, d, g = .2, type = 'sine', dest = fxBus, a = .005) {
    const o = ctx.createOscillator(), e = ctx.createGain();
    o.type = type; o.frequency.value = f;
    e.gain.setValueAtTime(0, t);
    e.gain.linearRampToValueAtTime(g, t + a);
    e.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(e).connect(dest);
    o.start(t); o.stop(t + d + .05);
    return o;
  }
  function sweep(f0, f1, t, d, g = .3, type = 'sine') {
    const o = tone(f0, t, d, g, type);
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + d * .8);
  }
  function noise(t, d, g, ftype, f0, f1, q = 1) {
    const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), e = ctx.createGain();
    s.buffer = noiseBuf;
    fl.type = ftype; fl.Q.value = q;
    fl.frequency.setValueAtTime(f0, t);
    if (f1) fl.frequency.exponentialRampToValueAtTime(f1, t + d);
    e.gain.setValueAtTime(0, t);
    e.gain.linearRampToValueAtTime(g, t + Math.min(.04, d / 3));
    e.gain.exponentialRampToValueAtTime(.0001, t + d);
    s.connect(fl).connect(e).connect(fxBus);
    s.start(t, Math.random() * .4); s.stop(t + d + .05);
  }
  const ok = () => ctx && !muted;

  /* ---------- efectos ---------- */
  const fx = {
    crack() { if (!ok()) return; const t = now();
      noise(t, .08, .7, 'bandpass', 2400, null, .9); noise(t + .025, .07, .45, 'highpass', 3500);
      sweep(170, 55, t, .3, .55); },
    swoosh(up = true, g = .28) { if (!ok()) return; const t = now();
      noise(t, .55, g, 'bandpass', up ? 450 : 2800, up ? 2800 : 450, 1.3); },
    paper() { if (!ok()) return; const t = now();
      noise(t, .45, .12, 'highpass', 2200, 5200, .6); noise(t + .12, .3, .08, 'bandpass', 3800, 1800, 2); },
    knot() { if (!ok()) return; const t = now();
      tone(1568, t, .55, .045); tone(2349, t + .01, .4, .018); },
    key() { if (!ok()) return; const t = now();
      noise(t, .03, .22, 'bandpass', 3200 + Math.random() * 900, null, 2.5); },
    chime(notes = [88, 93], step = .11, g = .12) { if (!ok()) return; const t = now();
      notes.forEach((n, i) => { tone(mtof(n), t + i * step, 1.3, g); tone(mtof(n) * 2.01, t + i * step, .6, g * .25); }); },
    clink() { if (!ok()) return; const t = now();
      [2637, 3520, 4186, 5274].forEach((f, i) => tone(f * (1 + Math.random() * .004), t, 1.2 - i * .18, .07 - i * .01));
      [2794, 3729].forEach(f => tone(f, t + .11, .7, .03)); },
    stamp() { if (!ok()) return; const t = now();
      noise(t, .2, .8, 'lowpass', 420, null, .8); sweep(120, 42, t, .32, .7); },
    tick() { if (!ok()) return; tone(1250, now(), .06, .05, 'triangle'); },
    step(delay = 0) { if (!ok()) return; const t = now() + delay;
      noise(t, .08, .2, 'lowpass', 520); tone(240, t, .09, .07); },
    pop() { if (!ok()) return; const t = now(); sweep(360, 1000, t, .18, .22); tone(1500, t + .12, .3, .05); },
    burst() { if (!ok()) return; const t = now();
      [84, 88, 91, 96, 100, 103].forEach((n, i) => { tone(mtof(n), t + i * .06, 1.6, .1); tone(mtof(n) * 2, t + i * .06, .7, .025); });
      noise(t, 1.2, .14, 'highpass', 5500, 9000, .5); sweep(140, 50, t, .4, .45); }
  };

  /* tono que sube mientras se mantiene el corazón */
  let hold = null;
  fx.holdStart = () => {
    if (!ok() || hold) return;
    const t = now(), o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), e = ctx.createGain(), lf = ctx.createOscillator(), lg = ctx.createGain();
    o1.type = 'triangle'; o2.type = 'sine';
    o1.frequency.value = 220; o2.frequency.value = 440;
    lf.frequency.value = 6; lg.gain.value = 4; lf.connect(lg); lg.connect(o1.frequency); lg.connect(o2.frequency);
    e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(.06, t + .1);
    o1.connect(e); o2.connect(e); e.connect(fxBus);
    o1.start(t); o2.start(t); lf.start(t);
    hold = { o1, o2, e, lf };
  };
  fx.holdSet = p => {
    if (!hold) return;
    const t = now(), f = 220 * 2 ** (p * 2);
    hold.o1.frequency.setTargetAtTime(f, t, .03);
    hold.o2.frequency.setTargetAtTime(f * 2, t, .03);
    hold.e.gain.setTargetAtTime(.05 + p * .09, t, .05);
  };
  fx.holdStop = () => {
    if (!hold) return;
    const t = now(), h = hold; hold = null;
    h.e.gain.cancelScheduledValues(t);
    h.e.gain.setTargetAtTime(0, t, .06);
    [h.o1, h.o2, h.lf].forEach(o => o.stop(t + .4));
  };

  /* ---------- canción original: "Catorce de diciembre" ----------
     Vals lento en Fa mayor, 3/4, 84 pulsos por minuto. Piano + pad + caja de música.
     Forma A A' B A'' (32 compases, ~69 s) y vuelve a empezar. */
  const BPM = 84, BEAT = 60 / BPM, BAR = BEAT * 3, MV = 1.4;
  const CH = {
    F: [41, 53, 57, 60], C: [36, 52, 55, 60], Dm: [38, 53, 57, 62], Bb: [34, 50, 53, 58],
    Gm: [43, 50, 55, 58], Am: [45, 52, 57, 60], C7: [36, 52, 58, 60], Fm: [41, 53, 56, 60]
  };
  // [nota MIDI, duración en pulsos]; 0 = silencio
  const A = [
    ['F', [[69, 2], [72, 1]]], ['C', [[72, 2], [70, 1]]], ['Dm', [[69, 1.5], [67, .5], [65, 1]]], ['Bb', [[67, 3]]],
    ['F', [[69, 2], [72, 1]]], ['Am', [[76, 2], [74, 1]]], ['Bb', [[72, 1], [70, 1], [69, 1]]], ['C', [[67, 3]]]
  ];
  const A2 = [
    ['F', [[69, 2], [72, 1]]], ['C', [[72, 2], [70, 1]]], ['Dm', [[69, 1.5], [67, .5], [65, 1]]], ['Bb', [[74, 3]]],
    ['Gm', [[74, 1], [72, 1], [70, 1]]], ['C', [[69, 1], [67, 1], [72, 1]]], ['C7', [[70, 2], [67, 1]]], ['F', [[65, 3]]]
  ];
  const B = [
    ['Dm', [[77, 2], [76, 1]]], ['Bb', [[74, 2], [72, 1]]], ['F', [[72, 1.5], [70, .5], [69, 1]]], ['C', [[76, 3]]],
    ['Dm', [[77, 2], [79, 1]]], ['Bb', [[81, 1.5], [79, .5], [77, 1]]], ['Gm', [[74, 1], [77, 1], [76, 1]]], ['C7', [[72, 3]]]
  ];
  const SONG = [...A, ...A2, ...B, ...A2];

  function piano(m, t, d, v) {
    const f = mtof(m), o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), e = ctx.createGain(), e2 = ctx.createGain(), lp = ctx.createBiquadFilter();
    o1.type = 'triangle'; o1.frequency.value = f;
    o2.type = 'sine'; o2.frequency.value = f * 2; e2.gain.value = .35;
    lp.type = 'lowpass'; lp.frequency.value = Math.min(5200, f * 6);
    e.gain.setValueAtTime(0, t);
    e.gain.linearRampToValueAtTime(v, t + .008);
    e.gain.exponentialRampToValueAtTime(v * .35, t + .35);
    e.gain.exponentialRampToValueAtTime(.0001, t + d + 1.1);
    o1.connect(lp); o2.connect(e2).connect(lp); lp.connect(e).connect(musicBus);
    o1.start(t); o2.start(t); o1.stop(t + d + 1.2); o2.stop(t + d + 1.2);
  }
  function bell(m, t, v) {
    const f = mtof(m);
    [[1, v], [2.76, v * .3], [5.4, v * .12]].forEach(([k, g]) => {
      const o = ctx.createOscillator(), e = ctx.createGain();
      o.frequency.value = f * k;
      e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + .004);
      e.gain.exponentialRampToValueAtTime(.0001, t + 1.6 / k);
      o.connect(e).connect(musicBus); o.start(t); o.stop(t + 1.7);
    });
  }
  function pad(notes, t, d) {
    const lp = ctx.createBiquadFilter(), e = ctx.createGain();
    lp.type = 'lowpass'; lp.frequency.value = 760; lp.Q.value = .4;
    e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(.022, t + .9);
    e.gain.setValueAtTime(.022, t + d - .2); e.gain.linearRampToValueAtTime(0, t + d + .9);
    lp.connect(e).connect(musicBus);
    notes.forEach(m => [-6, 6].forEach(dt => {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = dt;
      o.connect(lp); o.start(t); o.stop(t + d + 1);
    }));
  }
  let bar = 0, loop = 0, nextT = 0;
  function playBar(i, t) {
    const [cn, mel] = SONG[i], ch = CH[cn];
    const sec = i < 8 ? 0 : i < 16 ? 1 : i < 24 ? 2 : 3;
    // bajo en el 1, acorde en el 2 y el 3 (vals)
    piano(ch[0], t, BAR * .9, .16);
    piano(ch[0] + 12, t, BAR * .9, .05);
    [1, 2].forEach(b => ch.slice(1).forEach(m => piano(m, t + b * BEAT, BEAT * .7, .045)));
    if (sec >= 1) pad(ch.slice(1), t, BAR);
    let bt = 0;
    mel.forEach(([m, d]) => {
      if (m) {
        piano(m, t + bt * BEAT, d * BEAT, sec === 2 ? .15 : .13);
        if (sec === 2 || (sec === 3 && loop % 2 === 0)) bell(m + 12, t + bt * BEAT, .035);
      }
      bt += d;
    });
    // adorno de caja de música en el primer A, para que respire
    if (sec === 0 && i % 2 === 1) bell(ch[3] + 24, t + 2.5 * BEAT, .02);
  }
  function schedule() {
    while (nextT < now() + 1.5) {
      playBar(bar, nextT);
      nextT += BAR;
      bar = (bar + 1) % SONG.length;
      if (bar === 0) loop++;
    }
  }
  function music() {
    if (!ctx || playing) return;
    playing = true;
    nextT = now() + .15; bar = 0;
    schedule();
    timer = setInterval(schedule, 300);
    musicBus.gain.cancelScheduledValues(now());
    musicBus.gain.setValueAtTime(0, now());
    musicBus.gain.linearRampToValueAtTime(MV, now() + 5);
  }
  function duck(on) {
    if (!ctx || muted) return;
    musicBus.gain.setTargetAtTime(on ? MV * .4 : MV, now(), .4);
  }
  function setMuted(m) {
    muted = m;
    if (!ctx) return;
    master.gain.setTargetAtTime(m ? 0 : 1, now(), .08);
    if (m) fx.holdStop();
  }
  return { init, music, duck, fx, setMuted, get muted() { return muted; }, get ready() { return !!ctx; } };
})();
