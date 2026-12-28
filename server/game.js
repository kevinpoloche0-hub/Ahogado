// Reglas puras: turnos, preguntas y agua. Devuelve null si la jugada no vale.
export const createGame = (asker = 0) => {
  if (asker !== 0 && asker !== 1) throw new RangeError('El turno inicial debe ser 0 o 1');
  return { phase: 'ask', asker, water: [0, 0], question: '', answer: '', round: 1, winner: null, wave: null, last: null };
};

const cleanText = value => typeof value === 'string'
  ? Array.from(value.trim()).slice(0, 200).join('')
  : '';

export function act(g, seat, type, value, random = Math.random) {
  if (!g || !Number.isInteger(seat) || (seat !== 0 && seat !== 1)) return null;
  if (g.phase !== type || g.phase === 'over') return null;

  const other = 1 - g.asker;
  if (type === 'ask' && seat === g.asker) {
    const question = cleanText(value);
    if (!question) return null;
    return { ...g, phase: 'answer', question, answer: '' };
  }

  if (type === 'answer' && seat === other) {
    const answer = cleanText(value);
    if (!answer) return null;
    return { ...g, phase: 'judge', answer };
  }

  if (type !== 'judge' || seat !== g.asker || typeof value !== 'boolean' || !g.answer) return null;

  const water = [...g.water];
  let wave = null;
  if (!value) {
    const draw = () => {
      const n = Number(random());
      return Number.isFinite(n) ? Math.min(0.999999999, Math.max(0, n)) : 0;
    };
    const mega = draw() < 0.125; // 1 de cada 8: MEGA OLA
    const amount = mega ? 30 : 12 + Math.floor(draw() * 7); // 12–18 %
    water[other] = Math.min(100, water[other] + amount);
    wave = { amount, mega };
  }

  const next = { ...g, water, wave, last: { correct: value, answer: g.answer } };
  return water[other] >= 100
    ? { ...next, phase: 'over', winner: g.asker }
    : { ...next, phase: 'ask', asker: other, round: g.round + 1 };
}
