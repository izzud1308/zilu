# Technical decisions

Each decision has a date, the choice, and why. New decisions are appended; superseded ones are marked, not deleted.

## D1 — Product name and repository (2026-12-19)
**字路 Zìlù** ("the road of characters"), repository `zilu`. The name is short, readable in both scripts (字路 / 字路), and fits the "learn by walking through texts" idea. Fully separate from DYU Knowledge Navigator; only the design language is shared.

## D2 — Stack (2026-12-19)
React 19 + Vite + TypeScript, hash routing (GitHub Pages has no server rewrites), plain CSS with design tokens (`--zl-*`). Tailwind was dropped: the design system is small and token-driven, and plain CSS keeps the build simple.

## D3 — No paid services (2026-12-19)
Everything runs in the browser and is hosted on GitHub Pages.
- Audio: Web Speech API (`zh-TW` voice where available; falls back to any `zh` voice). No TTS API.
- Storage: IndexedDB through Dexie, `navigator.storage.persist()`, export/import as JSON.
- Spaced repetition: `ts-fsrs` (MIT), computed locally.
- Stroke order: `hanzi-writer` + `hanzi-writer-data` (bundled per character, works offline).
- Simplified Chinese: generated at build time with `opencc-js` (`tw → cn`). No runtime conversion.
- Radicals/decomposition: Make Me a Hanzi dictionary; a filtered subset is committed in `scripts/data/mmah-subset.jsonl`.

## D4 — Content format (2026-12-19)
Content lives in `content/books/<book>/` as human-editable sources:
- `lessons/LNN/words.tsv` — lexicon per lesson (zh, pinyin, Indonesian meaning, class, source letters, notes).
- `grammar/LNN.yaml` — grammar cards.
- `texts/*.yaml` — original reading texts.
- `shared/` — names, workbook instruction words, writing list (character workbook), confusable groups.

`scripts/build-content.mjs` validates and compiles them into `public/content/<book>/*.json`. A new book is a new folder; the app reads `public/content/manifest.json`, so no app code changes are needed to add chapters or books.

