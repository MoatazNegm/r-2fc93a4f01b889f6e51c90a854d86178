// The two ways in: save and act. Reduced from the server; it is complete for this slice. Do not change this file.
import { STAGES, canonStage } from './stages.js';
import { stageForChecks, holdNote, keepHoldMemo } from './hold.js';
import { rolesOf, topRole, gate, lockRefusal, reopenRefusal, automaticStep, isPaid, isDelivered } from './standins.js';

const no = (status, error) => ({ status, body: { error } });
const copy = (x) => JSON.parse(JSON.stringify(x));

// PUT /cards/:id
export const save = (store, user, id, body) => {
    const i = store.cards.findIndex(c => c.id === id);
    if (i < 0) return no(404, 'Card not found');
    const roles = rolesOf(store, user), old = store.cards[i];
    const was = canonStage(old.stage) || 'ST_OPEN', to = body.stage === undefined ? was : canonStage(body.stage);
    if (to !== was && to !== 'ST_OPEN' && to !== 'ST_VOID' && STAGES.includes(to) && !topRole(roles)) return no(403, `Refused: your role may not save the stage ${to}.`);
    if (body.lines !== undefined) { const k = lockRefusal(roles, old); if (k) return no(403, k); }
    const next = { ...copy(old), ...copy(body), id };
    if ('stageBeforePause' in old) next.stageBeforePause = old.stageBeforePause; else delete next.stageBeforePause; // never taken from a request
    if (to !== was) {
        if (was === 'ST_VOID' || to === 'ST_VOID') return no(400, 'Refused: a save does not change ST_VOID.');
        if (!STAGES.includes(to)) return no(400, `Refused: "${body.stage}" is not a stage.`);
        if (to === 'ST_OPEN') { const g = gate(roles, 'a_reopen'); if (g) return no(403, g); const r = reopenRefusal(old); if (r) return no(400, r); }
        next.stage = to;
    } else next.stage = old.stage;
    keepHoldMemo(old, next);                                                                                                  // hook 4
    store.cards[i] = automaticStep(next, old);
    return { status: 200, body: copy(store.cards[i]) };
};

const byId = (c, p, fn) => { const l = c.lines.find(x => x.id === p.line); if (!l) throw new Error('Line not found'); fn(l); };
const steps = {
    a_pause: (c, p) => {
        if (p.hold) {
            if (c.stage === 'ST_VOID') throw new Error('Refused: a void card is not put on hold.');
            if (c.stage !== 'ST_PAUSE') c.stageBeforePause = c.stage;
            c.stage = 'ST_PAUSE';
        } else { if (c.stage === 'ST_PAUSE') c.stage = c.stageBeforePause || 'ST_OPEN'; delete c.stageBeforePause; }
    },
    a_reopen: (c) => {
        const r = reopenRefusal(c); if (r) throw new Error(r);
        c.stage = 'ST_OPEN'; delete c.stageBeforePause; c.lines.forEach(l => { l.accepted = false; });
    },
    a_void: (c) => { if (stageForChecks(c) === 'ST_VOID') throw new Error('Refused: void already.' + holdNote(c)); c.stage = 'ST_VOID'; }, // hook 5
    a_pay: (c, p) => { if (stageForChecks(c) === 'ST_VOID') throw new Error('Refused: no payment on a void card.' + holdNote(c)); c.paid = (c.paid || 0) + p.amount; }, // hook 5
    a_receive: (c, p) => { if (stageForChecks(c) === 'ST_VOID') throw new Error('Refused: nothing is received on a void card.' + holdNote(c)); byId(c, p, l => { l.arrived = true; }); }, // hook 5
    a_accept: (c, p) => { byId(c, p, l => { l.accepted = true; }); if (c.stage === 'ST_OPEN') c.stage = 'ST_CHECK'; },
    a_end_check: (c) => { if (!['ST_OPEN', 'ST_CHECK', 'ST_FLAG'].includes(c.stage)) throw new Error(`Refused: not possible in ${c.stage}.`); c.stage = 'ST_SOURCE'; }, // a card on hold is released first
    a_unflag: (c) => { if (c.stage !== 'ST_FLAG') throw new Error('Refused: the card has no flag.'); c.stage = 'ST_SOURCE'; },                                       // a card on hold is released first
    a_bill: (c) => {
        if (c.bill) throw new Error('Refused: billed already.');
        if (!['ST_SENT', 'ST_HANDED', 'ST_PAPER', 'ST_DONE'].includes(stageForChecks(c))) c.stage = 'ST_BILLED';              // hook 6: never moves back
        c.bill = 'B-' + c.id;
    },
    a_send: (c) => { c.stage = 'ST_SENT'; },
    a_file_paper: (c, p) => { c.paper = p.file; if (isDelivered(c) && isPaid(c)) c.stage = 'ST_DONE'; },
    a_part_add: (c, p) => byId(c, p, l => { l.parts = [...(l.parts || []), p.part]; }),
    a_line_qty: (c, p) => byId(c, p, l => { l.qty = p.qty; }),
    a_note: (c, p) => { c.note = p.text; }
};
const LINE_ACTIONS = ['a_part_add', 'a_line_qty'];
const LATE_ACTIONS = ['a_bill', 'a_send', 'a_file_paper'];

// POST /cards/:id/act { action, payload }
export const act = (store, user, id, action, payload = {}) => {
    const i = store.cards.findIndex(c => c.id === id);
    if (i < 0) return no(404, 'Card not found');
    const roles = rolesOf(store, user), old = store.cards[i], next = copy(old);
    try {
        if (!Object.hasOwn(steps, action)) throw new Error(`Unknown action ${action}`);
        const st = stageForChecks(next);                                                                                      // hook 7
        if (LATE_ACTIONS.includes(action) && ['ST_OPEN', 'ST_VOID', 'ST_CHECK', 'ST_FLAG'].includes(st)) throw new Error(`Refused: ${action} is not possible in stage ${st}.` + holdNote(next));
        { const g = gate(roles, action); if (g) return no(403, g); }
        if (LINE_ACTIONS.includes(action)) { const k = lockRefusal(roles, next); if (k) return no(403, k); }
        steps[action](next, payload);
        store.cards[i] = automaticStep(next, old);
        return { status: 200, body: copy(store.cards[i]) };
    } catch (e) { return no(400, e.message); }
};
