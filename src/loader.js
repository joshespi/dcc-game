var GAME_VERSION = '0.5.1+20261205-art-loading';

function showStartupError(message, instructions) {
  var notice = document.createElement('div');
  notice.setAttribute('role', 'alert');
  notice.style.cssText = 'position:fixed;inset:0;display:grid;place-content:center;gap:12px;padding:24px;background:#0a0812;color:#f0d79d;font:16px/1.5 monospace;text-align:center';
  var heading = document.createElement('strong');
  heading.textContent = message;
  var detail = document.createElement('p');
  detail.textContent = instructions;
  notice.append(heading, detail);
  document.body.appendChild(notice);
}

if (location.protocol === 'file:') {
  showStartupError('The game needs a local web server.',
    'Run npm start in the game folder, then open http://localhost:8090.');
} else if (typeof Phaser === 'undefined') {
  showStartupError('Could not load the game engine.', 'Check your connection and reload the page.');
} else {
  [
    'src/systems/Palette.js',
    'src/systems/Settings.js',
    'src/systems/GameClock.js',
    'src/systems/Audio.js',
    'src/systems/SaveSystem.js',
    'src/systems/CrawlerStatus.js',
    'src/systems/Messages.js',
    'src/dungeon/Generator.js',
    'src/entities/Enemy.js',
    'src/entities/Carl.js',
    'src/entities/Donut.js',
    'assets/sprites.js',
    'src/scenes/BootScene.js',
    'src/scenes/IntroScene.js',
    'src/scenes/CutsceneScene.js',
    'src/scenes/ClassSelectScene.js',
    'src/scenes/GameScene.js',
    'src/scenes/UIScene.js',
    'src/scenes/PauseScene.js',
    'src/scenes/DeathScene.js',
    'src/main.js',
  ].forEach(function (src) {
    document.write('<script src="' + src + '?v=' + GAME_VERSION + '"><\/script>');
  });
}
