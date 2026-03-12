/**
 * UpgradeScene — post-run God stat allocation.
 * Shown after a run ends (via GameOverScene) when the player has free stat points.
 */

/* global Phaser, CONFIG, godSystem */
class UpgradeScene extends Phaser.Scene {
  constructor() { super({ key: 'Upgrade' }); }

  init(data) {
    this.runData = data || {};
  }

  create() {
    const W = CONFIG.CANVAS_WIDTH;
    const H = CONFIG.CANVAS_HEIGHT;

    // Overlay
    this.add.rectangle(0, 0, W, H, 0x03030a).setOrigin(0);

    // Decorative gems
    CONFIG.GEM_TYPE_KEYS.forEach((key, i) => {
      const x = (i + 0.5) / CONFIG.GEM_TYPE_KEYS.length * W;
      this.add.image(x, H / 2, `gem_${key}_g3`)
        .setAlpha(0.06).setScale(3.5)
        .setAngle(i * 37);
    });

    // Title
    this.add.text(W / 2, 60, '⊕  GOD  ASCENSION  ⊕', {
      fontFamily: "'Cinzel Decorative', cursive",
      fontSize: '38px',
      color: '#c0a0ff',
      stroke: '#3020a0',
      strokeThickness: 4,
    }).setOrigin(0.5);

    // XP summary
    const xpGained = this.runData.xp || 0;
    this.add.text(W / 2, 112, `Run complete! XP gained: +${xpGained}`, {
      fontFamily: "'Exo 2', sans-serif",
      fontSize: '20px',
      color: '#a060ff',
    }).setOrigin(0.5);

    // God Level
    this.add.text(W / 2, 148, `God Level: ${godSystem.level}   Free Points: ${godSystem.freePoints}`, {
      fontFamily: "'Exo 2', sans-serif",
      fontSize: '18px',
      color: '#e0d0ff',
    }).setOrigin(0.5).setName('levelLabel');

    // XP progress bar
    const barX = W / 2 - 240, barY = 174;
    this._xpBar = this._drawBar(barX, barY, 480, 14, godSystem.xpProgress(), 0xa060ff, 0x1a0a30, 'XP');

    // Stat cards
    this._statCards = {};
    this._buildStatCards();

    // Continue button (enabled always)
    this._makeButton(W / 2, H - 64, '→  CONTINUE TO MENU', () => {
      this.scene.start('Menu');
    });
  }

  _buildStatCards() {
    const W = CONFIG.CANVAS_WIDTH;
    const defs = [
      { key: 'power',     label: 'POWER',     icon: '⚔', desc: '+2.5% gem damage per point', color: '#ff8040' },
      { key: 'wisdom',    label: 'WISDOM',    icon: '✦', desc: '+2.5% mana pool & regen',   color: '#4080ff' },
      { key: 'fortune',   label: 'FORTUNE',   icon: '★', desc: '+3% gold & mana from kills', color: '#f0c040' },
      { key: 'swiftness', label: 'SWIFTNESS', icon: '⚡', desc: '+2.5% gem attack speed',    color: '#ffe040' },
      { key: 'endurance', label: 'ENDURANCE', icon: '🛡', desc: '+1 starting life',          color: '#40e080' },
      { key: 'luck',      label: 'LUCK',      icon: '✨', desc: '+5% higher gem grade',      color: '#e080ff' },
    ];

    const cols   = 3, cardW = 360, cardH = 100;
    const startX = W / 2 - (cols - 1) * cardW / 2 - cardW / 2;
    const startY = 220;

    defs.forEach((d, i) => {
      const col = i % cols, row = Math.floor(i / cols);
      const cx  = startX + col * cardW;
      const cy  = startY + row * (cardH + 14);

      this._buildCard(cx, cy, cardW, cardH, d, i);
    });
  }

