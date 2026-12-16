import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { splitCaption, progressText } from '../js/demo/hud.js';

const marked = (text) => splitCaption(text).filter((p) => p.hl).map((p) => p.text);
const joined = (text) => splitCaption(text).map((p) => p.text).join('');

describe('demo HUD caption tokenizer', () => {
  it('keeps the visible text identical to the input', () => {
    const lines = [
      '3.4 sürüm e-postası (G): regresyonun %73’ü koştu, iki kritik hata açıktı; yine de yayımlandı.',
      'Test Planning: G2 ve G4 Kısmen karşılandı; G1, G3 ve G5 Karşılanmadı.',
      'No highlights here at all.',
      '',
    ];
    lines.forEach((line) => assert.equal(joined(line), line));
  });

  it('marks Turkish and English percentages and plain amounts', () => {
    assert.deepEqual(marked('regresyonun %73’ü koştu'), ['%73']);
    assert.deepEqual(marked('73% of the regression ran'), ['73%']);
    assert.deepEqual(marked('3.4 sürümü 1.900 öğrenciyi'), ['3.4', '1.900']);
    assert.deepEqual(marked('placed 1,900 students'), ['1,900']);
    assert.deepEqual(marked('5/12 doğru, 362 kayıt'), ['5/12', '362']);
  });

  it('keeps a minutes unit and a currency with their number', () => {
    assert.deepEqual(marked('Sahada bir gün, 340 dakika.'), ['340 dakika']);
    assert.deepEqual(marked('One day on site, 340 minutes.'), ['340 minutes']);
    assert.deepEqual(marked('a fine of TRY 50,000 per breach'), ['TRY 50,000']);
  });

  it('marks TMMi process areas with goals and goal ranges', () => {
    assert.deepEqual(marked('bir test süreci sahibi ata (IH G1).'), ['IH G1']);
    assert.deepEqual(marked('a test plan template (TPL G4–G5)'), ['TPL G4–G5']);
    assert.deepEqual(marked('TPS G2, TEV G1 and TDE'), ['TPS G2', 'TEV G1', 'TDE']);
    assert.deepEqual(marked('G2 ve G4 Kısmen; G1–G2 aralığı'), ['G2', 'G4', 'G1–G2']);
  });

  it('marks evidence ids and ticket ids as one token', () => {
    assert.deepEqual(marked('email (G), interview (H2) and metrics (E)'), ['(G)', '(H2)', '(E)']);
    assert.deepEqual(marked('the KAY-1179 root cause'), ['KAY-1179']);
  });

  it('ignores digits inside words and leaves plain words alone', () => {
    assert.deepEqual(marked('TMMi v2.0 Level'), []);
    assert.deepEqual(marked('IHALE and Gate'), []);
  });

  it('handles empty and missing input', () => {
    assert.deepEqual(splitCaption(''), []);
    assert.deepEqual(splitCaption(undefined), []);
  });
});

describe('demo HUD progress text', () => {
  it('names the prologue and the chapters', () => {
    assert.equal(progressText(0), 'Prologue');
    assert.equal(progressText(3), 'Chapter 3 of 7');
  });
});
