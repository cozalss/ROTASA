import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseCountable, formatNumber, createCounter, easeOutExpo } from '../js/demo/cinema-count.js';
import { chapterNumeral } from '../js/demo/cinema-chapter.js';

const TILE_VALUES = ['21', 'Level 1', '362 / 400 h', 'TRY 50,000', '5 → 11 / 12', '1.900', '31 sa', '12 ay', '2,5 saat'];

describe('demo cinema counters', () => {
  it('shows every value exactly as given once the count ends', () => {
    TILE_VALUES.forEach((value) => assert.equal(createCounter(value).at(1), value));
  });

  it('reads grouped thousands in English and Turkish', () => {
    const [en] = parseCountable('1,900');
    const [tr] = parseCountable('1.900');
    assert.equal(en.value, 1900);
    assert.equal(en.group, ',');
    assert.equal(tr.value, 1900);
    assert.equal(tr.group, '.');
  });

  it('reads decimals and keeps their separator while counting', () => {
    const [part] = parseCountable('2,5 saat');
    assert.equal(part.value, 2.5);
    assert.equal(part.decimals, 1);
    assert.equal(createCounter('2,5 saat').at(0), '0,0 saat');
  });

  it('counts the main number and keeps the rest of the text', () => {
    assert.equal(createCounter('TRY 50,000').at(0.5), 'TRY 25,000');
    assert.equal(createCounter('1.900').at(0.5), '950');
    assert.equal(createCounter('31 h').at(0), '0 h');
  });

  it('leaves a denominator after a slash where it is', () => {
    assert.equal(createCounter('362 / 400 h').at(0), '0 / 400 h');
  });

  it('counts from the value before an arrow', () => {
    assert.equal(createCounter('5 → 11 / 12').at(0), '5 → 5 / 12');
    assert.equal(createCounter('5 → 11 / 12').at(0.5), '5 → 8 / 12');
  });

  it('does not animate text without a number worth counting', () => {
    assert.equal(createCounter('Level 1').animated, false);
    assert.equal(createCounter('Level 1').at(0), 'Level 1');
    assert.equal(createCounter('no numbers').animated, false);
    assert.equal(createCounter('').at(0.5), '');
  });

  it('formats numbers with the given separators', () => {
    assert.equal(formatNumber(1234567, { group: '.' }), '1.234.567');
    assert.equal(formatNumber(3.14159, { decimal: ',', decimals: 2 }), '3,14');
    assert.equal(formatNumber(-1200, { group: ',' }), '-1,200');
  });

  it('eases out and lands on 1', () => {
    assert.equal(easeOutExpo(0), 0);
    assert.equal(easeOutExpo(1), 1);
    assert.ok(easeOutExpo(0.5) > 0.9);
  });
});

describe('demo cinema chapter numeral', () => {
  it('pads the chapter number to two digits', () => {
    assert.equal(chapterNumeral('Chapter 02'), '02');
    assert.equal(chapterNumeral('Bölüm 7'), '07');
  });

  it('is empty for the prologue', () => {
    assert.equal(chapterNumeral('Prologue'), '');
    assert.equal(chapterNumeral(undefined), '');
  });
});
