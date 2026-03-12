/**
 * MenuScene — title screen, God stats display, "Start Run" button.
 */

/* global Phaser, CONFIG, godSystem */
class MenuScene extends Phaser.Scene {
  constructor() { super({ key: 'Menu' }); }

  create() {
    const W = CONFIG.CANVAS_WIDTH;
    const H = CONFIG.CANVAS_HEIGHT;
    const C = CONFIG.C;

    // Background
    this.add.rectangle(0, 0, W, H, C.bg).setOrigin(0, 0);

    // Animated background gems (decorative)
    this._addDecorGems();

    // ── Title ──────────────────────────────────────────────────────────────
    this.add.text(W / 2, 110, 'GEM FORGE', {
      fontFamily: "'Cinzel Decorative', cursive",
      fontSize: '68px',
      color: '#d8c0ff',
      stroke: '#4020a0',
      strokeThickness: 6,
      shadow: { offsetX: 0, offsetY: 0, color: '#9060ff', blur: 32, fill: true },
    }).setOrigin(0.5);

    this.add.text(W / 2, 180, 'Tower Defence  ✦  Roguelite', {
      fontFamily: "'Exo 2', sans-serif",
      fontSize: '22px',
      color: '#8870cc',
      letterSpacing: 4,
    }).setOrigin(0.5);

    // ── Divider ────────────────────────────────────────────────────────────
    const div = this.add.graphics();
    div.lineStyle(1, C.border, 0.7);
    div.lineBetween(W * 0.1, 210, W * 0.9, 210);

    // ── God stats panel ────────────────────────────────────────────────────
    this._drawGodPanel();

    // ── Start button ───────────────────────────────────────────────────────
    const btnY = H - 100;
    this._makeButton(W / 2, btnY, '▶  START NEW RUN', 0x6030c0, 0x8050e0, () => {
      this.scene.start('Game');
    });

    if (godSystem.runsPlayed > 0) {
      this.add.text(W / 2, btnY + 40, `Runs Played: ${godSystem.runsPlayed}   Best Wave: ${godSystem.bestWave}`, {
        fontFamily: "'Exo 2', sans-serif",
        fontSize: '15px',
        color: '#6060aa',
      }).setOrigin(0.5);
    }

    // ── Help line ──────────────────────────────────────────────────────────
    this.add.text(W / 2, H - 24, 'Click empty tiles to place gems  •  Right-click to remove  •  Drag gems of same type/grade together to combine', {
      fontFamily: "'Exo 2', sans-serif",
      fontSize: '13px',
      color: '#444466',
    }).setOrigin(0.5);
  }

  // ─── God stats panel ───────────────────────────────────────────────────────

  _drawGodPanel() {
    const W  = CONFIG.CANVAS_WIDTH;
    const cx = W / 2;
    const panelY = 230;
    const panelW = 860;
    const panelH = 290;

    // Panel BG
    const bg = this.add.graphics();
    bg.fillStyle(0x0d0d22, 0.9);
    bg.fillRoundedRect(cx - panelW / 2, panelY, panelW, panelH, 12);
    bg.lineStyle(1, CONFIG.C.border, 0.7);
    bg.strokeRoundedRect(cx - panelW / 2, panelY, panelW, panelH, 12);

    // God level header
    const god = godSystem;
    this.add.text(cx, panelY + 30, `⊕  GOD  LEVEL  ${god.level}`, {
      fontFamily: "'Cinzel Decorative', cursive",
      fontSize: '26px',
      color: '#c0a0ff',
    }).setOrigin(0.5);

    // XP bar
    const barX = cx - 200, barY = panelY + 64;
    this._drawBar(barX, barY, 400, 14, god.xpProgress(), 0xa060ff, 0x2a1a50, 'XP');
    this.add.text(cx, barY + 22, `${god.xp} / ${god.xpProgress() < 1 ? Math.ceil(god.xp + god.xpForNextLevel()) : '∞'} XP`, {
      fontFamily: "'Exo 2', sans-serif",
      fontSize: '13px',
      color: '#7050aa',
    }).setOrigin(0.5);

    if (god.freePoints > 0) {
      this.add.text(cx + 215, panelY + 64, `+${god.freePoints} pts`, {
        fontFamily: "'Exo 2', sans-serif",
        fontSize: '15px',
        color: '#ffe060',
      }).setOrigin(0, 0.5);
    }

    // Stats grid (3 columns × 2 rows)
    const stats   = [
      { key: 'power',     label: 'POWER',     icon: '⚔', desc: '+2.5% gem dmg' },
      { key: 'wisdom',    label: 'WISDOM',    icon: '✦', desc: '+2.5% mana' },
      { key: 'fortune',   label: 'FORTUNE',   icon: '★', desc: '+3% rewards' },
      { key: 'swiftness', label: 'SWIFTNESS', icon: '⚡', desc: '+2.5% atk spd' },
      { key: 'endurance', label: 'ENDURANCE', icon: '🛡', desc: '+1 start life' },
      { key: 'luck',      label: 'LUCK',      icon: '✨', desc: '+5% gem grade' },
    ];
    const cols    = 3;
    const cellW   = 260;
    const cellH   = 80;
    const startX  = cx - (cols - 1) * cellW / 2 - cellW / 2;
    const startY  = panelY + 110;

    stats.forEach((s, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const sx  = startX + col * cellW + cellW / 2;
      const sy  = startY + row * cellH;

      const val = god.stats[s.key];
      const cap = CONFIG.GOD_STAT_CAPS[s.key];

      this.add.text(sx - cellW / 2 + 12, sy + 12, `${s.icon} ${s.label}`, {
        fontFamily: "'Exo 2', sans-serif",
        fontSize: '14px',
        color: '#9090cc',
        fontStyle: 'bold',
      });

      // Mini progress bar
      this._drawBar(sx - cellW / 2 + 12, sy + 36, cellW - 30, 8, val / cap, 0x6040c0, 0x1a1a30, '');

      this.add.text(sx - cellW / 2 + 12, sy + 52, `${val} / ${cap}  (${s.desc})`, {
        fontFamily: "'Exo 2', sans-serif",
        fontSize: '12px',
        color: '#6060aa',
      });
    });
  }

