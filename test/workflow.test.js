// What works today and must keep working.
import assert from 'node:assert/strict';
import { save, act } from '../flow.js';
import { storeWith, card, held, line } from './helpers.js';

const dearer = { lines: [line({ price: 99 })] };
test('without a hold: front may not change a line of a locked card, buy may', () => {
    const s = storeWith(card('ST_SOURCE'));
    assert.deepEqual(save(s, 'front', 'c1', dearer), { status: 403, body: { error: 'This card is locked.' } });
    assert.equal(act(s, 'desk', 'c1', 'a_line_qty', { line: 'l1', qty: 1 }).status, 403);
    assert.equal(save(s, 'buy', 'c1', dearer).status, 200);
});
test('without a hold: a done card is not reopened, an open card is not billed', () => {
    assert.equal(act(storeWith(card('ST_DONE')), 'front', 'c1', 'a_reopen').status, 400);
    assert.equal(act(storeWith(card('ST_OPEN')), 'cash', 'c1', 'a_bill').status, 400);
});
test('front, desk, cash, admin and lead hold and release: back to the stage before', () => {
    for (const u of ['front', 'desk', 'cash', 'admin', 'lead']) {
        const s = storeWith(card('ST_SOURCE'));
        assert.equal(act(s, u, 'c1', 'a_pause', { hold: true }).body.stage, 'ST_PAUSE');
        assert.equal(act(s, u, 'c1', 'a_pause', { hold: true }).body.stageBeforePause, 'ST_SOURCE');
        const r = act(s, u, 'c1', 'a_pause', { hold: false });
        assert.equal(r.body.stage, 'ST_SOURCE'); assert.ok(!('stageBeforePause' in r.body));
    }
    assert.equal(act(storeWith(card('ST_SOURCE')), 'buy', 'c1', 'a_pause', { hold: true }).status, 403);
});
test('an old card on hold without the stored stage: front edits it and releases it to ST_OPEN', () => {
    const s = storeWith(held(undefined, { lines: [line({ accepted: false })] }));
    assert.equal(save(s, 'front', 'c1', { lines: [line({ price: 99, accepted: false })] }).status, 200);
    assert.equal(act(s, 'front', 'c1', 'a_pause', { hold: false }).body.stage, 'ST_OPEN');
});
test('a card held from ST_SOURCE is reopened', () => assert.equal(act(storeWith(held('ST_SOURCE')), 'front', 'c1', 'a_reopen').body.stage, 'ST_OPEN'));
