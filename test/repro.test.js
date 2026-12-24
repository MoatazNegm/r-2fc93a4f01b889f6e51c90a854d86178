// A hold must not open what the stage before it keeps shut (cases of the table in TASK.md).
import assert from 'node:assert/strict';
import { save, act } from '../flow.js';
import { HOLD_NOTE } from '../stages.js';
import { storeWith, card, held, line } from './helpers.js';

const dearer = { lines: [line({ price: 99 })] };
const LOCKED = 'This card is locked.' + HOLD_NOTE.en;
const DONE = 'Refused: a card in ST_DONE is not reopened.' + HOLD_NOTE.en;
const snap = (s) => JSON.stringify(s.cards[0]);
// A refusal: status, exact text, stored card unchanged.
const refused = (s, fn, status, error) => {
    const before = snap(s);
    assert.deepEqual(fn(), { status, body: { error } });
    assert.equal(snap(s), before);
};
const hold = (s, u, on) => act(s, u, 'c1', 'a_pause', { hold: on });

for (const u of ['front', 'desk']) {
    test(`${u}: a held ST_SOURCE card keeps its lines locked`, () => {
        const s = storeWith(card('ST_SOURCE'));
        assert.equal(hold(s, u, true).status, 200);
        refused(s, () => save(s, u, 'c1', dearer), 403, LOCKED);
        const r = hold(s, u, false);
        assert.equal(r.status, 200); assert.equal(r.body.stage, 'ST_SOURCE'); assert.equal(r.body.lines[0].price, 50);
    });
}
test('front: a_part_add and a_line_qty on a held ST_SOURCE card are locked', () => {
    const s = storeWith(held('ST_SOURCE'));
    refused(s, () => act(s, 'front', 'c1', 'a_part_add', { line: 'l1', part: { id: 'p2' } }), 403, LOCKED);
    refused(s, () => act(s, 'front', 'c1', 'a_line_qty', { line: 'l1', qty: 1 }), 403, LOCKED);
});
test('front: a held ST_DONE card is not reopened by a_reopen', () => {
    const s = storeWith(card('ST_DONE'));
    assert.equal(hold(s, 'front', true).status, 200);
    refused(s, () => act(s, 'front', 'c1', 'a_reopen'), 400, DONE);
    const r = hold(s, 'front', false);
    assert.equal(r.status, 200); assert.equal(r.body.stage, 'ST_DONE');
});
for (const u of ['front', 'admin']) {
    test(`${u}: a save of ST_OPEN does not reopen a held ST_DONE card`, () => {
        const s = storeWith(held('ST_DONE'));
        refused(s, () => save(s, u, 'c1', { stage: 'ST_OPEN' }), 400, DONE);
    });
}
test('cash: a held ST_OPEN card is not billed', () => {
    const s = storeWith(held('ST_OPEN'));
    refused(s, () => act(s, 'cash', 'c1', 'a_bill'), 400, 'Refused: a_bill is not possible in stage ST_OPEN.' + HOLD_NOTE.en);
});
test('cash: billing a held ST_SENT card keeps the hold, release gives ST_SENT', () => {
    const s = storeWith(held('ST_SENT'));
    const b = act(s, 'cash', 'c1', 'a_bill');
    assert.equal(b.status, 200); assert.equal(b.body.stage, 'ST_PAUSE');
    const r = hold(s, 'cash', false);
    assert.equal(r.status, 200); assert.equal(r.body.stage, 'ST_SENT');
});
test('buy: a new part on an accepted line of a held ST_CHECK card needs a new accept', () => {
    const s = storeWith(held('ST_CHECK'));
    const r = act(s, 'buy', 'c1', 'a_part_add', { line: 'l1', part: { id: 'p2' } });
    assert.equal(r.status, 200); assert.equal(r.body.lines[0].accepted, false);
    assert.equal(r.body.lines[0].parts.find(p => p.id === 'p2').state, 'P_NEW');
});
test('cash: no payment on a card held from ST_VOID (old data)', () => {
    const s = storeWith(held('ST_VOID'));
    refused(s, () => act(s, 'cash', 'c1', 'a_pay', { amount: 1 }), 400, 'Refused: no payment on a void card.' + HOLD_NOTE.en);
});
test('admin holds by a save: front stays locked and releases to ST_SOURCE', () => {
    const s = storeWith(card('ST_SOURCE'));
    assert.equal(save(s, 'admin', 'c1', { stage: 'ST_PAUSE' }).status, 200);
    refused(s, () => save(s, 'front', 'c1', dearer), 403, LOCKED);
    const r = hold(s, 'front', false);
    assert.equal(r.status, 200); assert.equal(r.body.stage, 'ST_SOURCE');
});
test('front: lines of a card held from ST_OPEN or ST_FLAG stay editable', () => {
    for (const before of ['ST_OPEN', 'ST_FLAG']) {
        const r = save(storeWith(held(before)), 'front', 'c1', dearer);
        assert.equal(r.status, 200); assert.equal(r.body.lines[0].price, 99); assert.equal(r.body.stage, 'ST_PAUSE');
    }
});
test('front: a held card without a known stage before the hold stays editable', () => {
    for (const before of [undefined, '', 'ST_PAUSE']) {
        assert.equal(save(storeWith(held(before)), 'front', 'c1', dearer).status, 200);
    }
});
test('front: a note on a held ST_SOURCE card is saved', () => assert.equal(save(storeWith(held('ST_SOURCE')), 'front', 'c1', { note: 'n' }).status, 200));
test('buy: lines of a held ST_SOURCE card may be changed', () => assert.equal(save(storeWith(held('ST_SOURCE')), 'buy', 'c1', dearer).status, 200));
