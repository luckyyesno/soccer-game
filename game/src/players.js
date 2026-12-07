// Tiny Pitch 5v5 — players: formations, control switching, stamina, and AI.
// Home (teal) is the human team; away (coral) is the CPU. One goalkeeper each.
window.TP = window.TP || {};
window.TP.players = (function () {
  var cfg = window.TP.config;
  var P = cfg.PHYSICS;
  var S = cfg.STAMINA;
  var rosters = { home: [], away: [] };
  var controlled = null; // the home player the human drives
  var charge = 0; // shot charge 0..1, grows while K is held
  var prevOwner = null;
  var ownerSince = 0; // match time the current carrier took the ball

  // Formation slots as fractions of the pitch (x from own goal, y across).
  var SLOTS = [
    { x: 0.07, y: 0.50, gk: true, num: 1 },
    { x: 0.30, y: 0.20, num: 2 },
    { x: 0.30, y: 0.80, num: 3 },
    { x: 0.52, y: 0.32, num: 4 },
    { x: 0.55, y: 0.68, num: 5 },
  ];
  function makePlayer(team, slot, homeSide) {
    return {
      team: team, num: slot.num, gk: !!slot.gk, slot: slot,
      x: 0, y: 0, vx: 0, vy: 0, facingX: homeSide ? 1 : -1, facingY: 0,
      moveX: 0, moveY: 0, stamina: S.max, speed: slot.gk ? 205 : 245,
      homeSide: homeSide, kickCooldown: 0,
    };
  }
  function placeKickoff(attackRight) {
    // attackRight: home attacks the right-hand goal.
    var p = cfg.PITCH;
    function place(list, homeSide) {
      for (var i = 0; i < list.length; i++) {
        var pl = list[i];
        var fx = homeSide === attackRight ? pl.slot.x : 1 - pl.slot.x;
        pl.x = p.x + p.w * fx;
        pl.y = p.y + p.h * pl.slot.y;
        pl.vx = 0; pl.vy = 0;
        pl.facingX = homeSide === attackRight ? 1 : -1;
        pl.facingY = 0;
      }
    }
    place(rosters.home, true);
    place(rosters.away, false);
    // Kickoff: nearest home midfielder takes the ball at centre.
    var taker = rosters.home[3];
    taker.x = p.x + p.w / 2 - 30; taker.y = p.y + p.h / 2;
    window.TP.ball.state.owner = taker;
    window.TP.ball.state.x = taker.x + 24; window.TP.ball.state.y = taker.y;
    controlled = taker;
    charge = 0;
  }
  function build() {
    rosters.home = SLOTS.map(function (s) { return makePlayer('home', s, true); });
    rosters.away = SLOTS.map(function (s) { return makePlayer('away', s, false); });
    placeKickoff(true);
  }
  function allPlayers() { return rosters.home.concat(rosters.away); }
  function nearestTo(x, y, list) {
    var best = null, bd = Infinity;
    for (var i = 0; i < list.length; i++) {
      var d = Math.hypot(list[i].x - x, list[i].y - y);
      if (d < bd) { bd = d; best = list[i]; }
    }
    return best;
  }
  function switchControl() {
    var ball = window.TP.ball.state;
    var cands = rosters.home.filter(function (p) { return !p.gk; });
    controlled = nearestTo(ball.x, ball.y, cands) || rosters.home[3];
  }
  function moveToward(pl, tx, ty, speed, dt) {
    var dx = tx - pl.x, dy = ty - pl.y;
    var len = Math.hypot(dx, dy);
    if (len < 4) { pl.moveX = 0; pl.moveY = 0; return; }
    pl.moveX = dx / len; pl.moveY = dy / len;
    pl.facingX = dx / len; pl.facingY = dy / len;
    pl.vx = pl.moveX * speed; pl.vy = pl.moveY * speed;
  }
  function clampPitch(pl) {
    var p = cfg.PITCH;
    var m = cfg.PLAYER_RADIUS;
    pl.x = Math.max(p.x + m, Math.min(p.x + p.w - m, pl.x));
    pl.y = Math.max(p.y + m, Math.min(p.y + p.h - m, pl.y));
  }
  function stepPlayer(pl, dt) {
    pl.x += pl.vx * dt;
    pl.y += pl.vy * dt;
    pl.vx *= 0.86; pl.vy *= 0.86;
    if (Math.hypot(pl.vx, pl.vy) < 4) { pl.vx = 0; pl.vy = 0; }
    clampPitch(pl);
    if (pl.kickCooldown > 0) pl.kickCooldown -= dt;
    // Stamina regen when not sprinting.
    if (pl.stamina < S.max) pl.stamina = Math.min(S.max, pl.stamina + S.regen * dt);
  }
  function updateHuman(dt, input, ball) {
    if (!controlled) return;
    var mv = input.moveVec();
    var sprint = input.sprinting() && controlled.stamina > S.low && (mv.x || mv.y);
    var speed = controlled.speed * (sprint ? P.sprintMult : 1);
    if (sprint) controlled.stamina = Math.max(0, controlled.stamina - S.sprintDrain * dt);
    controlled.moveX = mv.x; controlled.moveY = mv.y;
    if (mv.x || mv.y) { controlled.facingX = mv.x; controlled.facingY = mv.y; }
    controlled.vx = mv.x * speed * mv.mag;
    controlled.vy = mv.y * speed * mv.mag;
    // Shot charging (hold K, release to shoot).
    if (input.isCharging() && ball.owner === controlled) charge = Math.min(1, charge + dt * 1.4);
    if (input.consume('shootRelease')) {
      if (ball.owner === controlled && charge > 0.08) shoot(controlled, charge);
      charge = 0;
    }
    // Pass: keyboard or mouse click toward a point.
    if (input.consume('pass')) tryPass(controlled, mv);
    var click = input.consumeMouseClick();
    if (click) tryPassToward(controlled, click.x, click.y);
    if (input.consumeMouseShoot() && ball.owner === controlled) shoot(controlled, 0.7);
  }
  function tryPass(from, dir) {
    var ball = window.TP.ball.state;
    if (ball.owner !== from) return false;
    var mates = rosters.home.filter(function (p) { return p !== from && !p.gk; });
    var best = null, bestScore = -Infinity;
    for (var i = 0; i < mates.length; i++) {
      var m = mates[i];
      var dx = m.x - from.x, dy = m.y - from.y;
      var len = Math.hypot(dx, dy) || 1;
      var align = dir.x || dir.y ? (dx / len) * dir.x + (dy / len) * dir.y : 0;
      var forward = (dx * (from.homeSide ? 1 : -1)) / len; // upfield bonus
      var score = align * 2 + forward * 0.7 - len / 900;
      if (score > bestScore) { bestScore = score; best = m; }
    }
    if (!best) best = nearestTo(from.x, from.y, mates);
    if (!best) return false;
    window.TP.ball.passTo(best, P.passSpeed);
    window.TP.audio.play('pass');
    controlled = best; // control follows the pass
    return true;
  }
  function tryPassToward(from, x, y) {
    var ball = window.TP.ball.state;
    if (ball.owner !== from) return false;
    var dx = x - from.x, dy = y - from.y;
    var len = Math.hypot(dx, dy) || 1;
    return tryPass(from, { x: dx / len, y: dy / len });
  }
  function shoot(from, power) {
    var p = cfg.PITCH;
    var goalX = p.x + p.w; // home attacks right
    var goalY = p.y + p.h / 2;
    var aimY = goalY + (Math.random() - 0.5) * 70;
    var speed = P.shotBaseSpeed + (P.shotMaxSpeed - P.shotBaseSpeed) * power;
    // Lift stays low: a full-power shot must still dip under the bar (z < 26
    // at the line), or every charged shot would sail over it.
    window.TP.ball.kick(goalX, aimY, speed, 60 + power * 140, from, true);
    window.TP.audio.play('kick');
    from.kickCooldown = 0.35;
  }
  function updateTeammates(dt, ball) {
    // Off-ball home players: spread out, offer a lane, track back when defending.
    // A pass in flight still counts as ours: the receiver must meet the ball,
    // not drop into a defensive shape while it travels.
    var homeHas = (ball.owner && ball.owner.team === 'home') ||
      (ball.passTarget && ball.passTarget.team === 'home');
    for (var i = 0; i < rosters.home.length; i++) {
      var pl = rosters.home[i];
      if (pl === controlled || pl.gk) continue;
      var anchorX = cfg.PITCH.x + cfg.PITCH.w * pl.slot.x;
      var anchorY = cfg.PITCH.y + cfg.PITCH.h * pl.slot.y;
      var tx = anchorX, ty = anchorY;
      if (homeHas) {
        // Push upfield and wide of the ball.
        tx = anchorX + 70;
        ty = anchorY + (ball.y < cfg.PITCH.y + cfg.PITCH.h / 2 ? -30 : 30);
        if (ball.passTarget === pl) {
          // The pass is coming to this player: meet it, don't run away.
          tx = ball.x; ty = ball.y;
        } else if (Math.hypot(ball.x - pl.x, ball.y - pl.y) < 120) { tx = pl.x + (pl.x < ball.x ? -90 : 90); ty = pl.y; }
      } else {
        // Drop between ball and own goal.
        tx = Math.min(anchorX, ball.x - 90);
        ty = anchorY * 0.6 + ball.y * 0.4;
      }
      moveToward(pl, tx, ty, pl.speed * 0.62, dt);
    }
  }
  function updateOpponents(dt, ball) {
    var homeHas = ball.owner && ball.owner.team === 'home';
    // A pass in flight still counts as theirs: the receiver meets the ball.
    var awayHas = (ball.owner && ball.owner.team === 'away') ||
      (ball.passTarget && ball.passTarget.team === 'away');
    var grace = window.TP.match.grace;
    for (var i = 0; i < rosters.away.length; i++) {
      var pl = rosters.away[i];
      if (pl.gk) { updateKeeper(pl, dt, ball); continue; }
      if (grace > 0) {
        // Hold shape while the kickoff / throw-in settles; no pressing yet.
        // Away anchors are mirrored: they defend the right-hand goal.
        moveToward(pl, cfg.PITCH.x + cfg.PITCH.w * (1 - pl.slot.x), cfg.PITCH.y + cfg.PITCH.h * pl.slot.y, pl.speed * 0.5, dt);
        continue;
      }
      if (awayHas && ball.owner === pl) {
        // Dribble upfield, shoot when close.
        var p = cfg.PITCH;
        var goalX = p.x, goalY = p.y + p.h / 2;
        var distGoal = Math.hypot(goalX - pl.x, goalY - pl.y);
        if (distGoal < 240 && pl.kickCooldown <= 0) {
          window.TP.ball.kick(goalX, goalY + (Math.random() - 0.5) * 80, 720, 200, pl, true);
          window.TP.audio.play('kick');
          pl.kickCooldown = 2.0;
        } else if (distGoal < 420 && pl.kickCooldown <= 0 && Math.random() < 0.02) {
          // Occasional through pass to a mate.
          var mates = rosters.away.filter(function (q) { return q !== pl && !q.gk; });
          var m = nearestTo(pl.x - 120, pl.y, mates);
          if (m) { window.TP.ball.passTo(m, P.passSpeed * 0.9); window.TP.audio.play('pass'); }
        } else {
          moveToward(pl, p.x, pl.y + (pl.slot.y < 0.5 ? -40 : 40), pl.speed * 0.8, dt);
        }
        continue;
      }
      if (awayHas) {
        // Support the carrier: run ahead of the ball; meet a pass in flight.
        if (ball.passTarget === pl) {
          moveToward(pl, ball.x, ball.y, pl.speed * 0.8, dt);
        } else {
          moveToward(pl, ball.x - 130, cfg.PITCH.y + cfg.PITCH.h * pl.slot.y, pl.speed * 0.6, dt);
        }
        continue;
      }
      // Defending: two nearest press, rest hold the goal side.
      var ranked = rosters.away.filter(function (q) { return !q.gk; })
        .sort(function (a, b) {
          return Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y);
        });
      if (ranked[0] === pl || ranked[1] === pl) {
        moveToward(pl, ball.x, ball.y, pl.speed * (ranked[0] === pl ? 0.98 : 0.85), dt);
      } else {
        moveToward(pl, Math.min(ball.x - 110, cfg.PITCH.x + cfg.PITCH.w * pl.slot.x), cfg.PITCH.y + cfg.PITCH.h * pl.slot.y, pl.speed * 0.6, dt);
      }
    }
  }
  function updateKeeper(pl, dt, ball) {
    var p = cfg.PITCH;
    var ownGoalX = pl.homeSide ? p.x : p.x + p.w;
    var dir = pl.homeSide ? 1 : -1;
    var baseX = ownGoalX + dir * 42;
    // Track the ball's angle, stay on the arc.
    var targetY = p.y + p.h / 2 + (ball.y - (p.y + p.h / 2)) * 0.38;
    targetY = Math.max(p.y + p.h / 2 - 70, Math.min(p.y + p.h / 2 + 70, targetY));
    var incoming = ball.shot && Math.hypot(ball.vx, ball.vy) > 420;
    var tx = baseX, ty = targetY;
    if (incoming) {
      // Dive across the shot line.
      var t = Math.abs(ball.vx) > 1 ? (baseX - ball.x) / ball.vx : 0;
      if (t > 0 && t < 0.5) { ty = ball.y + ball.vy * t; tx = baseX + dir * 14; }
    }
    var speed = incoming ? pl.speed * 1.5 : pl.speed * 0.9;
    moveToward(pl, tx, ty, speed, dt);
  }
  function tryTackles(ball) {
    // A grace window after kickoff / throw-in protects the carrier while the
    // play settles; without it the kickoff is stolen before the human moves.
    if (ball.owner && window.TP.match.grace > 0) return;
    // Goalkeeper save: a shot crossing the keeper's reach is caught (slow)
    // or parried away (fast). Without this every shot on target is a goal.
    if (ball.shot && !ball.owner && ball.z < 40) {
      var keepers = [rosters.home[0], rosters.away[0]];
      for (var k = 0; k < keepers.length; k++) {
        var gk = keepers[k];
        if (Math.hypot(gk.x - ball.x, gk.y - ball.y) < 34) {
          var sp = Math.hypot(ball.vx, ball.vy);
          if (sp < 320) {
            ball.owner = gk; ball.shot = false;
            if (gk.team === 'home') controlled = gk;
          } else {
            ball.vx = -ball.vx * 0.35 + (Math.random() - 0.5) * 160;
            ball.vy = -ball.vy * 0.35 + (Math.random() - 0.5) * 260;
            ball.vz = 140;
            ball.shot = false;
          }
          window.TP.audio.play('bounce');
          return;
        }
      }
    }
    // A defender close to a loose or carried ball wins it; a carrier can be
    // dispossessed by a pressing opponent standing on the ball.
    if (ball.owner) {
      var carrier = ball.owner;
      var foes = carrier.team === 'home' ? rosters.away : rosters.home;
      // First-touch protection: a carrier cannot be stripped shortly after
      // taking the ball — the human gets a beat to move or charge a shot.
      if (window.TP.match.time - ownerSince < 0.8) return;
      for (var i = 0; i < foes.length; i++) {
        var f = foes[i];
        if (f.kickCooldown > 0) continue;
        if (Math.hypot(f.x - ball.x, f.y - ball.y) < P.tackleRadius * 0.8) {
          ball.owner = f; f.kickCooldown = 0.5;
          window.TP.audio.play('bounce');
          if (f.team === 'home') controlled = f;
          return;
        }
      }
      return;
    }
    // Loose ball: nearest player in range collects it. A pass in flight can
    // only be cut out by an opponent standing right on its lane (<16px);
    // the intended receiver collects it on arrival (ball.js).
    if (ball.shot) return; // shots fly through; the keeper or a block may take it
    if (Math.hypot(ball.vx, ball.vy) > 260) return;
    var all = allPlayers();
    for (var j = 0; j < all.length; j++) {
      var pl = all[j];
      var d = Math.hypot(pl.x - ball.x, pl.y - ball.y);
      var reach = ball.passTarget ? (ball.passTarget === pl ? P.controlRadius : 16) : P.controlRadius;
      if (d < reach) {
        ball.owner = pl;
        if (pl.team === 'home') controlled = pl;
        break;
      }
    }
  }
  function update(dt, input) {
    var ball = window.TP.ball.state;
    if (ball.owner !== prevOwner) { prevOwner = ball.owner; ownerSince = window.TP.match.time; }
    updateHuman(dt, input, ball);
    updateTeammates(dt, ball);
    updateOpponents(dt, ball);
    var gkHome = rosters.home[0];
    updateKeeper(gkHome, dt, ball);
    var list = allPlayers();
    for (var i = 0; i < list.length; i++) stepPlayer(list[i], dt);
    tryTackles(ball);
    // Arcade auto-switch: drive the carrier when we have the ball, otherwise
    // the home outfielder nearest the ball. Keeps the human in the play.
    if (ball.owner && ball.owner.team === 'home') {
      controlled = ball.owner;
    } else if (!ball.owner || ball.owner.team === 'away') {
      var cands = rosters.home.filter(function (p) { return !p.gk; });
      var near = nearestTo(ball.x, ball.y, cands);
      if (near) controlled = near;
    }
  }
  build();
  return {
    rosters: rosters, build: build, placeKickoff: placeKickoff,
    update: update, switchControl: switchControl,
    get controlled() { return controlled; },
    set controlled(p) { controlled = p; },
    get charge() { return charge; },
    tryPass: tryPass, shoot: shoot,
  };
})();
