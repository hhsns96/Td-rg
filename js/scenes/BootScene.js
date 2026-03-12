/**
 * BootScene — generates all game textures programmatically with Phaser Graphics.
 * No external image files are required. Runs once before any other scene.
 */

/* global Phaser, CONFIG */
class BootScene extends Phaser.Scene {
  constructor() { super({ key: 'Boot' }); }

  preload() {
    // Minimal loading bar drawn directly on the canvas
    const W = this.cameras.main.width;
    const H = this.cameras.main.height;

    const bar = this.add.graphics();
    this.load.on('progress', (v) => {
      bar.clear();
      bar.fillStyle(0x1a1a3a, 1);
      bar.fillRect(W * 0.1, H * 0.5 - 8, W * 0.8, 16);
      bar.fillStyle(0xa060ff, 1);
      bar.fillRect(W * 0.1, H * 0.5 - 8, W * 0.8 * v, 16);
    });
    this.load.on('complete', () => bar.destroy());
  }

  create() {
    this._makeTiles();
    this._makeGems();
    this._makeEnemies();
    this._makeProjectiles();
    this._makeUI();
    this._makeParticles();

    // Hide the HTML loading overlay
    const overlay = document.getElementById('loading');
    if (overlay) overlay.classList.add('hidden');

    this.scene.start('Menu');
  }

  // ─── Tile textures ────────────────────────────────────────────────────────

  _makeTiles() {
    const C    = CONFIG.CELL;
    const C2   = C;

    // Build tile (dark stone)
    this._tex('tile_build', C2, C2, g => {
      g.fillStyle(CONFIG.C.buildTile, 1);
      g.fillRect(0, 0, C2, C2);
      g.lineStyle(1, CONFIG.C.border, 0.45);
      g.strokeRect(0.5, 0.5, C2 - 1, C2 - 1);
    });

    // Path tile
    this._tex('tile_path', C2, C2, g => {
      g.fillStyle(CONFIG.C.pathTile, 1);
      g.fillRect(0, 0, C2, C2);
      // subtle inner lines for brick/cobble texture
      g.lineStyle(1, 0x1e1e40, 0.6);
      g.lineBetween(0, C2 / 2, C2, C2 / 2);
      g.lineBetween(C2 / 2, 0, C2 / 2, C2);
    });

    // Hover tile
    this._tex('tile_hover', C2, C2, g => {
      g.fillStyle(CONFIG.C.buildHover, 1);
      g.fillRect(0, 0, C2, C2);
      g.lineStyle(1, 0x6060c0, 0.8);
      g.strokeRect(0.5, 0.5, C2 - 1, C2 - 1);
    });

    // Gem socket (empty tower slot)
    this._tex('tile_socket', C2, C2, g => {
      g.fillStyle(CONFIG.C.buildTile, 1);
      g.fillRect(0, 0, C2, C2);
      g.lineStyle(2, 0x40405a, 0.9);
      g.strokeRect(0.5, 0.5, C2 - 1, C2 - 1);
      // Octagonal hole
      const cx = C2 / 2, cy = C2 / 2, r = C2 * 0.32;
      g.fillStyle(CONFIG.C.gemSocket, 1);
      g.fillCircle(cx, cy, r);
      g.lineStyle(1, 0x5050a0, 0.7);
      g.strokeCircle(cx, cy, r);
    });
  }

  // ─── Gem textures ─────────────────────────────────────────────────────────

  _makeGems() {
    const SIZE = 40;   // gem texture size in pixels
    for (const [key, def] of Object.entries(CONFIG.GEM_TYPES)) {
      // Grade 1–9 textures (increasing brightness/size)
      for (let grade = 1; grade <= 9; grade++) {
        const scale   = 0.45 + grade * 0.055;      // 0.505 … 0.945
        const radius  = Math.round(SIZE / 2 * scale);
        const bright  = Math.min(1, 0.7 + grade * 0.04);

        const texKey = `gem_${key}_g${grade}`;
        this._tex(texKey, SIZE, SIZE, g => {
          const cx = SIZE / 2, cy = SIZE / 2;

          // Outer glow ring
          g.fillStyle(def.color, 0.2);
          g.fillCircle(cx, cy, radius + 4);

          // Diamond shape (4 points)
          const pts = [
            { x: cx,           y: cy - radius     },  // top
            { x: cx + radius,  y: cy               },  // right
            { x: cx,           y: cy + radius * 0.9 }, // bottom (flat)
            { x: cx - radius,  y: cy               },  // left
          ];

          // Fill — blend from light top to dark bottom
          g.fillStyle(this._brightenColor(def.color, 0.55 * bright), 1);
          g.fillPoints([pts[0], pts[1], pts[3]], true);  // top half
          g.fillStyle(def.color, 1);
          g.fillPoints([pts[1], pts[2], pts[3]], true);  // bottom half

          // Facet highlight
          g.fillStyle(0xffffff, 0.35 * bright);
          const hx = cx - radius * 0.15, hy = cy - radius * 0.3;
          g.fillCircle(hx, hy, radius * 0.22);

          // Outline
          g.lineStyle(1.5, this._brightenColor(def.color, 0.3), 0.9);
          g.strokePoints(pts, true);

          // Grade indicator (dots for grade > 1)
          if (grade >= 2) {
            g.fillStyle(0xffffff, 0.7);
            const dotR = 1.5;
            const dotY = cy + radius * 0.6 + 2;
            const dotCount = Math.min(grade, 5);
            const spacing  = dotR * 3;
            const startX   = cx - (dotCount - 1) * spacing / 2;
            for (let i = 0; i < dotCount; i++) {
              g.fillCircle(startX + i * spacing, dotY, dotR);
            }
          }
        });
      }

      // Panel icon (32×32)
      this._tex(`gem_icon_${key}`, 32, 32, g => {
        const cx = 16, cy = 16, r = 11;
        g.fillStyle(def.color, 0.25);
        g.fillCircle(cx, cy, r + 4);
        const pts = [
          { x: cx,     y: cy - r   },
          { x: cx + r, y: cy       },
          { x: cx,     y: cy + r * 0.9 },
          { x: cx - r, y: cy       },
        ];
        g.fillStyle(this._brightenColor(def.color, 0.5), 1);
        g.fillPoints([pts[0], pts[1], pts[3]], true);
        g.fillStyle(def.color, 1);
        g.fillPoints([pts[1], pts[2], pts[3]], true);
        g.fillStyle(0xffffff, 0.35);
        g.fillCircle(cx - r * 0.15, cy - r * 0.3, r * 0.25);
        g.lineStyle(1, this._brightenColor(def.color, 0.3), 0.9);
        g.strokePoints(pts, true);
      });
    }
  }

