// The fixed words of this slice: stages, the canonical spelling of a stage, and the note for refusals on hold. Do not change this file.
export const STAGES = [
    'ST_OPEN', 'ST_CHECK', 'ST_FLAG', 'ST_PAUSE', 'ST_VOID', 'ST_SOURCE', 'ST_HUB', 'ST_BILLED', 'ST_SENT', 'ST_HANDED', 'ST_PAPER', 'ST_DONE'
];

// Trimmed, upper case, spaces and hyphens read as '_'. null for a value that is not text or is blank.
export const canonStage = (v) => (typeof v === 'string' && v.trim()) ? v.trim().toUpperCase().replace(/[\s-]+/g, '_') : null;

// Added at the end of a refusal that was decided by the stage before the hold.
export const HOLD_NOTE = {
    en: ' The card is on hold: its stage before the hold counts.',
    ar: ' السجل معلّق: العبرة بحالته قبل التعليق.'
};
