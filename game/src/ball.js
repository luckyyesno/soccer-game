// Tiny Pitch 5v5 — the ball: rolling physics, post bounces, height on shots,
// and the motion trail that keeps it readable at speed.
window.TP = window.TP || {};
window.TP.ball = (function () {
  var cfg = window.TP.config;
  var P = cfg.PHYSICS;
  var state = fresh();

  function fresh() {
    return {
      x: cfg.PITCH.x + cfg.PITCH.w / 2, y: cfg.PITCH.y + cfg.PITCH.h / 2,
      vx: 0, vy: 0, z: 0, vz: 0, owner: null, lastTouch: null,
      trail: [], passTarget: null, shot: false,
    };
  }
  function reset(cx, cy) {
    var s = fresh();
    if (cx !== undefined) s.x = cx;
    if (cy !== undefined) s.y = cy;
    // Update in place: other modules hold the exported `state` reference,
    // so replacing the object would leave them pointing at a stale ball.
    Object.assign(state, s);
    state.trail = [];
    return state;
  }
  function kick(tx, ty, speed, lift, owner, isShot) {
    var dx = tx - state.x, dy = ty - state.y;
    var len = Math.hypot(dx, dy) || 1;
    state.vx = (dx / len) * speed;
    state.vy = (dy / len) * speed;
    state.vz = lift || 0;
    state.owner = null;
    state.shot = !!isShot;
    // A shot is not a pass; a pass keeps its target (passTo sets it after).
    if (isShot) state.passTarget = null;
    if (owner) state.lastTouch = owner.team;
  }
  function passTo(player, speed) {
    // Lead the receiver: aim where they will be, not where they stand.
    var lead = 0.22;
    var tx = player.x + player.vx * lead;
    var ty = player.y + player.vy * lead;
    kick(tx, ty, speed || P.passSpeed, 0, null, false);
    state.passTarget = player;
  }
  function update(dt) {
    var s = state;
    if (s.owner) {
      // Dribble: glued a step ahead of the carrier's run.
      var o = s.owner;
      var ox = o.x + (o.moveX || 0) * P.dribbleOffset;
      var oy = o.y + (o.moveY || 0) * P.dribbleOffset;
      if (!o.moveX && !o.moveY) { ox = o.x + (o.facingX || 1) * P.dribbleOffset; oy = o.y + (o.facingY || 0) * P.dribbleOffset; }
      s.x = ox; s.y = oy; s.z = 0; s.vx = 0; s.vy = 0; s.vz = 0;
      return;
    }
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.z += s.vz * dt;
    if (s.z > 0) s.vz -= 900 * dt; // gravity on lifted shots
    if (s.z <= 0) { s.z = 0; if (s.vz < 0) s.vz = 0; }
    var retention = Math.pow(P.ballFriction, dt * 2.2);
    s.vx *= retention; s.vy *= retention;
    var speed = Math.hypot(s.vx, s.vy);
    if (speed < P.ballStopSpeed && s.z === 0) { s.vx = 0; s.vy = 0; }
    // Arrive at the pass receiver: hand it over. A stalled ball only counts
    // as arrived when it stopped near the receiver, never from far away.
    if (s.passTarget) {
      var t = s.passTarget;
      var d = Math.hypot(t.x - s.x, t.y - s.y);
      if (d < 30 || (speed < 60 && d < 80)) { s.owner = t; s.passTarget = null; s.shot = false; }
    }
    // Trail for readability at speed.
    s.trail.unshift({ x: s.x, y: s.y, z: s.z });
    if (s.trail.length > 10) s.trail.pop();
    bounceWalls();
  }
  function bounceWalls() {
    var s = state;
    var p = cfg.PITCH;
    var g = cfg.GOAL;
    var inMouth = Math.abs(s.y - (p.y + p.h / 2)) < g.half;
    // Goal lines: inside the mouth the ball flies on (goal check lives in match.js);
    // outside it the post / wall bounces it back.
    if (s.x - cfg.BALL_RADIUS < p.x) {
      if (inMouth && s.z < 26) { /* through: goal or behind */ }
      else if (s.x < p.x - 4 || !inMouth) { s.x = p.x + cfg.BALL_RADIUS; s.vx = Math.abs(s.vx) * 0.55; window.TP.audio.play('bounce'); }
    }
    if (s.x + cfg.BALL_RADIUS > p.x + p.w) {
      if (inMouth && s.z < 26) { /* through */ }
      else if (s.x > p.x + p.w + 4 || !inMouth) { s.x = p.x + p.w - cfg.BALL_RADIUS; s.vx = -Math.abs(s.vx) * 0.55; window.TP.audio.play('bounce'); }
    }
    if (s.y - cfg.BALL_RADIUS < p.y) { s.y = p.y + cfg.BALL_RADIUS; s.vy = Math.abs(s.vy) * 0.55; }
    if (s.y + cfg.BALL_RADIUS > p.y + p.h) { s.y = p.y + p.h - cfg.BALL_RADIUS; s.vy = -Math.abs(s.vy) * 0.55; }
  }
  function speed() { return Math.hypot(state.vx, state.vy); }
  function draw(ctx) {
    var s = state;
    // Trail.
    for (var i = s.trail.length - 1; i >= 1; i--) {
      var t = s.trail[i];
      ctx.globalAlpha = 0.28 * (1 - i / s.trail.length);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(t.x, t.y - t.z, cfg.BALL_RADIUS * (1 - i / s.trail.length * 0.5), 0, 6.2832); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Shadow (shrinks as the ball rises).
    var sh = cfg.BALL_RADIUS * (1 - Math.min(0.45, s.z / 220));
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.beginPath(); ctx.ellipse(s.x, s.y + 4, sh, sh * 0.45, 0, 0, 6.2832); ctx.fill();
    // Ball: white with black patches.
    var bx = s.x, by = s.y - s.z;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(bx, by, cfg.BALL_RADIUS, 0, 6.2832); ctx.fill();
    ctx.strokeStyle = '#1c1c1c'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#1c1c1c';
    ctx.beginPath(); ctx.arc(bx - 2, by - 2, 2.6, 0, 6.2832); ctx.fill();
    ctx.beginPath(); ctx.arc(bx + 3.5, by + 3, 2, 0, 6.2832); ctx.fill();
  }
  return {
    state: state, reset: reset, kick: kick, passTo: passTo, update: update,
    speed: speed, draw: draw, fresh: fresh,
  };
})();
