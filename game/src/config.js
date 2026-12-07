// Tiny Pitch 5v5 — shared constants: pitch size, rules, tuning.
// Every other module reads from window.TP.config; nothing here touches the DOM.
window.TP = window.TP || {};
window.TP.config = (function () {
  var W = 1280;
  var H = 800;
  // Playable pitch rectangle (inside the crowd border).
  var PITCH = { x: 90, y: 110, w: 1100, h: 580 };
  var GOAL = { depth: 26, half: 78 }; // goal mouth half-height, net depth
  var MATCH_SECONDS = 180; // 3-minute match: short enough to finish, long enough to build a move
  var PLAYER_RADIUS = 15;
  var BALL_RADIUS = 8;
  var TEAMS = {
    home: { name: 'TINY FC', short: 'TIN', shirt: '#17b890', trim: '#e8fff6', shorts: '#0b5e4b' },
    away: { name: 'CORAL UTD', short: 'COR', shirt: '#ff6b5e', trim: '#fff1ef', shorts: '#7a1f18' },
  };
  var PHYSICS = {
    playerAccel: 1500, playerMaxSpeed: 250, sprintMult: 1.45,
    ballFriction: 0.55, // per-second velocity retention while rolling
    ballStopSpeed: 12, passSpeed: 620, shotBaseSpeed: 560, shotMaxSpeed: 980,
    dribbleOffset: 24, tackleRadius: 30, controlRadius: 26,
  };
  var STAMINA = { max: 100, sprintDrain: 34, regen: 20, low: 25 };
  return {
    W: W, H: H, PITCH: PITCH, GOAL: GOAL, MATCH_SECONDS: MATCH_SECONDS,
    PLAYER_RADIUS: PLAYER_RADIUS, BALL_RADIUS: BALL_RADIUS,
    TEAMS: TEAMS, PHYSICS: PHYSICS, STAMINA: STAMINA,
  };
})();
