// Tiny Pitch 5v5 — draws the pitch: mow stripes, every line, goals with nets,
// the crowd ring around the ground, and the confetti burst after a goal.
window.TP = window.TP || {};
window.TP.pitch = (function () {
  var cfg = window.TP.config;
  var crowd = []; // {x, y, hue, phase} — fixed dots that jump when excitement is high
  var confetti = []; // {x, y, vx, vy, color, size, rot, vr}

  function initCrowd() {
    crowd = [];
    var rnd = mulberry(20261208);
    function ring(x0, y0, x1, y1) {
      for (var x = x0; x <= x1; x += 16) {
        crowd.push({ x: x, y: y0, hue: rnd(), phase: rnd() * 6.28 });
        crowd.push({ x: x, y: y1, hue: rnd(), phase: rnd() * 6.28 });
      }
      for (var y = y0 + 16; y <= y1 - 16; y += 16) {
        crowd.push({ x: x0, y: y, hue: rnd(), phase: rnd() * 6.28 });
        crowd.push({ x: x1, y: y, hue: rnd(), phase: rnd() * 6.28 });
      }
    }
    ring(14, 14, cfg.W - 14, cfg.H - 14);
    ring(46, 46, cfg.W - 46, 66);
    ring(46, cfg.H - 66, cfg.W - 46, cfg.H - 46);
  }
  function mulberry(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function burst(x, y, n) {
    var colors = ['#ffd23f', '#ff6b5e', '#17b890', '#4cc9f0', '#f72585', '#ffffff'];
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2;
      var sp = 120 + Math.random() * 320;
      confetti.push({
        x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 160,
        color: colors[(Math.random() * colors.length) | 0],
        size: 4 + Math.random() * 6, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 12,
        life: 1,
      });
    }
  }
  function updateConfetti(dt) {
    for (var i = confetti.length - 1; i >= 0; i--) {
      var c = confetti[i];
      c.vy += 480 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt; c.life -= dt * 0.55;
      if (c.life <= 0 || c.y > cfg.H) confetti.splice(i, 1);
    }
  }
  function drawGround(ctx, time, excitement) {
    var p = cfg.PITCH;
    // Outer apron + stands.
    ctx.fillStyle = '#123f2a';
    ctx.fillRect(0, 0, cfg.W, cfg.H);
    ctx.fillStyle = '#1b4d33';
    ctx.fillRect(8, 8, cfg.W - 16, cfg.H - 16);
    // Soft shadow where the pitch meets the stands.
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 6;
    ctx.strokeRect(p.x - 5, p.y - 5, p.w + 10, p.h + 10);
    // Crowd dots.
    for (var i = 0; i < crowd.length; i++) {
      var d = crowd[i];
      var jump = excitement * Math.abs(Math.sin(time * 9 + d.phase)) * 7;
      var hue = d.hue;
      ctx.fillStyle = hue < 0.25 ? '#ffd23f' : hue < 0.5 ? '#ff8fa3' : hue < 0.75 ? '#7bdff2' : '#f7f7f7';
      ctx.beginPath();
      ctx.arc(d.x, d.y - jump, 4.4, 0, 6.2832);
      ctx.fill();
    }
    // Mow stripes.
    var stripes = 10;
    for (var s = 0; s < stripes; s++) {
      ctx.fillStyle = s % 2 === 0 ? '#2f9e5f' : '#2a8f56';
      ctx.fillRect(p.x + (p.w / stripes) * s, p.y, p.w / stripes + 1, p.h);
    }
  }
  function drawLines(ctx) {
    var p = cfg.PITCH;
    var g = cfg.GOAL;
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 3;
    ctx.strokeRect(p.x, p.y, p.w, p.h);
    // Halfway line + centre circle + spot.
    ctx.beginPath(); ctx.moveTo(p.x + p.w / 2, p.y); ctx.lineTo(p.x + p.w / 2, p.y + p.h); ctx.stroke();
    ctx.beginPath(); ctx.arc(p.x + p.w / 2, p.y + p.h / 2, 78, 0, 6.2832); ctx.stroke();
    dot(ctx, p.x + p.w / 2, p.y + p.h / 2);
    // Penalty boxes, six-yard boxes, spots, arcs.
    boxSide(ctx, p, g, -1);
    boxSide(ctx, p, g, 1);
    // Corner arcs.
    var corners = [
      [p.x, p.y, 0], [p.x + p.w, p.y, Math.PI / 2],
      [p.x + p.w, p.y + p.h, Math.PI], [p.x, p.y + p.h, -Math.PI / 2],
    ];
    for (var i = 0; i < corners.length; i++) {
      ctx.beginPath();
      ctx.arc(corners[i][0], corners[i][1], 18, corners[i][2], corners[i][2] + Math.PI / 2);
      ctx.stroke();
    }
  }
  function boxSide(ctx, p, g, side) {
    var x0 = side < 0 ? p.x : p.x + p.w;
    var dir = side < 0 ? 1 : -1;
    // Penalty box.
    ctx.strokeRect(side < 0 ? p.x : p.x + p.w - 150, p.y + p.h / 2 - 165, 150, 330);
    // Six-yard box.
    ctx.strokeRect(side < 0 ? p.x : p.x + p.w - 62, p.y + p.h / 2 - 100, 62, 200);
    // Penalty spot + arc.
    dot(ctx, x0 + dir * 108, p.y + p.h / 2);
    ctx.beginPath();
    ctx.arc(x0 + dir * 108, p.y + p.h / 2, 62, side < 0 ? -0.93 : Math.PI - 0.93, side < 0 ? 0.93 : Math.PI + 0.93);
    ctx.stroke();
  }
  function dot(ctx, x, y) {
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath(); ctx.arc(x, y, 4, 0, 6.2832); ctx.fill();
  }
  function drawGoals(ctx) {
    var p = cfg.PITCH;
    var g = cfg.GOAL;
    drawGoal(ctx, p.x, p.y + p.h / 2, -1);
    drawGoal(ctx, p.x + p.w, p.y + p.h / 2, 1);
  }
  function drawGoal(ctx, x, cy, side) {
    var g = cfg.GOAL;
    var x0 = side < 0 ? x - g.depth : x;
    // Net.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(x0, cy - g.half, g.depth, g.half * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    for (var i = 1; i < 4; i++) {
      ctx.beginPath(); ctx.moveTo(x0 + (g.depth / 4) * i, cy - g.half); ctx.lineTo(x0 + (g.depth / 4) * i, cy + g.half); ctx.stroke();
    }
    for (var j = 1; j < 6; j++) {
      ctx.beginPath(); ctx.moveTo(x0, cy - g.half + (g.half * 2 / 6) * j); ctx.lineTo(x0 + g.depth, cy - g.half + (g.half * 2 / 6) * j); ctx.stroke();
    }
    // Posts + crossbar.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 3, cy - g.half - 3, 6, 6);
    ctx.fillRect(x - 3, cy + g.half - 3, 6, 6);
    ctx.fillRect(x - 3, cy - g.half - 3, 6, g.half * 2 + 6);
  }
  function drawConfetti(ctx) {
    for (var i = 0; i < confetti.length; i++) {
      var c = confetti[i];
      ctx.save();
      ctx.translate(c.x, c.y); ctx.rotate(c.rot);
      ctx.globalAlpha = Math.max(0, c.life);
      ctx.fillStyle = c.color;
      ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
  initCrowd();
  return {
    drawGround: drawGround, drawLines: drawLines, drawGoals: drawGoals,
    burst: burst, updateConfetti: updateConfetti, drawConfetti: drawConfetti,
    crowdCount: function () { return crowd.length; },
  };
})();
