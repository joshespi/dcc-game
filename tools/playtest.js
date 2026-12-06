// Smoke + scenario playtest via Playwright.
// Usage:  node tools/playtest.js
// Requires dev server at http://localhost:8090.

const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const os = require('os');

const OUT_DIR = process.env.DCC_SHOTS || path.join(os.tmpdir(), 'dcc-playtest');
fs.mkdirSync(OUT_DIR, { recursive: true });

const URL = (process.env.DCC_URL || 'http://localhost:8090') + '/?debug=1';

async function main() {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 960, height: 640 } });
  const page = await ctx.newPage();
  // Apply the live site's connection restriction when the local server has no CSP.
  await page.route(URL, async route => {
    const response = await route.fetch();
    const headers = response.headers();
    headers['content-security-policy'] ??= "connect-src 'none'";
    await route.fulfill({ response, headers });
  });

  const errors = [];
  const stamp = () => '[' + new Date().toISOString().slice(11, 23) + ']';
  page.on('pageerror', (e) => {
    const msg = stamp() + ' PAGE: ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 6).join('\n');
    errors.push(msg);
    console.log('  !! ' + msg.split('\n')[0]);
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(stamp() + ' ERROR: ' + msg.text());
  });

  async function shot(name) {
    const p = path.join(OUT_DIR, name + '.png');
    await page.screenshot({ path: p });
    console.log('  📸 ' + name);
  }
  async function wait(ms) { await page.waitForTimeout(ms); }
  async function tap(key, n = 1, gap = 80) {
    for (let i = 0; i < n; i++) { await page.keyboard.press(key); await wait(gap); }
  }
  async function dccState() { return await page.evaluate(() => window.dccDebug && window.dccDebug.state()); }
  async function dccCall(fn, ...args) {
    return await page.evaluate(([f, a]) => window.dccDebug[f].apply(null, a), [fn, args]);
  }
  async function waitForDcc(maxMs = 10000) {
    const t0 = Date.now();
    while (Date.now() - t0 < maxMs) {
      const ok = await page.evaluate(() => !!window.dccDebug);
      if (ok) return true;
      await wait(200);
    }
    throw new Error('dccDebug never appeared');
  }
  async function waitForIntroButtons() {
    await page.waitForFunction(() => window.game?.scene.getScene('IntroScene')?._buttonsReady);
  }

  // Assertions feed the same error list, so any failure exits non-zero
  function check(ok, msg) {
    if (ok) return;
    errors.push(stamp() + ' ASSERT: ' + msg);
    console.log('  !! ASSERT FAILED: ' + msg);
  }
  async function ui(expr) {
    return await page.evaluate((e) => { const u = window.game.scene.getScene('UIScene'); return new Function('u', 'return ' + e)(u); }, expr);
  }
  async function checkHud(where) {
    const lvl = await ui('u._levelText.text'), kills = await ui('u._killText.text');
    check(/^LVL \d+/.test(lvl), where + ': level text empty (got ' + JSON.stringify(lvl) + ')');
    check(/kills/.test(kills), where + ': kill text empty (got ' + JSON.stringify(kills) + ')');
  }

  // Esc opens the pause menu when nothing is open, so only press it when something is.
  async function closeOverlays() {
    for (let i = 0; i < 3; i++) {
      const open = await ui('u.scene.isActive("PauseScene") || u._anyOverlayOpen()');
      if (!open) return;
      await tap('Escape'); await wait(300);
    }
  }

  console.log(`→ navigating ${URL}`);
  await page.goto(URL, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('canvas', { timeout: 10000 });
  await waitForIntroButtons();
  await wait(550);
  await shot('01-intro');

  console.log('→ start NEW GAME');
  await tap('Enter');
  await wait(1500);
  await shot('01b-guild-briefing');
  // NEW GAME plays the Mordecai cutscene before GameScene; skip it.
  console.log('→ skip cutscene (Space)');
  await tap('Space');
  await wait(1500);

  await waitForDcc(15000);
  const s0 = await dccState();
  console.log('  state:', JSON.stringify({ floor: s0.floor, hp: s0.hp, level: s0.level, hasMordecai: !!s0.mordecai }));
  await shot('02-spawned');

  // Tutorial flow: teleport to Mordecai, walk into guild hall.
  console.log('→ teleport to Mordecai');
  if (!await dccCall('teleportTo', 'mordecai')) console.log('  ! no mordecai');
  await wait(1500);
  await shot('03-mordecai');

  // Tutorial advances on entry — wait for HUD unlock
  console.log('→ wait for tutorial complete');
  let s1 = s0;
  for (let i = 0; i < 30; i++) {
    s1 = await dccState();
    if (s1.inventory > 0 || s1.kills > 0) break; // some state changed
    await wait(500);
  }
  await shot('04-tutorial-end');

  // Exercise both attack frames through keyboard input and confirm the foot collider stays put.
  await page.evaluate(() => {
    const actor = game.scene.getScene('GameScene').carl;
    const seen = new Set();
    function sample() {
      if (actor.isAttackActive() && actor.sprite.texture.key === 'art') seen.add(actor.sprite.frame.name);
    }
    game.events.on('poststep', sample);
    window.finishPoseCheck = () => {
      game.events.off('poststep', sample);
      return { seen: [...seen], spriteWidth: actor.sprite.width, width: actor.sprite.body.width, height: actor.sprite.body.height };
    };
  });
  await tap('Space'); await wait(430); await tap('Space'); await wait(220);
  const frames = await page.evaluate(() => window.finishPoseCheck());
  check(frames.spriteWidth === 48 && frames.width === 20 && frames.height === 20 &&
    frames.seen.some(name => /^carl_(up|down|left|right)_3$/.test(name)) &&
    frames.seen.some(name => /^carl_(up|down|left|right)_4$/.test(name)),
    'Punch and kick should use distinct 48px atlas poses with the original foot collider');

  // Force tutorial done (in case auto-flow stalled)
  await dccCall('forceTutorialDone');
  await wait(500);

  // Open inventory
  console.log('→ inventory (I)');
  await tap('KeyI');
  await wait(700);
  await shot('05-inventory');
  await tap('Escape'); await wait(300);
  check(!(await ui('u._invOpen')), 'Esc should close the inventory');

  // Skills
  console.log('→ skills (K)');
  await tap('KeyK');
  await wait(700);
  await shot('06-skills');
  await tap('Escape'); await wait(300);
  check(!(await ui('u._skillsOpen')), 'Esc should close the skills panel');

  // Pause menu: Esc with nothing open pauses the game; Esc again resumes
  console.log('→ pause menu (Esc)');
  await tap('Escape'); await wait(400);
  check(await ui('u.scene.isActive("PauseScene")'), 'Esc with no panel open should open the pause menu');
  check(await ui('u._gameScene.scene.isPaused() && u.scene.isPaused()'), 'GameScene and UIScene should be paused');
  await shot('06b-pause');
  await tap('Escape'); await wait(400);
  check(!(await ui('u.scene.isActive("PauseScene")')), 'Esc should close the pause menu');
  check(await ui('u._gameScene.scene.isActive() && u.scene.isActive()'), 'GameScene and UIScene should be running after resume');

  // Stage a normal combat encounter around a real loot box in this generated map.
  await page.evaluate(() => {
    const scene = game.scene.getScene('GameScene');
    const box = scene.lootBoxes.find(box => box.active);
    const cx = Math.floor(box.x / 32), cy = Math.floor(box.y / 32);
    const cells = [];
    for (let r = 1; r <= 5 && cells.length < 3; r++) {
      for (let y = cy - r; y <= cy + r; y++) {
        for (let x = cx - r; x <= cx + r; x++) {
          if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) !== r) continue;
          if (scene.dungeonData.tiles[y]?.[x] === DungeonGenerator.FLOOR) cells.push([32*x+16, 32*y+16]);
        }
      }
    }
    window.dccDebug.teleport(...cells[0]);
    scene.donut.sprite.body.reset(box.x, box.y + 10);
    scene._spawnSingleEnemy('rat', ...cells[1], 1);
    scene._spawnSingleEnemy('goblin', ...cells[2], 1);
  });
  await wait(400);
  await tap('Space'); await wait(120);
  await shot('06c-floor1-combat');

  // Teleport to first safe room, open pack (silver Sanctuary box)
  console.log('→ teleport to first safe room');
  await dccCall('teleportTo', 'firstSafeRoom');
  await wait(1500);
  const sSR = await dccState();
  console.log('  inSafeRoom:', sSR.inSafeRoom, 'claimed:', sSR.claimedBoxes);
  await shot('07-safe-room');

  console.log('→ open pack with E');
  await tap('KeyE');
  await wait(3500); // animation
  await shot('08-after-open');
  const sAfter = await dccState();
  console.log('  inventory now:', sAfter.inventory);

  // Teleport to boss room + kill
  console.log('→ teleport to boss');
  await dccCall('teleportTo', 'boss');
  await wait(1500);
  await shot('09-boss-room');
  async function bossDoorBlocks() {
    return page.evaluate(() => {
      const scene = game.scene.getScene('GameScene');
      const door = scene._bossRoom;
      return scene.wallLayer.getTileAt(door.doorX, door.doorY).collides;
    });
  }
  check(await bossDoorBlocks(), 'The sealed boss door should block movement');

  console.log('→ kill boss');
  await dccCall('killBoss');
  await wait(2500);
  const sPost = await dccState();
  console.log('  stairsUnlocked:', sPost.stairsUnlocked, 'bossAlive:', sPost.bossAlive);
  await shot('10-boss-dead');
  check(!(await bossDoorBlocks()), 'Defeating the boss should reopen its door');

  // Teleport to stairs + descend (close shop first if open from prior interaction)
  console.log('→ teleport to stairs + descend');
  await dccCall('teleportTo', 'stairs');
  await wait(800);
  await closeOverlays(); // close any open shop/inv
  await tap('KeyE');
  await wait(2500);
  await shot('11-descent');

  // After descend should be on floor 2
  await wait(2500);
  const sF2 = await dccState();
  console.log('  floor:', sF2 && sF2.floor);
  await shot('12-floor2');
  await checkHud('floor 2');

  // ── Floor 2 → 3: kill boss, descend into race/class selection ───────────────
  console.log('→ floor 2 boss + descend');
  await dccCall('teleportTo', 'boss'); await wait(1200);
  await dccCall('killBoss');           await wait(1500);
  await dccCall('teleportTo', 'stairs'); await wait(800);
  await closeOverlays();
  await tap('KeyE');   await wait(2600); // descend → ClassSelectScene
  const csActive = await page.evaluate(() =>
    window.game.scene.getScene('ClassSelectScene') &&
    window.game.scene.getScene('ClassSelectScene').scene.isActive());
  console.log('  class select active:', csActive);
  await shot('13-class-select');
  await wait(500);
  await tap('Enter'); await wait(400); // keyboard pick: first race
  await shot('13b-class-step');

  console.log('→ pick Dvergr + Fighter');
  await page.evaluate(() =>
    window.game.scene.getScene('ClassSelectScene').selectAndDescend('dvergr', 'fighter'));
  await wait(2600);
  await waitForDcc();
  const sF3 = await page.evaluate(() => {
    const st = window.game.scene.getScene('GameScene').status;
    return { floor: st.floor, classChosen: st.classChosen, race: st.race,
             className: st.className, str: st.stats.str, statPoints: st.statPoints };
  });
  console.log('  floor 3 state:', JSON.stringify(sF3));
  await shot('14-floor3');
  await checkHud('floor 3');

  console.log('→ floor 3 boss kill');
  await dccCall('teleportTo', 'boss'); await wait(1200);
  await dccCall('killBoss');           await wait(1500);
  const sF3b = await dccState();
  console.log('  stairsUnlocked:', sF3b && sF3b.stairsUnlocked);
  await shot('15-floor3-boss-dead');

  await dccCall('teleportTo', 'stairs'); await wait(800);
  await closeOverlays(); await tap('KeyE');
  await page.waitForFunction(() => window.dccDebug?.state().floor === 4 &&
    game.scene.getScene('GameScene').status.floor === 4);
  await wait(1200);
  await checkHud('floor 4');
  await shot('16-floor4');
  await page.setViewportSize({ width: 720, height: 480 });
  await wait(300);
  await shot('17-floor4-small');
  await tap('KeyM'); await wait(250);
  await shot('18-map-small');
  await page.reload();
  await waitForIntroButtons();
  await tap('Enter'); await waitForDcc();
  check((await dccState()).floor === 4, 'Resume should restore Floor 4');
  await page.evaluate(() => {
    const scene = game.scene.getScene('GameScene');
    GameSettings.set('reduceShake', true);
    scene.status.hp = 0;
  });
  await page.waitForFunction(() => game.scene.isActive('DeathScene'));
  await wait(1800);
  await shot('19-death-small');

  console.log('\n=== Errors ===');
  if (errors.length === 0) console.log('  (none)');
  else errors.forEach((e) => console.log('  ' + e));

  await browser.close();
  console.log('\nScreenshots in ' + OUT_DIR);
  process.exit(errors.length > 0 ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(2); });
