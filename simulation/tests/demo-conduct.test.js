import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { dayShare, punchAnchor } from '../js/demo/conduct.js';
import { createInitialState as initialState } from '../js/store.js';

describe('demo conductor', () => {
  it('starts the Chapter 2 day at 0 and moves it forward as evidence is collected', () => {
    const start = initialState();
    assert.equal(dayShare(start), 0);
    const later = { ...start, collect: { ...start.collect, collected: ['A', 'B', 'C'] } };
    const share = dayShare(later);
    assert.ok(share > 0 && share < 1, String(share));
  });

  it('falls back to 0 on a state it cannot read', () => {
    assert.equal(dayShare(null), 0);
  });

  it('punches in on the outage and on documents read on screen only', () => {
    assert.equal(punchAnchor({ kind: 'outage' }), 'server-room');
    assert.equal(punchAnchor({ kind: 'collect', target: 'B', read: true }), 'plan-folder');
    assert.equal(punchAnchor({ kind: 'collect', target: 'A', read: false }), null);
    assert.equal(punchAnchor({ kind: 'rate' }), null);
  });
});
