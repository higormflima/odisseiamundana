function assertPosition(index, total) {
  if (!Number.isInteger(index) || index < 0 || !Number.isInteger(total) || total < 1 || index >= total) {
    throw new RangeError('Índice ou total de fotografias do slideshow inválido.');
  }
}

export function shuffleSlideshowIndexes(indexes, random = Math.random) {
  if (!Array.isArray(indexes) || indexes.some((index) => !Number.isInteger(index) || index < 0)) {
    throw new TypeError('Índices do slideshow inválidos.');
  }
  if (typeof random !== 'function') throw new TypeError('Gerador aleatório inválido.');
  const shuffled = [...indexes];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const rank = random();
    if (!Number.isFinite(rank) || rank < 0 || rank >= 1) {
      throw new RangeError('O gerador aleatório deve retornar um valor entre 0 e 1.');
    }
    const target = Math.floor(rank * (index + 1));
    [shuffled[index], shuffled[target]] = [shuffled[target], shuffled[index]];
  }
  return shuffled;
}

export function nextSlideshowPosition(index, total, direction = 1, repeat = true) {
  assertPosition(index, total);
  if (direction !== -1 && direction !== 1) throw new RangeError('Direção do slideshow inválida.');
  const next = index + direction;
  if (repeat) return ((next % total) + total) % total;
  if (next >= total) return null;
  return Math.max(0, next);
}
