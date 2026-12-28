// Agua translúcida con dos capas de oleaje. Devuelve la altura de la superficie.
export function drawWater(g, x, width, floor, level, time, rough) {
  const top = floor - Math.max(5, level * 3.1);
  const color = rough ? 0x1689c4 : 0x29b9d0;
  g.fillStyle(0x063e71, 0.22);
  g.fillRect(x, top + 5, width, floor - top);
  g.fillStyle(color, rough ? 0.76 : 0.65);
  g.beginPath();
  g.moveTo(x, floor);
  for (let i = 0; i <= width; i += 8) g.lineTo(x + i, top + Math.sin(time / (rough ? 125 : 240) + i / 19) * (rough ? 7 : 3));
  g.lineTo(x + width, floor);
  g.closePath();
  g.fillPath();
  g.lineStyle(2, 0xb8f7ff, rough ? 0.72 : 0.45);
  g.beginPath();
  for (let i = 0; i <= width; i += 8) {
    const y = top + Math.sin(time / (rough ? 125 : 240) + i / 19) * (rough ? 7 : 3);
    if (i === 0) g.moveTo(x + i, y); else g.lineTo(x + i, y);
  }
  g.strokePath();
  return top;
}
