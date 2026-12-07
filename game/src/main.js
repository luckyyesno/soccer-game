// Tiny Pitch 5v5 — boot + main loop: fixed-step simulation, scene setup from
// the URL (?scene=kickoff|play|goal|end), and the restart / mute keys.
window.TP = window.TP || {};
window.TP.main = (function () {
  var cfg = window.TP.config;
  var match = window.TP.match;
  var players = window.TP.players;
  var input = window.TP.input;
  var render = window.TP.render;
  var audio = window.TP.audio;

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  input.attach(canvas);

  var scene = 'kickoff';
  var clockOverride = null;
  var freezeFrame = false;
  try {
    var q = new URLSearchParams(window.location.search);
    scene = q.get('scene') || 'kickoff';
    // ?clock=NN shortens the match clock for testing (seconds).
    var clockParam = q.get('clock');
    if (clockParam) clockOverride = parseFloat(clockParam) || 0;
    // ?freeze=1 holds one frame still (screenshot scenes only; never used
    // by the live game, which always starts from a plain load).
    freezeFrame = q.get('freeze') === '1';
  } catch (e) { /* file:// or old browser: defaults stand */ }

  match.applyScene(scene);
  if (clockOverride !== null) window.__match.debug.setClock(clockOverride);
  // Screenshot scenes render one frozen frame, not a running clock: the
  // shoot script waits for window.__shotReady instead of a timer.
  var frozen = scene === 'goal' || scene === 'end' || scene === 'play' || freezeFrame;
  window.__shotReady = false;

  var last = performance.now();
  var acc = 0;
  var STEP = 1 / 60;
  function frame(now) {
    var dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (input.consume('restart') && match.phase === 'fulltime') match.startMatch();
    if (input.consume('mute')) audio.toggleMute();
    if (!frozen) {
      acc += dt;
      while (acc >= STEP) {
        match.update(STEP);
        players.update(STEP, input);
        acc -= STEP;
      }
    } else {
      // Still animate the crowd + confetti so the frame feels alive.
      match.update(0);
    }
    render.draw(ctx, match, input);
    if (!window.__shotReady) window.__shotReady = true;
    requestAnimationFrame(frame);
  }
  // First user gesture unlocks audio (autoplay policy).
  window.addEventListener('pointerdown', function () { audio.unlock(); }, { once: true });
  window.addEventListener('keydown', function () { audio.unlock(); }, { once: true });
  requestAnimationFrame(frame);
  return {};
})();