  _buildCard(x, y, w, h, def, idx) {
    const card = this.add.graphics();
    const drawCard = (hover) => {
      card.clear();
      card.fillStyle(hover ? 0x1c1c40 : 0x10102a, 0.95);
      card.fillRoundedRect(x, y, w, h, 8);
      card.lineStyle(1, hover ? 0x8080c0 : 0x30305a, 0.9);
      card.strokeRoundedRect(x, y, w, h, 8);
    };
    drawCard(false);

    const val = godSystem.stats[def.key];
    const cap = CONFIG.GOD_STAT_CAPS[def.key];

    this.add.text(x + 16, y + 12, `${def.icon} ${def.label}`, {
      fontFamily: "'Exo 2', sans-serif", fontSize: '16px', color: def.color, fontStyle: 'bold',
    });
    this.add.text(x + 16, y + 36, def.desc, {
      fontFamily: "'Exo 2', sans-serif", fontSize: '12px', color: '#7070a0',
    });

    // Mini bar
    const fill = val / cap;
    const barG  = this.add.graphics();
    barG.fillStyle(0x0a0a20, 1); barG.fillRoundedRect(x + 16, y + 58, w - 80, 10, 3);
    barG.fillStyle(Phaser.Display.Color.HexStringToColor(def.color.replace('#', '')).color, 1);
    barG.fillRoundedRect(x + 16, y + 58, Math.max(4, (w - 80) * fill), 10, 3);

    const valLbl = this.add.text(x + w - 64, y + 55, `${val} / ${cap}`, {
      fontFamily: "'Exo 2', sans-serif", fontSize: '12px', color: '#6060a0',
    });

    // +1 button
    const btnX = x + w - 50, btnY = y + 15;
    const btn   = this.add.text(btnX, btnY, '[ + ]', {
      fontFamily: "'Exo 2', sans-serif", fontSize: '18px',
      color: godSystem.freePoints > 0 && val < cap ? '#c0ffc0' : '#303050',
    }).setInteractive({ useHandCursor: godSystem.freePoints > 0 && val < cap });

    btn.on('pointerover', () => { drawCard(true); });
    btn.on('pointerout',  () => { drawCard(false); });
    btn.on('pointerdown', () => {
      if (godSystem.allocateStat(def.key)) {
        this.scene.restart(this.runData);
      } else {
        this._flash('No free points or stat capped!');
      }
    });

    this._statCards[def.key] = { card, btn, valLbl };
  }

  // ─── Utility ──────────────────────────────────────────────────────────────

  _drawBar(x, y, w, h, fill, fillColor, bgColor) {
    const g = this.add.graphics();
    g.fillStyle(bgColor, 1); g.fillRoundedRect(x, y, w, h, Math.floor(h / 2));
    g.fillStyle(fillColor, 1); g.fillRoundedRect(x, y, Math.max(4, w * fill), h, Math.floor(h / 2));
    g.lineStyle(1, 0x30304a, 0.8); g.strokeRoundedRect(x, y, w, h, Math.floor(h / 2));
    return g;
  }

  _makeButton(x, y, text, cb) {
    const W2 = 320, H2 = 50;
    const bg  = this.add.graphics();
    const draw = (hover) => {
      bg.clear();
      bg.fillStyle(hover ? 0x5030b0 : 0x301080, 0.9);
      bg.fillRoundedRect(x - W2 / 2, y - H2 / 2, W2, H2, 8);
      bg.lineStyle(2, hover ? 0xc0a0ff : 0x7050c0, 0.9);
      bg.strokeRoundedRect(x - W2 / 2, y - H2 / 2, W2, H2, 8);
    };
    draw(false);

    const lbl = this.add.text(x, y, text, {
      fontFamily: "'Cinzel Decorative', cursive", fontSize: '18px', color: '#e0d0ff',
    }).setOrigin(0.5);

    const zone = this.add.zone(x, y, W2, H2).setInteractive({ useHandCursor: true });
    zone.on('pointerover',  () => { draw(true);  lbl.setColor('#ffffff'); });
    zone.on('pointerout',   () => { draw(false); lbl.setColor('#e0d0ff'); });
    zone.on('pointerdown',  () => draw(false));
    zone.on('pointerup',    () => cb());
  }

  _flash(msg) {
    const W = CONFIG.CANVAS_WIDTH, H = CONFIG.CANVAS_HEIGHT;
    const t = this.add.text(W / 2, H / 2 - 40, msg, {
      fontFamily: "'Exo 2', sans-serif", fontSize: '18px', color: '#ff8080',
      backgroundColor: '#0a0a20', padding: { x: 12, y: 8 },
    }).setOrigin(0.5).setDepth(30);
    this.tweens.add({ targets: t, alpha: 0, duration: 1200, delay: 800, onComplete: () => t.destroy() });
  }
}
