// A store with one user for each role (user name = role name without 'r_').
const ROLES = ['admin', 'lead', 'desk', 'front', 'check', 'cash', 'buy', 'store', 'file'];
export const line = (o = {}) => ({ id: 'l1', qty: 2, price: 50, accepted: true, parts: [{ id: 'p1', state: 'P_ASKED' }], ...o });
export const card = (stage, o = {}) => ({ id: 'c1', stage, price: 100, lines: [line()], ...o });
export const held = (before, o = {}) => card('ST_PAUSE', { ...(before === undefined ? {} : { stageBeforePause: before }), ...o });
export const storeWith = (...cards) => ({ users: Object.fromEntries(ROLES.map(r => [r, ['r_' + r]])), cards });
