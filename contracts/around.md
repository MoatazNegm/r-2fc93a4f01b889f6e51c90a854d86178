# What surrounds `hold.js`

`flow.js` and `standins.js` call the three functions of `hold.js` (marked `hook 1` to `hook 7`). They stay as they are.

A card, as stored:

```json
{ "id": "c1", "stage": "ST_PAUSE", "stageBeforePause": "ST_SOURCE", "price": 100,
  "lines": [ { "id": "l1", "qty": 2, "price": 50, "accepted": true, "parts": [ { "id": "p1", "state": "P_ASKED" } ] } ] }
```

| field | type | what old data may hold |
|---|---|---|
| `stage` | text, one of `STAGES` | another spelling (`'st pause'`), an unknown text, or nothing (`undefined`, `null`, `''`) |
| `stageBeforePause` | text, the stage before the hold | missing on old cards; `null`, `''`, spaces, a value that is not text, or `'ST_PAUSE'` itself. It may also be left on a card that is no longer on hold; it means nothing there |

| call | input | output, sample |
|---|---|---|
| `stageForChecks(card)` | the card as above | the stage as it is stored, no new spelling: `'ST_SOURCE'` |
| `holdNote(card)` | the same | `''` or `HOLD_NOTE.en` from `stages.js` |
| `keepHoldMemo(stored, next)` | two cards; in `next` the stage is final and `stageBeforePause` is still the one of `stored` | `next`, the same object |

What the hold does today and keeps doing (`a_pause` in `flow.js`): `{ hold: true }` stores the stage in `stageBeforePause` and sets
`ST_PAUSE`; a second hold keeps the first stored stage. `{ hold: false }` goes back to it, or to `ST_OPEN` when nothing is stored,
and removes the field. Roles `r_front`, `r_desk`, `r_cash`, `r_admin`, `r_lead` may do both.

`r_admin` and `r_lead` may also set or leave `ST_PAUSE` with a plain save.
