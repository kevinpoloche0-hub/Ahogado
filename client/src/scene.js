import Phaser from 'phaser';
import { CHARACTERS, STAGES, stageFor, facePath, reactionFace } from '../../shared/characters.js';
import { drawWater } from './water.js';
import { startle, pop, throwReaction } from './animations.js';
import { playSfx } from './audio.js';

const FLOOR = 340;
const center = seat => seat * 200 + 100;
const FX = ['bubble', 'droplet', 'splash', 'sparkle', 'heart', 'crown', 'seaweed', 'confetti_1', 'confetti_2', 'confetti_3', 'confetti_4', 'confetti_5'];

class Pool extends Phaser.Scene {
  preload() {
    // Solo se descargan retratos de los dos personajes de esta sala.
    const selected = new Set((this.initialState?.players ?? []).map(player => player.character).filter(id => CHARACTERS[id]));
    if (!selected.size) Object.keys(CHARACTERS).forEach(id => selected.add(id));
    for (const id of selected) {
      const c = CHARACTERS[id];
      for (const face of new Set([...c.faces, c.win, ...Object.values(c.reactions || {})]))
        this.load.image(`${id}-${face}`, `/${facePath(id, face)}`);
    }
    for (const name of FX) this.load.image(`fx-${name}`, `/fx/${name}.png`);
    this.load.on('progress', value => this.onProgress?.(value));
  }

