// A card on hold (stage ST_PAUSE) keeps its earlier stage in stageBeforePause: a hold does not open what that stage keeps shut.
// Pure functions: no store, no clock, no request object.
import { canonStage, HOLD_NOTE } from './stages.js';

// The stage that every check on the card must look at.
export const stageForChecks = (card) => card.stage;

// The text a refusal gets at its end: HOLD_NOTE.en when the stage before the hold decided, else ''.
export const holdNote = (card) => '';

// A plain save: stored = the card as stored, next = the card about to be stored (its stage is final). Changes and returns next.
export const keepHoldMemo = (stored, next) => next;
