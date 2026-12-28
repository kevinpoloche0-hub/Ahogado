export function pop(scene, x, y, label, size = 22, color = '#f2fbff') {
  const text = scene.add.text(x, y, label, {
    fontFamily: 'system-ui, sans-serif', fontSize: `${size}px`, fontStyle: 'bold',
    color, stroke: '#06314b', strokeThickness: 5,
    backgroundColor: '#0b4668cc', padding: { x: 12, y: 7 },
  }).setOrigin(0.5).setDepth(12);
  scene.tweens.add({
    targets: text, y: y - 54, alpha: 0, scale: 1.12,
    duration: 1050, ease: 'Cubic.easeOut', onComplete: () => text.destroy(),
  });
}

export function startle(scene, hero) {
  scene.tweens.add({ targets: hero, hop: -28, angle: -6, duration: 110, yoyo: true, repeat: 1, onComplete: () => { hero.angle = 0; } });
}

export function throwReaction(scene, type, from, to) {
  const texture = ({ splash: 'fx-splash', bubble: 'fx-bubble', heart: 'fx-heart', sparkle: 'fx-sparkle' })[type];
  if (!texture || !scene.textures.exists(texture)) return;
  const item = scene.add.image(from, 162, texture).setDepth(14).setAlpha(0.96);
  const size = type === 'splash' ? 0.36 : 0.52;
  item.setScale(size * 0.35);
  scene.tweens.add({
    targets: item, x: to, y: 112, angle: type === 'heart' ? 12 : 420,
    scale: size, duration: 760, ease: 'Cubic.easeOut',
    onComplete: () => scene.tweens.add({ targets: item, y: 70, alpha: 0, scale: size * 0.55, duration: 420, onComplete: () => item.destroy() }),
  });
}
