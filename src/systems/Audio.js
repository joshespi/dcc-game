var GameAudio = (function () {
  var ctx = null;
  var master = null;

  function applyVolume() {
    if (!master) return;
    master.gain.value = GameSettings.get('muted') ? 0 : GameSettings.get('volume');
  }

  function getCtx() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        // Route everything through one master gain. Sound code connects to
        // ctx.destination, so shadow it on this instance with the master node.
        var realDest = ctx.destination;
        master = ctx.createGain();
        master.connect(realDest);
        Object.defineProperty(ctx, 'destination', { value: master, configurable: true });
        applyVolume();
      }
      catch (e) {}
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  return { getCtx: getCtx, applyVolume: applyVolume };
})();
