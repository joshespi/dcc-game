// Player preferences, persisted in localStorage. Read anywhere via GameSettings.get(key).
var GameSettings = (function () {
  var KEY = 'dcc_settings_v1';
  var DEFAULTS = { volume: 0.7, muted: false, reduceShake: false };
  var values = {};
  Object.keys(DEFAULTS).forEach(function (k) { values[k] = DEFAULTS[k]; });

  try {
    var raw = localStorage.getItem(KEY);
    var saved = raw ? JSON.parse(raw) : null;
    if (saved) Object.keys(DEFAULTS).forEach(function (k) {
      if (typeof saved[k] === typeof DEFAULTS[k]) values[k] = saved[k];
    });
  } catch (e) {}

  function persist() {
    try { localStorage.setItem(KEY, JSON.stringify(values)); } catch (e) {}
  }

  function get(key) { return values[key]; }

  function set(key, val) {
    if (!(key in DEFAULTS)) return;
    if (key === 'volume') val = Math.max(0, Math.min(1, Math.round(val * 10) / 10));
    values[key] = val;
    persist();
    if (key === 'volume' || key === 'muted') GameAudio.applyVolume();
  }

  function toggle(key) { set(key, !values[key]); return values[key]; }

  return { get: get, set: set, toggle: toggle };
})();

// "Reduce shake & flashes" — every camera.shake()/flash() in the game goes through these hooks.
// Shakes are dropped; flashes still play (they signal crits and boss events) at ~1/3 brightness.
(function () {
  var proto = Phaser.Cameras.Scene2D.Camera.prototype;
  var shake = proto.shake, flash = proto.flash;
  proto.shake = function () {
    return GameSettings.get('reduceShake') ? this : shake.apply(this, arguments);
  };
  proto.flash = function (duration, r, g, b, force, callback, context) {
    if (!GameSettings.get('reduceShake')) return flash.apply(this, arguments);
    function dim(c) { return Math.round((c == null ? 255 : c) * 0.35); }
    return flash.call(this, duration, dim(r), dim(g), dim(b), force, callback, context);
  };
})();
