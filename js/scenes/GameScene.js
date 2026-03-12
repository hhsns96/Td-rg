/**
 * GameScene — the complete GemCraft-inspired gameplay loop.
 *
 * Layout  (1280 × 720):
 *   HUD bar   : x=0, y=0,  w=960, h=48
 *   Map grid  : x=0, y=48, w=960, h=672  (20 × 14 cells, 48 px each)
 *   Sidebar   : x=960, y=0, w=320, h=720
 *
 * Mechanics:
 *   - Place gems on build tiles (costs mana)
 *   - Gems auto-attack enemies in range
 *   - Combining: same type + same grade → grade+1
 *   - 12 waves of enemies; boss every 3rd wave
 *   - God stat bonuses applied from godSystem
 *   - Roguelite: random map each run, free gem offer per wave
 */

/* global Phaser, CONFIG, MapGenerator, godSystem */

// ─── Tiny helpers ────────────────────────────────────────────────────────────

const C = CONFIG.C;

function cellX(col) { return col * CONFIG.CELL + CONFIG.CELL / 2; }
function cellY(row) { return CONFIG.MAP_OFFSET_Y + row * CONFIG.CELL + CONFIG.CELL / 2; }
function pixelToCol(px) { return Math.floor(px / CONFIG.CELL); }
function pixelToRow(py) { return Math.floor((py - CONFIG.MAP_OFFSET_Y) / CONFIG.CELL); }

// ─── Wave enemy budget AI ─────────────────────────────────────────────────────
function buildWave(waveNum, totalWaves) {
  const budget   = 8 + waveNum * 4;  // scales with wave number
  const isBoss   = waveNum % 3 === 0;
  const enemies  = [];

  if (isBoss && waveNum > 0) {
    enemies.push('boss');
  }

  const pool = waveNum <= 2
    ? ['normal']
    : waveNum <= 5
    ? ['normal', 'fast', 'heavy']
    : ['normal', 'fast', 'heavy', 'armored', 'flying'];

  let remaining = budget - (isBoss ? 8 : 0);
  while (remaining > 0) {
    const type = pool[Math.floor(Math.random() * pool.length)];
    enemies.push(type);
    remaining--;
  }

  // Shuffle non-boss enemies
  const bosses = enemies.filter(e => e === 'boss');
  const rest   = Phaser.Utils.Array.Shuffle(enemies.filter(e => e !== 'boss'));
  return [...bosses, ...rest];
}

// ─── Base enemy HP per wave ────────────────────────────────────────────────────
function waveBaseHP(waveNum) {
  return Math.round(40 * Math.pow(1.45, waveNum - 1));
}

// ─────────────────────────────────────────────────────────────────────────────
class GameScene extends Phaser.Scene {
  constructor() { super({ key: 'Game' }); }

  // ─── Phaser lifecycle ────────────────────────────────────────────────────

