// Gameplay time in ms: wall clock minus time spent paused (pause menu, hidden browser tab).
// Use GameClock.now() for every cooldown, buff, debuff and countdown so pausing freezes them all.
// Pauses are keyed by reason, so returning to the tab can't unfreeze an open pause menu.
var GameClock = (function () {
  var pausedTotal = 0;
  var pausedAt = 0;
  var reasons = {};

  function isHeld() { return Object.keys(reasons).length > 0; }
  function now() { return (pausedAt || Date.now()) - pausedTotal; }

  function pause(reason) {
    if (!isHeld()) pausedAt = Date.now();
    reasons[reason] = true;
  }

  function resume(reason) {
    delete reasons[reason];
    if (isHeld() || !pausedAt) return;
    pausedTotal += Date.now() - pausedAt;
    pausedAt = 0;
  }

  return { now: now, pause: pause, resume: resume };
})();
