// Tiny Pitch 5v5 — draws one frame: ground, lines, goals, players, ball,
// then the HUD (scoreboard + clock), banners, and touch controls.
window.TP = window.TP || {};
window.TP.render = (function () {
  var cfg = window.TP.config;
  var TEAMS = cfg.TEAMS;

  function drawPlayer(ctx, pl, isControlled, ball) {
    var team = TEAMS[pl.team];
    var r = cfg.PLAYER_RADIUS;
    // Stamina ring under the controlled player.
    if (isControlled) {
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(pl.x, pl.y, r + 7, 0, 6.2832); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(pl.x, pl.y - r - 14); ctx.lineTo(pl.x - 7, pl.y - r - 24); ctx.lineTo(pl.x + 7, pl.y - r - 24); ctx.closePath();
      ctx.fillStyle = '#ffffff'; ctx.fill();
    }
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath(); ctx.ellipse(pl.x, pl.y + r * 0.75, r * 0.9, r * 0.4, 0, 0, 6.2832); ctx.fill();
    // Body: shirt circle with trim ring and number.
    ctx.fillStyle = team.shirt;
    ctx.beginPath(); ctx.arc(pl.x, pl.y, r, 0, 6.2832); ctx.fill();
    ctx.strokeStyle = team.trim; ctx.lineWidth = 2.5; ctx.stroke();
    // Head.
    ctx.fillStyle = '#f2c79b';
    ctx.beginPath(); ctx.arc(pl.x, pl.y - r * 0.55, r * 0.45, 0, 6.2832); ctx.fill();
    ctx.fillStyle = '#20242a';
    ctx.beginPath(); ctx.arc(pl.x, pl.y - r * 0.55 - 2, r * 0.45, Math.PI, 0); ctx.fill();
    // Number on the shirt.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(pl.num), pl.x, pl.y + r * 0.45);
    // Facing tick.
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pl.x + pl.facingX * r * 0.7, pl.y + pl.facingY * r * 0.7);
    ctx.lineTo(pl.x + pl.facingX * (r + 7), pl.y + pl.facingY * (r + 7));
    ctx.stroke();
    // Stamina bar when it matters.
    if (pl.stamina < 99) {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(pl.x - 16, pl.y + r + 5, 32, 5);
      ctx.fillStyle = pl.stamina < cfg.STAMINA.low ? '#ff5d5d' : '#7CFC9A';
      ctx.fillRect(pl.x - 16, pl.y + r + 5, 32 * (pl.stamina / cfg.STAMINA.max), 5);
    }
  }
  function drawScoreboard(ctx, match) {
    var cx = cfg.W / 2;
    var w = 460, h = 64, x = cx - w / 2, y = 14;
    ctx.fillStyle = 'rgba(8,20,14,0.82)';
    roundRect(ctx, x, y, w, h, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
    roundRect(ctx, x, y, w, h, 12); ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(TEAMS.home.short, x + 62, y + h / 2);
    ctx.fillText(TEAMS.away.short, x + w - 62, y + h / 2);
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(match.score.home + '  -  ' + match.score.away, cx, y + h / 2 - 1);
    // Team colour chips.
    ctx.fillStyle = TEAMS.home.shirt; ctx.fillRect(x + 14, y + h / 2 - 9, 18, 18);
    ctx.fillStyle = TEAMS.away.shirt; ctx.fillRect(x + w - 32, y + h / 2 - 9, 18, 18);
    // Clock below the board, big and readable.
    ctx.fillStyle = 'rgba(8,20,14,0.82)';
    roundRect(ctx, cx - 62, y + h + 6, 124, 40, 10); ctx.fill();
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 26px system-ui, monospace';
    ctx.fillText(match.clockText(), cx, y + h + 27);
    // Match label.
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('TINY PITCH 5v5  ·  3:00 MATCH', cx, y + h + 62);
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function drawBanner(ctx, title, sub) {
    ctx.fillStyle = 'rgba(8,20,14,0.55)';
    ctx.fillRect(0, cfg.H / 2 - 86, cfg.W, 172);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 84px system-ui, sans-serif';
    ctx.fillText(title, cfg.W / 2, cfg.H / 2 - 18);
    if (sub) {
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 26px system-ui, sans-serif';
      ctx.fillText(sub, cfg.W / 2, cfg.H / 2 + 48);
    }
  }
  function drawHints(ctx, match, input) {
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.font = '15px system-ui, sans-serif';
    var text = 'WASD / arrows move · J pass · hold K shoot · L sprint · click pass · right-click shoot' + (window.TP.audio.isMuted() ? ' · M: unmute' : ' · M: mute');
    // A dark strip keeps the hint readable over the crowd dots.
    var tw = ctx.measureText(text).width;
    ctx.fillStyle = 'rgba(8,20,14,0.72)';
    roundRect(ctx, (cfg.W - tw) / 2 - 12, cfg.H - 28, tw + 24, 22, 11); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.fillText(text, (cfg.W - tw) / 2, cfg.H - 12);
    // Shot charge bar.
    var charge = window.TP.players.charge;
    if (charge > 0) {
      var bx = cfg.W / 2 - 110, by = cfg.H - 58;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      roundRect(ctx, bx, by, 220, 16, 8); ctx.fill();
      ctx.fillStyle = charge > 0.66 ? '#ff5d5d' : charge > 0.33 ? '#ffd23f' : '#7CFC9A';
      roundRect(ctx, bx + 2, by + 2, 216 * charge, 12, 6); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SHOT POWER', cfg.W / 2, by - 8);
    }
  }
  function drawTouch(ctx) {
    var t = window.TP.input.touch;
    if (!('ontouchstart' in window)) return;
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    var jx = t.joyId !== null ? t.joyOX : 130;
    var jy = t.joyId !== null ? t.joyOY : cfg.H - 130;
    ctx.beginPath(); ctx.arc(jx, jy, 58, 0, 6.2832); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(jx + t.joyX * 34, jy + t.joyY * 34, 24, 0, 6.2832); ctx.fill();
    // PASS / SHOOT buttons.
    button(ctx, cfg.W - 210, cfg.H - 150, 84, 84, 'PASS');
    button(ctx, cfg.W - 110, cfg.H - 110, 84, 84, 'SHOOT');
    ctx.globalAlpha = 1;
  }
  function button(ctx, x, y, w, h, label) {
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    roundRect(ctx, x, y, w, h, 16); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + h / 2);
  }
  function draw(ctx, match, input) {
    var m = window.TP.match;
    var pitch = window.TP.pitch;
    var ball = window.TP.ball;
    var players = window.TP.players;
    pitch.drawGround(ctx, m.time, m.excitement);
    pitch.drawLines(ctx);
    pitch.drawGoals(ctx);
    // Players sorted by y so lower ones overlap upper ones.
    var list = players.rosters.home.concat(players.rosters.away)
      .slice().sort(function (a, b) { return a.y - b.y; });
    for (var i = 0; i < list.length; i++) {
      drawPlayer(ctx, list[i], list[i] === players.controlled, ball.state);
    }
    // Dotted lane for a pass in flight — the receiver is obvious at a glance.
    if (ball.state.passTarget) {
      var pt = ball.state.passTarget;
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 8]);
      ctx.beginPath(); ctx.moveTo(ball.state.x, ball.state.y); ctx.lineTo(pt.x, pt.y); ctx.stroke();
      ctx.restore();
    }
    ball.draw(ctx);
    pitch.drawConfetti(ctx);
    drawScoreboard(ctx, m);
    if (m.phase === 'goal') drawBanner(ctx, 'GOAL!', m.goalMsg);
    if (m.phase === 'kickoff') drawBanner(ctx, 'KICK OFF', 'Tiny Pitch 5v5');
    if (m.phase === 'throwin') {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 24px system-ui, sans-serif';
      ctx.fillText('THROW-IN', cfg.W / 2, 150);
    }
    if (m.phase === 'fulltime') {
      drawBanner(ctx, 'FULL TIME', m.resultText() + '  ' + m.score.home + ' - ' + m.score.away + '   ·   press R to play again');
    }
    drawHints(ctx, m, input);
    drawTouch(ctx);
  }
  return { draw: draw };
})();