  create() {
    // ── State ───────────────────────────────────────────────────────────────
    this.lives      = CONFIG.START_LIVES + godSystem.bonusLives();
    this.gold       = CONFIG.START_GOLD;
    this.mana       = CONFIG.START_MANA;
    this.manaMax    = Math.round(CONFIG.MANA_MAX * godSystem.manaMult());
    this.wave       = 0;
    this.xpEarned   = 0;
    this.phase      = 'prep';   // 'prep' | 'wave' | 'between' | 'ended'
    this.countdown  = CONFIG.FIRST_WAVE_COUNTDOWN;
    this.handGem    = null;     // { type, grade } or null
    this.selectedCell = null;   // { row, col } of selected placed gem
    this.gemGrid    = [];       // [row][col] = GemData or null

    // ── Generate map ────────────────────────────────────────────────────────
    const map = MapGenerator.generate();
    this.mapData = map;

    // ── Pre-populate gemGrid ────────────────────────────────────────────────
    for (let r = 0; r < CONFIG.ROWS; r++) {
      this.gemGrid[r] = [];
      for (let c = 0; c < CONFIG.COLS; c++) {
        this.gemGrid[r][c] = null;
      }
    }

    // ── Draw background ─────────────────────────────────────────────────────
    this.add.rectangle(0, 0, CONFIG.CANVAS_WIDTH, CONFIG.CANVAS_HEIGHT, C.bg).setOrigin(0);

    // ── Draw tiles ──────────────────────────────────────────────────────────
    this.tileSprites = [];
    for (let r = 0; r < CONFIG.ROWS; r++) {
      this.tileSprites[r] = [];
      for (let c = 0; c < CONFIG.COLS; c++) {
        const tx  = c * CONFIG.CELL;
        const ty  = CONFIG.MAP_OFFSET_Y + r * CONFIG.CELL;
        const key = map.grid[r][c] === 'path' ? 'tile_path' : 'tile_socket';
        const spr = this.add.image(tx, ty, key).setOrigin(0);
        this.tileSprites[r][c] = spr;
      }
    }

    // ── Path arrows (visual direction markers) ──────────────────────────────
    this._drawPathArrows(map.path);

    // ── Entrance / exit markers ─────────────────────────────────────────────
    const ent = map.entrance;
    const ex  = map.exit;
    this.add.text(ent.col * CONFIG.CELL + 4, CONFIG.MAP_OFFSET_Y + ent.row * CONFIG.CELL + 4, '▶', {
      fontSize: '14px', color: '#60ff60', alpha: 0.7,
    });
    this.add.text(ex.col * CONFIG.CELL + 4, CONFIG.MAP_OFFSET_Y + ex.row * CONFIG.CELL + 4, '⬛', {
      fontSize: '14px', color: '#ff4040', alpha: 0.7,
    });

    // ── Enemy path (Phaser Curves.Path) ─────────────────────────────────────
    const startPx = cellX(map.path[0].col);
    const startPy = cellY(map.path[0].row);
    this.enemyPath = new Phaser.Curves.Path(startPx, startPy);
    for (let i = 1; i < map.path.length; i++) {
      this.enemyPath.lineTo(cellX(map.path[i].col), cellY(map.path[i].row));
    }
    this._pathLength = this.enemyPath.getLength();

    // ── Groups ──────────────────────────────────────────────────────────────
    this.enemyGroup      = this.add.group();
    this.projectileGroup = this.add.group();
    this.effectGroup     = this.add.group();

    // ── Gem sprites on grid ──────────────────────────────────────────────────
    this.gemSprites = [];
    for (let r = 0; r < CONFIG.ROWS; r++) {
      this.gemSprites[r] = [];
      for (let c = 0; c < CONFIG.COLS; c++) {
        this.gemSprites[r][c] = null;
      }
    }

    // ── Sidebar ──────────────────────────────────────────────────────────────
    this._buildSidebar();

    // ── HUD ──────────────────────────────────────────────────────────────────
    this._buildHUD();

    // ── Input ────────────────────────────────────────────────────────────────
    this._setupInput();

    // ── Hover graphics ───────────────────────────────────────────────────────
    this.hoverGfx  = this.add.graphics();
    this.rangeGfx  = this.add.graphics();
    this.cursorGem = this.add.image(-100, -100, 'gem_fire_g1').setAlpha(0.7).setDepth(20);

    // ── Timers ────────────────────────────────────────────────────────────────
    this.lastTime = 0;

    // ── Tooltip ──────────────────────────────────────────────────────────────
    this.tooltip = this.add.text(0, 0, '', {
      fontFamily: "'Exo 2', sans-serif",
      fontSize: '13px',
      color: '#c0c0e8',
      backgroundColor: '#0a0a1e',
      padding: { x: 8, y: 6 },
    }).setDepth(30).setVisible(false);
  }

  // ─── Update loop ─────────────────────────────────────────────────────────

  update(time, delta) {
    if (this.phase === 'ended') return;

    const dt = delta / 1000;

    // Countdown timer (shown in HUD)
    if (this.phase === 'prep' || this.phase === 'between') {
      this.countdown -= dt;
      if (this.countdown <= 0) this._startNextWave();
    }

    // Mana regen
    const regen = CONFIG.MANA_REGEN * godSystem.manaMult();
    this.mana = Math.min(this.manaMax, this.mana + regen * dt);

    // Gem attacks
    this._updateGems(time, dt);

    // Enemy movement & health
    this._updateEnemies(dt);

    // Projectiles
    this._updateProjectiles(dt);

    // Status effects tick
    this._tickStatusEffects(dt);

    // HUD refresh (every frame is fine — it's just text)
    this._refreshHUD();
  }

  // ─── Wave management ─────────────────────────────────────────────────────

  _startNextWave() {
    this.wave++;

    if (this.wave > CONFIG.TOTAL_WAVES) {
      this._endRun(true);
      return;
    }

    this.phase    = 'wave';
    this.waveEnemyQueue = buildWave(this.wave, CONFIG.TOTAL_WAVES);
    this.waveBaseHP     = waveBaseHP(this.wave);
    this.spawnTimer     = 0;
    this.spawnInterval  = Math.max(0.5, 1.8 - this.wave * 0.06);
    this.enemiesRemaining = this.waveEnemyQueue.length;

    this._showWaveBanner(`WAVE  ${this.wave} / ${CONFIG.TOTAL_WAVES}`);
    this._refreshSidebarWave();
  }

  _onWaveEnded() {
    if (this.wave >= CONFIG.TOTAL_WAVES) {
      this._endRun(true);
      return;
    }

    this.phase     = 'between';
    this.countdown = CONFIG.BETWEEN_WAVE_DELAY;

    // Offer a free gem
    this._offerFreeGem();
  }

  _endRun(won) {
    this.phase = 'ended';
    godSystem.addXP(this.xpEarned);
    godSystem.recordRunResult(won ? this.wave : this.wave - 1);
    this.time.delayedCall(1800, () => {
      this.scene.start('GameOver', {
        won,
        wave:   won ? CONFIG.TOTAL_WAVES : this.wave - 1,
        xp:     this.xpEarned,
        gold:   this.gold,
      });
    });
    this._showWaveBanner(won ? '✦  VICTORY  ✦' : '✕  DEFEATED  ✕', won ? '#c0ff80' : '#ff4040');
  }