## D5 — Segmentation and pinyin are computed, not hand-written (2026-12-19)
Texts are written as plain hanzi. The build segments them with a dynamic-programming longest match against the lexicon (preferring words already known at the text's lesson) and attaches per-syllable pinyin from the lexicon. This guarantees that every token in every text links to a dictionary entry, and that pinyin is consistent everywhere.
- 一/不 tone sandhi is applied (as the textbook prints it). Third-tone sandhi is **not** marked (the textbook does not mark it either).
- Split words (喜不喜歡, 唱歌唱得, 游泳游得) are handled as "morpheme" tokens that link back to the parent word.
- Same form with different senses (好 "baik" / 好 "sangat", 找 "kembalian" / "mencari" / "menemui") are separate entries; the reader shows the earliest one by default and a text can override the contextual meaning with `gloss`.

## D6 — Source tags (2026-12-19)
Each word carries letters for where it came from: B textbook, W workbook, C character workbook, Q Quizlet, K class slides, G grammar/exercise sections. `resmi:N` records the lesson where the textbook officially introduces a word that the class slides taught earlier.

## D7 — Strict vs expanded texts (2026-12-19)
`mode: strict` texts may only use words up to their lesson (validator error otherwise). `mode: expanded` texts declare new words in `baru:` with an Indonesian gloss; the validator warns if a new word appears fewer than 3 times or density exceeds 1 new word per 30 characters.

## D8 — Licences of third-party data (2026-12-19)
See `NOTICE.md`. Stroke data (hanzi-writer-data) and dictionary data (Make Me a Hanzi) keep their own licences; app code is MIT. Textbook content is not copied: vocabulary lists are facts, grammar explanations and all texts are written originally for Zìlù.

## D9 — Design phase done in code (2026-12-19)
Palette A 青花 was approved before implementation, so the five key screens were designed directly as the real app and verified with headless-Chrome screenshots at 1440 px and 390 px instead of a separate design canvas.

## D10 — No Radix / Tailwind (2026-12-19)
The few interactive primitives (segmented control, switch, dialog, bottom sheet, palette) are small hand-written components with ARIA roles. Supersedes the Radix/Tailwind row of the concept's stack table.

## D11 — Word-level ruby (2026-12-19)
Pinyin sits above the whole word, with per-syllable tone colours, instead of above each character; per-character ruby left large gaps between characters.

## D12 — Contextual sense selection (2026-12-19)
When a form has several entries (家 home / measure word, 好 good / very, 多 many / more than, 到 to / arrive, 幾 how many / several), the build picks the sense from context (number before → measure word, stative verb after → adverb, end of clause → verb) or from an explicit `gloss` on the line.

## D13 — Reader marks (2026-12-19)
Only "sedang dipelajari" words are marked (dashed pencil underline) and expanded-mode new words are highlighted. Words not yet introduced are left unmarked to keep texts calm.

## D14 — Typo override only for typed answers (2026-12-19)
"Aku sebenarnya benar" appears only on typed exercises (max 3 per session), never on multiple choice.

## D15 — Hafal Hanzi uses words, not single characters (2026-12-21)
The user chose word-level cards, matching their Quizlet sets. Single characters stay covered by the stroke practice and the hanzi families in the dictionary.

## D16 — Default step size 10 (2026-12-21)
The user chose 10 words per step (5 selectable). Steps follow book order; a remainder of 1–2 words joins the previous step so no step is trivially short.

## D17 — Games do not move the schedule (2026-12-21)
Cocokkan and Sprint only log mistakes and records; fast guessing must not make words look learned. Kartu is self-rated, so "Lupa" only pulls the meaning review closer.

## D18 — Flexible Hafal options (2026-12-21)
At the user's request every part of the drill can be switched off or skipped (tones, intro, stroke animation, random review, question types, 2× rule). With tones ignored, typed pinyin is recorded on the sound trace (A) so the tone trace is not credited for unchecked tones. Random order is seeded by the deck id so steps stay stable between visits.

## D19 — "Tanpa tulis" is global (2026-12-21)
The no-writing switch lives in Settings (shared with the Hafal panel) because typing and stroke writing also appear in daily sessions and lesson steps. Converted exercises keep the original memory trace; exercises with no fair choice equivalent are dropped. The exam simulation keeps its writing sections because it mirrors the real test.

## D20 — Reading shown with meaning (2026-12-21)
The user asked that memorisation not test meaning alone. Meaning options now show "pinyin — arti" by default, and a "Yang diuji" switch lets a round test meaning, reading, or both. "Cara baca → kata" records on the hanzi trace (P); toneless reading questions record on the sound trace (A).

## D21 — Card direction like a Quizlet test (2026-12-21)
The user wanted the two-sided card format they know: hanzi on one side, reading + meaning on the other, with the question direction switchable by a toggle. "Campur dua arah" is the default; the earlier fine-grained question types remain under "Rinci". Existing saved options are moved to "Campur" once.

## D22 — Group tests every N steps (2026-12-21)
Asked for "tes per berapa sesi" inside a lesson: after every 3 steps (configurable, or off) all words of those steps are tested together before moving on, and any set of steps can be tested by hand. A leftover single step joins the previous group. The group test stands in for that step's random review.

## D23 — Word-class and theme decks (2026-12-22)
Besides lessons, Hafal groups words by the book's word classes (computed from `cls`) and by hand-curated themes (`topics.yaml`, reviewed in the build). Function words without a natural theme stay reachable through the word-class groups. A scope suffix `@n` limits a group to lessons 0–n so a learner can drill only what has been taught; each scope keeps separate progress.

## D24 — Flashcards: review first, repetition on demand (2026-12-22)
The user wants flashcards mainly as a check ("is Bab 5 really memorised?"): each card once, no repeats, optional shuffle, with a score at the end. Repetition until remembered is a separate "Hafal" mode that the review's result can open for just the unknown words. A "belum hafal" mark pulls the word's meaning review closer and adds it to Kata lemahku.

## D25 — Long stories per lesson with a listening mode (2026-12-22)
For extensive reading and listening, each lesson gets one longer story written only with that lesson's vocabulary (strict mode, checked by the build). Bab 0 has no story: 24 words are too few for a natural narrative. Listening reuses the browser voice: the reader masks the text line by line so the learner can listen first and reveal only what they missed.

## D26 — "Mirip & sekeluarga" groups are computed, not curated (2026-12-22)
Look-alike groups reuse the curated confusables; shared-character families, radical families and same-sound groups are derived from the lexicon, chars.json (radicals from Make Me a Hanzi) and pinyin, so they stay correct when content changes. Thresholds (≥3 words per character, ≥4 characters per radical, ≥2 forms per sound) keep the list useful rather than exhaustive.

## D27 — The exam is always open and passing it finishes the deck (2026-12-22)
A learner who already knows a lesson should not have to climb its steps first. Every deck's exam can be taken at any time. A score of 80% or more (the same bar as "Cek" on the lesson page), counted over all words of the deck, completes every step. Words answered right also get a first "Good" on traces never tested, so they enter the review schedule as known; wrong words keep their bad mark and stay in Kata lemahku. For lessons only "Kenali" is ticked on the lesson path: the exam tests vocabulary, not grammar or reading.
