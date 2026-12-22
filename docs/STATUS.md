# Implementation status

Last updated: 2026-12-21. This file is the hand-off point: read it first when resuming work.

## Roadmap (from the concept document, `docs/CONCEPT.md`)

| Phase | Scope | Status |
|---|---|---|
| 0 — Data foundation | Lexicon Bab 0–8, 40 grammar cards, classifiers, names, phonetics, build + validator, tests | **Done** |
| 1 — UI design | 青花 tokens, components, app shell, 5 key screens, visual + responsive tests | **Done** — designed directly in code (palette A was already approved), screenshot-tested at 1440 px and 390 px |
| 2 — MVP | Reader, dictionary, 5-trace SRS, session engine, exercise types, placement test, texts, PWA, export/import | **Done** |
| 3 — Bab 5–8 + depth | 110 texts, full grammar module, exam mode, stroke writing, Dengar Saja, serial story | **Done** |
| 4 — Extras | Only free features | Partly — see "Not done, by design" |
| Audit | Content, function, UI/UX vs concept | **Done** (section "Audit") |
| Hafal Hanzi | Step-by-step vocabulary memorisation per lesson (H1–H4) | **Done** (2026-12-21) — see section "Hafal Hanzi" |
| Deploy | GitHub Pages | **Done** — https://izzud1308.github.io/zilu/ (GitHub Actions, deploys on every push to `main`) |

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
- Tests: `npm test` → 37 passing.

