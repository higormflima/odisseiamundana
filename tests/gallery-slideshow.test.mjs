import assert from 'node:assert/strict';
import test from 'node:test';
import { nextSlideshowPosition, shuffleSlideshowIndexes } from '../src/lib/gallerySlideshow.mjs';

test('embaralha a seleção sem remover, duplicar ou alterar os índices recebidos', () => {
  const indexes = [2, 5, 8, 13];
  const random = [0.1, 0.7, 0.2];
  assert.deepEqual(shuffleSlideshowIndexes(indexes, () => random.shift()), [5, 13, 8, 2]);
  assert.deepEqual(indexes, [2, 5, 8, 13]);
});

test('navega no modo circular em ambas as direções', () => {
  assert.equal(nextSlideshowPosition(2, 3, 1, true), 0);
  assert.equal(nextSlideshowPosition(0, 3, -1, true), 2);
});

test('encerra a apresentação no último slide quando repetição está desativada', () => {
  assert.equal(nextSlideshowPosition(2, 3, 1, false), null);
  assert.equal(nextSlideshowPosition(0, 3, -1, false), 0);
  assert.equal(nextSlideshowPosition(1, 3, 1, false), 2);
});

test('rejeita entradas inválidas para a navegação e o modo aleatório', () => {
  assert.throws(() => nextSlideshowPosition(-1, 3), RangeError);
  assert.throws(() => nextSlideshowPosition(0, 0), RangeError);
  assert.throws(() => nextSlideshowPosition(0, 3, 2), RangeError);
  assert.throws(() => shuffleSlideshowIndexes([0, -1]), TypeError);
  assert.throws(() => shuffleSlideshowIndexes([0, 1], () => 1), RangeError);
});
