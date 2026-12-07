// Tiny Pitch 5v5 — keyboard, mouse and touch input.
// Owns key state, edge-triggered actions (pass / shoot / restart / mute) and
// the on-screen touch controls. Game code only reads this module's getters.
window.TP = window.TP || {};
window.TP.input = (function () {
  var keys = {};
  var pressed = {}; // edge-triggered, consumed by the game loop
  var mouse = { x: 0, y: 0, clicked: false, rightClicked: false, dblClicked: false };
  var touch = { active: false, joyX: 0, joyY: 0, joyId: null, passQueued: false, shootQueued: false, charging: false };
  var chargeHeld = false; // shoot key held (K) — charge grows while held
  var KEYMAP = {
    ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  };

  function onKeyDown(e) {
    if (e.repeat) return;
    keys[e.code] = true;
    if (KEYMAP[e.code]) e.preventDefault();
    if (e.code === 'KeyJ' || e.code === 'Space') { pressed.pass = true; e.preventDefault(); }
    if (e.code === 'KeyK') { chargeHeld = true; }
    if (e.code === 'KeyL' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') { keys.sprint = true; }
    if (e.code === 'KeyR') pressed.restart = true;
    if (e.code === 'KeyM') pressed.mute = true;
  }
  function onKeyUp(e) {
    keys[e.code] = false;
    if (e.code === 'KeyK') { chargeHeld = false; pressed.shootRelease = true; }
    if (e.code === 'KeyL' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') { keys.sprint = false; }
  }
  function moveVec() {
    var x = 0, y = 0;
    if (keys.ArrowLeft || keys.KeyA) x -= 1;
    if (keys.ArrowRight || keys.KeyD) x += 1;
    if (keys.ArrowUp || keys.KeyW) y -= 1;
    if (keys.ArrowDown || keys.KeyS) y += 1;
    if (touch.active && (touch.joyX || touch.joyY)) { x = touch.joyX; y = touch.joyY; }
    var len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    return { x: x, y: y, mag: Math.min(1, len) };
  }
  function sprinting() { return !!keys.sprint || touch.sprint; }
  function consume(name) {
    var v = !!pressed[name];
    pressed[name] = false;
    return v;
  }
  function consumeMouseClick() {
    var v = mouse.clicked;
    mouse.clicked = false;
    return v ? { x: mouse.x, y: mouse.y } : null;
  }
  function consumeMouseShoot() {
    var v = mouse.rightClicked || mouse.dblClicked;
    mouse.rightClicked = false; mouse.dblClicked = false;
    return v;
  }
  function attach(canvas) {
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    canvas.addEventListener('mousedown', function (e) {
      var r = canvas.getBoundingClientRect();
      mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
      mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
      if (e.button === 0) mouse.clicked = true;
      if (e.button === 2) mouse.rightClicked = true;
    });
    canvas.addEventListener('dblclick', function () { mouse.dblClicked = true; });
    // Touch: left half = virtual joystick; bottom-right PASS / SHOOT buttons
    // (drawn by render.js) queue the same actions as J / K.
    canvas.addEventListener('touchstart', function (e) {
      e.preventDefault();
      var r = canvas.getBoundingClientRect();
      for (var i = 0; i < e.changedTouches.length; i++) {
        var t = e.changedTouches[i];
        var x = (t.clientX - r.left) * (canvas.width / r.width);
        var y = (t.clientY - r.top) * (canvas.height / r.height);
        if (x >= canvas.width - 210 && x <= canvas.width - 126 &&
            y >= canvas.height - 150 && y <= canvas.height - 66) { pressed.pass = true; continue; }
        if (x >= canvas.width - 110 && x <= canvas.width - 26 &&
            y >= canvas.height - 110 && y <= canvas.height - 26) {
          touch.charging = true;
          chargeHeld = true;
          continue;
        }
        if (x < canvas.width * 0.45 && touch.joyId === null) {
          touch.joyId = t.identifier; touch.active = true;
          touch.joyOX = x; touch.joyOY = y; touch.joyX = 0; touch.joyY = 0;
        }
      }
    }, { passive: false });
    canvas.addEventListener('touchmove', function (e) {
      e.preventDefault();
      var r = canvas.getBoundingClientRect();
      for (var i = 0; i < e.changedTouches.length; i++) {
        var t = e.changedTouches[i];
        if (t.identifier === touch.joyId) {
          var x = (t.clientX - r.left) * (canvas.width / r.width);
          var y = (t.clientY - r.top) * (canvas.height / r.height);
          var dx = (x - touch.joyOX) / 60, dy = (y - touch.joyOY) / 60;
          var len = Math.hypot(dx, dy);
          if (len > 1) { dx /= len; dy /= len; }
          touch.joyX = dx; touch.joyY = dy;
        }
      }
    }, { passive: false });
    canvas.addEventListener('touchend', function (e) {
      for (var i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === touch.joyId) {
          touch.joyId = null; touch.joyX = 0; touch.joyY = 0;
          if (!touch.joyId) touch.active = false;
        }
      }
      // Releasing the touch SHOOT button fires the charged shot.
      if (touch.charging) { touch.charging = false; chargeHeld = false; pressed.shootRelease = true; }
    });
  }
  return {
    attach: attach, moveVec: moveVec, sprinting: sprinting,
    consume: consume, consumeMouseClick: consumeMouseClick,
    consumeMouseShoot: consumeMouseShoot,
    isCharging: function () { return chargeHeld || touch.charging; },
    touch: touch, mouse: mouse,
  };
})();