## Hafal Hanzi 記漢字 (2026-12-21)
Concept: tab "Mode Hafal Hanzi" in the concept doc. Route `#/hafal`.
- Unit = word (as in the Quizlet sets); each word belongs to one lesson. Decks: Bab 0–8, workbook instructions, Kata lemahku, Berbintang, Gabungan (any lessons, `#/hafal/g1-2-3`).
- **Hafal Bertahap** (`#/hafal/<n>/belajar`): steps of 10 words (5 selectable; a last step of ≤2 words merges into the previous one). Kenalan cards → drill where every word must be right twice (recognise, then recall), wrong answers return 2–3 questions later → after each step a random review of up to 10 earlier words of the lesson (wrong and weakest first, wrong ones asked again once) → next step. If the review is >30 % wrong, a "Kuatkan dulu" drill is offered first. Ujian bab: every word once, shuffled, score saved (last/best).
- Support modes: Kartu (3 directions, Lupa/Ragu/Ingat, swipe, keys 1–3/arrows, stars), Cocokkan (6 pairs, arti or pinyin, +2 s per mistake, record), Sprint 60 s (2 options, ends after 3 wrong in a row, record), Tulis (link to the stroke practice of that lesson).
- Exercises reuse the session components plus two new kinds, `word-choice` (arti → kata) and `pinyin-choice` (tone variants). Distractors prefer look-alike hanzi, shared hanzi, homophones, then same class/lesson.
- SRS: Hafal Bertahap, review and exam update the existing word traces (R, P, T, A) with full weight; Kartu "Lupa" only pulls the meaning review closer; Cocokkan and Sprint only log mistakes. Progress, stars and records live in `kv['hafal']` and are part of export/import.
- **Flexible mode (v3, 2026-12-21)**: panel "Atur cara belajar" (collapsed by default, on the Hafal home and every deck page) with presets Lengkap / Tanpa nada / Arti saja / Ulang cepat, and options: tones graded or ignored (ignored = pinyin graded on letters, recorded on the sound trace, tone-choice questions off), question types (6), correct answers needed (1×/2×), intro (always / new words only / skip), stroke animation on/off, random review between steps (off/5/10/15), word order (book / seeded random), words per step (5/10/15/20). In-run buttons: Lewati, Sudah tahu, Lewati kenalan, Lewati soal, Lewati ulang acak; ladder "Lompat ke sini" for any later step.
- **Mirip & sekeluarga (2026-12-22)**: fourth Hafal grouping with four kinds, all computed from existing data: Hanzi mirip bentuk (`mr-<i>` from the 25 confusable groups, plus `mr-all` ordered by group), Satu hanzi sama (`kh-<char>`, 91 characters used in ≥3 words, e.g. 球 → 9 words), Satu radikal (`rd-<radical>`, 39 radicals with ≥4 characters, Indonesian radical meanings), Bunyi mirip (`bn-<toneless pinyin>`, 47 groups of words with the same syllables). Scope `@n` works as for themes; groups with fewer than 2 words in scope are hidden. Cards and deck pages show a note (the confusable hint, the character's meaning, or the radical's characters).
- **Cerita panjang + mode dengar (2026-12-22)**: `texts/panjang.yaml`, genre `panjang`, one story per Bab 1–8 (P01–P08, 241–422 字, strict vocabulary of that lesson, continuing cast: Zhongming, Yiwen, Tomomi, Jiale, Yuanzhen), each with 5 questions. Library section "Cerita panjang · latihan baca & dengar" and a button on every lesson page. Reader "Mode dengar" switch: every line is masked (play the line, play from here, reveal), the side rail hides the text too, with a counter and "Tampilkan semua". Fix: playing a single line no longer leaves the "Berhenti" state on. Mode dengar has two styles: **Satu cerita penuh** (default; one audiobook-like player for the whole story with play/pause that resumes where it stopped, back/next one sentence, progress and time estimate, keys Space/←/→, "Dengar sambil baca" and "Tampilkan teks"; no lines are rendered) and **Per kalimat** (masked lines).
- **Kartu: dua mode (2026-12-22)**: "Review · sekali lewat" (default) shows every card of the deck exactly once (shuffled or book order), marks Sudah hafal / Belum hafal (keys ←/→, swipe, "Kartu sebelumnya" undo), and ends with the score and the words not yet learned, with buttons to memorise them in "Hafal · diulang" (forgotten cards come back), review them again or quiz them. The last full review per deck is shown on the deck page ("Review terakhir 19/24"). Mode and order toggles are on the card screen.
- **Kelompok per jenis kata & per tema (2026-12-22)**: Hafal home toggle "Kelompokkan: Per bab / Per jenis kata / Per tema" plus "Cakupan" (all lessons or Bab 0–n). Word-class decks `#/hafal/jk-<group>[@n]` (10 groups from the book's classes: V, Vs, N, M, Adv, Num, Pron/Det, place words, Ptc/Prep/Conj, greetings & phrases). Theme decks `#/hafal/tm-<theme>[@n]` from `content/books/shidai-1/shared/topics.yaml` (21 themes, 418 words; entries by form, `form/kelas` or `form@bab` to pick one sense; the build fails on unknown words) compiled to `topics.json`. Every group uses the same ladder, steps, group tests, exam ("Ujian kelompok") and keeps its own progress.
- **Tes gabungan langkah (2026-12-21)**: option "Tes gabungan tiap" (off / 2 / 3 / 4 steps, default 3). When a step closes a group, every word of the group is tested once (shuffled, wrong ones asked again, "Lewati tes ini" available) before the summary; it replaces that step's random review. The ladder shows a marker per group with the last score and "Tes lagi"; the deck page has "Tes beberapa langkah" to test any chosen steps (`#/hafal/<n>/ujian?steps=0-2` or `?steps=0,3`). Scores are kept per step set in `bab[n].checks`.
- **Arah soal (2026-12-21, Quizlet-test style)**: every card has two sides, the hanzi and its definition (pinyin + arti). Toggle "Arah soal" on each deck page and under every quiz/exam question: Campur dua arah (default; drill stage 0 hanzi → arti & bunyi, stage 1 arti & bunyi → hanzi; exam random), Hanzi → arti & bunyi, Arti & bunyi → hanzi, or Rinci (the detailed question-type settings). Kartu uses the same two sides.
- **Cara baca (2026-12-21)**: option "Yang diuji" (Arti + cara baca / Arti / Cara baca) filters question types by side; new kind `sound-choice` (pinyin → kata, toneless when tones are ignored; toneless `pinyin-choice` uses sound-alike readings). Option "Pilihan arti ditulis" (default Cara baca + arti) shows "pinyin — arti" in meaning options, Sprint and Cocokkan (3 pairing styles). Presets: Lengkap, Tanpa tulis, Tanpa nada, Arti saja, Cara baca saja, Ulang cepat. Fix: kuis/ujian word lists are frozen when a round starts (they were reshuffled on every progress update, which could crash the drill).
- **Tanpa tulis (2026-12-21)**: global setting `noWriting` (Settings → Belajar, the Hafal option "Menjawab: Pilih saja", and the Hafal preset "Tanpa tulis"). Typed and stroke exercises become choice exercises on the same word and trace (meaning-type → meaning-choice, hanzi-type/fill → word-choice, pinyin-type → pinyin-choice, dictation → listen-choice); classifier, stroke, ID translation and grammar rewrites are dropped. Applies to sessions, Belajar per Bab and Hafal; not to the exam simulation.
- **Ujian langsung (2026-12-22)**: the exam is open from the start on every ladder deck ("Langsung ujian bab" next to the main button, "Mulai" on the exam row). ≥80% of all deck words right (`PASS_SCORE`, `examPassed`) → `passDeck` marks all steps done, right words known in the SRS, and "Kenali" on the lesson path; the main button then goes to the next lesson. "Tidak tahu" counts as wrong. A deck reset after a pass offers "Tandai semua hafal".
- **Kelompok di Kamus (2026-12-23)**: the Kosakata tab has "Tampilkan: Semua kata / Per jenis kata / Per tema / Mirip & sekeluarga" (4 kinds, scope Bab 0–n, search filters the groups). Group page `#/dict/group/<deck id>` lists the words with pinyin, meaning and lesson (look-alike and radical groups split per character), links to the same Hafal deck and to the previous/next group. Word cards have a "Kelompok kata ini" panel; "Keluarga hanzi" rows link to group pages. Same deck ids as Hafal, code in `src/screens/DictGroups.tsx`. On mobile, word rows show pinyin above the meaning.
- Entry points: Latihan (2nd card), lesson page button "Hafal kata Bab n", Hari ini chip + "x kata hampir lupa" link, star toggle on word cards.
- Code: `src/lib/hafalCore.ts` (pure, unit-tested), `src/lib/hafal.ts`, `src/screens/Hafal.tsx`, `src/styles/hafal.css`. E2E: full step → review → exam → kartu → cocokkan → sprint, desktop 1280 px and mobile 390 px, no runtime errors.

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
- Use the app for two weeks (concept gate for the MVP) and record problems; sentences flagged with "kalimat aneh" appear under Saya and in the exported JSON.
- Future book (時代華語 2): add `content/books/shidai-2/` following `docs/CONTENT_GUIDE.md`.
