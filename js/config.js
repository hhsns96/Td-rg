/**
 * GEM FORGE — TD Roguelite
 * Central configuration — all game constants in one place.
 */

/* global Object */
const CONFIG = {
  // ── Canvas / layout ──────────────────────────────────────────────────────
  CANVAS_WIDTH:  1280,
  CANVAS_HEIGHT: 720,

  // Map grid
  COLS: 20,
  ROWS: 14,
  CELL: 48,            // pixels per cell (must equal 48 so map = 960 × 672)

  MAP_OFFSET_X: 0,
  MAP_OFFSET_Y: 48,    // room for the top HUD bar
  HUD_HEIGHT:   48,

  SIDEBAR_X:     960,
  SIDEBAR_WIDTH: 320,

  // ── Core resources ───────────────────────────────────────────────────────
  START_LIVES:  20,
  START_GOLD:   60,
  START_MANA:   100,
  MANA_MAX:     250,   // base; scaled by God.wisdom
  MANA_REGEN:   0.5,   // mana/sec base

  // ── Waves ─────────────────────────────────────────────────────────────────
  TOTAL_WAVES:           12,
  FIRST_WAVE_COUNTDOWN:   5,  // seconds before wave 1
  BETWEEN_WAVE_DELAY:     8,  // seconds between waves

  // ── Enemy path speed ─────────────────────────────────────────────────────
  ENEMY_BASE_SPEED: 1.5,    // cells per second (base)

  // ── Gem costs (mana) — index 0 unused, index = grade ─────────────────────
  GEM_MANA_COST: [0, 25, 55, 110, 200, 340, 550, 850, 1300, 1900],

  // ── God / meta-progression ────────────────────────────────────────────────
  // XP needed to reach each God level (index = level, so [0]=lvl1 threshold)
  GOD_XP_TABLE: [0, 100, 260, 500, 860, 1400, 2200, 3400, 5200, 7800, 11500],
  STAT_POINTS_PER_LEVEL: 2,

  GOD_STAT_CAPS: {
    power:     40,  // +2.5% gem damage per point
    wisdom:    40,  // +2.5% mana pool & regen per point
    fortune:   30,  // +3% gold/mana from kills per point
    swiftness: 40,  // +2.5% gem atk speed per point
    endurance: 30,  // +1 life per point (capped at 30 bonus lives)
    luck:      20,  // +5% higher gem grade chance on creation per point
  },

  // ── Gem type definitions ──────────────────────────────────────────────────
  GEM_TYPES: {
    fire: {
      name: 'Fire', key: 'fire',
      color: 0xff5010, colorHex: '#ff5010', glowHex: '#ff8040',
      dmgMult: 1.1, range: 2.3, atkSpeed: 1.0,
      special: 'burn',   specialDesc: 'Burns for 3s',
      icon: '🔥',
    },
    lightning: {
      name: 'Lightning', key: 'lightning',
      color: 0xffe020, colorHex: '#ffe020', glowHex: '#ffff80',
      dmgMult: 0.75, range: 2.0, atkSpeed: 1.5,
      special: 'chain',  specialDesc: 'Chains to 3 enemies',
      icon: '⚡',
    },
    poison: {
      name: 'Poison', key: 'poison',
      color: 0x30e050, colorHex: '#30e050', glowHex: '#80ff80',
      dmgMult: 0.8, range: 2.5, atkSpeed: 0.9,
      special: 'poison', specialDesc: 'Stacking poison',
      icon: '☠',
    },
    ice: {
      name: 'Ice', key: 'ice',
      color: 0x40c8ff, colorHex: '#40c8ff', glowHex: '#80e8ff',
      dmgMult: 0.65, range: 2.7, atkSpeed: 0.85,
      special: 'slow',   specialDesc: 'Slows 40% for 2s',
      icon: '❄',
    },
    earth: {
      name: 'Earth', key: 'earth',
      color: 0xc08840, colorHex: '#c08840', glowHex: '#e0b060',
      dmgMult: 1.4, range: 1.9, atkSpeed: 0.7,
      special: 'armor_break', specialDesc: 'Breaks armor −50%',
      icon: '⛏',
    },
    arcane: {
      name: 'Arcane', key: 'arcane',
      color: 0xb040ff, colorHex: '#b040ff', glowHex: '#d880ff',
      dmgMult: 1.7, range: 2.1, atkSpeed: 0.6,
      special: 'pure',   specialDesc: 'Ignores armor',
      icon: '✦',
    },
  },

  // Ordered list (for UI cycling)
  GEM_TYPE_KEYS: ['fire', 'lightning', 'poison', 'ice', 'earth', 'arcane'],

  // ── Enemy type definitions ────────────────────────────────────────────────
  ENEMY_TYPES: {
    normal: {
      name: 'Goblin',    color: 0x70c840, size: 10,
      hpMult: 1.0, speedMult: 1.0, armor: 0,   reward: 6,
    },
    fast: {
      name: 'Scout',     color: 0xe8e040, size: 8,
      hpMult: 0.5, speedMult: 2.2, armor: 0,   reward: 5,
    },
    heavy: {
      name: 'Ogre',      color: 0xc06018, size: 15,
      hpMult: 3.5, speedMult: 0.55, armor: 10, reward: 15,
    },
    armored: {
      name: 'Knight',    color: 0x8090c0, size: 12,
      hpMult: 2.0, speedMult: 0.8, armor: 22,  reward: 11,
    },
    flying: {
      name: 'Harpy',     color: 0xe080c0, size: 9,
      hpMult: 0.7, speedMult: 1.7, armor: 0,   reward: 9,  flying: true,
    },
    boss: {
      name: 'Titan',     color: 0xff3030, size: 19,
      hpMult: 22,  speedMult: 0.45, armor: 18, reward: 120, boss: true,
    },
  },

  // ── Colour palette (shared by scenes) ────────────────────────────────────
  C: {
    bg:          0x05050f,
    mapBg:       0x0a0a1e,
    pathTile:    0x151530,
    buildTile:   0x0e0e28,
    buildHover:  0x1c1c40,
    sidebar:     0x08081c,
    hudBg:       0x06060f,
    border:      0x30306a,
    gold:        0xf0c040,
    mana:        0x4080ff,
    hp:          0x40e050,
    xp:          0xa060ff,
    white:       0xe8e8ff,
    dim:         0x8888aa,
    danger:      0xff4444,
    gemSocket:   0x1a1a38,
  },
};

Object.freeze(CONFIG);
Object.freeze(CONFIG.C);
Object.freeze(CONFIG.GOD_STAT_CAPS);
