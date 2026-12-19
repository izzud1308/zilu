# Implementation status

Last updated: 2026-12-19. This file is the hand-off point: read it first when resuming work.

## Roadmap (from the concept document, `docs/CONCEPT.md`)

| Phase | Scope | Status |
|---|---|---|
| 0 — Data foundation | Lexicon Bab 0–8, 40 grammar cards, classifiers, names, phonetics, build + validator, tests | **Done** |
| 1 — UI design | 青花 tokens, components, app shell, 5 key screens, visual + responsive tests | **Done** — designed directly in code (palette A was already approved), screenshot-tested at 1440 px and 390 px |
| 2 — MVP | Reader, dictionary, 5-trace SRS, session engine, exercise types, placement test, texts, PWA, export/import | **Done** |
| 3 — Bab 5–8 + depth | 110 texts, full grammar module, exam mode, stroke writing, Dengar Saja, serial story | **Done** |
| 4 — Extras | Only free features | Partly — see "Not done, by design" |
| Audit | Content, function, UI/UX vs concept | **Done** (section "Audit") |
| Deploy | GitHub Pages | **Blocked**: repository `izzud1308/zilu` does not exist yet and the connector cannot create it (HTTP 403). Workflow `.github/workflows/deploy.yml` is ready. |

## What exists

### Content (`content/books/shidai-1/`)
- 546 lexicon entries (521 lesson words Bab 0–8 + 25 workbook instruction phrases), 18 names, 482 hanzi with radicals, stroke data and simplified forms.
- 40 grammar cards (L1 5, L2 6, L3 5, L4 5, L5 5, L6 4, L7 5, L8 5) with explanation, examples, comparison, common errors, drills.
- 110 original texts: Bab 0 has 6 micro texts; Bab 1–8 have 12 each (3 dialogues, 2 narrations, 2 descriptions incl. 1 expanded, 1 LINE chat, 1 diary, 1 realia, 1 serial-story episode, 1 review); plus 8 extra long review texts (`review.yaml`). 8 expanded texts introduce 16 glossed new words. Every text has comprehension questions.
- Serial story: 8 episodes following 李中明 (`series: zhongming`).
- Phonetics: polyphones (樂 覺 便), 38 tone minimal-pair groups, 12 homophone groups, 25 look-alike hanzi groups.
- Validator: `npm run content:check` → **0 galat, 0 peringatan** (vocabulary per lesson, new-word density, grammar detection, half-width punctuation, measure words, character-workbook coverage, pinyin consistency, titles and Chinese questions).

### App (`src/`)
- Screens: Hari ini, Session, Library, Reader, Dictionary (words / grammar / hanzi families), Word card, Grammar card, Practice (11 modes + catalogue of every exercise type), Lesson path (Kenali → Pahami → Baca → Gunakan → Cek), Exam (8 workbook/TOCFL sections), Dengar Saja, Tulis goresan, Ulang Cepat (swipe cards), Saya, Settings, Onboarding + placement test.
- 21 exercise types: hanzi→arti (choice/typed), arti→hanzi (tiles/typed), pinyin→hanzi (homophones), hanzi→pinyin, classifier, stroke writing, tone recognition, minimal pairs, listen→word, dictation, shadowing, listening comprehension, reorder, fill-in, error correction, transform, choose pattern, ID→ZH, ZH→ID, reading comprehension, dialogue completion.
- SRS: ts-fsrs per word per trace (R arti, P hanzi, A bunyi, T nada, W tulis per character); mastery Baru / Sedang (pencil) / Dikuasai (ink: R, P, T stability ≥ 21 days and 3 correct tones in a row). Reader lookups pull the meaning review closer.
- Session composer: due / weak / new / reading / grammar shares for 5, 10, 15 minutes; no new words above 80 due; interleaving; time-up handling; 3-line summary; "minggu ini x/7 hari".
- PWA: all content precached (≈2.7 MB), offline verified; IndexedDB with persistent-storage request; export/import JSON; weekly backup reminder.
- Tests: `npm test` → 18 passing.

## Audit (2026-12-19)
- Content: every lexicon word appears in at least one text except a few sense duplicates (e.g. 點 "memesan", 找 "memberi kembalian", 吧 dugaan) that share their form with an earlier sense, and components such as 氣 and 兒. All Chinese text was re-read for naturalness; Taiwan usage (捷運, 計程車, 機車, 週年慶) throughout.
- Function: end-to-end flows tested with Playwright (onboarding + placement, a full session, every exercise type, reader word panel, script toggle, dictionary search, export, offline reload). No runtime errors.
- UI/UX: matches the Knowledge Navigator design language (ivory paper, ink text, serif titles, hairlines, 4 px spacing, topbar with 2 px active line, mobile tab bar, bottom sheet, reduced motion) with palette 青花; tone colours are never the only cue.

## Not done, by design or limitation
- Neural pre-rendered audio, cloud sync and AI grading (concept Phase 4) need paid or server services → excluded by the "no paid services" rule. Export/import moves progress between devices.
- 圖片描述 (picture description) in exam mode: no licence-free pictures; not included.
- "Hari ini di kelas" lets you choose the lesson; photographing class slides is not implemented.
- Arti→hanzi tiles use whole characters, not character components.
- Shadowing is self-rated (browser speech recognition for zh-TW is unreliable).
- ID→ZH translation has one reference sentence; the "Aku sebenarnya benar" override (3 per session) covers valid alternatives.
- Third-tone sandhi is explained in Bab 0 but not marked in pinyin (same as the textbook).

## Next step
1. Owner creates an empty public repository `izzud1308/zilu` (no README) and gives the Claude GitHub App access to it.
2. Push: `git remote add origin https://github.com/izzud1308/zilu.git && git push -u origin main`.
3. Repository Settings → Pages → Source: GitHub Actions. The workflow builds and deploys to `https://izzud1308.github.io/zilu/`.
