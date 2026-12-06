// Pause menu — launched over GameScene + UIScene (ESC with no panel open) and pauses both.
// Paused scenes get no input and their timers stop; GameClock freezes every wall-clock cooldown.
var PauseScene = new Phaser.Class({
  Extends: Phaser.Scene,
  initialize: function () { Phaser.Scene.call(this, { key: 'PauseScene' }); },

  create: function () {
    var scene = this;
    var W = this.cameras.main.width, H = this.cameras.main.height;
    this._sel = 0;
    this._quitArmed = false;
    this._escDown = false;

    GameClock.pause('menu');
    this.scene.pause('GameScene');
    this.scene.pause('UIScene');

    var PW = 400, PH = 330, px = W / 2 - PW / 2, py = H / 2 - PH / 2;
    // Full-screen blocker so clicks don't reach anything underneath
    this.add.rectangle(0, 0, W, H, 0x000000, 0.72).setOrigin(0, 0).setInteractive();
    this.add.rectangle(px, py, PW, PH, UI_PALETTE.panelBg, 0.97).setOrigin(0, 0).setStrokeStyle(2, UI_PALETTE.goldBorder);
    this.add.text(W / 2, py + 22, 'PAUSED', {
      fontFamily: 'monospace', fontSize: '22px', color: UI_PALETTE.title,
      stroke: '#000000', strokeThickness: 3,
    }).setOrigin(0.5, 0);

    this._items = [
      { label: 'RESUME',
        value: function () { return ''; },
        act: function () { scene._resume(); } },
      { label: 'VOLUME', adjustable: true,
        value: function () {
          var v = Math.round(GameSettings.get('volume') * 10);
          return '■'.repeat(v) + '□'.repeat(10 - v) + '  ' + (v * 10) + '%';
        },
        act: function (dir) {
          var v = GameSettings.get('volume');
          GameSettings.set('volume', dir === 0 ? (v >= 0.99 ? 0 : v + 0.1) : v + dir * 0.1);
          _playPickup(); // audible sample of the new level
        } },
      { label: 'SOUND',
        value: function () { return GameSettings.get('muted') ? 'MUTED' : 'ON'; },
        act: function () { GameSettings.toggle('muted'); _playPickup(); } },
      { label: 'SHAKE & FLASHES',
        value: function () { return GameSettings.get('reduceShake') ? 'REDUCED' : 'FULL'; },
        act: function () { GameSettings.toggle('reduceShake'); } },
      { label: 'QUIT TO TITLE',
        warn: function () { return scene._quitArmed; },
        value: function () { return scene._quitArmed ? 'PRESS AGAIN — PROGRESS IS SAVED' : ''; },
        act: function () {
          if (scene._quitArmed) scene._quitToTitle();
          else scene._quitArmed = true;
        } },
    ];

    var rowH = 38, y0 = py + 70;
    this._items.forEach(function (item, i) {
      var y = y0 + i * rowH;
      var bg = scene.add.rectangle(px + 16, y, PW - 32, rowH - 6, UI_PALETTE.rowBg, 0.9).setOrigin(0, 0)
        .setInteractive({ useHandCursor: true });
      item.bg = bg;
      item.labelText = scene.add.text(px + 30, y + 9, item.label, {
        fontFamily: 'monospace', fontSize: '13px', color: UI_PALETTE.text }).setOrigin(0, 0);
      item.valueText = scene.add.text(px + PW - 30, y + 10, '', {
        fontFamily: 'monospace', fontSize: '11px', color: UI_PALETTE.statLabel }).setOrigin(1, 0);
      bg.on('pointerover', function () { scene._select(i); });
      bg.on('pointerdown', function () { scene._select(i); scene._act(0); });
    });

    this.add.text(W / 2, py + PH - 56,
      '↑↓ select    ←→ adjust    ENTER choose\nESC resume    N mute', {
      fontFamily: 'monospace', fontSize: '10px', color: UI_PALETTE.muted, align: 'center', lineSpacing: 4,
    }).setOrigin(0.5, 0);
    this.add.text(W / 2, py + PH - 20, 'Progress autosaves. Quitting keeps your last save.', {
      fontFamily: 'monospace', fontSize: '9px', color: UI_PALETTE.muted,
    }).setOrigin(0.5, 0);

    var kb = this.input.keyboard;
    kb.on('keydown-UP',    function () { scene._select(scene._sel - 1); });
    kb.on('keydown-DOWN',  function () { scene._select(scene._sel + 1); });
    kb.on('keydown-LEFT',  function () { scene._act(-1); });
    kb.on('keydown-RIGHT', function () { scene._act(1); });
    kb.on('keydown-ENTER', function () { scene._act(0); });
    kb.on('keydown-N',     function (ev) { if (!ev.repeat) { GameSettings.toggle('muted'); scene._refresh(); } });
    // Resume on ESC *release* of a fresh press made here — the press that opened the menu
    // went to UIScene (and its auto-repeats are ignored), and a release can't re-trigger
    // UIScene's keydown handler.
    kb.on('keydown-ESC', function (ev) { if (!ev.repeat) scene._escDown = true; });
    kb.on('keyup-ESC',   function () { if (scene._escDown) scene._resume(); });

    this._refresh();
  },

  _select: function (i) {
    var n = this._items.length;
    this._sel = (i + n) % n;
    this._quitArmed = false;
    this._refresh();
  },

  _act: function (dir) {
    var item = this._items[this._sel];
    if (dir !== 0 && !item.adjustable) return; // left/right only adjust sliders
    item.act(dir);
    this._refresh();
  },

  _refresh: function () {
    var sel = this._sel;
    this._items.forEach(function (item, i) {
      var on = i === sel;
      item.bg.setFillStyle(on ? UI_PALETTE.rowSelected : UI_PALETTE.rowBg, 0.95).setStrokeStyle(on ? 2 : 1, on ? UI_PALETTE.focusBorder : UI_PALETTE.border);
      item.labelText.setColor(on ? '#ffffff' : UI_PALETTE.text);
      item.valueText.setText(item.value()).setColor(item.warn && item.warn() ? '#ff8866' : UI_PALETTE.statLabel);
    });
  },

  _resume: function () {
    GameClock.resume('menu');
    ['GameScene', 'UIScene'].forEach(function (key) {
      var s = this.scene.get(key);
      this.scene.resume(key);
      // Keys released during the pause never reached these scenes — clear stale held state
      s.input.keyboard.resetKeys();
    }, this);
    this.scene.stop();
  },

  _quitToTitle: function () {
    this.scene.get('GameScene')._saveNow();
    GameClock.resume('menu');
    this.scene.stop('GameScene');
    this.scene.stop('UIScene');
    this.scene.start('IntroScene');
  },
});
