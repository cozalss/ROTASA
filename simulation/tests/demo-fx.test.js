import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseStat, formatStatNumber } from '../js/demo/stinger.js';

describe('parseStat', () => {
  it('splits a percentage written either way round', () => {
    assert.deepEqual(parseStat('73%'), { prefix: '', number: 73, decimals: 0, suffix: '%', thousands: '', decimal: '', raw: '73' });
    assert.deepEqual(parseStat('%73'), { prefix: '%', number: 73, decimals: 0, suffix: '', thousands: '', decimal: '', raw: '73' });
  });

  it('counts only the first number and keeps the rest verbatim', () => {
    const ratio = parseStat('7 / 19');
    assert.equal(ratio.number, 7);
    assert.equal(ratio.suffix, ' / 19');
    const change = parseStat('210 → 262');
    assert.equal(change.number, 210);
    assert.equal(change.suffix, ' → 262');
    assert.equal(parseStat('362 / 400 h').suffix, ' / 400 h');
  });

  it('reads English and Turkish thousands separators', () => {
    assert.deepEqual(parseStat('1,900'), { prefix: '', number: 1900, decimals: 0, suffix: '', thousands: ',', decimal: '', raw: '1,900' });
    assert.equal(parseStat('1.900').thousands, '.');
    assert.equal(parseStat('1.900').number, 1900);
    const money = parseStat('TRY 50,000');
    assert.equal(money.prefix, 'TRY ');
    assert.equal(money.number, 50000);
    const lira = parseStat('50.000 TL');
    assert.equal(lira.number, 50000);
    assert.equal(lira.suffix, ' TL');
  });

  it('reads decimals with a point or a comma', () => {
    assert.deepEqual(parseStat('3.5 h'), { prefix: '', number: 3.5, decimals: 1, suffix: ' h', thousands: '', decimal: '.', raw: '3.5' });
    assert.equal(parseStat('3,25 sa').number, 3.25);
    assert.equal(parseStat('3,25 sa').decimals, 2);
    const both = parseStat('12,345.67');
    assert.equal(both.number, 12345.67);
    assert.equal(both.thousands, ',');
    assert.equal(both.decimal, '.');
  });

  it('returns a null number for text without digits', () => {
    const none = parseStat('All goals');
    assert.equal(none.number, null);
    assert.equal(none.prefix, 'All goals');
    assert.equal(parseStat(undefined).prefix, '');
  });

  it('rebuilds the original text from its parts', () => {
    ['%73', '73%', '7 / 19', '340 min', '1,900', 'TRY 50,000', '50.000 TL', '362 h', '210 → 262', '3,5 sa'].forEach((text) => {
      const s = parseStat(text);
      assert.equal(`${s.prefix}${s.raw}${s.suffix}`, text);
    });
  });
});

describe('formatStatNumber', () => {
  it('writes counting values the way the stat writes its number', () => {
    assert.equal(formatStatNumber(parseStat('1,900'), 1900), '1,900');
    assert.equal(formatStatNumber(parseStat('1,900'), 950.4), '950');
    assert.equal(formatStatNumber(parseStat('1.900'), 1234), '1.234');
    assert.equal(formatStatNumber(parseStat('TRY 50,000'), 12500), '12,500');
    assert.equal(formatStatNumber(parseStat('3,5 sa'), 1.26), '1,3');
    assert.equal(formatStatNumber(parseStat('12,345.67'), 2345.678), '2,345.68');
    assert.equal(formatStatNumber(parseStat('73%'), 0), '0');
  });
});