  // ─── Utility ──────────────────────────────────────────────────────────────

  _drawBar(x, y, w, h, fill, fillColor, bgColor, label) {
    const g = this.add.graphics();
    g.fillStyle(bgColor || 0x0a0a20, 1);
    g.fillRoundedRect(x, y, w, h, Math.floor(h / 2));
    g.fillStyle(fillColor, 1);
    g.fillRoundedRect(x, y, Math.max(4, w * fill), h, Math.floor(h / 2));
    g.lineStyle(1, 0x30305a, 0.7);
    g.strokeRoundedRect(x, y, w, h, Math.floor(h / 2));
    if (label) {
      this.add.text(x - 4, y + h / 2, label, {
        fontFamily: "'Exo 2', sans-serif",
        fontSize: '11px',
        color: '#6060a0',
      }).setOrigin(1, 0.5);
    }
  }

  _makeButton(x, y, text, colorNormal, colorHover, callback) {
    const BW = 300, BH = 52;
    const bg = this.add.graphics();
    const draw = (col, alpha) => {
      bg.clear();
      bg.fillStyle(col, alpha);
      bg.fillRoundedRect(x - BW / 2, y - BH / 2, BW, BH, 8);
      bg.lineStyle(2, this._lighten(col), 0.9);
      bg.strokeRoundedRect(x - BW / 2, y - BH / 2, BW, BH, 8);
    };
    draw(colorNormal, 0.85);

    const label = this.add.text(x, y, text, {
      fontFamily: "'Cinzel Decorative', cursive",
      fontSize: '18px',
      color: '#e0d0ff',
    }).setOrigin(0.5);

    const zone = this.add.zone(x, y, BW, BH).setInteractive({ useHandCursor: true });
    zone.on('pointerover',  () => { draw(colorHover, 1);       label.setColor('#ffffff'); });
    zone.on('pointerout',   () => { draw(colorNormal, 0.85);   label.setColor('#e0d0ff'); });
    zone.on('pointerdown',  () => { draw(0x1a0050, 1); });
    zone.on('pointerup',    () => { callback(); });

    return { bg, label, zone };
  }

  _lighten(col) {
    const r = Math.min(255, ((col >> 16) & 0xff) + 60);
    const g = Math.min(255, ((col >> 8)  & 0xff) + 60);
    const b = Math.min(255, ( col        & 0xff) + 60);
    return (r << 16) | (g << 8) | b;
  }

  // ─── Decorative background gems (floating animation) ──────────────────────

  _addDecorGems() {
    const keys = CONFIG.GEM_TYPE_KEYS;
    for (let i = 0; i < 12; i++) {
      const key   = keys[i % keys.length];
      const grade = Math.floor(Math.random() * 4) + 1;
      const x     = Phaser.Math.Between(30, CONFIG.CANVAS_WIDTH - 30);
      const y     = Phaser.Math.Between(30, CONFIG.CANVAS_HEIGHT - 30);
      const gem   = this.add.image(x, y, `gem_${key}_g${grade}`)
        .setAlpha(0.12)
        .setScale(Phaser.Math.FloatBetween(0.6, 1.8))
        .setAngle(Phaser.Math.Between(0, 360));

      this.tweens.add({
        targets: gem,
        y: y + Phaser.Math.Between(-30, 30),
        alpha: { from: 0.08, to: 0.18 },
        angle: gem.angle + Phaser.Math.Between(-40, 40),
        duration: Phaser.Math.Between(4000, 9000),
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
  }
}
