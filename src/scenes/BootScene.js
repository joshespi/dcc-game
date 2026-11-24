// Load the artwork once. Gameplay addresses actors by their existing texture keys.
var BootScene = new Phaser.Class({
  Extends: Phaser.Scene,
  initialize: function () { Phaser.Scene.call(this, { key: 'BootScene' }); },

  preload: function () {
    this.load.atlas('art', 'assets/sprites.png', 'assets/sprites.json');
    ['tileset', 'tileset_f2', 'tileset_f3', 'tileset_f4'].forEach(function (key) {
      this.load.image(key, 'assets/' + key + '.png');
    }, this);
    this.load.image('collapse', 'assets/collapse.webp');
    this.load.image('guildhall', 'assets/guildhall.webp');
  },

  create: function () {
    var atlas = this.textures.get('art');
    atlas.getFrameNames().forEach(function (key) {
      var frame = atlas.get(key);
      var sheet = document.createElement('canvas');
      sheet.width = frame.cutWidth;
      sheet.height = frame.cutHeight;
      sheet.getContext('2d').drawImage(frame.source.image, frame.cutX, frame.cutY,
        sheet.width, sheet.height, 0, 0, sheet.width, sheet.height);
      if (key === 'donut' || key.indexOf('carl_') === 0) {
        this.textures.addSpriteSheet(key, sheet, { frameWidth: 48, frameHeight: 48 });
      } else {
        this.textures.addCanvas(key, sheet);
      }
    }, this);
    this.textures.remove('art');
    this.scene.start('IntroScene');
  }
});