  create() {
    const bg = this.add.graphics().setDepth(-10);
    for (let y = 0; y < 400; y += 8) {
      const p = y / 400;
      const r = Math.round(5 + 3 * p), g = Math.round(39 + 30 * p), b = Math.round(65 + 38 * p);
      bg.fillStyle((r << 16) | (g << 8) | b, 1).fillRect(0, y, 400, 8);
    }
    // Rayos suaves y burbujas ambientales dan profundidad sin cargar el móvil.
    const rays = this.add.graphics().setDepth(-9);
    rays.fillStyle(0x8deeff, 0.045);
    rays.fillTriangle(35, 0, 95, 0, 160, 335);
    rays.fillTriangle(245, 0, 300, 0, 225, 330);
    for (let i = 0; i < 13; i++) {
      const x = Phaser.Math.Between(10, 390), y = Phaser.Math.Between(20, 390);
      const bubble = this.add.image(x, y, 'fx-bubble').setDepth(-8).setAlpha(0.12).setScale(Phaser.Math.FloatBetween(0.07, 0.16));
      this.tweens.add({ targets: bubble, y: y - Phaser.Math.Between(35, 105), alpha: 0.03, duration: Phaser.Math.Between(4000, 8500), yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }

    this.water = this.add.graphics().setDepth(4);
    this.tanks = [0, 1].map(i => {
      const x = center(i);
      const frame = this.add.graphics().setDepth(1);
      frame.fillStyle(0xb4f5ff, 0.045).fillRoundedRect(x - 96, 24, 192, 316, 20);
      frame.lineStyle(3, 0xd7fbff, 0.38).strokeRoundedRect(x - 96, 24, 192, 316, 20);
      frame.lineStyle(1, 0x8de9ff, 0.22).strokeRoundedRect(x - 90, 30, 180, 304, 16);
      this.add.image(x - 68, FLOOR - 8, 'fx-seaweed').setOrigin(0.5, 1).setDepth(1.4).setScale(0.38, 0.55).setAlpha(0.78);
      this.add.image(x + 72, FLOOR - 5, 'fx-seaweed').setOrigin(0.5, 1).setDepth(1.4).setScale(0.30, 0.46).setFlipX(true).setAlpha(0.63);
      const shadow = this.add.ellipse(x, FLOOR - 3, 76, 16, 0x001a2b, 0.42).setDepth(2.2);
      const hero = this.add.image(x, FLOOR, '__DEFAULT').setOrigin(0.5, 1).setDepth(3).setVisible(false);
      hero.hop = 0;
      const label = this.add.text(x, 370, '', { fontSize: '14px', fontStyle: 'bold', align: 'center', color: '#eafcff', stroke: '#062d44', strokeThickness: 4 }).setOrigin(0.5).setDepth(8);
      return { hero, shadow, label, x, shown: 0, target: 0, reaction: null, reactionUntil: 0, player: null, won: false };
    });
    this.ready = true;
    this.seen = false;
    this.previousWater = [0, 0];
    this.lastAnswerKey = '';
    this.previousWinner = null;
    if (this.pending) this.apply(this.pending);
    this.onReady?.();
  }

  apply(s) {
    this.pending = s;
    if (!this.ready || !s.game) return;
    const g = s.game;
    if (g.phase !== 'over' && this.victoryBanner) {
      this.tweens.killTweensOf(this.victoryBanner);
      this.victoryBanner.destroy();
      this.victoryBanner = null;
    }
    this.tanks.forEach((t, i) => {
      if (this.seen && g.water[i] > this.previousWater[i]) {
        const amount = g.water[i] - this.previousWater[i];
        const surface = FLOOR - Math.max(5, g.water[i] * 3.1);
        startle(this, t.hero);
        this.splashBurst(t.x, surface + 3, g.wave?.mega);
        if (g.wave?.mega) {
          playSfx('megawave');
          this.cameras.main.shake(420, 0.012);
          pop(this, t.x, 92, '¡MEGA OLA!', 21, '#fff4c7');
        } else {
          playSfx('splash');
          pop(this, t.x, 100, `+${amount}% DE AGUA`, 17);
        }
        t.reaction = 'panic';
        t.reactionUntil = this.time.now + 1550;
      }
      t.target = g.water[i];
      t.player = s.players[i];
      t.won = g.winner === i;
    });

    const answerKey = g.last ? `${g.round}:${g.last.correct}:${g.last.answer}` : '';
    if (this.seen && answerKey && answerKey !== this.lastAnswerKey) {
      const responder = g.asker;
      if (g.last.correct) {
        const t = this.tanks[responder];
        t.reaction = 'happy';
        t.reactionUntil = this.time.now + 1700;
        this.sparkleBurst(t.x, 175, 5);
        playSfx('correct');
      }
    }
    this.lastAnswerKey = answerKey;

    if (g.phase === 'over' && this.previousWinner !== g.winner) this.playVictory(g.winner, s.seat);
    this.previousWinner = g.phase === 'over' ? g.winner : null;
    this.previousWater = [...g.water];
    this.seen = true;
  }

  splashBurst(x, y, mega = false) {
    const splash = this.add.image(x, y, 'fx-splash').setDepth(7).setScale(mega ? 0.74 : 0.48).setAlpha(0.96);
    this.tweens.add({ targets: splash, y: y - 20, scale: mega ? 1.05 : 0.72, alpha: 0, duration: mega ? 760 : 560, ease: 'Cubic.easeOut', onComplete: () => splash.destroy() });
    for (let i = 0; i < (mega ? 11 : 6); i++) {
      const drop = this.add.image(x + Phaser.Math.Between(-48, 48), y + Phaser.Math.Between(-8, 12), i % 3 ? 'fx-droplet' : 'fx-bubble').setDepth(8).setScale(Phaser.Math.FloatBetween(0.08, 0.17));
      const destX = drop.x + Phaser.Math.Between(-55, 55);
      this.tweens.add({ targets: drop, x: destX, y: y - Phaser.Math.Between(28, 86), angle: Phaser.Math.Between(-80, 80), alpha: 0, duration: Phaser.Math.Between(420, 720), onComplete: () => drop.destroy() });
    }
  }

  sparkleBurst(x, y, count = 10) {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count;
      const star = this.add.image(x, y, 'fx-sparkle').setDepth(12).setScale(0.08).setAlpha(0.95);
      this.tweens.add({ targets: star, x: x + Math.cos(a) * Phaser.Math.Between(30, 70), y: y + Math.sin(a) * Phaser.Math.Between(18, 56), scale: Phaser.Math.FloatBetween(0.16, 0.25), angle: 90, alpha: 0, duration: Phaser.Math.Between(480, 760), onComplete: () => star.destroy() });
    }
  }

  playVictory(winner, localSeat) {
    const t = this.tanks[winner];
    if (!t) return;
    playSfx(localSeat === winner ? 'victory' : 'defeat');
    this.cameras.main.flash(430, 175, 245, 255, false);
    this.cameras.main.shake(260, 0.006);
    if (this.victoryBanner) {
      this.tweens.killTweensOf(this.victoryBanner);
      this.victoryBanner.destroy();
    }
    this.victoryBanner = this.add.text(200, 26, '¡VICTORIA!', {
      fontFamily: 'system-ui, sans-serif', fontSize: '27px', fontStyle: '900', color: '#fff2ae',
      stroke: '#6f3b13', strokeThickness: 7, shadow: { offsetX: 0, offsetY: 3, color: '#001b2b', blur: 7, fill: true },
    }).setOrigin(0.5).setDepth(20).setScale(0.35).setAlpha(0);
    this.tweens.add({ targets: this.victoryBanner, scale: 1, alpha: 1, y: 46, duration: 560, ease: 'Back.Out' });
    const crown = this.add.image(t.x, 58, 'fx-crown').setDepth(16).setScale(0.08).setAlpha(0);
    this.tweens.add({ targets: crown, scale: 0.42, alpha: 1, y: 78, duration: 620, ease: 'Back.Out' });
    this.tweens.add({ targets: crown, y: 68, duration: 850, yoyo: true, repeat: 2, delay: 620, ease: 'Sine.easeInOut', onComplete: () => crown.destroy() });
    t.reaction = 'happy';
    t.reactionUntil = this.time.now + 4000;
    this.sparkleBurst(t.x, 160, 18);
    // Confeti generado con PNGs ligeros y reutilizables.
    for (let i = 0; i < 34; i++) {
      const texture = `fx-confetti_${(i % 5) + 1}`;
      const bit = this.add.image(t.x + Phaser.Math.Between(-24, 24), 58, texture).setDepth(15).setScale(Phaser.Math.FloatBetween(0.15, 0.28));
      this.tweens.add({ targets: bit, x: bit.x + Phaser.Math.Between(-105, 105), y: Phaser.Math.Between(230, 360), angle: Phaser.Math.Between(-440, 440), alpha: 0, duration: Phaser.Math.Between(1150, 1950), delay: Phaser.Math.Between(0, 450), ease: 'Cubic.easeIn', onComplete: () => bit.destroy() });
    }
    const loser = this.tanks[1 - winner];
    loser.reaction = 'defeat';
    loser.reactionUntil = this.time.now + 3000;
    this.splashBurst(loser.x, 260, true);
  }

  update(time) {
    if (!this.ready) return;
    this.water.clear();
    this.tanks.forEach((t, i) => {
      if (!t.player) return;
      t.shown += (t.target - t.shown) * 0.045;
      if (Math.abs(t.target - t.shown) < 0.45) t.shown = t.target;
      const level = stageFor(Math.round(t.shown));
      const c = CHARACTERS[t.player.character];
      const reaction = time < t.reactionUntil ? t.reaction : null;
      const fallbackFace = t.won ? c.win : c.faces[level];
      const face = reaction ? reactionFace(t.player.character, reaction, fallbackFace) : fallbackFace;
      const key = `${t.player.character}-${face}`;
      const hero = t.hero;
      if (hero.texture.key !== key) hero.setTexture(key).setVisible(true);
      const base = 263 / hero.height;
      const pulse = t.won ? 1 + Math.sin(time / 130) * 0.035 : 1 + Math.sin(time / 470 + i) * 0.009;
      hero.setScale(base * pulse, base * pulse * (1 + Math.sin(time / 390 + i) * 0.012));
      const drowned = level === 5;
      hero.x = t.x + (drowned ? 0 : Math.sin(time / (85 + i * 9)) * level * 1.7);
      hero.y = FLOOR + hero.hop - (t.won ? 12 + Math.abs(Math.sin(time / 185)) * 22 : 0);
      if (drowned) { hero.angle += (20 - hero.angle) * 0.035; hero.setTint(0x9ec9e8); }
      else { hero.angle = level >= 3 ? Math.sin(time / 115) * level * 0.75 : Math.sin(time / 850 + i) * 1.2; hero.clearTint(); }
      t.shadow.setAlpha(drowned ? 0.12 : 0.40);
      const top = drawWater(this.water, t.x - 96, 192, FLOOR, t.shown, time + i * 500, level >= 3);
      if (t.won) t.label.setText(`${t.player.name}\nGANADOR`);
      else t.label.setText(`${t.player.name}\n${Math.round(t.shown)}% · ${STAGES[level]}`);
      if (level >= 2 && Math.random() < level * 0.003) {
        const b = this.add.image(t.x + Phaser.Math.Between(-68, 68), top + 12, 'fx-bubble').setDepth(7).setScale(Phaser.Math.FloatBetween(0.07, 0.14)).setAlpha(0.8);
        this.tweens.add({ targets: b, y: top - 38, alpha: 0, duration: 850, onComplete: () => b.destroy() });
      }
      // Gotas de sudor junto al rostro: la reacción crece con el miedo.
      if (level >= 3 && time > (t.nextSweat || 0) && Math.random() < 0.035) {
        t.nextSweat = time + Phaser.Math.Between(700, 1350);
        const sweat = this.add.image(t.x + Phaser.Math.Between(34, 58), FLOOR - 208, 'fx-droplet').setDepth(9).setScale(0.075, 0.095).setAngle(25).setAlpha(0.9);
        this.tweens.add({ targets: sweat, x: sweat.x + 7, y: sweat.y + 28, alpha: 0, duration: 680, onComplete: () => sweat.destroy() });
      }
      if (drowned && Math.random() < 0.025) this.splashBurst(t.x + Phaser.Math.Between(-35, 35), top + 8, false);
    });
  }
}

export function createStage(parent, initialState, callbacks = {}) {
  const pool = new Pool('pool');
  pool.initialState = initialState;
  pool.onReady = callbacks.onReady;
  pool.onProgress = callbacks.onProgress;
  const game = new Phaser.Game({
    type: Phaser.AUTO, parent, transparent: true, scene: pool,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: 400, height: 400 },
    render: { antialias: true, powerPreference: 'low-power' },
  });
  return {
    update: state => pool.apply(state),
    taunt: (type, seat) => { if (pool.ready) { throwReaction(pool, type, center(seat), center(1 - seat)); playSfx('click'); } },
    destroy: () => game.destroy(true),
  };
}
