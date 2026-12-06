// Mordecai cold-open — plays on new game only.
// Delivers narrative intro + full tutorial briefing. Grants items + marks tutorial complete on handoff.
var CutsceneScene = new Phaser.Class({
  Extends: Phaser.Scene,
  initialize: function () { Phaser.Scene.call(this, { key: 'CutsceneScene' }); },

  create: function () {
    var W = this.cameras.main.width;
    var H = this.cameras.main.height;
    var scene = this;
    this.cameras.main.setBackgroundColor('#000000');
    this.cameras.main.fadeIn(700, 0, 0, 0);

    var TEXT_X = 455; // dialogue column beside Mordecai in the guildhall art
    this.add.image(0, 0, 'guildhall').setOrigin(0);
    this.add.rectangle(TEXT_X, 222, 461, 3, UI_PALETTE.goldBorder).setOrigin(0);
    this.add.text(TEXT_X, 192, 'MORDECAI', {
      fontFamily: 'monospace', fontStyle: 'bold', fontSize: '18px', color: UI_PALETTE.title,
    });

    var LINES = [
      // Narrative open
      { text: 'THERE YOU ARE.',                                                     delay: 800  },
      { text: 'I AM MORDECAI.\nYOUR GUILD REPRESENTATIVE.\nYOU WILL LISTEN TO ME.', delay: 2600 },
      // Tutorial — HUD
      { text: 'YOUR WETWARE IS NOW ACTIVE.\nHUD SYSTEMS COMING ONLINE.\nTRY NOT TO PANIC.', delay: 6000 },
      { text: 'HP IS RED. MP IS BLUE. XP IS GOLD.\nNONE OF THEM SHOULD REACH ZERO.\nHP IS THE MOST IMPORTANT ONE.', delay: 9400 },
      // Tutorial — controls
      { text: 'WASD TO MOVE. SPACE TO ATTACK.\nQ FIRES DONUT\'S SPELL. E INTERACTS.\nI FOR INVENTORY. K FOR SKILLS.', delay: 12800 },
      // Tutorial — Donut
      { text: 'THAT IS DONUT.\nDUNGEON FAMILIAR. PRINCESS CAT.\nSHE WILL HELP YOU. LISTEN TO HER.', delay: 16200 },
      // Tutorial — items
      { text: 'I AM GIVING YOU SUPPLIES AND A HEAL ABILITY.\nTHIS IS MY JOB.\nDO NOT READ INTO IT.', delay: 19600 },
      // Sendoff
      { text: 'FIND THE STAIRS.\nTRY NOT TO DO ANYTHING THAT REQUIRES MY INTERVENTION.\nGOOD LUCK. I MEAN THAT LITERALLY.', delay: 23000 },
    ];

    var activeText = null;

    LINES.forEach(function (line, idx) {
      scene.time.delayedCall(line.delay, function () {
        if (scene._done) return;

        if (activeText) {
          var _prev = activeText;
          scene.tweens.add({ targets: _prev, alpha: 0, duration: 600,
            onComplete: function () { _prev.destroy(); }
          });
        }

        var txt = scene.add.text(TEXT_X, H * 0.48, line.text, {
          fontFamily: 'monospace',
          fontSize: '16px',
          color: UI_PALETTE.text,
          align: 'left',
          lineSpacing: 9,
          stroke: '#000000',
          strokeThickness: 3,
          wordWrap: { width: 460 },
        }).setOrigin(0, 0.5).setAlpha(0).setDepth(5);

        scene.tweens.add({ targets: txt, alpha: 1, duration: 450 });
        activeText = txt;

        // First line: slight camera shake — wetware activation feel
        if (idx === 0) scene.cameras.main.shake(90, 0.005);
      });
    });

    // Skip hint
    var skipHint = this.add.text(W - 14, H - 12, 'SPACE / click to skip', {
      fontFamily: 'monospace', fontSize: '10px', color: UI_PALETTE.muted,
    }).setOrigin(1, 1).setDepth(10).setAlpha(0);
    this.time.delayedCall(1200, function () {
      scene.tweens.add({ targets: skipHint, alpha: 0.7, duration: 800 });
    });

    var TOTAL_MS = 26500;
    this.time.delayedCall(TOTAL_MS, function () { scene._finish(); });

    this.input.keyboard.once('keydown-SPACE', function () { scene._finish(); });
    this.input.on('pointerdown', function () { scene._finish(); });

    this._done = false;
  },

  _finish: function () {
    if (this._done) return;
    this._done = true;
    var scene = this;
    // Signal GameScene to skip tutorial and grant items
    this.registry.set('cutsceneDone', true);
    this.cameras.main.flash(200, 255, 255, 255);
    this.time.delayedCall(200, function () {
      scene.cameras.main.fadeOut(500, 0, 0, 0);
    });
    this.time.delayedCall(720, function () {
      scene.scene.start('GameScene');
    });
  },
});
