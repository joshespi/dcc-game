// Floor 3 induction — the "production trailer" between Floor 2 and Floor 3.
// Crawler picks a race, then a class; both apply stat deltas + grant distribution
// points (spent later in a safe room). Runs once; status.classChosen gates re-entry.
// Options on the left, a live preview of the resulting build on the right.
// Mouse or keyboard: ↑/↓ (W/S) move, ENTER/SPACE pick, 1-5 pick directly, BACKSPACE/ESC back.
var ClassSelectScene = new Phaser.Class({
  Extends: Phaser.Scene,
  initialize: function () { Phaser.Scene.call(this, { key: 'ClassSelectScene' }); },

  init: function (data) {
    this._floor = (data && data.floor) || 3;
    this._race  = null;
    this._class = null;
    this._confirmed = false;
    this._step  = 'race';
    this._sel   = 0;
    this._items = [];
  },

  create: function () {
    var scene = this;
    this.W = this.cameras.main.width;
    this.H = this.cameras.main.height;
    this.cameras.main.setBackgroundColor('#0a0814');
    this.add.image(0, 0, 'guildhall').setOrigin(0).setTint(0x546568).setAlpha(0.25);
    this.cameras.main.fadeIn(500, 0, 0, 0);

    this._title = this.add.text(this.W / 2, 26, '', {
      fontFamily: 'monospace', fontSize: '20px', color: UI_PALETTE.title,
      stroke: '#000000', strokeThickness: 4, align: 'center',
    }).setOrigin(0.5, 0).setDepth(3);
    this._sub = this.add.text(this.W / 2, 54, '', {
      fontFamily: 'monospace', fontSize: '11px', color: UI_PALETTE.muted, align: 'center',
    }).setOrigin(0.5, 0).setDepth(3);

    this._buildPreviewPanel();

    // All per-step rows live here so a step swap is one removeAll(true).
    this._rows = this.add.container(0, 0).setDepth(2);

    this._hint = this.add.text(this.W / 2, this.H - 16, '', {
      fontFamily: 'monospace', fontSize: '10px', color: UI_PALETTE.muted,
    }).setOrigin(0.5, 1).setDepth(3);

    // Ignore auto-repeat and the first moments, so a held SPACE/ENTER from the game can't auto-pick
    this._inputAt = this.time.now + 400;
    var kb = this.input.keyboard;
    function on(keys, fn) {
      keys.forEach(function (k) {
        kb.on('keydown-' + k, function (ev) { if (!(ev && ev.repeat)) fn(); });
      });
    }
    on(['UP', 'W'],   function () { scene._move(-1); });
    on(['DOWN', 'S'], function () { scene._move(1); });
    on(['ENTER', 'SPACE'], function () { scene._pick(scene._sel); });
    on(['BACKSPACE', 'ESC'], function () { scene._back(); });
    ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE'].forEach(function (k, i) {
      on([k], function () { var it = scene._items[i]; if (it && it.number) scene._pick(i); });
    });

    this._showRaceStep();
  },

  // ── Helpers ─────────────────────────────────────────────────────────────────

  _fmtDeltas: function (stats) {
    return Object.keys(stats).map(function (k) {
      var v = stats[k];
      return k.toUpperCase() + ' ' + (v > 0 ? '+' : '') + v;
    }).join('   ');
  },

  _clearRows: function () {
    this._rows.removeAll(true);
    this._items = [];
    this._sel = 0;
  },

  _move: function (d) {
    var n = this._items.length;
    if (!n) return;
    this._sel = (this._sel + d + n) % n;
    this._highlight();
  },

  _pick: function (i) {
    if (this.time.now < this._inputAt) return;
    var it = this._items[i];
    if (it) it.onPick();
  },

  _back: function () {
    if (this._confirmed) return;
    if (this._step === 'class') { this._class = null; this._showRaceStep(); }
    else if (this._step === 'confirm') { this._class = null; this._showClassStep(); }
  },

  _highlight: function () {
    var scene = this;
    this._items.forEach(function (r, i) {
      var sel = i === scene._sel;
      r.bg.setFillStyle(sel ? UI_PALETTE.rowSelected : UI_PALETTE.rowBg, sel ? 0.98 : 0.94);
      r.bg.setStrokeStyle(sel ? 2 : 1.5, sel ? UI_PALETTE.focusBorder : r.baseStroke);
    });
    this._refreshPreview();
  },

  // One option card. Registered in _items for keyboard + preview handling.
  _row: function (y, title, lines, opts, onPick) {
    var scene = this;
    opts = opts || {};
    var rw = opts.width || 520, rx = opts.x || 300, rh = opts.height || 58;
    var baseStroke = opts.recommended ? 0x77cc55 : UI_PALETTE.border;
    var idx = this._items.length;
    var bg = this.add.rectangle(rx, y, rw, rh, UI_PALETTE.rowBg, 0.94)
      .setOrigin(0.5).setStrokeStyle(1.5, baseStroke)
      .setDepth(2).setInteractive({ useHandCursor: true });
    var label = (opts.number ? opts.number + '.  ' : '') + title + (opts.recommended ? '   ★ RECOMMENDED' : '');
    var t = this.add.text(rx - rw / 2 + 16, y - rh / 2 + 7, label, {
      fontFamily: 'monospace', fontSize: '14px',
      color: opts.recommended ? '#aaffaa' : UI_PALETTE.text,
    }).setOrigin(0, 0).setDepth(3);
    var s = this.add.text(rx - rw / 2 + 16, y - rh / 2 + 26, lines, {
      fontFamily: 'monospace', fontSize: '10px', color: UI_PALETTE.muted, lineSpacing: 3,
    }).setOrigin(0, 0).setDepth(3);
    bg.on('pointerover', function () { scene._sel = idx; scene._highlight(); });
    bg.on('pointerdown', function () { scene._pick(idx); });
    this._rows.add([bg, t, s]);
    this._items.push({ onPick: onPick, key: opts.key, number: opts.number, bg: bg, baseStroke: baseStroke });
  },

  // ── Preview panel ───────────────────────────────────────────────────────────

  _buildPreviewPanel: function () {
    var px = 590, py = 96, pw = 340, ph = 440;
    this.add.rectangle(px, py, pw, ph, UI_PALETTE.panelBg, 0.96).setOrigin(0, 0)
      .setStrokeStyle(1.5, UI_PALETTE.border).setDepth(1);
    this.add.text(px + pw / 2, py + 14, 'YOUR BUILD', {
      fontFamily: 'monospace', fontSize: '13px', color: UI_PALETTE.title,
    }).setOrigin(0.5, 0).setDepth(3);
    this._pvBlurb = this.add.text(px + 16, py + 40, '', {
      fontFamily: 'monospace', fontSize: '10px', color: UI_PALETTE.muted,
      wordWrap: { width: pw - 32 }, lineSpacing: 3,
    }).setOrigin(0, 0).setDepth(3);

    this._pvRows = [];
    var statKeys = ['str', 'con', 'dex', 'int', 'cha', 'luck', 'maxHp', 'maxMp'];
    for (var i = 0; i < statKeys.length; i++) {
      var y = py + 118 + i * 30;
      this.add.text(px + 24, y, statKeys[i].replace('max', '').toUpperCase(), {
        fontFamily: 'monospace', fontSize: '13px', color: UI_PALETTE.statLabel }).setOrigin(0, 0).setDepth(3);
      var base = this.add.text(px + 120, y, '', {
        fontFamily: 'monospace', fontSize: '13px', color: UI_PALETTE.muted }).setOrigin(1, 0).setDepth(3);
      this.add.text(px + 150, y, '→', {
        fontFamily: 'monospace', fontSize: '13px', color: UI_PALETTE.muted }).setOrigin(0.5, 0).setDepth(3);
      var now = this.add.text(px + 200, y, '', {
        fontFamily: 'monospace', fontSize: '13px', color: '#ffffff' }).setOrigin(1, 0).setDepth(3);
      var delta = this.add.text(px + 224, y, '', {
        fontFamily: 'monospace', fontSize: '12px', color: '#77cc77' }).setOrigin(0, 0).setDepth(3);
      this._pvRows.push({ key: statKeys[i], base: base, now: now, delta: delta });
    }
    this._pvPoints = this.add.text(px + pw / 2, py + 118 + statKeys.length * 30 + 10, '', {
      fontFamily: 'monospace', fontSize: '12px', color: '#88ffcc', align: 'center',
    }).setOrigin(0.5, 0).setDepth(3);
    this.add.text(px + pw / 2, py + ph - 30, 'Stat points are spent in a safe room (press I).', {
      fontFamily: 'monospace', fontSize: '9px', color: UI_PALETTE.muted,
    }).setOrigin(0.5, 0).setDepth(3);
  },

  // Preview the highlighted option by applying the real race/class rules to a copy of the crawler
  _refreshPreview: function () {
    var status = this.registry.get('status');
    if (!status) return;
    var hi = this._items[this._sel];
    var race = CrawlerStatus.RACES[this._step === 'race' && hi && hi.key ? hi.key : this._race];
    var cls  = CrawlerStatus.CLASSES[this._step === 'class' && hi && hi.key ? hi.key : this._class];

    var after = CrawlerStatus.restore(status.serialize());
    after._applyBlock(race);
    if (cls) after._applyBlock(cls);

    function val(st, key) { return key in st.stats ? st.stats[key] : st[key]; }
    this._pvRows.forEach(function (r) {
      var from = val(status, r.key), to = val(after, r.key), d = to - from;
      r.base.setText(String(from));
      r.now.setText(String(to));
      r.now.setColor(d > 0 ? '#aaffaa' : d < 0 ? '#ff9988' : '#ffffff');
      r.delta.setText(d === 0 ? '' : '(' + (d > 0 ? '+' : '') + d + ')');
      r.delta.setColor(d > 0 ? '#77cc77' : '#cc7766');
    });

    this._pvBlurb.setText(cls
      ? race.name + ' ' + cls.name + ' — ' + cls.desc
      : race.name + ' — ' + race.desc);
    var pts = after.statPoints - status.statPoints;
    this._pvPoints.setText(pts > 0 ? '+' + pts + ' stat points to spend' : '');
  },

  // ── Steps ───────────────────────────────────────────────────────────────────

  _showRaceStep: function () {
    this._step = 'race';
    this._clearRows();
    this._title.setText('FLOOR 3 INDUCTION');
    this._sub.setText('"WELCOME TO THE PRODUCTION TRAILER. CHOOSE YOUR RACE." — LEXIS');
    var scene = this;
    var keys = Object.keys(CrawlerStatus.RACES);
    this._hint.setText('↑↓ select    ENTER pick    1-' + keys.length + ' quick pick');
    keys.forEach(function (key, i) {
      var r = CrawlerStatus.RACES[key];
      scene._row(126 + i * 70, r.name, r.desc + '\n' + scene._fmtDeltas(r.stats),
        { key: key, number: i + 1, height: 62 },
        function () { scene._race = key; scene._showClassStep(); });
    });
    this._highlight();
  },

  _showClassStep: function () {
    this._step = 'class';
    this._clearRows();
    this._title.setText('CHOOSE YOUR CLASS');
    this._sub.setText('RACE: ' + CrawlerStatus.RACES[this._race].name +
      '   ·   "TAKE THE AI SUGGESTION SERIOUSLY." — MORDECAI');
    var scene = this;
    var keys = Object.keys(CrawlerStatus.CLASSES);
    this._hint.setText('↑↓ select    ENTER pick    1-' + keys.length + ' quick pick    BACKSPACE change race');
    keys.forEach(function (key, i) {
      var c = CrawlerStatus.CLASSES[key];
      scene._row(126 + i * 62, c.name,
        c.desc + '\n' + scene._fmtDeltas(c.stats) + '   +' + (c.statPoints || 0) + ' PTS',
        { key: key, number: i + 1, height: 54, recommended: !!c.recommended },
        function () { scene._class = key; scene._showConfirmStep(); });
    });
    this._row(this.H - 62, '◄ BACK', 'change your race', { width: 240, x: 160, height: 36 },
      function () { scene._back(); });
    // Land on the recommended class so ENTER alone is a sensible default
    var rec = keys.findIndex(function (k) { return CrawlerStatus.CLASSES[k].recommended; });
    this._sel = Math.max(0, rec);
    this._highlight();
  },

  _showConfirmStep: function () {
    this._step = 'confirm';
    this._clearRows();
    var race = CrawlerStatus.RACES[this._race];
    var cls  = CrawlerStatus.CLASSES[this._class];
    this._title.setText('CONFIRM BUILD');
    this._sub.setText(race.name + '   ·   ' + cls.name);
    this._hint.setText('ENTER descend    BACKSPACE change class');

    var scene = this;
    var summary = this.add.text(300, 150,
      race.name + ' ' + cls.name + '\n\n' +
      'RACE BONUS\n' + this._fmtDeltas(race.stats) + '\n\n' +
      'CLASS BONUS\n' + this._fmtDeltas(cls.stats) + '\n\n' +
      '+' + (cls.statPoints || 0) + ' STAT POINTS to spend in a safe room (press I).', {
      fontFamily: 'monospace', fontSize: '13px', color: UI_PALETTE.text,
      align: 'center', lineSpacing: 4, wordWrap: { width: 480 },
    }).setOrigin(0.5, 0).setDepth(3);
    this._rows.add(summary);

    this._row(this.H - 140, 'DESCEND TO FLOOR 3', 'lock in this build and continue',
      { recommended: true, height: 56 }, function () { scene._confirm(); });
    this._row(this.H - 70, '◄ BACK', 're-pick your class', { height: 50 },
      function () { scene._back(); });
    this._highlight();
  },

  _confirm: function () {
    if (this._confirmed) return;
    this._confirmed = true;
    var scene = this;
    var status = this.registry.get('status');
    status.applyRaceClass(this._race, this._class);
    // GameScene.init persists on entry — no save here.
    this.cameras.main.fadeOut(500, 0, 0, 0);
    this.time.delayedCall(560, function () { scene.scene.start('GameScene', { floor: scene._floor }); });
  },

  // Headless entry point for the playtest harness.
  selectAndDescend: function (raceKey, classKey) {
    this._race = raceKey; this._class = classKey;
    this._confirm();
  },
});
