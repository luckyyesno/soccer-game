// Tiny Pitch 5v5 — all sound is synthesized with WebAudio; no audio files.
// Kick thump, pass swish, whistle, goal cheer (filtered noise swell) and clicks.
window.TP = window.TP || {};
window.TP.audio = (function () {
  var ctx = null;
  var muted = false;
  var master = null;

  function ensure() {
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, dur, type, vol, slideTo) {
    if (muted || !ensure()) return;
    // A failed AudioContext (headless without audio) must never break the game.
    try {
      var t = ctx.currentTime;
      var o = ctx.createOscillator();
      var g = ctx.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      g.gain.setValueAtTime(vol || 0.3, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(master);
      o.start(t); o.stop(t + dur + 0.02);
    } catch (e) { /* audio must never break the game */ }
  }
  function noise(dur, vol, filterFreq) {
    if (muted || !ensure()) return;
    var t = ctx.currentTime;
    var len = Math.floor(ctx.sampleRate * dur);
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = ctx.createBufferSource();
    src.buffer = buf;
    var f = ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = filterFreq || 1200; f.Q.value = 0.6;
    var g = ctx.createGain();
    g.gain.setValueAtTime(vol || 0.25, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t);
  }
  function whistle(times) {
    if (muted || !ensure()) return;
    for (var i = 0; i < times; i++) {
      (function (k) {
        setTimeout(function () { tone(2300, 0.28, 'square', 0.12, 2600); }, k * 340);
      })(i);
    }
  }
  var sounds = {
    kick: function () { tone(140, 0.09, 'sine', 0.5, 60); noise(0.05, 0.15, 900); },
    pass: function () { noise(0.12, 0.18, 1800); tone(320, 0.08, 'triangle', 0.12, 520); },
    bounce: function () { tone(220, 0.06, 'sine', 0.25, 110); },
    whistle: function () { whistle(1); },
    fulltime: function () { whistle(3); },
    goal: function () {
      tone(523, 0.5, 'triangle', 0.22); tone(659, 0.5, 'triangle', 0.22); tone(784, 0.7, 'triangle', 0.22);
      noise(1.6, 0.3, 1000);
    },
    click: function () { tone(880, 0.05, 'square', 0.08); },
  };
  return {
    play: function (name) { if (sounds[name]) sounds[name](); },
    unlock: ensure,
    toggleMute: function () { muted = !muted; return muted; },
    isMuted: function () { return muted; },
  };
})();
