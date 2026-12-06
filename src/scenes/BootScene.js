// Actors, props, and effects share the art atlas.
var BootScene = new Phaser.Class({
  Extends: Phaser.Scene,
  initialize: function () { Phaser.Scene.call(this, { key: 'BootScene' }); },

  preload: function () {
    if (typeof SPRITE_ATLAS_DATA !== 'undefined') {
      this.load.atlas('art', 'assets/sprites.png', SPRITE_ATLAS_DATA);
    }
    ['tileset', 'tileset_f2', 'tileset_f3', 'tileset_f4'].forEach(function (key) {
      this.load.image(key, 'assets/' + key + '.png');
    }, this);
    this.load.image('collapse', 'assets/collapse.webp');
    this.load.image('guildhall', 'assets/guildhall.webp');
  },

  create: function () {
    if (this.load.totalFailed || !this.textures.exists('art')) {
      showStartupError('Could not load the game art.', 'Reload the page to try again.');
      return;
    }
    this.scene.start('IntroScene');
  }
});