  // ─── Enemy textures ───────────────────────────────────────────────────────

  _makeEnemies() {
    for (const [key, def] of Object.entries(CONFIG.ENEMY_TYPES)) {
      const S  = def.size * 2 + 8;    // texture size
      const cx = S / 2, cy = S / 2;
      const r  = def.size;

      this._tex(`enemy_${key}`, S, S, g => {
        // Shadow
        g.fillStyle(0x000000, 0.35);
        g.fillCircle(cx + 2, cy + 2, r);

        if (def.boss) {
          // Boss: spiky outline
          g.fillStyle(def.color, 1);
          const spikes = 8;
          const pts = [];
          for (let i = 0; i < spikes * 2; i++) {
            const ang = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
            const rad = i % 2 === 0 ? r : r * 0.65;
            pts.push({ x: cx + Math.cos(ang) * rad, y: cy + Math.sin(ang) * rad });
          }
          g.fillPoints(pts, true);
          g.lineStyle(2, this._brightenColor(def.color, 0.4), 1);
          g.strokePoints(pts, true);
        } else if (def.flying) {
          // Flying: diamond + wings
          g.fillStyle(def.color, 1);
          g.fillPoints([
            { x: cx,     y: cy - r   },
            { x: cx + r, y: cy       },
            { x: cx,     y: cy + r   },
            { x: cx - r, y: cy       },
          ], true);
          g.fillStyle(def.color, 0.4);
          g.fillTriangle(cx - r, cy, cx - r * 2.2, cy - r * 0.6, cx - r * 0.3, cy - r * 0.5);
          g.fillTriangle(cx + r, cy, cx + r * 2.2, cy - r * 0.6, cx + r * 0.3, cy - r * 0.5);
        } else {
          // Standard circle enemy
          g.fillStyle(def.color, 1);
          g.fillCircle(cx, cy, r);
          g.lineStyle(2, this._brightenColor(def.color, 0.4), 1);
          g.strokeCircle(cx, cy, r);

          // Distinguishing shape overlay
          if (key === 'heavy') {
            g.fillStyle(0x000000, 0.25);
            g.fillCircle(cx, cy, r * 0.5);
          } else if (key === 'armored') {
            // Shield mark
            g.lineStyle(2, 0xffffff, 0.35);
            g.beginPath();
            g.arc(cx, cy, r * 0.55, -0.8, Math.PI + 0.8);
            g.strokePath();
          } else if (key === 'fast') {
            // Speed marks
            g.lineStyle(1.5, 0xffffff, 0.45);
            g.lineBetween(cx - 3, cy - 2, cx + 4, cy - 2);
            g.lineBetween(cx - 5, cy + 1, cx + 2, cy + 1);
          }
        }

        // Eye
        g.fillStyle(0xffffff, 0.9);
        g.fillCircle(cx + r * 0.25, cy - r * 0.25, r * 0.2);
        g.fillStyle(0x000000, 1);
        g.fillCircle(cx + r * 0.3,  cy - r * 0.22, r * 0.1);
      });
    }
  }

  // ─── Projectile textures ──────────────────────────────────────────────────

  _makeProjectiles() {
    for (const [key, def] of Object.entries(CONFIG.GEM_TYPES)) {
      this._tex(`proj_${key}`, 12, 12, g => {
        g.fillStyle(def.color, 0.4);
        g.fillCircle(6, 6, 5);
        g.fillStyle(this._brightenColor(def.color, 0.5), 1);
        g.fillCircle(6, 6, 3);
        g.fillStyle(0xffffff, 0.8);
        g.fillCircle(4.5, 4.5, 1.2);
      });
    }

    // Generic white projectile
    this._tex('proj_basic', 10, 10, g => {
      g.fillStyle(0xffffff, 0.5);
      g.fillCircle(5, 5, 4);
      g.fillStyle(0xffffff, 1);
      g.fillCircle(5, 5, 2);
    });
  }

