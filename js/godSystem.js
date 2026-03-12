/**
 * God System — persistent meta-progression stored in localStorage.
 * The "God" is the player's permanent account: XP, levels, stat points.
 *
 * God stats and their effects:
 *  power      → +2.5% gem damage per point
 *  wisdom     → +2.5% mana pool & regen per point
 *  fortune    → +3%   gold & mana from kills per point
 *  swiftness  → +2.5% gem attack speed per point
 *  endurance  → +1    starting life per point
 *  luck       → +5%   chance bonus gem grade on creation per point
 */

/* global CONFIG */
class GodSystem {
  constructor() {
    this._data = null;
    this.load();
  }

  // ── Persistence ────────────────────────────────────────────────────────────

  load() {
    try {
      const raw = localStorage.getItem('gemforge_god');
      if (raw) {
        this._data = JSON.parse(raw);
        // Migrate: ensure all keys exist
        this._ensure();
        return;
      }
    } catch (_) { /* ignore */ }

    this._data = this._defaults();
    this._ensure();
  }

  save() {
    try {
      localStorage.setItem('gemforge_god', JSON.stringify(this._data));
    } catch (_) { /* ignore — e.g. private browsing */ }
  }

  reset() {
    this._data = this._defaults();
    this.save();
  }

  // ── Getters ────────────────────────────────────────────────────────────────

  get level()      { return this._data.level; }
  get xp()         { return this._data.xp; }
  get freePoints() { return this._data.freePoints; }
  get stats()      { return this._data.stats; }
  get bestWave()   { return this._data.bestWave; }
  get runsPlayed() { return this._data.runsPlayed; }

  /** XP required to reach the NEXT level. */
  xpForNextLevel() {
    const tbl = CONFIG.GOD_XP_TABLE;
    if (this._data.level >= tbl.length - 1) return Infinity;
    return tbl[this._data.level] - this._data.xp;
  }

  /** Total XP threshold for current level start. */
  xpCurrentLevelStart() {
    const tbl = CONFIG.GOD_XP_TABLE;
    return this._data.level > 0 ? tbl[this._data.level - 1] : 0;
  }

  /** 0–1 progress within current level. */
  xpProgress() {
    const tbl  = CONFIG.GOD_XP_TABLE;
    if (this._data.level >= tbl.length - 1) return 1;
    const start = this.xpCurrentLevelStart();
    const end   = tbl[this._data.level];
    return (this._data.xp - start) / (end - start);
  }

  // ── Stat bonuses (multipliers or flat values) ──────────────────────────────

  /** gem damage multiplier */
  damageMult()     { return 1 + this._data.stats.power * 0.025; }
  /** mana pool & regen multiplier */
  manaMult()       { return 1 + this._data.stats.wisdom * 0.025; }
  /** gold & mana kill reward multiplier */
  fortuneMult()    { return 1 + this._data.stats.fortune * 0.03; }
  /** gem attack speed multiplier */
  speedMult()      { return 1 + this._data.stats.swiftness * 0.025; }
  /** bonus starting lives */
  bonusLives()     { return this._data.stats.endurance; }
  /** probability of spawning a grade-2 gem when grade-1 is created */
  luckBonus()      { return this._data.stats.luck * 0.05; }

  // ── Mutations ──────────────────────────────────────────────────────────────

  addXP(amount) {
    this._data.xp += Math.round(amount);
    const tbl = CONFIG.GOD_XP_TABLE;

    // Level up loop
    while (
      this._data.level < tbl.length - 1 &&
      this._data.xp >= tbl[this._data.level]
    ) {
      this._data.level++;
      this._data.freePoints += CONFIG.STAT_POINTS_PER_LEVEL;
    }

    this.save();
  }

  allocateStat(statName) {
    if (this._data.freePoints <= 0) return false;
    const cap = CONFIG.GOD_STAT_CAPS[statName];
    if (cap === undefined) return false;
    if (this._data.stats[statName] >= cap) return false;

    this._data.stats[statName]++;
    this._data.freePoints--;
    this.save();
    return true;
  }

  recordRunResult(wavesCleared) {
    this._data.runsPlayed++;
    if (wavesCleared > this._data.bestWave) this._data.bestWave = wavesCleared;
    this.save();
  }

  // ── Internal ───────────────────────────────────────────────────────────────

  _defaults() {
    return {
      level:      1,
      xp:         0,
      freePoints: 0,
      bestWave:   0,
      runsPlayed: 0,
      stats: {
        power:     0,
        wisdom:    0,
        fortune:   0,
        swiftness: 0,
        endurance: 0,
        luck:      0,
      },
    };
  }

  _ensure() {
    const d = this._data;
    if (!d.stats) d.stats = {};
    for (const k of Object.keys(CONFIG.GOD_STAT_CAPS)) {
      if (typeof d.stats[k] !== 'number') d.stats[k] = 0;
    }
    if (typeof d.level      !== 'number') d.level      = 1;
    if (typeof d.xp         !== 'number') d.xp         = 0;
    if (typeof d.freePoints !== 'number') d.freePoints = 0;
    if (typeof d.bestWave   !== 'number') d.bestWave   = 0;
    if (typeof d.runsPlayed !== 'number') d.runsPlayed = 0;
  }
}

// Singleton
const godSystem = new GodSystem();
