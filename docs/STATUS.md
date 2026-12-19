# Implementation status

Last updated: 2026-12-19. This file is the hand-off point: read it first when resuming work.

## Roadmap (from the concept document)

| Phase | Scope | Status |
|---|---|---|
| 0 — Data foundation | Lexicon Bab 0–8, 40 grammar cards, classifiers, names, phonetics data, build + validator, tests | **Done** |
| 1 — UI design | 青花 tokens, components, app shell, 5 key screens, visual + responsive tests | Done (tokens, shell, all screens built and screenshot-tested at 1440 and 390 px) |
| 2 — MVP Bab 0–4 | Reader, dictionary, 5-trace SRS, session engine, 14 exercise types, placement test, ~54 texts, PWA, export/import | Code done; texts Bab 0–6 written (78) |
| 3 — Bab 5–8 + depth | ~110 texts total, full grammar module, exam mode, stroke writing, Dengar Saja, serial story, 20 exercise types | Not started |
| 4 — Free extras | Only free features (no paid APIs) | Not started |
| Audit + deploy | Content, function, UI/UX audit against concept; GitHub Pages | Not started |

## Phase 0 — what exists
- `content/books/shidai-1/`
  - `lessons/L00–L08/words.tsv`: 521 lesson entries + 25 workbook-instruction entries (546 total), every word with pinyin, Indonesian meaning, class, sources, measure words.
  - `grammar/L01–L08.yaml`: 40 grammar cards (L1 5, L2 6, L3 5, L4 5, L5 5, L6 4, L7 5, L8 5), each with explanation, examples, comparison, common errors, drills and a detection regex. All examples validated against lesson vocabulary.
  - `shared/names.tsv` (17 character names), `instructions.tsv` (workbook instruction phrases), `writing.json` (276 hanzi from the character workbook, by lesson), `confusables.tsv` (25 groups of look-alike hanzi with Indonesian hints).
- `scripts/build-content.mjs`: validates and compiles to `public/content/shidai-1/` (lexicon, grammar, chars with radicals/polyphone flags, phonetics: polyphones, tone minimal pairs, homophones, confusables; stroke JSON for all 482 hanzi + simplified variants).
- `tests/content.test.mjs`: pinyin splitting, tone marks, 一/不 sandhi, morpheme segmentation, lesson-aware segmentation, lexicon coverage.

Validation result: `0 galat, 0 peringatan`. Every character-workbook hanzi is readable by its lesson; every measure word referenced exists.

## Open issues
- GitHub repository `izzud1308/zilu` must be created by the owner (the connector cannot create repositories: 403). Work is committed locally until then.
- No reading texts yet (Phase 2/3). `uses` counts in the lexicon are therefore 0.
- Lesson 0 phonetics intro (tones, initials/finals) will be written as a dedicated module in Phase 2.

## In progress (2026-12-19 evening)
- Writing texts: Bab 7 and Bab 8 remaining (12 each), plus long review texts. Validator must stay at 0 galat.
- GitHub repo not yet created by the owner; everything is committed locally in /home/claude/zilu.

## Next step
Phase 1: scaffold the Vite app (`index.html`, `src/`), implement 青花 design tokens and core components, build the five key screens with real data, then screenshot desktop (1440) and mobile (390) and compare with the design language.