  // ─── UI textures ──────────────────────────────────────────────────────────

  _makeUI() {
    // Flat button background (240×44)
    this._tex('btn_bg', 240, 44, g => {
      g.fillStyle(0x1a1a38, 1);
      g.fillRoundedRect(0, 0, 240, 44, 6);
      g.lineStyle(1, 0x4040a0, 0.8);
      g.strokeRoundedRect(0.5, 0.5, 239, 43, 6);
    });

    // Highlighted button background
    this._tex('btn_hover', 240, 44, g => {
      g.fillStyle(0x2828508, 1);
      g.fillRoundedRect(0, 0, 240, 44, 6);
      g.lineStyle(1, 0x8080d0, 1);
      g.strokeRoundedRect(0.5, 0.5, 239, 43, 6);
    });

    // Pressed button
    this._tex('btn_pressed', 240, 44, g => {
      g.fillStyle(0x0d0d20, 1);
      g.fillRoundedRect(0, 0, 240, 44, 6);
      g.lineStyle(1, 0x6060c0, 1);
      g.strokeRoundedRect(0.5, 0.5, 239, 43, 6);
    });

    // Small button (120×36)
    this._tex('btn_sm', 120, 36, g => {
      g.fillStyle(0x1a1a38, 1);
      g.fillRoundedRect(0, 0, 120, 36, 5);
      g.lineStyle(1, 0x4040a0, 0.8);
      g.strokeRoundedRect(0.5, 0.5, 119, 35, 5);
    });

    // Panel background (310×680)
    this._tex('panel_bg', 310, 680, g => {
      g.fillStyle(CONFIG.C.sidebar, 1);
      g.fillRect(0, 0, 310, 680);
      g.lineStyle(1, CONFIG.C.border, 0.7);
      g.lineBetween(0, 0, 0, 680);
    });

    // HUD bar (960×48)
    this._tex('hud_bar', 960, 48, g => {
      g.fillStyle(CONFIG.C.hudBg, 1);
      g.fillRect(0, 0, 960, 48);
      g.lineStyle(1, CONFIG.C.border, 0.5);
      g.lineBetween(0, 47, 960, 47);
    });

    // Progress bar fill
    this._tex('bar_fill', 200, 12, g => {
      g.fillStyle(0x40e050, 1);
      g.fillRect(0, 0, 200, 12);
    });

    // XP bar
    this._tex('xp_bar_fill', 200, 8, g => {
      g.fillStyle(0xa060ff, 1);
      g.fillRect(0, 0, 200, 8);
    });

    // Empty bar track
    this._tex('bar_track', 200, 12, g => {
      g.fillStyle(0x0a0a1c, 1);
      g.fillRect(0, 0, 200, 12);
      g.lineStyle(1, 0x2a2a50, 1);
      g.strokeRect(0, 0, 200, 12);
    });

    // Fullscreen semi-transparent overlay
    this._tex('overlay', 1280, 720, g => {
      g.fillStyle(0x000000, 0.72);
      g.fillRect(0, 0, 1280, 720);
    });
  }

  // ─── Particle textures ────────────────────────────────────────────────────

  _makeParticles() {
    // White spark
    this._tex('particle_spark', 8, 8, g => {
      g.fillStyle(0xffffff, 0.9);
      g.fillCircle(4, 4, 3);
    });

    // Mana orb
    this._tex('particle_mana', 10, 10, g => {
      g.fillStyle(0x4080ff, 0.8);
      g.fillCircle(5, 5, 4);
      g.fillStyle(0xaaccff, 1);
      g.fillCircle(3.5, 3.5, 1.5);
    });

    // Gold coin
    this._tex('particle_gold', 10, 10, g => {
      g.fillStyle(0xf0c040, 1);
      g.fillCircle(5, 5, 4);
      g.fillStyle(0xfff080, 0.9);
      g.fillCircle(3.5, 3.5, 1.5);
    });
  }

  // ─── Utility ──────────────────────────────────────────────────────────────

  /** Create a named texture by drawing with a Graphics object. */
  _tex(key, w, h, drawFn) {
    if (this.textures.exists(key)) return;
    const g = this.make.graphics({ x: 0, y: 0, add: false });
    drawFn(g);
    g.generateTexture(key, w, h);
    g.destroy();
  }

  /** Return a lighter/darker shade of a 0xRRGGBB color. factor > 0 = brighter. */
  _brightenColor(hex, factor) {
    const r = Math.min(255, Math.round(((hex >> 16) & 0xff) * (1 + factor)));
    const g = Math.min(255, Math.round(((hex >> 8)  & 0xff) * (1 + factor)));
    const b = Math.min(255, Math.round(( hex        & 0xff) * (1 + factor)));
    return (r << 16) | (g << 8) | b;
  }
}
