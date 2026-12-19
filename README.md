# 字路 Zìlù

Platform belajar bahasa Mandarin yang interaktif untuk pelajar **時代華語 1 (Modern Chinese 1, Taiwan)**, Bab 0–8. Fokusnya membaca teks orisinal, latihan bervariasi, dan pengulangan berjarak — bukan buku digital.

- Hanzi Tradisional sebagai default, dengan pilihan Sederhana.
- Penjelasan, arti kata, dan instruksi dalam bahasa Indonesia.
- Berjalan sepenuhnya di browser: offline (PWA), progres disimpan lokal, bisa diekspor/diimpor.
- Tanpa layanan berbayar.

## Development

```bash
npm install
npm run content:check   # validate content (must end with 0 galat)
npm run dev             # builds nothing; run `npm run content` first
npm test
npm run build           # content + typecheck + production build into dist/
```

Documentation:
- `docs/STATUS.md` — implementation status, open issues, next step (read this first)
- `docs/DECISIONS.md` — technical decisions
- `docs/CONTENT_GUIDE.md` — how to write lexicon, grammar and texts
- `NOTICE.md` — third-party data and licences
