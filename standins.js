// Stand-ins for the parts of the server outside this slice (see contracts/around.md). Do not change this file.
import { stageForChecks, holdNote } from './hold.js';

const TOP = (roles) => roles.includes('r_admin') || roles.includes('r_lead');
const REOPEN_ROLES = ['r_desk', 'r_check', 'r_front', 'r_cash'];
const GATES = {
    a_pause: ['r_cash', 'r_desk', 'r_front'], a_accept: ['r_check'], a_end_check: ['r_check'], a_reopen: REOPEN_ROLES, a_void: REOPEN_ROLES,
    a_unflag: [], a_bill: ['r_cash'], a_pay: ['r_cash'], a_send: ['r_store'], a_file_paper: ['r_file'], a_receive: ['r_store']
};
// store = { users: { name: [roles] }, cards: [] }
export const rolesOf = (store, user) => (Object.hasOwn(store.users, user) ? store.users[user] : []);
export const topRole = TOP;
export const gate = (roles, action) => (!Object.hasOwn(GATES, action) || TOP(roles) || roles.some(r => GATES[action].includes(r)) ? null : `Refused: no permission for ${action}.`);

// The lock: a user whose roles are all r_desk / r_front changes the lines of a card only in these stages.
const EDITABLE = ['ST_OPEN', 'ST_FLAG', 'ST_PAUSE', 'ST_VOID'];
export const lockRefusal = (roles, card) => {
    if (roles.length === 0 || !roles.every(r => r === 'r_desk' || r === 'r_front')) return null;
    return EDITABLE.includes(String(stageForChecks(card))) ? null : 'This card is locked.' + holdNote(card);                  // hook 1
};
// What a reopen (back to ST_OPEN) needs, by action or by save.
export const reopenRefusal = (card) => {
    const st = stageForChecks(card);                                                                                           // hook 2
    if (st === 'ST_OPEN') return 'Refused: the card is in ST_OPEN already.' + holdNote(card);
    if (st === 'ST_VOID' && holdNote(card)) return 'Refused: the card was void before the hold; release the hold first.';
    if (st === 'ST_DONE') return 'Refused: a card in ST_DONE is not reopened.' + holdNote(card);
    return null;
};
export const isPaid = (c) => (c.paid || 0) >= (c.price || 0);
export const isDelivered = (c) => c.lines.length > 0 && c.lines.every(l => l.handed);

// Runs after every save and action, whatever the role. old = the card before the change.
export const automaticStep = (c, old) => {
    const reviewed = !['ST_OPEN', 'ST_CHECK'].includes(stageForChecks(c));                                                    // hook 3
    c.lines.forEach(l => {
        const was = old.lines.find(x => x.id === l.id);
        if (!reviewed && was && was.accepted && l.accepted && JSON.stringify(was.parts || []) !== JSON.stringify(l.parts || [])) l.accepted = false;
        (l.parts || []).forEach(p => { if (!p.state) p.state = reviewed ? 'P_ASKED' : 'P_NEW'; });
    });
    if (['ST_VOID', 'ST_PAUSE'].includes(c.stage)) return c;
    if (c.stage === 'ST_OPEN' && c.lines.some(l => l.accepted)) c.stage = 'ST_CHECK';
    return c;
};
