// A card on hold (stage ST_PAUSE) keeps its earlier stage in stageBeforePause: a hold does not open what that stage keeps shut.
// Pure functions: no store, no clock, no request object.
import { canonStage, HOLD_NOTE } from './stages.js';

const isOnHold = (card) => canonStage(card.stage) === 'ST_PAUSE';

// True when the card is on hold and its stage before the hold is text, not blank and not ST_PAUSE in any spelling.
const hasStageBeforeHold = (card) => {
    const before = canonStage(card.stageBeforePause);
    return isOnHold(card) && before !== null && before !== 'ST_PAUSE';
};

// The stage that every check on the card must look at.
export const stageForChecks = (card) => (hasStageBeforeHold(card) ? card.stageBeforePause : card.stage);

// The text a refusal gets at its end: HOLD_NOTE.en when the stage before the hold decided, else ''.
export const holdNote = (card) => (hasStageBeforeHold(card) ? HOLD_NOTE.en : '');

// A plain save: stored = the card as stored, next = the card about to be stored (its stage is final). Changes and returns next.
export const keepHoldMemo = (stored, next) => {
    const wasOnHold = isOnHold(stored), staysOnHold = isOnHold(next);
    if (staysOnHold && !wasOnHold) {
        if (canonStage(stored.stage) === null) delete next.stageBeforePause;
        else next.stageBeforePause = stored.stage;
    } else if (wasOnHold && !staysOnHold) delete next.stageBeforePause;
    return next;
};
