# Task: a hold must not open what the stage before it keeps shut

Read `contracts/around.md`, `stages.js`, `hold.js`, `standins.js`, then `flow.js`. Node 18+, no packages, no network.

**Reported fault (reproduce it first).** A user with only `r_front` may not change the lines of a card in `ST_SOURCE` (403). He puts
the card on hold, changes the price of a line (200) and releases the hold. In the same way he reopens a card in `ST_DONE`: refused
(400) without the hold, 200 with it. The reason: the checks look at the stage `ST_PAUSE`, not at the stage before the hold.

## Step 1: reproduce, twice
Write `test/repro.test.js` (same style as `test/workflow.test.js`) with the cases of the table at the end. Run
`node test/run-all.js` twice on the code as delivered and keep both outputs: the cases marked "fails today" must fail, the rest
passes. If the two reported cases do not fail, change no code and report **NOT-REPRODUCED** with both outputs.

## Step 2: write the three functions in `hold.js`
Their signatures and exports stay. A card is **on hold** when `canonStage(card.stage)` is `ST_PAUSE`. Its **stage before the hold is
known** when `stageBeforePause` is text, is not blank and is not `ST_PAUSE` in any spelling.

1. **`stageForChecks(card)`**: on hold with a known stage before the hold: that stage, exactly as it is stored (`' st source'` stays
   `' st source'`). In every other case `card.stage`, exactly as stored, so an old card without the stored stage behaves as today, and
   a `stageBeforePause` left on a card that is not on hold is ignored.
2. **`holdNote(card)`**: `HOLD_NOTE.en` when the card is on hold with a known stage before the hold, else `''`.
3. **`keepHoldMemo(stored, next)`**, for a plain save by which `r_admin` / `r_lead` set or leave `ST_PAUSE`:
   - `next` is on hold and `stored` is not: `next.stageBeforePause` becomes `stored.stage` as stored; when that is not text or is
     blank, the field is removed from `next`;
   - `stored` is on hold and `next` is not: the field is removed from `next`;
   - otherwise `next` stays as it is.
   `stored` is never changed, nothing else in `next` changes, and `next` itself is returned.

The functions accept every value named in `contracts/around.md` and never throw on them; the first two change nothing.

- **Editable, and nothing else**: `hold.js`. The only new file is `test/repro.test.js`. Every other file stays byte for byte.
- `hold.js` imports only `./stages.js`; plain functions, comments in simple English.

## Cases for `test/repro.test.js`, through `flow.js`
For each refusal also check the text and that the stored card is unchanged. "held(X)" = a card on hold with `stageBeforePause: X`.

| user | what | expected | today |
|---|---|---|---|
| `front`, `desk` | hold an `ST_SOURCE` card, save a line with another price, release | 200; 403 `This card is locked.` + note; 200 `ST_SOURCE`, old price | fails |
| `front` | `a_part_add` and `a_line_qty` on held(`ST_SOURCE`) | 403 + note | fails |
| `front` | hold an `ST_DONE` card, `a_reopen`, release | 200; 400 + note; 200 `ST_DONE` | fails |
| `front`, `admin` | save `{stage:'ST_OPEN'}` on held(`ST_DONE`) | 400 + note | fails |
| `cash` | `a_bill` on held(`ST_OPEN`) | 400 + note | fails |
| `cash` | `a_bill` on held(`ST_SENT`), release | 200, still `ST_PAUSE`; 200 `ST_SENT` | fails |
| `buy` | `a_part_add` of a part without a state on an accepted line of held(`ST_CHECK`) | 200, the line is no longer accepted, the part is `P_NEW` | fails |
| `cash` | `a_pay` on held(`ST_VOID`) (old data) | 400 + note | fails |
| `admin` | save `{stage:'ST_PAUSE'}` on `ST_SOURCE`; `front` saves a line; `front` releases | 200; 403 + note; 200 `ST_SOURCE` | fails |
| `front` | save a line with another price on held(`ST_OPEN`) and on held(`ST_FLAG`) | 200, price stored, still `ST_PAUSE` | passes |
| `front` | the same on a held card whose `stageBeforePause` is missing, `''` or `'ST_PAUSE'` | 200 | passes |
| `front` | save `{note:'n'}` on held(`ST_SOURCE`) | 200 | passes |
| `buy` | save a line with another price on held(`ST_SOURCE`) | 200 | passes |

## How success is measured
- `node test/run-all.js` ends with `RESULT: PASS`, run twice.
- Hidden checks: the three functions over all stages, spellings and odd values, the ways in through `flow.js` compared with the same
  card without the hold, and every file other than `hold.js` unchanged.

## Report
In your pull request text: REPRODUCED or NOT-REPRODUCED, both outputs of step 1, both outputs after the change, the number of
tests run.
