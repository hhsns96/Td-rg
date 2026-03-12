/**
 * GameOverScene — shown after a run ends (win or loss).
 * Passes data to UpgradeScene so the player can allocate God stat points.
 */

/* global Phaser, CONFIG, godSystem */
class GameOverScene extends Phaser.Scene {
  constructor() { super({ key: 'GameOver' }); }

  init(data) {
    this.runData = data || { won: false, wave: 0, xp: 0, gold: 0 };
  }

  create() {
    const W   = CONFIG.CANVAS_WIDTH;
    const H   = CONFIG.CANVAS_HEIGHT;
    const won = this.runData.won;

    // Dark overlay with subtle gem glow
    this.add.rectangle(0, 0, W, H, 0x03030a).setOrigin(0);

    // Big gem in background
    const bgKey = won ? 'gem_arcane_g5' : 'gem_fire_g3';
    this.add.image(W / 2, H / 2, bgKey).setAlpha(0.1).setScale(8);

    // Result banner
    const bannerText = won ? '✦  VICTORY  ✦' : '✕  DEFEATED  ✕';
    const bannerColor = won ? '#c0ff80' : '#ff6060';

    const banner = this.add.text(W / 2, H / 2 - 170, bannerText, {
      fontFamily: "'Cinzel Decorative', cursive",
      fontSize: '58px',
      color: bannerColor,
      stroke: '#000000',
      strokeThickness: 8,
      shadow: { offsetX: 0, offsetY: 0, color: won ? '#60ff60' : '#ff2020', blur: 28, fill: true },
    }).setOrigin(0.5).setAlpha(0);

    this.tweens.add({ targets: banner, alpha: 1, duration: 700, ease: 'Power2' });

    // Subtitle
    this.add.text(W / 2, H / 2 - 100, won
      ? 'The Gem God prevails! All waves defeated.'
      : `Fell at wave ${this.runData.wave} / ${CONFIG.TOTAL_WAVES}`, {
      fontFamily: "'Exo 2', sans-serif",
      fontSize: '22px',
      color: won ? '#a0e0a0' : '#e06060',
    }).setOrigin(0.5);

    // Stats card
    const cardX = W / 2 - 200, cardY = H / 2 - 60;
    const statsG = this.add.graphics();
    statsG.fillStyle(0x0d0d22, 0.9);
    statsG.fillRoundedRect(cardX, cardY, 400, 160, 10);
    statsG.lineStyle(1, 0x30305a, 0.8);
    statsG.strokeRoundedRect(cardX, cardY, 400, 160, 10);

    const rows = [
      { label: 'Wave reached',  value: `${this.runData.wave} / ${CONFIG.TOTAL_WAVES}` },
      { label: 'XP earned',     value: `+${this.runData.xp}` },
      { label: 'Gold remaining',value: `${this.runData.gold}` },
      { label: 'God Level',     value: `${godSystem.level}` },
      { label: 'Free Pts',      value: `${godSystem.freePoints}` },
    ];

    rows.forEach((row, i) => {
      this.add.text(cardX + 24, cardY + 18 + i * 26, row.label, {
        fontFamily: "'Exo 2', sans-serif", fontSize: '14px', color: '#7070aa',
      });
      this.add.text(cardX + 376, cardY + 18 + i * 26, row.value, {
        fontFamily: "'Exo 2', sans-serif", fontSize: '14px', color: '#c0c0e8',
      }).setOrigin(1, 0);
    });

    // Buttons
    const hasPoints = godSystem.freePoints > 0;

    if (hasPoints) {
      this._makeButton(W / 2, H / 2 + 140, '⊕  ALLOCATE STAT POINTS', 0x5030c0, 0x8060ff, () => {
        this.scene.start('Upgrade', this.runData);
      });
      this._makeButton(W / 2, H / 2 + 205, '→  Back to Menu', 0x1a1a38, 0x4040a0, () => {
        this.scene.start('Menu');
      }, 22);
    } else {
      this._makeButton(W / 2, H / 2 + 140, '▶  PLAY AGAIN', 0x5030c0, 0x8060ff, () => {
        this.scene.start('Game');
      });
      this._makeButton(W / 2, H / 2 + 205, '→  Back to Menu', 0x1a1a38, 0x4040a0, () => {
        this.scene.start('Menu');
      }, 22);
    }

    // Note if level-up occurred
    if (godSystem.freePoints > 0) {
      this.add.text(W / 2, H / 2 + 116,
        `✨  God levelled up!  ${godSystem.freePoints} stat point${godSystem.freePoints > 1 ? 's' : ''} available`, {
          fontFamily: "'Exo 2', sans-serif", fontSize: '16px', color: '#ffe060',
        }).setOrigin(0.5);
    }
  }

  _makeButton(x, y, text, colorNormal, colorHover, cb, fontSize = 18) {
    const BW = 320, BH = 50;
    const bg  = this.add.graphics();
    const draw = (h) => {
      bg.clear();
      bg.fillStyle(h ? colorHover : colorNormal, h ? 1 : 0.85);
      bg.fillRoundedRect(x - BW / 2, y - BH / 2, BW, BH, 8);
      bg.lineStyle(2, h ? 0xf0d0ff : 0x9070e0, 0.9);
      bg.strokeRoundedRect(x - BW / 2, y - BH / 2, BW, BH, 8);
    };
    draw(false);

    const lbl = this.add.text(x, y, text, {
      fontFamily: "'Cinzel Decorative', cursive",
      fontSize: `${fontSize}px`,
      color: '#e0d0ff',
    }).setOrigin(0.5);

    const zone = this.add.zone(x, y, BW, BH).setInteractive({ useHandCursor: true });
    zone.on('pointerover',  () => { draw(true);  lbl.setColor('#ffffff'); });
    zone.on('pointerout',   () => { draw(false); lbl.setColor('#e0d0ff'); });
    zone.on('pointerdown',  () => draw(false));
    zone.on('pointerup',    () => cb());
  }
}