  // ─── Enemy spawning ───────────────────────────────────────────────────────

  _updateEnemies(dt) {
    if (this.phase === 'wave' && this.waveEnemyQueue && this.waveEnemyQueue.length > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this._spawnEnemy(this.waveEnemyQueue.shift());
        this.spawnTimer = this.spawnInterval;
      }
    }

    const ens = this.enemyGroup.getChildren();
    for (const en of ens) {
      if (!en.active) continue;

      // Update path follower (handled by Phaser tweens — just track t)
      en.gemData.t += dt * en.gemData.speed / this._pathLength;
      if (en.gemData.t >= 1) {
        this._enemyReachedExit(en);
        continue;
      }

      const pt = this.enemyPath.getPoint(en.gemData.t);
      en.setPosition(pt.x, pt.y);

      // HP bar
      const hpRatio = Math.max(0, en.gemData.hp / en.gemData.maxHp);
      en.hpBarBg.setPosition(pt.x - 18, pt.y - en.gemData.size - 10);
      en.hpBar.setPosition(pt.x - 18, pt.y - en.gemData.size - 10);
      en.hpBar.setScale(hpRatio, 1);
    }

    // Check wave complete
    if (
      this.phase === 'wave' &&
      this.waveEnemyQueue &&
      this.waveEnemyQueue.length === 0 &&
      this.enemyGroup.countActive() === 0
    ) {
      this._onWaveEnded();
    }
  }

  _spawnEnemy(type) {
    const def   = CONFIG.ENEMY_TYPES[type];
    const speed = CONFIG.ENEMY_BASE_SPEED * def.speedMult * CONFIG.CELL;
    const hp    = Math.round(this.waveBaseHP * def.hpMult);

    const pt    = this.enemyPath.getPoint(0);
    const spr   = this.add.image(pt.x, pt.y, `enemy_${type}`).setDepth(5);

    spr.gemData = {
      type, hp, maxHp: hp,
      speed,
      armor: def.armor,
      reward: def.reward,
      size: def.size,
      t: 0,
      statusEffects: {},
      flying: !!def.flying,
      boss: !!def.boss,
    };

    // HP bars
    spr.hpBarBg = this.add.rectangle(-100, -100, 36, 5, 0x222230).setDepth(6).setOrigin(0, 0.5);
    spr.hpBar   = this.add.rectangle(-100, -100, 36, 5, 0x40e050).setDepth(7).setOrigin(0, 0.5);

    this.enemyGroup.add(spr);
  }

  _enemyReachedExit(enemy) {
    this.lives--;
    this._spawnEffect(enemy.x, enemy.y, 0xff4040, 6);
    this._destroyEnemy(enemy);

    if (this.lives <= 0) {
      // Kill remaining enemies immediately
      this.enemyGroup.getChildren().forEach(e => this._destroyEnemy(e));
      this._endRun(false);
    }
  }

  _destroyEnemy(enemy) {
    if (enemy.hpBarBg) enemy.hpBarBg.destroy();
    if (enemy.hpBar)   enemy.hpBar.destroy();
    enemy.destroy();
  }

  // ─── Gem system ───────────────────────────────────────────────────────────

  _updateGems(time, dt) {
    for (let r = 0; r < CONFIG.ROWS; r++) {
      for (let c = 0; c < CONFIG.COLS; c++) {
        const gd = this.gemGrid[r][c];
        if (!gd) continue;

        gd.cooldown = (gd.cooldown || 0) - dt;
        if (gd.cooldown > 0) continue;

        const def      = CONFIG.GEM_TYPES[gd.type];
        const atkSpeed = def.atkSpeed * godSystem.speedMult();
        const range    = def.range * CONFIG.CELL * (1 + (gd.grade - 1) * 0.12);

        const target = this._findTarget(cellX(c), cellY(r), range);
        if (!target) continue;

        // Attack!
        gd.cooldown = 1 / atkSpeed;
        this._fireProjectile(cellX(c), cellY(r), target, gd);
      }
    }
  }

  _findTarget(gx, gy, range) {
    let best = null, bestT = -1;
    for (const en of this.enemyGroup.getChildren()) {
      if (!en.active) continue;
      const dx = en.x - gx, dy = en.y - gy;
      if (dx * dx + dy * dy > range * range) continue;
      if (en.gemData.t > bestT) { bestT = en.gemData.t; best = en; }
    }
    return best;
  }

  _fireProjectile(fx, fy, target, gemData) {
    const def  = CONFIG.GEM_TYPES[gemData.type];
    const proj = this.add.image(fx, fy, `proj_${gemData.type}`).setDepth(8);
    proj.projData = { target, gemData };
    this.projectileGroup.add(proj);

    // Chain effect: immediately queue secondary targets
    if (def.special === 'chain' && gemData.grade >= 2) {
      proj.projData.chainLeft = Math.min(2 + gemData.grade, 4);
      proj.projData.chainFrom = { x: target.x, y: target.y };
    }
  }

  _updateProjectiles(dt) {
    for (const proj of this.projectileGroup.getChildren()) {
      if (!proj.active) continue;
      const { target } = proj.projData;

      if (!target || !target.active) {
        proj.destroy();
        continue;
      }

      // Move toward target
      const dx = target.x - proj.x;
      const dy = target.y - proj.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const speed = 420;

      if (dist < 8) {
        this._hitEnemy(target, proj.projData.gemData);

        // Chain logic
        if (proj.projData.chainLeft > 0) {
          const next = this._findChainTarget(target.x, target.y, target, 120);
          if (next) {
            const chainProj = this.add.image(target.x, target.y, `proj_${proj.projData.gemData.type}`).setDepth(8);
            chainProj.projData = {
              target: next,
              gemData: proj.projData.gemData,
              chainLeft: proj.projData.chainLeft - 1,
            };
            this.projectileGroup.add(chainProj);
          }
        }

        proj.destroy();
        continue;
      }

      proj.x += (dx / dist) * speed * dt;
      proj.y += (dy / dist) * speed * dt;
    }
  }

  _findChainTarget(ox, oy, exclude, range) {
    let best = null, bestDist = range;
    for (const en of this.enemyGroup.getChildren()) {
      if (!en.active || en === exclude) continue;
      const dx = en.x - ox, dy = en.y - oy;
      const d  = Math.sqrt(dx * dx + dy * dy);
      if (d < bestDist) { bestDist = d; best = en; }
    }
    return best;
  }

  _hitEnemy(enemy, gemData) {
    if (!enemy || !enemy.active) return;

    const def   = CONFIG.GEM_TYPES[gemData.type];
    const grade = gemData.grade;

    // Base damage: grade² × type multiplier × God.power bonus
    const rawDmg  = (grade * grade * 8) * def.dmgMult * godSystem.damageMult();
    const isPure  = def.special === 'pure';
    const armor   = isPure ? 0 : Math.max(0, (enemy.gemData.armor || 0) * (1 - (enemy.gemData.armorBreak || 0)));
    const damage  = Math.max(1, Math.round(rawDmg - armor));

    enemy.gemData.hp -= damage;

    // Floating damage text
    this._floatText(enemy.x, enemy.y - 8, `-${damage}`, '#ffdd60');

    // Visual hit flash
    this.tweens.add({ targets: enemy, alpha: 0.3, duration: 60, yoyo: true });

    // Apply special effect
    switch (def.special) {
      case 'burn':
        enemy.gemData.statusEffects.burn = { dmgPerSec: rawDmg * 0.3, remaining: 3 };
        break;
      case 'slow':
        enemy.gemData.statusEffects.slow = { factor: 0.4, remaining: 2 };
        break;
      case 'poison': {
        const stacks = ((enemy.gemData.statusEffects.poison || {}).stacks || 0) + 1;
        enemy.gemData.statusEffects.poison = { stacks, dmgPerStack: rawDmg * 0.15, remaining: 4 };
        break;
      }
      case 'armor_break':
        enemy.gemData.armorBreak = 0.5;
        this.time.delayedCall(4000, () => { if (enemy.active) enemy.gemData.armorBreak = 0; });
        break;
    }

    this._spawnEffect(enemy.x, enemy.y, def.color, 3);

    if (enemy.gemData.hp <= 0) {
      this._killEnemy(enemy);
    }
  }

  _tickStatusEffects(dt) {
    for (const en of this.enemyGroup.getChildren()) {
      if (!en.active) continue;
      const fx = en.gemData.statusEffects;

      if (fx.burn) {
        en.gemData.hp -= fx.burn.dmgPerSec * dt;
        fx.burn.remaining -= dt;
        if (fx.burn.remaining <= 0) delete fx.burn;
        if (en.gemData.hp <= 0) { this._killEnemy(en); continue; }
      }

      if (fx.poison) {
        en.gemData.hp -= fx.poison.stacks * fx.poison.dmgPerStack * dt;
        fx.poison.remaining -= dt;
        if (fx.poison.remaining <= 0) delete fx.poison;
        if (en.gemData.hp <= 0) { this._killEnemy(en); continue; }
      }

      // Slow: applied in speed calculation
      if (fx.slow) {
        fx.slow.remaining -= dt;
        if (fx.slow.remaining <= 0) delete fx.slow;
      }

      // Adjust visual speed
      en.gemData.speed = CONFIG.ENEMY_BASE_SPEED *
        CONFIG.ENEMY_TYPES[en.gemData.type].speedMult *
        CONFIG.CELL *
        (fx.slow ? fx.slow.factor : 1);
    }
  }

  _killEnemy(enemy) {
    if (!enemy.active) return;

    const rewardMult = godSystem.fortuneMult();
    const gold  = Math.round(enemy.gemData.reward * rewardMult);
    const mana  = Math.round(enemy.gemData.reward * 0.6 * rewardMult);
    const xpGain = Math.round(enemy.gemData.reward * (enemy.gemData.boss ? 5 : 1));

    this.gold += gold;
    this.mana = Math.min(this.manaMax, this.mana + mana);
    this.xpEarned += xpGain;

    this._floatText(enemy.x, enemy.y - 16, `+${gold}g`, '#f0c040');
    this._spawnEffect(enemy.x, enemy.y, 0xf0c040, 8);
    this._destroyEnemy(enemy);
  }

  // ─── Gem placement ────────────────────────────────────────────────────────

  _placeGem(row, col) {
    if (!this.handGem) return;
    if (this.mapData.grid[row][col] !== 'build') return;
    if (this.gemGrid[row][col]) {
      // Try combine
      const existing = this.gemGrid[row][col];
      if (existing.type === this.handGem.type && existing.grade === this.handGem.grade && existing.grade < 9) {
        this._removeGemSprite(row, col);
        this.gemGrid[row][col] = { type: this.handGem.type, grade: existing.grade + 1, cooldown: 0 };
        this._addGemSprite(row, col);
        this._spawnEffect(cellX(col), cellY(row), CONFIG.GEM_TYPES[this.handGem.type].color, 12);
        this._floatText(cellX(col), cellY(row) - 16, `GRADE ${existing.grade + 1}!`, '#c0ffaa');
      } else {
        this._floatText(cellX(col), cellY(row), 'OCCUPIED', '#ff8080');
      }
      this.handGem = null;
      this.cursorGem.setVisible(false);
      this._refreshSidebar();
      return;
    }

    this.gemGrid[row][col] = { type: this.handGem.type, grade: this.handGem.grade, cooldown: 0 };
    this._addGemSprite(row, col);
    this._spawnEffect(cellX(col), cellY(row), CONFIG.GEM_TYPES[this.handGem.type].color, 6);
    this.handGem = null;
    this.cursorGem.setVisible(false);
    this._refreshSidebar();
  }

  _addGemSprite(row, col) {
    const gd  = this.gemGrid[row][col];
    const key = `gem_${gd.type}_g${gd.grade}`;
    const spr = this.add.image(cellX(col), cellY(row), key)
      .setDepth(4)
      .setInteractive({ useHandCursor: true });
    spr.on('pointerdown', (ptr) => {
      if (ptr.rightButtonDown()) {
        this._removeGem(row, col);
      } else {
        this._selectGem(row, col);
      }
    });
    this.gemSprites[row][col] = spr;
  }

  _removeGemSprite(row, col) {
    if (this.gemSprites[row][col]) {
      this.gemSprites[row][col].destroy();
      this.gemSprites[row][col] = null;
    }
  }

  _removeGem(row, col) {
    if (!this.gemGrid[row][col]) return;
    // Refund half mana cost
    const grade   = this.gemGrid[row][col].grade;
    const refund  = Math.round(CONFIG.GEM_MANA_COST[grade] * 0.5);
    this.mana     = Math.min(this.manaMax, this.mana + refund);
    this.gemGrid[row][col] = null;
    this._removeGemSprite(row, col);
    if (this.selectedCell && this.selectedCell.row === row && this.selectedCell.col === col) {
      this.selectedCell = null;
      this.rangeGfx.clear();
    }
    this._refreshSidebar();
  }

  _selectGem(row, col) {
    this.selectedCell = { row, col };
    const gd  = this.gemGrid[row][col];
    const def = CONFIG.GEM_TYPES[gd.type];
    const range = def.range * CONFIG.CELL * (1 + (gd.grade - 1) * 0.12);

    this.rangeGfx.clear();
    this.rangeGfx.lineStyle(1.5, def.color, 0.45);
    this.rangeGfx.strokeCircle(cellX(col), cellY(row), range);
    this._showTooltip(cellX(col) + 30, cellY(row),
      `${def.name} Gem  Grade ${gd.grade}\n${def.specialDesc}\nRange: ${range.toFixed(0)}px\nRight-click to remove`);
  }

  // ─── Offer free gem between waves ────────────────────────────────────────

  _offerFreeGem() {
    const keys    = CONFIG.GEM_TYPE_KEYS;
    const offered = [0, 1, 2].map(() => keys[Math.floor(Math.random() * keys.length)]);

    const allObjs = [];  // track every object so closeFn can destroy all

    const bg = this.add.graphics().setDepth(25);
    bg.fillStyle(0x0a0a20, 0.95);
    bg.fillRoundedRect(970, 350, 290, 160, 10);
    bg.lineStyle(1, 0x5050a0, 0.8);
    bg.strokeRoundedRect(970, 350, 290, 160, 10);
    allObjs.push(bg);

    const titleTxt = this.add.text(1115, 364, '✦  FREE GEM OFFER  ✦', {
      fontFamily: "'Exo 2', sans-serif", fontSize: '13px', color: '#a080ff',
    }).setOrigin(0.5).setDepth(26);
    allObjs.push(titleTxt);

    const closeFn = () => allObjs.forEach(o => { if (o && o.active !== false) o.destroy(); });

    offered.forEach((type, i) => {
      const def   = CONFIG.GEM_TYPES[type];
      const grade = this._luckGrade();
      const bx    = 990 + i * 96;
      const by    = 400;

      const btn = this.add.image(bx, by, `gem_icon_${type}`)
        .setScale(1.5).setDepth(26).setInteractive({ useHandCursor: true });
      allObjs.push(btn);

      btn.on('pointerover', () => { btn.setScale(1.7); this._showTooltip(bx + 20, by, `${def.name} Gem Grade ${grade}\n${def.specialDesc}`); });
      btn.on('pointerout',  () => { btn.setScale(1.5); this._hideTooltip(); });
      btn.on('pointerdown', () => {
        this.handGem = { type, grade };
        this.cursorGem.setTexture(`gem_${type}_g${grade}`).setVisible(true);
        closeFn();
      });

      const lbl = this.add.text(bx, by + 32, `${def.name} G${grade}`, {
        fontFamily: "'Exo 2', sans-serif", fontSize: '11px', color: def.colorHex,
      }).setOrigin(0.5).setDepth(26);
      allObjs.push(lbl);
    });

    const skip = this.add.text(1115, 490, '[Skip offer]', {
      fontFamily: "'Exo 2', sans-serif", fontSize: '12px', color: '#505080',
    }).setOrigin(0.5).setDepth(26).setInteractive({ useHandCursor: true });
    allObjs.push(skip);

    skip.on('pointerdown', closeFn);
  }

  _luckGrade() {
    const luck = godSystem.luckBonus();
    if (Math.random() < luck) return 2;
    return 1;
  }

  // ─── HUD + Sidebar ────────────────────────────────────────────────────────

  _buildHUD() {
    this.add.image(0, 0, 'hud_bar').setOrigin(0);

    const style = {
      fontFamily: "'Exo 2', sans-serif",
      fontSize:   '16px',
      color:      '#c0c0e0',
    };

    this.hudWave  = this.add.text( 14, 14, '', style);
    this.hudLives = this.add.text(200, 14, '', style);
    this.hudGold  = this.add.text(360, 14, '', style);
    this.hudMana  = this.add.text(520, 14, '', style);
    this.hudTimer = this.add.text(720, 14, '', style);
    this.hudXP    = this.add.text(820, 14, '', { ...style, color: '#a060ff' });
  }

  _refreshHUD() {
    this.hudWave.setText(`⚔ ${this.wave}/${CONFIG.TOTAL_WAVES}`);
    this.hudLives.setText(`♥ ${this.lives}`);
    this.hudGold.setText(`💰 ${this.gold}`);
    this.hudMana.setText(`✦ ${Math.floor(this.mana)}/${this.manaMax}`);
    this.hudXP.setText(`⊕ ${this.xpEarned}`);

    if (this.phase === 'prep' || this.phase === 'between') {
      this.hudTimer.setText(`Next wave: ${Math.ceil(this.countdown)}s`);
    } else if (this.phase === 'wave') {
      this.hudTimer.setText(`Enemies: ${this.enemyGroup.countActive()}`);
    } else {
      this.hudTimer.setText('');
    }
  }

  _buildSidebar() {
    // Background
    this.add.image(CONFIG.SIDEBAR_X, 0, 'panel_bg').setOrigin(0);

    const sx = CONFIG.SIDEBAR_X;

    this.add.text(sx + 20, 10, 'GEM FORGE', {
      fontFamily: "'Cinzel Decorative', cursive",
      fontSize: '18px',
      color: '#c0a0ff',
    });

    // Divider
    const div = this.add.graphics();
    div.lineStyle(1, C.border, 0.6);
    div.lineBetween(sx + 10, 40, sx + 300, 40);

    // Gem create buttons
    this.add.text(sx + 20, 50, 'CREATE GEM', {
      fontFamily: "'Exo 2', sans-serif", fontSize: '13px', color: '#8080c0',
    });

    this.gemBtnRects = {};
    CONFIG.GEM_TYPE_KEYS.forEach((key, i) => {
      const def  = CONFIG.GEM_TYPES[key];
      const bx   = sx + 20 + (i % 2) * 148;
      const by   = 72 + Math.floor(i / 2) * 60;

      const btnBg = this.add.graphics();
      btnBg.fillStyle(0x1a1a35, 0.9);
      btnBg.fillRoundedRect(bx, by, 136, 50, 6);
      btnBg.lineStyle(1, 0x40406a, 0.8);
      btnBg.strokeRoundedRect(bx, by, 136, 50, 6);

      const icon = this.add.image(bx + 26, by + 25, `gem_icon_${key}`).setScale(0.75);
      const lbl  = this.add.text(bx + 48, by + 8, def.name, {
        fontFamily: "'Exo 2', sans-serif", fontSize: '13px', color: def.colorHex, fontStyle: 'bold',
      });

      const grade   = 1;
      const cost    = CONFIG.GEM_MANA_COST[grade];
      const costTxt = this.add.text(bx + 48, by + 26, `✦ ${cost} mana`, {
        fontFamily: "'Exo 2', sans-serif", fontSize: '11px', color: '#6088ff',
      });

      const zone = this.add.zone(bx, by, 136, 50).setOrigin(0).setInteractive({ useHandCursor: true });
      zone.on('pointerover', () => { btnBg.clear(); btnBg.fillStyle(0x2a2a50, 1); btnBg.fillRoundedRect(bx, by, 136, 50, 6); btnBg.lineStyle(1, 0x7070c0, 1); btnBg.strokeRoundedRect(bx, by, 136, 50, 6); this._showTooltip(bx + 80, by + 50, `${def.name} Gem\n${def.specialDesc}`); });
      zone.on('pointerout',  () => { btnBg.clear(); btnBg.fillStyle(0x1a1a35, 0.9); btnBg.fillRoundedRect(bx, by, 136, 50, 6); btnBg.lineStyle(1, 0x40406a, 0.8); btnBg.strokeRoundedRect(bx, by, 136, 50, 6); this._hideTooltip(); });
      zone.on('pointerdown', () => {
        const grade = this._luckGrade();
        const cost  = CONFIG.GEM_MANA_COST[grade];
        if (this.mana < cost) { this._floatText(bx + 68, by, 'Need mana!', '#ff6060'); return; }
        this.mana -= cost;
        this.handGem = { type: key, grade };
        this.cursorGem.setTexture(`gem_${key}_g${grade}`).setVisible(true);
        this._refreshSidebar();
      });

      this.gemBtnRects[key] = { costTxt };
    });

    // Info panel
    const infoY = 265;
    div.lineBetween(sx + 10, infoY, sx + 300, infoY);

    this.add.text(sx + 20, infoY + 10, 'GOD STATS', {
      fontFamily: "'Exo 2', sans-serif", fontSize: '13px', color: '#8080c0',
    });

    const statY = infoY + 34;
    const statLines = [
      `⚔ Power     ${godSystem.stats.power}  (+${((godSystem.damageMult() - 1) * 100).toFixed(0)}% dmg)`,
      `✦ Wisdom    ${godSystem.stats.wisdom}  (+${((godSystem.manaMult() - 1) * 100).toFixed(0)}% mana)`,
      `★ Fortune   ${godSystem.stats.fortune}  (+${((godSystem.fortuneMult() - 1) * 100).toFixed(0)}% loot)`,
      `⚡ Swiftness ${godSystem.stats.swiftness}  (+${((godSystem.speedMult() - 1) * 100).toFixed(0)}% spd)`,
      `🛡 Endurance ${godSystem.stats.endurance}  (+${godSystem.bonusLives()} lives)`,
      `✨ Luck      ${godSystem.stats.luck}  (+${(godSystem.luckBonus() * 100).toFixed(0)}% grade)`,
    ];
    statLines.forEach((line, i) => {
      this.add.text(sx + 20, statY + i * 20, line, {
        fontFamily: "'Exo 2', sans-serif", fontSize: '12px', color: '#7070a0',
      });
    });

    // Wave info placeholder
    this.sideWaveText = this.add.text(sx + 20, infoY + 168, '', {
      fontFamily: "'Exo 2', sans-serif", fontSize: '13px', color: '#c0c0e0', wordWrap: { width: 290 },
    });

    // Hint
    this.add.text(sx + 20, CONFIG.CANVAS_HEIGHT - 80,
      'Click tile → place gem\nRight-click gem → remove\nSame type/grade → combine!', {
        fontFamily: "'Exo 2', sans-serif", fontSize: '12px', color: '#404070', lineSpacing: 4,
      });

    // Hand gem indicator
    this.handGemLabel = this.add.text(sx + 20, CONFIG.CANVAS_HEIGHT - 30, '', {
      fontFamily: "'Exo 2', sans-serif", fontSize: '13px', color: '#ffe060',
    });
  }

  _refreshSidebar() {
    // Update cost display (nothing dynamic here in v1; gem creation is instant)
    if (this.handGem) {
      const def = CONFIG.GEM_TYPES[this.handGem.type];
      this.handGemLabel.setText(`Holding: ${def.name} G${this.handGem.grade}`);
    } else {
      this.handGemLabel.setText('');
    }
  }

  _refreshSidebarWave() {
    this.sideWaveText.setText(
      `Wave ${this.wave} / ${CONFIG.TOTAL_WAVES}\n` +
      (this.waveEnemyQueue ? `Spawning ${this.waveEnemyQueue.length + this.enemyGroup.countActive()} enemies` : '')
    );
  }

  // ─── Input ────────────────────────────────────────────────────────────────

  _setupInput() {
    // Map area click
    this.input.on('pointerdown', (ptr) => {
      if (ptr.x >= CONFIG.SIDEBAR_X) return;
      if (ptr.y < CONFIG.MAP_OFFSET_Y) return;

      const col = pixelToCol(ptr.x);
      const row = pixelToRow(ptr.y);
      if (row < 0 || row >= CONFIG.ROWS || col < 0 || col >= CONFIG.COLS) return;

      if (ptr.rightButtonDown()) {
        this._removeGem(row, col);
        return;
      }

      if (this.handGem) {
        this._placeGem(row, col);
      } else if (this.gemGrid[row][col]) {
        this._selectGem(row, col);
      }
    });

    // Hover
    this.input.on('pointermove', (ptr) => {
      this.cursorGem.setPosition(ptr.x, ptr.y);

      if (ptr.x >= CONFIG.SIDEBAR_X || ptr.y < CONFIG.MAP_OFFSET_Y) {
        this.hoverGfx.clear();
        return;
      }

      const col = pixelToCol(ptr.x);
      const row = pixelToRow(ptr.y);
      if (row < 0 || row >= CONFIG.ROWS || col < 0 || col >= CONFIG.COLS) { this.hoverGfx.clear(); return; }

      const tx = col * CONFIG.CELL, ty = CONFIG.MAP_OFFSET_Y + row * CONFIG.CELL;
      this.hoverGfx.clear();
      this.hoverGfx.lineStyle(1.5, 0x9090ff, 0.7);
      this.hoverGfx.strokeRect(tx, ty, CONFIG.CELL, CONFIG.CELL);
    });

    // Cancel hand gem with Escape
    this.input.keyboard.on('keydown-ESC', () => {
      this.handGem = null;
      this.cursorGem.setVisible(false);
      this.selectedCell = null;
      this.rangeGfx.clear();
      this._hideTooltip();
      this._refreshSidebar();
    });
  }

  // ─── Visual helpers ────────────────────────────────────────────────────────

  _drawPathArrows(path) {
    const gfx = this.add.graphics().setDepth(1);
    gfx.lineStyle(1, 0x3030608, 0.4);
    for (let i = 0; i < path.length - 1; i++) {
      const ax = cellX(path[i].col),     ay = cellY(path[i].row);
      const bx = cellX(path[i+1].col),   by = cellY(path[i+1].row);
      const mx = (ax + bx) / 2, my = (ay + by) / 2;
      const ang = Math.atan2(by - ay, bx - ax);
      const len = 6;
      gfx.lineBetween(
        mx - Math.cos(ang) * len, my - Math.sin(ang) * len,
        mx + Math.cos(ang) * len, my + Math.sin(ang) * len
      );
    }
  }

  _spawnEffect(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const p = this.add.image(x, y, 'particle_spark').setTint(color).setDepth(10).setScale(0.6 + Math.random() * 0.6);
      const ang = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 80;
      this.tweens.add({
        targets: p,
        x: x + Math.cos(ang) * spd,
        y: y + Math.sin(ang) * spd,
        alpha: 0,
        scale: 0.1,
        duration: 400 + Math.random() * 300,
        onComplete: () => p.destroy(),
      });
    }
  }

  _floatText(x, y, text, color) {
    const t = this.add.text(x, y, text, {
      fontFamily: "'Exo 2', sans-serif",
      fontSize: '14px',
      color: color || '#ffffff',
      stroke: '#000000',
      strokeThickness: 2,
    }).setDepth(15).setOrigin(0.5);

    this.tweens.add({
      targets: t,
      y: y - 32,
      alpha: 0,
      duration: 900,
      onComplete: () => t.destroy(),
    });
  }

  _showWaveBanner(text, color = '#e0d0ff') {
    const W = CONFIG.CANVAS_WIDTH;
    const banner = this.add.text(W / 2, CONFIG.CANVAS_HEIGHT / 2, text, {
      fontFamily: "'Cinzel Decorative', cursive",
      fontSize: '42px',
      color,
      stroke: '#000000',
      strokeThickness: 6,
      shadow: { offsetX: 0, offsetY: 0, color: '#6030c0', blur: 20, fill: true },
    }).setOrigin(0.5).setDepth(25);

    this.tweens.add({
      targets: banner,
      alpha: { from: 0, to: 1 },
      y: CONFIG.CANVAS_HEIGHT / 2,
      duration: 400,
    });
    this.time.delayedCall(1600, () => {
      this.tweens.add({ targets: banner, alpha: 0, y: CONFIG.CANVAS_HEIGHT / 2 - 30, duration: 500, onComplete: () => banner.destroy() });
    });
  }

  _showTooltip(x, y, text) {
    this.tooltip.setVisible(true).setText(text)
      .setPosition(Math.min(x, CONFIG.CANVAS_WIDTH - 180), Math.min(y, CONFIG.CANVAS_HEIGHT - 60));
  }

  _hideTooltip() { this.tooltip.setVisible(false); }
}
