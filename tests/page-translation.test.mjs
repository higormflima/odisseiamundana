import assert from 'node:assert/strict';
import test from 'node:test';
import { formatProgress, isTranslatableText, splitSurroundingWhitespace } from '../src/lib/pageTranslation.mjs';

test('preserva os espaços das pontas ao separar o texto', () => {
  assert.deepEqual(splitSurroundingWhitespace('\n  Nossa base em Valladolid. '), {
    leading: '\n  ',
    core: 'Nossa base em Valladolid.',
    trailing: ' ',
  });
  assert.deepEqual(splitSurroundingWhitespace('   '), { leading: '   ', core: '', trailing: '' });
});

test('traduz apenas textos com letras que não sejam endereços', () => {
  assert.equal(isTranslatableText('Passamos três dias em Holbox'), true);
  assert.equal(isTranslatableText('Ação'), true);
  for (const text of ['  ', '→', '2024 · 15', '1 / 12', 'https://odisseiamundana.com/pt/', 'contato@odisseiamundana.com']) {
    assert.equal(isTranslatableText(text), false, text);
  }
});

test('informa o progresso da tradução em porcentagem', () => {
  assert.equal(formatProgress(0, 0), 'Translating…');
  assert.equal(formatProgress(1, 3), 'Translating… 33%');
  assert.equal(formatProgress(5, 4), 'Translating… 100%');
});
