// Expresiones de los cuatro personajes originales. No se reemplazan sus PNG.
// faces = tranquilo, preocupado, asustado, pánico, terror, derrota.
export const CHARACTERS = {
  dream: {
    name: 'Dream', prefix: 'character_',
    faces: ['smile', 'sad', 'ooh', 'ooh', 'cry', 'cry'], win: 'laugh',
    reactions: { surprise: 'ooh', panic: 'ooh', happy: 'laugh', tease: 'ooh', defeat: 'cry' },
  },
  life: {
    name: 'Life', prefix: 'character_',
    faces: ['smile', 'neutral', 'hmm', 'oh', 'oh', 'oh'], win: 'laugh',
    reactions: { surprise: 'oh', panic: 'oh', happy: 'laugh', tease: 'hmm', defeat: 'oh' },
  },
  eve: {
    name: 'Eve', prefix: 'character_',
    faces: ['neutral', 'sad', 'frightened', 'frightened', 'terrified', 'terrified'], win: 'happy',
    reactions: { surprise: 'frightened', panic: 'terrified', happy: 'happy', tease: 'mad', defeat: 'terrified' },
  },
  fleur: {
    name: 'Fleur', prefix: 'Chibi_',
    faces: ['Smile', 'Confused', 'Sad', 'Surprised', 'Crying', 'Crying'], win: 'Happy',
    reactions: { surprise: 'Surprised', panic: 'Crying', happy: 'Happy', tease: 'Evil', defeat: 'Crying' },
  },
};

export const STAGES = ['Tranquilo', 'Preocupado', 'Asustado', 'Pánico', 'Terror', '¡Ahogado!'];
export const stageFor = water => water >= 100 ? 5 : water > 80 ? 4 : water > 60 ? 3 : water > 40 ? 2 : water > 20 ? 1 : 0;
export const facePath = (id, face) => `characters/${id}/${CHARACTERS[id].prefix}${face}.png`;
export const reactionFace = (id, reaction, fallback) => CHARACTERS[id]?.reactions?.[reaction] ?? fallback;
