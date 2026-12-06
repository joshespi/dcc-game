var config = {
  type: Phaser.AUTO,
  width: 960,
  height: 640,
  backgroundColor: '#0a0812',
  loader: {
    // The deployed site permits same-origin images and blocks XMLHttpRequest.
    imageLoadType: 'HTMLImageElement',
  },
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { y: 0 },
      debug: false,
    }
  },
  scene: [BootScene, IntroScene, CutsceneScene, ClassSelectScene, GameScene, UIScene, PauseScene, DeathScene],
  // Fit the 960x640 canvas to any window, keeping the aspect ratio
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  render: {
    pixelArt: true,
    antialias: false,
  }
};

var game = new Phaser.Game(config);

// Phaser stops the game loop in a hidden tab; freeze gameplay time with it
game.events.on(Phaser.Core.Events.HIDDEN,  function () { GameClock.pause('hidden'); });
game.events.on(Phaser.Core.Events.VISIBLE, function () { GameClock.resume('hidden'); });
