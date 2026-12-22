# Content guide

How to add or change learning content. Run `npm run content:check` after every change; it must end with `0 galat`.

## Lexicon — `content/books/<book>/lessons/LNN/words.tsv`
Tab-separated, one word per line:

| column | meaning | example |
|---|---|---|
| zh | Traditional form; variants separated by `/` | `臺灣/台灣` |
| pinyin | tone marks; one reading per variant, separated by ` / ` | `nǎlǐ / nǎr` |
| arti | Indonesian meaning | `di mana` |
| kelas | n, v, vs, vst, vaux, adv, ptc, m, num, det, pron, konj, prep, frasa, sapaan, tempat, nama, instruksi | `vs` |
| sumber | source letters: B W C Q K G | `BQC` |
| catatan | `M:本/個` measure words; `resmi:6` official lesson; free notes, separated by `;` | `M:杯; resmi:6` |

Rules:
- A form may only appear again in a later lesson if it is a **different sense** (different `arti`).
- Use an apostrophe before a vowel-initial syllable (`kě'ài`), as standard pinyin requires.
- Neutral tone: write no mark (`xièxie`).

## Grammar — `grammar/LNN.yaml`
Each card: `id`, `lesson`, `title`, `pattern[]`, `fungsi`, `penjelasan`, `contoh[] {zh, id, pola?}`, `bandingkan`, `kesalahan[] {salah, benar, alasan}`, `drill[]`, `match` (regex that detects the pattern in texts).
All `contoh`, `benar` and drill answers are validated: only words up to the card's lesson.

Drill types: `susun` (reorder `kata` → `jawab`), `isi` (fill `soal` with one of `pilihan`), `ubah` (transform), `koreksi` (correct the sentence).

## Texts — `texts/*.yaml`
One or more YAML documents per file (`---` separated).

```yaml
id: L03-04            # unique
lesson: 3             # strict: words up to this lesson only
title: 買禮物
titleId: Membeli hadiah
genre: dialog         # dialog, narasi, pesan, catatan, iklan, menu, jadwal, surat, cerita, panjang (long story per lesson, texts/panjang.yaml)
level: 1              # 1 pendek (≤80 字), 2 sedang (80–200), 3 panjang (>200)
mode: strict          # or expanded (needs `baru`)
baru: {}              # expanded only: { 新詞: "arti" }
grammar: [g3-1, g3-2] # must be detected in the text
series: optional series id (cerita bersambung)
lines:
  - speaker: 宜文     # optional, for dialogues
    zh: 你好！
    id: Halo!
    gloss: { 好: sangat }   # optional contextual meaning override
questions:
  - type: tf | mc | short | order
    q: Pertanyaan dalam bahasa Indonesia
    options: [..]     # mc only
    a: jawaban
```

Writing standards:
- Traditional characters, Taiwan usage (捷運, 計程車, 冰淇淋), full-width punctuation `，。？！、：「」`.
- Natural sentences a Taiwanese speaker would say; no translationese.
- Measure words must match the noun (the lexicon's `M:` notes).
- Indonesian translations are natural Indonesian, not word-for-word.

## Adding a new lesson or book
1. Add the lesson to `book.json` and create `lessons/LNN/words.tsv`.
2. For a new book, create `content/books/<new-id>/` with the same structure. If it introduces new hanzi, download the full Make Me a Hanzi `dictionary.txt` to `scripts/.mmah-dictionary.txt` once; the build refreshes the committed subset.
3. `npm run content:check`, then `npm run build`.

## Themes for Hafal Hanzi (`shared/topics.yaml`)
Each theme has `id`, `judul` (Indonesian title), `zh` and `kata`: a list of word forms. Use `form/kelas` (e.g. `家/n`) or `form@bab` (e.g. `找@4`) when a form has several senses. A word may appear in several themes. `npm run content` fails on a form that is not in the lexicon and warns on a theme with fewer than 5 words.
