// Tiny Pitch 5v5 — the match state machine: kickoff, play, goal celebration,
// throw-ins, the running clock and full time. Owns the score and the phases
// the screenshots and the playtest assert on.
window.TP = window.TP || {};
window.TP.match = (function () {
  var cfg = window.TP.config;
  var ball = window.TP.ball;
  var players = window.TP.players;
  var pitch = window.TP.pitch;
  var audio = window.TP.audio;

  var phase = 'kickoff'; // kickoff | play | goal | throwin | fulltime
  var phaseT = 0; // seconds spent in this phase
  var clock = cfg.MATCH_SECONDS;
  var score = { home: 0, away: 0 };
  var lastGoal = null; // 'home' | 'away'
  var excitement = 0; // crowd energy 0..1, decays
  var goalMsg = '';
  var throwinSpot = null;
  var throwinTeam = 'home';
  var time = 0; // total running time, drives crowd animation
  var started = false;
  var grace = 0; // seconds after kickoff / throw-in: no pressing, no tackles

  function toPhase(next) {
    phase = next;
    phaseT = 0;
  }
  function startKickoff() {
    players.placeKickoff(true);
    ball.reset();
    var taker = players.rosters.home[3];
    ball.state.owner = taker;
    grace = 1.2;
    toPhase('kickoff');
  }
  function startMatch() {
    score = { home: 0, away: 0 };
    clock = cfg.MATCH_SECONDS;
    lastGoal = null;
    goalMsg = '';
    started = true;
    startKickoff();
    audio.play('whistle');
  }
  function checkGoal() {
    var p = cfg.PITCH;
    var g = cfg.GOAL;
    var b = ball.state;
    if (b.owner || b.z >= 26) return;
    var inMouth = Math.abs(b.y - (p.y + p.h / 2)) < g.half - 4;
    if (!inMouth) return;
    if (b.x < p.x - 6) return onGoal('away');
    if (b.x > p.x + p.w + 6) return onGoal('home');
  }
  function onGoal(team) {
    score[team]++;
    lastGoal = team;
    goalMsg = team === 'home' ? 'GOAL! TINY FC!' : 'GOAL! CORAL UTD!';
    excitement = 1;
    var p = cfg.PITCH;
    pitch.burst(team === 'home' ? p.x + p.w : p.x, p.y + p.h / 2, 160);
    pitch.burst(cfg.W / 2, cfg.H / 2, 120);
    audio.play('goal');
    toPhase('goal');
  }
  function checkOutOfBounds() {
    var p = cfg.PITCH;
    var b = ball.state;
    if (b.owner || phase !== 'play') return;
    // Behind the goal (not in the mouth) or over the touchline: throw-in.
    var out = b.x < p.x - 30 || b.x > p.x + p.w + 30 ||
      b.y < p.y - 20 || b.y > p.y + p.h + 20;
    if (!out) return;
    throwinSpot = {
      x: Math.max(p.x + 20, Math.min(p.x + p.w - 20, b.x)),
      y: Math.max(p.y + 20, Math.min(p.y + p.h - 20, b.y)),
    };
    throwinTeam = b.lastTouch === 'home' ? 'away' : 'home';
    toPhase('throwin');
  }
  function resumeThrowin() {
    var team = players.rosters[throwinTeam];
    var taker = null;
    var bd = Infinity;
    for (var i = 0; i < team.length; i++) {
      var pl = team[i];
      if (pl.gk) continue;
      var d = Math.hypot(pl.x - throwinSpot.x, pl.y - throwinSpot.y);
      if (d < bd) { bd = d; taker = pl; }
    }
    taker.x = throwinSpot.x; taker.y = throwinSpot.y;
    ball.reset(throwinSpot.x, throwinSpot.y);
    ball.state.owner = taker;
    if (throwinTeam === 'home') players.controlled = taker;
    grace = 1.2;
    toPhase('play');
  }
  function update(dt) {
    time += dt;
    phaseT += dt;
    if (excitement > 0) excitement = Math.max(0, excitement - dt * 0.25);
    pitch.updateConfetti(dt);
    if (phase === 'kickoff') {
      ball.update(dt);
      if (phaseT > 0.9) { toPhase('play'); audio.play('whistle'); }
      return;
    }
    if (phase === 'goal') {
      ball.update(dt);
      if (phaseT > 2.6) startKickoff();
      return;
    }
    if (phase === 'throwin') {
      if (phaseT > 1.0) resumeThrowin();
      return;
    }
    if (phase === 'fulltime') return;
    // phase === 'play'
    clock -= dt;
    if (grace > 0) grace -= dt;
    if (clock <= 0) {
      clock = 0;
      toPhase('fulltime');
      audio.play('fulltime');
      excitement = 0.8;
      return;
    }
    ball.update(dt);
    checkGoal();
    if (phase === 'play') checkOutOfBounds();
  }
  function clockText() {
    var s = Math.max(0, Math.ceil(clock));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r;
  }
  function resultText() {
    if (score.home > score.away) return 'TINY FC WIN!';
    if (score.away > score.home) return 'CORAL UTD WIN!';
    return 'DRAW!';
  }
  // Test hooks: the playtest and the screenshot scenes drive the game through
  // these; they change no rule, only set up a state to look at.
  var debug = {
    forceGoal: function (team) { if (phase === 'play' || phase === 'kickoff') onGoal(team); },
    setClock: function (seconds) { clock = seconds; },
    teleportBall: function (x, y) {
      ball.reset(x, y);
      ball.state.owner = null;
    },
    giveBall: function (team, num) {
      var list = players.rosters[team];
      var pl = list[num - 1] || list[3];
      ball.reset(pl.x + 24, pl.y);
      ball.state.owner = pl;
      if (team === 'home') players.controlled = pl;
    },
  };
  // Screenshot scenes (?scene=play|goal|end) — deterministic setups.
  function applyScene(name) {
    if (name === 'goal') {
      startMatch();
      clock = 134;
      debug.forceGoal('home');
      // Freeze the celebration frame: keep the ball in the net.
      ball.state.x = cfg.PITCH.x + cfg.PITCH.w - 4;
      ball.state.y = cfg.PITCH.y + cfg.PITCH.h / 2;
      // Let the confetti spread first: frozen at t=0 it would sit in one pile.
      for (var c = 0; c < 27; c++) pitch.updateConfetti(1 / 60);
    } else if (name === 'end') {
      startMatch();
      score = { home: 2, away: 1 };
      clock = 0;
      toPhase('fulltime');
      excitement = 0.7;
    } else if (name === 'play') {
      startMatch();
      clock = 142;
      var taker = players.rosters.home[3];
      taker.x = cfg.PITCH.x + cfg.PITCH.w * 0.62;
      taker.y = cfg.PITCH.y + cfg.PITCH.h * 0.42;
      ball.reset(taker.x + 24, taker.y);
      ball.state.owner = taker;
      players.controlled = taker;
      // A pass already travelling to the winger, for the action frame.
      var winger = players.rosters.home[1];
      winger.x = cfg.PITCH.x + cfg.PITCH.w * 0.78;
      winger.y = cfg.PITCH.y + cfg.PITCH.h * 0.18;
      ball.passTo(winger, 640);
      ball.state.owner = null;
      // Advance the ball a few steps so the frozen frame catches it mid-flight.
      for (var step = 0; step < 12; step++) ball.update(1 / 60);
      toPhase('play');
    } else {
      startMatch();
    }
  }
  // The playtest reads the game through this; harmless to ship.
  window.__match = {
    get phase() { return phase; },
    get phaseT() { return phaseT; },
    get clock() { return clock; },
    get clockText() { return clockText(); },
    get score() { return { home: score.home, away: score.away }; },
    get lastGoal() { return lastGoal; },
    get goalMsg() { return goalMsg; },
    get started() { return started; },
    get ball() { return ball.state; },
    get controlled() { return players.controlled; },
    get charge() { return players.charge; },
    get excitement() { return excitement; },
    debug: debug,
  };
  return {
    update: update, startMatch: startMatch, applyScene: applyScene,
    clockText: clockText, resultText: resultText,
    get phase() { return phase; },
    get clock() { return clock; },
    get score() { return score; },
    get lastGoal() { return lastGoal; },
    get goalMsg() { return goalMsg; },
    get excitement() { return excitement; },
    get time() { return time; },
    get started() { return started; },
    get grace() { return grace; },
  };
})();
