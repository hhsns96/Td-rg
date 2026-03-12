/**
 * main.js — Phaser 3 game initialisation.
 * All scenes registered here; Boot is the entry point.
 */

/* global Phaser, BootScene, MenuScene, GameScene, UpgradeScene, GameOverScene, CONFIG */

window.addEventListener('load', () => {
  const config = {
    type: Phaser.AUTO,
    width:  CONFIG.CANVAS_WIDTH,
    height: CONFIG.CANVAS_HEIGHT,
    backgroundColor: '#05050f',
    parent: 'game-container',
    antialias: true,
    roundPixels: false,
    scale: {
      mode: Phaser.Scale.NONE,   // CSS handles scaling via the #game-container transform
    },
    scene: [
      BootScene,
      MenuScene,
      GameScene,
      UpgradeScene,
      GameOverScene,
    ],
    input: {
      mouse: { preventDefaultDown: false },
    },
  };

  // eslint-disable-next-line no-new
  new Phaser.Game(config);
});
