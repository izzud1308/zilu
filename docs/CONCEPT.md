<!-- Exported from the concept document (Claude Doc). Source of truth for scope. -->

# Konsep platform belajar Mandarin 時代華語 1

2026-12-19 · @izzud

## Ringkasan

Platform ini adalah “pelatih membaca dan mengingat” untuk 時代華語 1 Bab 0–8, bukan buku digital. Setiap hari ia memilihkan apa yang perlu kamu ulang, baca, dan latih, berdasarkan apa yang sudah dan belum kamu kuasai. Nama kerja: **字路 Zìlù** (“jalan hanzi”), dengan cap 字 sebagai pengganti cap 知 di Knowledge Navigator.

Lima keputusan inti:

1. **Satu basis data kata menjadi pusat semuanya.** Isinya ±520 kata dari kartu Quizlet-mu ditambah celah yang ditemukan saat review. Setiap kata tahu bab asalnya, classifier-nya, dan kalimat-kalimat tempat ia muncul. Bacaan, latihan, dan kamus semuanya membaca dari sini.
2. **Bacaan bertingkat dengan kontrol kosakata yang ketat.** Mode Strict hanya memakai kata sampai bab yang kamu pilih. Mode Expanded boleh memuat maksimal 1 kata baru per 30–50 kata, dan setiap kata baru diberi glosarium.
3. **Setiap kata punya empat “jejak ingatan” yang dijadwalkan terpisah:** mengenali arti, mengingat hanzi, mendengar, dan nada. Kamu bisa hafal arti 買 tapi tetap tertukar nadanya dengan 賣; sistem melacak keduanya sendiri-sendiri.
4. **Latihan menuntut produksi, bukan menebak.** Kamu mengetik pinyin bernada, menyusun kalimat, mengoreksi kalimat yang salah, menulis goresan hanzi, dan menulis dikte. Pilihan ganda hanya dipakai di awal, saat kata baru pertama kali dikenalkan.
5. **Satu tombol “Mulai sesi”.** Sesi 5, 10, atau 15 menit disusun otomatis dari kata yang jatuh tempo, titik lemah, satu bacaan, dan satu pola grammar.

Desainnya mempertahankan kerangka Knowledge Navigator: kertas dan tinta, judul serif, garis tipis, top bar 56 px, dan tab bar di HP. Identitas warnanya diganti, dan ada tiga opsi palet di bagian UI/UX.

## Hasil review materi

Kurikulumnya terdiri dari 9 bab (Bab 0–8). Di dalamnya ada ±480 hanzi unik di 513 kartu, 40 pola grammar, 31 classifier ditambah 7 satuan waktu, serta sekitar 15 frasa siap pakai. Review mencakup ketiga PDF: textbook halaman 2–169 (Bab 1–8), workbook halaman 5–48 (termasuk tes TOCFL I), dan seluruh daftar tulis di buku hanzi. Saya juga mencocokkan semuanya dengan 10 set Quizlet-mu dan slide kelas.

### Sumber dan perannya

| Sumber | Isi yang dipakai | Catatan |
|---|---|---|
| Textbook 時代華語 1 | Daftar 生詞 per dialog, 40 pola 語法 beserta struktur, nama tokoh, tema bab | Bab 0 tidak ada di PDF ini |
| Workbook | Format soal (聲調辨識, 句子重組, 完成對話, 圖片描述, dll.), tes TOCFL I | Formatnya ditiru di mode ujian |
| Buku hanzi 漢字習寫本 | 278 hanzi wajib tulis (276 unik) beserta radikal 部首 tiap hanzi | 快 dan 高 tercantum dua kali (Bab 2/6, Bab 6/8) |
| 10 set Quizlet | 513 kartu: kata, pinyin, arti dalam bahasa Indonesia | Fondasi basis data kata |
| Slide kelas | Hewan, perabot, tempat, olahraga, pakaian, sifat fisik | Diberi label “materi kelas” |

### Peta grammar per bab

| Bab | Pola (urut seperti di buku) |
|---|---|
| 1 | 叫/姓/是 + N · 很/不 + Vs · pertanyaan 嗎 · pertanyaan singkat 呢 · struktur S-V-O |
| 2 | Menyebut waktu (月/號, 星期, 點/分) · posisi kata waktu (S + waktu + V) · 有/沒有 · 的 kepemilikan (dihilangkan untuk hubungan dekat: 我媽媽) · posisi Vaux 要 · pertanyaan A-不-A |
| 3 | Nu + M + N dan 幾 + M · S + 送 + IO + DO · 這/那/哪 + Nu + M + N · 的 sebagai penanda modifier (Vs的N; 的 hilang setelah Vs satu suku kata; N boleh dihilangkan: 大的) · 都 |
| 4 | Objek sebagai topik (+ 都 untuk topik jamak) · 也 (subjek sama / berbeda) · 太…了 · sistem bilangan (百, 千, 萬, 零) · 多 “lebih dari” (Nu + 多 + M + N vs Nu + M + 多) |
| 5 | 在 + tempat (sebagai verba) · 在 + tempat + V · 吧 saran · N + kata arah (上面, 裡面…) sebagai tempat · kalimat eksistensial (Tempat + 有 + N) |
| 6 | 會 (keterampilan yang dipelajari) · komplemen 得: S V得 Vs / S V O V得 Vs / O sebagai topik / S的O V得 · 有(一)點(兒) + Vs · 可以 (saran dan izin) |
| 7 | 從/到 + tempat + 來/去 (+ tujuan) · cara pergi: 怎麼去, 坐 X 去, 走路去 · 了 perubahan keadaan (Vs 了; (Vaux) V 了) · V(O) sebagai topik · 又…又… |
| 8 | 好/難 + V (好吃/難吃, 好學/難學…) · 因為…所以… · 吧 dugaan · VV看 · 快(要)/要…了 |

Ada tiga pasangan yang paling mudah tertukar, sehingga perlu modul perbandingan khusus:

- **吧 di Bab 5 vs Bab 8:** 吧 pertama berarti saran, yang kedua berarti dugaan yang minta konfirmasi.
- **Tiga 了 yang berbeda:** 太…了 (Bab 4), 了 perubahan keadaan (Bab 7), dan 快要…了 (Bab 8).
- **的 vs 得:** keduanya dibaca de, tapi fungsinya berbeda.

### Classifier dan satuan

| Classifier | Dipakai untuk | Bab |
|---|---|---|
| 個 | orang, kue, hadiah, teman (umum) | 3 |
| 本 | buku, majalah | 3 |
| 朵 · 枝 · 件 · 種 | bunga · pena, pensil · baju · jenis | 3 |
| 塊 / 元 | uang | 3 |
| 位 | orang (sopan) | 4 |
| 杯 · 瓶 · 碗 | gelas · botol · mangkuk | 4 |
| 家 | restoran, toko, bioskop, hotel, perusahaan | 4 |
| 張 | meja, kursi, tempat tidur, sofa, peta, lukisan | 5 |
| 棟 · 間 | bangunan · kamar, dapur | 5 |
| 隻 · 台 · 頭 · 匹 | hewan kecil · TV, kulkas, AC · babi, sapi, gajah · kuda | 5 (頭 dan 匹 dari slide kelas) |
| 部 · 支 · 輛 · 首 | film, komputer · ponsel · kendaraan · lagu | 6 |
| 條 · 封 · 架 | jalan, jalur MRT, ikan; Bab 8: rok, celana · surat · pesawat | 7 |
| 雙 · 樓 · 公斤 / 斤 | sepatu, kaus kaki · lantai · kilogram / kati | 8 |
| 點 · 分 · 號 · 月 · 歲 · 天 · 年 | satuan waktu dan usia | 2, 4, 8 |

### Fonetik yang harus dilatih secara eksplisit

- **Perubahan nada:** 一 (yī / yí / yì) dan 不 (bù / bú), seperti di buku: yí ge, bú yào. Juga nada 3 + nada 3 (你好 ní hǎo). Pinyin di platform menampilkan bunyi yang benar-benar diucapkan, dan bentuk kamusnya tersedia di kartu kata.
- **Nada netral:** 們, 子, 的, 得, 了, 嗎, 呢, 吧, dan suku kedua 媽媽, 謝謝.
- **Bacaan versi Taiwan dari buku:** 星期 xīngqí, 誰 shéi, 這/那/哪 zhèi/nèi/něi, 和 hé/hàn. Akhiran 兒 (一點兒, 哪兒) diajarkan berdampingan dengan 哪裡.
- **Homofon dalam materi:** 支 / 枝 / 隻 / 汁 (zhī) · 在 / 再 (zài) · 的 / 得 (de) · 他 / 她 (tā). Pasangan beda nada: 買 mǎi / 賣 mài · 水 shuǐ / 睡 shuì · 有 yǒu / 又 yòu · 幾 jǐ / 機 jī · 四 sì / 十 shí.
- **Bentuk varian:** 臺/台, 姐/姊, 曬/晒, 週/周. Keduanya diterima sebagai jawaban benar.
- **Hanzi yang mirip bentuknya:** 白/百, 午/牛, 大/太/天, 日/目, 人/入/八, 買/賣/貴 (keluarga 貝), 他/她/妳, 今/令. Pasangan-pasangan ini menjadi sumber pengecoh di latihan.

### Temuan yang memengaruhi desain

1. **Kata yang muncul di buku tapi belum ada di Quizlet:** 13 kata berpola 好/難 di grammar Bab 8 (難吃, 難喝, 難看, 好聽, 難聽, 好唱, 難唱, 好學, 難學, 好找, 難找, 好騎, 難騎), 三明治 (latihan Bab 6), dan beberapa nama di latihan (小美, 小明, 李家朋). Semuanya masuk ke basis data kata dengan label “dari grammar/latihan”.
2. **Bab kata di Quizlet kadang berbeda dengan buku.** Contohnya 手機 ada di set L2, padahal buku baru memasukkannya ke daftar kosakata resmi di Bab 6 (di Bab 2 ia hanya muncul sebagai catatan di contoh grammar). Karena itu tiap kata menyimpan dua label: “pertama kamu temui” dan “bab resmi”. Mode Strict memakai yang paling awal.
3. **Kartu gabungan seperti 隻貓, 張床, 打網球 dipecah di basis data** menjadi kata (貓) + pasangan classifier (隻) atau pasangan verba (打). Tampilan kartunya tetap utuh sebagai frasa contoh.
4. **Bab 0 hanya ada di buku hanzi dan Quizlet.** Bab ini diperlakukan sebagai “Dasar”: angka, kata ganti, sapaan, dan nada.
5. **Textbook menyertakan versi aksara sederhana** untuk setiap teks. Platform menampilkan simplified lewat konversi otomatis, ditambah daftar cek manual untuk kasus satu-ke-banyak (臺/台→台, 裡→里, 點→点).

## Konsep produk

字路 adalah tempat kamu membaca Mandarin yang benar-benar bisa kamu baca, lalu mengingatnya lewat latihan yang memaksa otak mengeluarkan jawaban. Ukuran keberhasilannya bukan banyaknya halaman yang dibuka. Ukurannya adalah berapa banyak kata yang masih kamu ingat sebulan kemudian, dan berapa persen teks baru yang bisa kamu pahami tanpa bantuan.

### Untuk siapa

Mahasiswa yang belajar 時代華語 1 di kelas Taiwan dan memakai Quizlet. Waktu belajarnya pendek dan terpotong-potong, di HP dan laptop. Bahasa antarmukanya Indonesia, dan materinya hanzi tradisional dengan pinyin standar Taiwan.

### Prinsip

1. **Bacaan adalah panggungnya.** Sama seperti di Knowledge Navigator pencarian menjadi kontrol terbesar, di sini teks hanzi selalu menjadi elemen terbesar di layar. Tombol dan panel menyingkir.
2. **Tinta dan pensil.** Ini metafora yang diambil dari Knowledge Navigator dan diberi makna baru. Kata yang masih dipelajari bergaris pensil (putus-putus), kata yang sudah dikuasai bertinta (tanpa tanda), dan kata baru diberi stabilo. Jadi kamu bisa melihat status hafalanmu langsung di dalam teks.
3. **Setiap jawaban memberi data.** Salah nada, salah hanzi, dan salah urutan dicatat sebagai jenis kesalahan yang berbeda. Tiap jenis menghasilkan latihan lanjutan yang berbeda pula.
4. **Sesedikit mungkin keputusan untukmu.** Tombol utama selalu “Mulai sesi”. Memilih bab sendiri tetap bisa, tapi itu jalur kedua.
5. **Jujur soal sumber.** Tiap kata mencantumkan asalnya: textbook Bab N, buku hanzi, slide kelas, atau “dari bacaan”. Teks buatan platform diberi label “bacaan orisinal”, meniru label provenance di Knowledge Navigator.

### Pembeda dari buku digital atau kamus

| Buku digital / kamus | 字路 |
|---|---|
| Dialog buku yang sama dibaca berulang-ulang | Bacaan baru tiap sesi, selalu di dalam kosakata yang sudah kamu kenal |
| Kamu sendiri yang memutuskan apa yang diulang | Jadwal ulangan dihitung per kata dan per keterampilan |
| Satu status “hafal” per kata | Arti, hanzi, bunyi, dan nada dilacak terpisah |
| Grammar berupa penjelasan | Grammar berupa pola yang dilatih dan muncul lagi di bacaan |
| Latihan pilihan ganda | Ketik, susun, koreksi, tulis goresan, dikte |
| Progres berupa daftar bab yang sudah selesai | Progres berupa persentase teks yang bisa kamu baca dan kata yang masih kuat diingat |

### Fitur tambahan yang saya usulkan

- **Tes penempatan 5 menit di awal.** Bab 0–3 sudah kamu pelajari, jadi platform tidak boleh menyuruhmu mengulang dari nol. Tes singkat ini menandai kata yang sudah kuat.
- **“Hari ini di kelas”.** Kamu memilih bab dan topik yang baru diajarkan dosen, atau memotret slide. Sesi minggu itu lalu diberi bobot lebih ke materi tersebut.
- **Peta keluarga hanzi.** Radikal dari buku hanzi dipakai untuk mengelompokkan hanzi. Contohnya 女: 她 妳 姓 姐 好 媽 妹 奶, dan 貝: 買 賣 貴 貨. Ini membantu mengingat dan membedakan hanzi yang mirip.
- **Cerita bersambung.** Tokoh buku (李中明 dari Indonesia, 王宜文, 小林友美, 高家樂, 國安, 元真) muncul di bacaan orisinal yang alurnya berlanjut dari bab ke bab. Kamu jadi punya alasan untuk terus membaca.
- **Skor keterbacaan.** Saat memilih bacaan, kamu bisa melihat persentase kata yang sudah kamu kuasai di teks itu, misalnya “Kamu bisa membaca 96% teks ini”.

## Metodologi belajar

Metodenya menggabungkan empat hal yang terbukti efektif dalam riset belajar bahasa:

- **Input yang bisa dipahami:** kamu membaca teks yang hampir semuanya sudah kamu kenal.
- **Latihan mengingat (retrieval):** menjawab dari ingatan, bukan membaca ulang.
- **Pengulangan berjarak (SRS):** kata diulang tepat sebelum lupa.
- **Interleaving:** materi dari beberapa bab dicampur saat diulang.

Semua keputusan teknis di dokumen ini mengikuti keempat hal tersebut.

### 1. Bacaan dengan cakupan kata 95–98%

Patokan yang umum dipakai riset membaca bahasa kedua: teks bisa dinikmati tanpa kamus kalau sekitar 95–98% katanya sudah dikenal. Karena itu:

- **Mode Strict menjamin 100%** kata berasal dari Bab 0 sampai bab pilihanmu. Bacaan ini untuk melancarkan membaca dan menguatkan ingatan.
- **Mode Expanded menargetkan 96–98%.** Kata baru diberi stabilo dan glosarium, dan setiap kata baru muncul minimal 3 kali di teks itu supaya sempat menempel.
- **Skor keterbacaan dihitung dari status hafalanmu sendiri,** bukan hanya dari nomor bab.

### 2. Satu kata, lima jejak ingatan

| Jejak | Pertanyaannya | Contoh soal |
|---|---|---|
| Arti (R) | Lihat hanzi, apa artinya? | 貴 → mahal |
| Hanzi (P) | Dari arti, bisa memunculkan hanzi? | “murah” → susun atau ketik 便宜 |
| Bunyi (A) | Dengar audio, kata apa itu? | (audio) piányi → 便宜 |
| Nada (T) | Lihat hanzi, bagaimana pinyin dan nadanya? | 買 → mǎi (bukan mài) |
| Tulis (W) | Bisa menulis goresannya? | Khusus 276 hanzi di buku hanzi |

Setiap jejak punya jadwal ulang sendiri dengan algoritma **FSRS** (algoritma modern yang kini bisa dipilih di Anki sebagai pengganti SM-2). Status sebuah kata adalah gabungan dari jejak-jejaknya:

- **Baru:** belum pernah dikenalkan.
- **Sedang dipelajari (pensil):** sudah dikenalkan, tapi minimal satu jejak R, P, atau T masih lemah.
- **Dikuasai (tinta):** jejak R, P, dan T masing-masing bisa bertahan lebih dari 21 hari, dan nadanya benar 3 kali berturut-turut.
- **Kembali ke pensil:** kalau kamu gagal mengingat kata yang sudah dikuasai, statusnya turun lagi. Mengetuk kata di bacaan untuk melihat artinya juga dihitung sebagai sinyal lupa ringan.

### 3. Urutan dalam satu bab: Kenali → Pahami → Baca → Gunakan → Cek

1. **Kenali.** Kata baru dikenalkan 5–7 sekaligus: hanzi, audio, satu kalimat contoh, keluarga hanzi, dan pasangan classifier. Batas default 12 kata baru per hari.
2. **Pahami.** Satu pola grammar dijelaskan dalam satu layar, lalu langsung diikuti 4–6 drill pendek.
3. **Baca.** 2–3 bacaan Strict yang memakai kata dan pola baru tadi.
4. **Gunakan.** Latihan produksi: susun kalimat, terjemahkan, lengkapi dialog, koreksi kesalahan.
5. **Cek.** Kuis campuran 10 soal dengan format workbook. Skor di atas 80% menandai bab “siap”. Bab berikutnya tetap bisa dibuka kapan saja; skor hanya memberi saran, bukan kunci.

### 4. Ulangan dicampur, materi baru difokuskan

Saat pertama dikenalkan, pola dan kata dilatih per bab supaya fokus. Saat diulang, soal dari bab yang berbeda dicampur. Ini memaksamu memilih pola yang tepat (吧 saran atau dugaan? 的 atau 得?), bukan sekadar mengulang pola terakhir yang dipelajari.

### 5. Kesalahan dicatat menurut jenisnya

| Jenis kesalahan | Contoh | Respons platform |
|---|---|---|
| Nada | mài untuk 買 | Drill pasangan nada (買/賣) + latihan dengar |
| Hanzi mirip | 百 untuk 白 | Kartu banding berdampingan + keluarga radikal |
| Homofon | 再 untuk 在 | Latihan isi kalimat berpasangan |
| Classifier | 一個書 | Drill pasangan M + N |
| Urutan kata | 我去學校八點 | Kartu pola posisi kata waktu + susun ulang |
| Pola grammar | 這件衣服太貴。 (tanpa 了) | Kartu perbandingan pola + 3 drill |

Semua kesalahan masuk ke mode **Fokus Kelemahan** dan mengisi 20–30% dari setiap sesi otomatis.

### 6. Mendengar dan berbicara

- Setiap kalimat bisa diputar dengan kecepatan 0,6×, 0,8×, atau 1×.
- **Shadowing:** dengar kalimat, ucapkan ulang, lalu nilai sendiri dengan “pas”, “hampir”, atau “belum”. Penilaian otomatis lewat pengenalan suara browser masih eksperimen, karena dukungan zh-TW berbeda-beda antarperangkat.
- **Dikte:** dengar kalimat, lalu ketik pinyin atau hanzinya.

Kombinasi ini melatih bunyi dan nada, dua jejak yang paling sering terlewat kalau belajar hanya dengan flashcard.

## Strategi konten

Targetnya sekitar 110 bacaan orisinal: 12 per bab untuk Bab 1–8, 6 bacaan mikro untuk Bab 0, dan 8 bacaan ulangan panjang. Sepertiga bacaan punya versi Expanded. Dialog dan contoh di buku tidak disalin; buku hanya dipakai sebagai kurikulum (daftar kata, pola, dan tema).

### Campuran jenis teks per bab

| Jenis | Per bab | Contoh untuk Bab 5 (我的錢包在哪裡) |
|---|---|---|
| Dialog sehari-hari | 3 | Mencari kunci sebelum berangkat kuliah |
| Cerita atau narasi | 2 | Hari Minggu 中明 di asrama |
| Deskripsi | 2 | Kamar 宜文 dan kafe dekat kampus |
| Pesan chat LINE | 1 | "妳在哪裡？我在咖啡廳旁邊。" |
| Catatan harian (pengalaman pribadi) | 1 | Hari pertama pindah kamar |
| Realia | 1 | Denah lantai, papan petunjuk, iklan sewa kamar |
| Cerita bersambung | 1 | Episode 5 dari kisah 中明 di Taiwan |
| Teks ulangan | 1 | Gabungan Bab 1–5, 200–300 字 |

Panjang teks naik bertahap. Bab 1–2 berisi 40–80 字 per teks, Bab 3–5 berisi 80–160 字, dan Bab 6–8 berisi 120–300 字. Kalimat di Bab 1–3 dibatasi maksimal 15 字.

### Strict vs Expanded

|  | Strict | Expanded |
|---|---|---|
| Kosakata | 100% dari Bab 0 sampai bab pilihan | 96–98% dikenal, kata baru maksimal 1 per 30–50 kata |
| Kata baru | Tidak ada | Distabilo, diberi glosarium, muncul minimal 3 kali |
| Grammar | Hanya pola sampai bab itu | Sama; pola dari bab berikutnya tidak dipakai |
| Tujuan | Kelancaran membaca dan penguatan ingatan | Menambah kosakata dari konteks |

Kata baru di mode Expanded tidak dipilih acak. Prioritasnya: kata dari slide kelas, kata dari latihan buku yang belum ada di daftar, lalu kata frekuensi tinggi yang cocok dengan tema bab.

### Segmentasi dan anotasi

Setiap bacaan disimpan sebagai daftar token, bukan teks polos. Satu token sama dengan satu kata menurut basis data kata. Partikel 的, 得, 了, dan 嗎 menjadi token sendiri, dan angka + classifier ditandai sebagai satu frasa. Setiap token menyimpan:

- **Pinyin sesuai konteks,** dengan perubahan nada 一 dan 不 sudah diterapkan (yì zhāng, bú yào). Bentuk kamusnya juga disimpan.
- **Arti dalam kalimat ini,** yang bisa berbeda dari arti umum. Contohnya 好 di 好熱 berarti “sangat”, bukan “baik”; 還 bisa berarti “masih” atau “juga”; 找 bisa berarti “mencari”, “memberi kembalian”, atau “mengunjungi”.
- **Tautan ke kata induk dan pola grammar yang dipakai,** supaya mengetuk 跑得很快 membuka kartu pola 得.

Contoh data satu frasa:

### Contoh bacaan (Bab 5, Strict, 108 字)

**中明的房間**

我叫李中明，我是印尼人。現在我在台灣，每天都有中文課。我的房間不大，可是很漂亮。房間裡有一張床、一張桌子跟兩張椅子。桌子上面有很多書，有中文書，也有英文書。我的手機常常不在桌子上，在床上。週末我不去學校，我喜歡在房間裡聽音樂、看書。我很喜歡我的房間。

Bacaan ini melatih pola Bab 5 (在 + tempat, Tempat + 有 + N, kata arah 上面 dan 裡) bersama kata dari Bab 1–4. Pertanyaan pemahaman sesudahnya:

1. 中明是哪國人？ (jawab singkat)
2. 房間裡有幾張椅子？ (jawab singkat)
3. Benar atau salah: 中明的手機常常在桌子上。
4. 週末中明喜歡做什麼？ (jawab dengan pinyin atau hanzi)
5. Tulis 2 kalimat tentang kamarmu dengan pola 房間裡有…。

### Contoh kartu pola (Bab 6, komplemen 得)

**Struktur.** S + V + 得 + (很) + Vs. Contoh: 他跑得很快。

**Fungsi.** 得 menilai cara atau hasil sebuah tindakan (cepat, bagus, lambat), bukan tindakannya.

**Kalau ada objek**, kata kerjanya diulang atau objeknya dijadikan topik. Ketiga kalimat ini sama benarnya:

- 他說中文說得很好。
- 他中文說得很好。
- 他的中文說得很好。

**Jangan tertukar.**

- 他很快 berarti “dia (orangnya) cepat”, sedangkan 他跑得很快 berarti “larinya cepat”.
- 的 dipakai sebelum kata benda (好吃的蛋糕), 得 dipakai sesudah kata kerja (做得很好).

**Kesalahan umum.**

- Salah: 他說中文得很好。 Benar: 他說中文說得很好。
- Salah: 他跑得快很。 Benar: 他跑得很快。
- Salah: 他跑的很快。 (得 tertukar dengan 的. Kesalahan ini sering terlihat di tulisan santai, tapi dianggap salah di ujian.)

**Drill (6 soal).** Isi 得 atau 的, susun ulang kalimat, ubah kalimat menjadi versi dengan objek, dan terjemahkan. Contoh terjemahan: “Adik perempuanku menyanyi dengan bagus.” → 我妹妹唱歌唱得很好。

### Jaminan kualitas

1. **Brief per bacaan:** bab, jenis teks, pola target, 3–5 kata wajib, dan panjang.
2. **Penulisan** langsung dalam format token.
3. **Validator otomatis.** Menolak teks yang memuat:
  - kata di luar bab (Strict),
  - pasangan classifier yang tidak ada di tabel,
  - pola target yang tidak muncul,
  - aksara simplified,
  - tanda baca setengah lebar,
  - perubahan nada yang salah.

4. **Review kealamian oleh pemeriksa kedua yang terpisah.** Rubriknya: apakah penutur asli Taiwan akan berkata begini, apakah sesuai level, dan apakah arti kontekstualnya benar.
5. **Tombol “kalimat ini aneh”** di setiap kalimat, untukmu atau dosen. Kalimat yang ditandai masuk antrian revisi.
6. **Pemeriksaan sampel oleh penutur asli (opsional):** dosen atau teman Taiwan memeriksa 10% bacaan per bab.

## Sistem latihan

Ada 20 tipe latihan dalam 5 keluarga. Hanya 4 yang memakai pilihan, dan pilihan itu hanya muncul di tahap awal atau sebagai langkah pertama sebelum mengetik. Setiap kata naik “tangga” dari mengenali, ke menyusun, ke mengetik, sampai memakainya di kalimat. Kata baru dimulai dari anak tangga bawah, lalu naik setelah dijawab benar dua kali.

### Tipe latihan

| Keluarga | Latihan | Bentuk jawaban | Contoh |
|---|---|---|---|
| Kata | Hanzi → arti | Pilih (tahap awal), lalu ketik arti | 貴 → “mahal” |
| Kata | Arti → hanzi | Susun dari ubin komponen, lalu ketik via IME | “murah” → 便宜 |
| Kata | Pinyin → hanzi | Ketik hanzi atau pilih dari 4 hanzi homofon | zhī (ponsel) → 支, bukan 枝/隻/汁 |
| Kata | Hanzi → pinyin bernada | Ketik dengan angka nada (mai3) atau tombol nada | 買 → mǎi |
| Kata | Pasangan classifier | Ketik M untuk N, atau N untuk M | 一__電腦 → 部 |
| Kata | Tulis goresan | Gambar goresan di layar, dinilai per goresan | Khusus 276 hanzi buku hanzi |
| Bunyi | Kenali nada | Ketuk nada tiap suku kata yang didengar | (audio) → ①③ |
| Bunyi | Pasangan minimal | Dengar, pilih satu dari dua | mǎi / mài, shuǐ / shuì |
| Bunyi | Dikte | Dengar kalimat, ketik pinyin atau hanzi | 我從家走路去學校。 |
| Bunyi | Listening comprehension | Jawab singkat atau benar/salah | Dialog 30 detik, 3 pertanyaan |
| Bunyi | Shadowing | Ucapkan ulang, nilai sendiri | Kecepatan 0,8× lalu 1× |
| Kalimat | Susun ulang kalimat (句子重組) | Seret ubin kata | 到/去/他家/怎麼/你 |
| Kalimat | Isi titik-titik | Ketik, tanpa pilihan | 他跑__很快。 → 得 |
| Kalimat | Koreksi kesalahan | Ketuk kata yang salah, lalu perbaiki | 我去學校八點。→ 我八點去學校。 |
| Kalimat | Lengkapi kalimat | Lanjutkan dengan pola yang diminta | 因為今天很熱，所以… |
| Kalimat | Pilih pola grammar | Pilih pola yang tepat, lalu tulis kalimatnya | 吧 saran vs 吧 dugaan |
| Kalimat | Terjemahan ID → ZH | Ketik atau susun ubin | “Saya agak lapar.” → 我有點兒餓。 |
| Kalimat | Terjemahan ZH → ID | Ketik bebas, dinilai dengan kata kunci | 捷運又快又方便。 |
| Teks | Pemahaman bacaan | Jawab singkat, benar/salah, urutkan kejadian | 3–5 soal per bacaan |
| Teks | Lengkapi dialog (完成對話) | Isi baris yang hilang | Format workbook |

Mode ujian menambahkan format workbook dan TOCFL apa adanya: 聲調辨識, 選出正確的發音, 聽短文回答問題 (O/X), 寫出漢語拼音和聲調, 寫出中國字, 圖片描述, dan 閱讀測驗.

### Cara menilai jawaban yang diketik

- **Normalisasi dulu.** Tanda baca, spasi, dan huruf lebar penuh atau setengah disamakan. Varian 臺/台, 姐/姊, 週/周 diterima. Pinyin boleh ditulis dengan tanda nada (mǎi) atau angka (mai3), dan nada netral boleh 5 atau tanpa angka.
- **Banyak jawaban acuan.** Setiap soal terjemahan menyimpan 2–5 versi benar, misalnya 我有點餓 / 我有一點兒餓 / 我有一點餓.
- **Nilai parsial per token.** Jawaban dibandingkan per kata, sehingga feedback-nya spesifik, misalnya “urutan 八點 salah” atau "得 tertukar dengan 的". Tidak sekadar “salah”.
- **Salah nada dicatat terpisah.** Kalau hanzinya benar tapi nadanya salah, jejak Nada turun sementara jejak Hanzi tetap aman.
- **Penilaian AI hanya cadangan (fase 4, opsional).** Kalau jawaban terjemahan tidak cocok dengan acuan mana pun, kamu bisa minta penilaian AI. Hasilnya ditampilkan sebagai “pensil” (belum pasti) sampai kamu terima.

### Umpan balik setiap soal

Setelah menjawab, kamu melihat:

- jawabanmu dengan bagian yang salah ditandai,
- jawaban benar beserta audio,
- satu kalimat penjelasan dalam bahasa Indonesia,
- tautan ke kartu kata atau pola terkait.

Tombol “Aku sebenarnya tahu” bisa membatalkan penalti kalau ternyata itu salah ketik. Tombol ini dibatasi supaya tidak dipakai untuk menipu diri sendiri.

## Mode belajar dan sesi otomatis

Ada sepuluh mode, tapi kamu tidak perlu memilihnya setiap hari. Tombol “Mulai sesi” di Beranda menyusun sesi 5, 10, atau 15 menit secara otomatis. Mode lain hanya untuk saat kamu punya tujuan khusus.

### Mode

| Mode | Kapan dipakai | Isinya |
|---|---|---|
| Sesi Hari Ini (default) | Setiap hari, tanpa berpikir | Campuran otomatis, lihat tabel di bawah |
| Belajar per Bab | Saat dosen membuka bab baru | Kenali → Pahami → Baca → Gunakan → Cek |
| Ulang Cepat | 3–5 menit, misalnya di MRT | Hanya kata yang jatuh tempo, satu tangan, tanpa mengetik panjang |
| Fokus Kelemahan | Setelah minggu yang berat | Kata dan pola dengan kesalahan terbanyak, dikelompokkan per jenis kesalahan |
| Imersi Bacaan | Saat santai | Bacaan bersambung dengan skor keterbacaan; latihan hanya setelah selesai |
| Dengar Saja | Jalan kaki, layar mati | Kalimat diputar: hanzi → jeda → arti. Bisa dikendalikan dari layar kunci |
| Latihan Grammar | Pola terasa goyah | Kartu pola + drill bertingkat per pola, termasuk modul perbandingan |
| Penguasaan Kosakata | Mengejar kata pensil | Semua jejak lemah, termasuk tulis goresan |
| Campuran | Ulangan lintas bab | Soal acak dari bab yang kamu pilih |
| Persiapan Ujian | 1–2 minggu sebelum kuis atau ujian | Simulasi format workbook dan TOCFL berwaktu, lalu laporan per bagian |

### Isi sesi otomatis

| Bagian | 5 menit | 10 menit | 15 menit |
|---|---|---|---|
| Kata jatuh tempo (SRS) | 60% | 45% | 35% |
| Titik lemah | 20% | 20% | 20% |
| Kata baru | 20% (maks. 3) | 15% (maks. 5) | 15% (maks. 7) |
| Bacaan pendek + 2 soal | – | 20% | 20% |
| Satu pola grammar | – | – | 10% |

Cara mesin sesi memilih isi:

1. Hitung semua jejak yang jatuh tempo hari ini dan urutkan dari yang paling mungkin terlupa.
2. Ambil titik lemah, yaitu 3 kesalahan terbaru per jenis.
3. Tambahkan kata baru dari bab “Hari ini di kelas” (jika diisi) atau dari bab berikutnya di jalur belajarmu. Kata baru tidak ditambahkan kalau tumpukan ulangan sedang lebih dari 80 item.
4. Pilih bacaan dengan skor keterbacaan tertinggi yang belum pernah kamu baca dan yang memuat banyak kata jatuh tempo. Membacanya sekaligus menjadi ulangan.
5. Selang-seling: tidak boleh ada dua soal bertipe sama berturut-turut, dan tidak boleh ada kata yang sama dalam 4 soal berturut-turut.
6. Kalau waktu sudah habis tapi soal belum selesai, sesi berhenti di soal yang sedang dikerjakan. Sisanya kembali ke antrian, tanpa penalti.

Akhir sesi menampilkan ringkasan tiga baris: kata yang naik ke tinta, kesalahan terbesar hari itu, dan saran sesi berikutnya. Tidak ada streak yang membuatmu merasa bersalah. Yang ditampilkan hanya “minggu ini kamu belajar 4 dari 7 hari”.

## Arsitektur informasi

Navigasi punya lima tujuan, yang menjadi top bar di laptop dan tab bar di HP. Kosakata dan grammar disatukan di bawah Kamus, supaya keduanya bisa dicari dari satu kotak (/).

| Rute | Layar |
|---|---|
| #/ | Hari ini |
| #/session?len=10 | Sesi berjalan |
| #/read · #/read/:textId | Perpustakaan · Pembaca |
| #/dict/word/:id · #/dict/grammar/:id | Kartu kata · Kartu pola |
| #/practice/:mode | Latihan per mode |
| #/lesson/:n | Belajar per Bab (jalur 5 langkah) |
| #/me · #/settings | Progres · Pengaturan |

## User flow

Alur utamanya satu putaran: soal, jawab, lalu jadwal diperbarui, berulang sampai waktu habis. Jalur baca di kanan juga mengisi antrian yang sama, karena kata yang kamu ketuk di bacaan dianggap belum kuat.

Tiga alur pendukung:

1. **Pertama kali dipakai.** Pilih bab yang sudah dipelajari, kerjakan tes penempatan 5 menit, dan status kata Bab 0–3 langsung terisi. Sesi pertama bisa dimulai dalam 7 menit.
2. **Bab baru di kelas.** Isi “Hari ini di kelas” dengan nomor bab. Jalur Belajar per Bab terbuka di langkah Kenali, dan sesi otomatis minggu itu memberi bobot lebih ke bab tersebut.
3. **Sebelum ujian.** Buka Persiapan Ujian, kerjakan simulasi berformat workbook, lalu lihat laporan per bagian. Tiap bagian yang lemah bisa langsung dibuka sebagai sesi Fokus Kelemahan.

## Konsep UI/UX

字路 memakai kerangka visual Knowledge Navigator hampir utuh: kertas gading, teks tinta, judul serif, garis tipis, dan kontrol yang ringkas. Yang diganti adalah warna identitas, ikon, dan komponen khusus bahasa. Dasarnya adalah source code repo (tokens.css, components.css, motion.css, home.css), spesifikasi UI_SPEC.md dan DESIGN_SYSTEM.md, serta situs live-nya.

### Yang dipertahankan dan diadaptasi

| Elemen | Knowledge Navigator | 字路 |
|---|---|---|
| Latar & permukaan | Gading #f8f7f2, kartu putih, garis tipis #e3e8e6 | Sama persis |
| Tipografi UI | IBM Plex Sans + Noto Sans TC, skala 12–44 px | Sama, ditambah skala khusus hanzi bacaan |
| Judul halaman | Noto Serif TC 32/42, beranda 44/56 | Sama; beranda memakai judul Mandarin: 今天讀什麼？ |
| Spasi & ukuran | Basis 4 px, top bar 56, kontrol 28/36/44, konten maks. 1200, bacaan maks. 680 | Sama |
| Navigasi | Top bar + garis aktif 2 px; tab bar di HP < 768 px | Sama, isinya diganti (lihat Arsitektur informasi) |
| Cap merek | Cap 知 di kotak hijau | Cap 字 dengan warna palet baru |
| Tinta & pensil | AI dashed (pensil) vs terkonfirmasi (tinta) | Kata sedang dipelajari (garis putus) vs dikuasai (tanpa tanda) |
| Stabilo | Kata yang cocok dengan pencarian | Kata baru di mode Expanded |
| Reference tag | 投影片 9 / 14 | Sumber kata: Bab 5 · 生詞 2, atau Slide kelas |
| Badge provenance | Official, Original, Synthetic | Buku, Kelas, Bacaan orisinal, Expanded |
| Stepper | Wizard kontribusi | Jalur bab: Kenali → Pahami → Baca → Gunakan → Cek |
| Viewer 3 kolom | Rail 200 · stage · info 320 | Daftar bagian · teks bacaan · panel kata |
| Command palette | / atau Ctrl K untuk mencari | / untuk kamus cepat (hanzi, pinyin, atau arti) |
| Gerak | Easing (.2,.75,.25,1) 160 ms, nv-arrive 200 ms, menghormati reduced motion | Sama, ditambah 3 animasi baru (di bawah) |

### Tiga opsi palet

Kontras dihitung terhadap latar gading #f8f7f2 dengan standar WCAG. Teks butuh minimal 4,5:1, dan tanda (ikon, garis) butuh minimal 3:1.

| Opsi | Warna aksi (teks/tombol) | Aksen sekunder | Kesan | Risiko |
|---|---|---|---|---|
| **A. 青花 Biru porselen (disarankan)** | #244B76 (8,4:1), hover #1C3C60 | Kesemek #A8501F untuk teks (5,1:1), #C8642D untuk tanda (3,7:1) | Tenang, cocok untuk membaca lama; menggemakan keramik biru-putih | Sedikit “korporat” bila aksen tidak dipakai |
| B. 朱砂 Merah cap | #962F22 (7,2:1) | Emas #8A6A12 (4,7:1) | Paling “Tionghoa”, cap 字 terasa otentik | Merah bentrok dengan warna “salah”, jadi status salah harus memakai ikon + amber |
| C. 墨竹 Bambu tinta | #56642A (6,0:1) | Kesemek #A8501F | Hangat dan natural | Masih terlalu dekat dengan hijau giok Knowledge Navigator |

Saran saya opsi A. Alasannya: biru tidak punya makna “benar” atau “salah”, sehingga warna status bisa bebas memakai hijau untuk benar dan merah-bata untuk salah tanpa membingungkan.

### Warna nada (opsional, default menyala)

| Nada | Warna | Kontras di gading |
|---|---|---|
| 1 (ā) | #B3261E merah | 6,1:1 |
| 2 (á) | #2E7D32 hijau | 4,8:1 |
| 3 (ǎ) | #1565C0 biru | 5,4:1 |
| 4 (à) | #7B1FA2 ungu | 7,7:1 |
| Netral | #6B6B6B abu | 5,0:1 |

Warna nada tidak pernah menjadi satu-satunya penanda. Tanda nada selalu ditulis, sehingga pengguna buta warna tetap bisa membacanya.

### Tipografi hanzi

- **Teks bacaan:** default Noto Serif TC 26/52 px (tinggi baris 2,0). Ruang ekstra ini untuk pinyin ruby 13 px di atas hanzi. Ukurannya bisa diatur 20–36 px.
- **Tiga gaya huruf** yang bisa dipilih: 明體 (Noto Serif TC), 黑體 (Noto Sans TC), dan 楷體 (LXGW WenKai TC, lisensi OFL). 楷體 paling dekat dengan bentuk tulisan tangan di buku hanzi, jadi dipakai juga di latihan goresan.
- **Hanzi di kartu kata:** 64–96 px serif, dengan pinyin dan arti di bawahnya dalam huruf sans.
- **Pinyin:** IBM Plex Sans dengan cadangan Noto Sans, supaya tanda ǚ dan ǜ tampil benar. Perlu diuji di HP.

### Layar kunci

1. **Beranda (Hari ini).** Kiri: judul serif 今天讀什麼？, tombol besar “Mulai sesi”, pilihan 5/10/15 menit, dan ringkasan jumlah kata yang jatuh tempo. Kanan: kartu Peta bab, pengganti Concept Atlas, berupa 9 node bab dengan cincin penguasaan. Bawah: tiga kolom, yaitu Lanjutkan bacaan, Kata yang hampir lupa, dan Pola minggu ini.
2. **Pembaca.** Tata letak tiga zona seperti viewer: rail berisi daftar paragraf dan progres, teks bacaan di tengah, panel kata di kanan. Bilah alat berisi tombol Pinyin, Terjemahan, dan Status kata yang bisa dinyalakan terpisah, ditambah kecepatan dan ukuran huruf. Audio ada di tiga tingkat: kata (di panel kata), kalimat (tombol di ujung tiap kalimat), dan seluruh bacaan (pemutar di bilah alat yang menyorot kalimat yang sedang dibacakan). Mengetuk kata membuka panel berisi pinyin kontekstual, arti di kalimat ini, arti umum, classifier, keluarga hanzi, sumber, dan tombol audio.
3. **Kartu kata dan kamus.** Hanzi besar, empat bar jejak ingatan (R/P/A/T, plus W bila ada), contoh dari bacaan yang sudah kamu baca, dan tombol “latih sekarang”.
4. **Kartu pola grammar.** Struktur ditampilkan sebagai tabel berwarna seperti buku (S + 在 + Tempat + V), fungsi dalam satu kalimat, 4 contoh, “jangan tertukar dengan…”, kesalahan umum, lalu tombol drill.
5. **Layar latihan.** Satu soal per layar, area jawaban besar, panel umpan balik meluncur dari bawah, dan bilah progres sesi tipis di atas.

### Gerak baru

- **Pensil menjadi tinta:** saat kata naik ke Dikuasai, garis putus-putusnya menyambung lalu memudar dalam 300 ms.
- **Sapuan stabilo:** kata baru di bacaan disapu stabilo sekali saat pertama tampil.
- **Umpan balik jawaban:** benar ditandai centang dan gerak naik 4 px. Salah ditandai getar halus 2 px dan garis merah-bata di token yang salah, tanpa kilatan merah penuh layar.

Semua gerak mati jika setelan perangkat meminta reduced motion.

### Ikon dan detail visual

- **Ikon:** Lucide diganti dengan Phosphor (regular) supaya identitasnya berbeda, ditambah ikon kustom untuk nada (ˉ ˊ ˇ ˋ) dan goresan.
- **Detail:** kertas kisi 田字格 tipis di latar latihan tulis, mengambil motif buku hanzi. Tidak ada emoji dan tidak ada gradien besar, sama seperti aturan Knowledge Navigator.

### HP (< 768 px)

- **Tab bar:** Hari ini · Baca · Latihan · Kamus · Saya.
- **Panel kata** menjadi bottom sheet setinggi setengah layar.
- **Target sentuh** minimal 44 px.
- **Ulang Cepat** bisa dipakai satu tangan dengan swipe: kanan berarti ingat, kiri berarti lupa, dan ketuk untuk membalik kartu.
- **Bacaan** default 28 px.

## Arsitektur teknis

Seluruh aplikasi berjalan statis di browser, tanpa server, sama seperti Knowledge Navigator. Konten divalidasi sebelum dirilis, sedangkan progresmu disimpan di perangkat. Dengan begitu aplikasi gratis di-hosting, bisa dipakai offline di MRT, dan datamu tidak keluar dari HP kecuali kamu mengekspornya.

### Stack

| Lapisan | Pilihan | Alasan |
|---|---|---|
| Kerangka | React 19 + Vite + TypeScript, routing hash | Sama dengan repo Knowledge Navigator, jadi pola kode dan token CSS bisa dipakai ulang |
| Gaya | Tailwind + tokens.css versi palet baru (prefiks zl-) | Struktur token tetap; cukup nilai warna dan ikon yang berganti |
| Komponen dasar | Radix (Dialog, Tabs, Switch, Dropdown) | Sudah dipakai di repo dan aksesibel |
| Penjadwal | ts-fsrs | Implementasi FSRS yang terawat untuk TypeScript |
| Penyimpanan | IndexedDB lewat Dexie + navigator.storage.persist() | Kuat untuk ribuan riwayat jawaban, dan tidak mudah terhapus |
| Offline | Service worker (vite-plugin-pwa) | Aplikasi dan semua bacaan tersimpan di cache |
| Audio | Web Speech API (suara zh-TW) → file MP3 pra-render bila tersedia | Gratis dulu, kualitas bisa naik tanpa mengubah kode pemutar |
| Goresan | hanzi-writer + data goresan | Kuis goresan per langkah; cakupan hanzi tradisional perlu dicek untuk 276 hanzi |
| Simplified | OpenCC (tw2s) saat build + daftar koreksi manual | Konversi dilakukan sekali, tidak membebani HP |

### Model data inti

- **Word:** id, hanzi, simplified, pinyin kamus, arti umum (ID), kelas kata, classifier pasangan, bab resmi, bab pertama ditemui, sumber, keluarga radikal, homofon, dan hanzi mirip.
- **Grammar:** id, bab, nama, struktur (slot), fungsi, contoh, pola pembanding, kesalahan umum, dan id drill.
- **Text:** id, bab, jenis, mode (strict/expanded), judul, kalimat → token. Setiap token menyimpan kata, pinyin kontekstual, arti kontekstual, dan id pola. Ada juga terjemahan per kalimat, soal, dan audio.
- **Exercise:** tipe, prompt, jawaban acuan (banyak), jejak yang dilatih, kata/pola terkait, dan pengecoh.
- **Progress (di perangkat):** per kata per jejak, yaitu stabilitas, kesulitan, jatuh tempo, dan riwayat. Ditambah log kesalahan (jenis + item), bacaan yang selesai, dan setelan.

Semua konten ditulis sebagai file teks di repo. Akibatnya setiap perubahan bacaan bisa dilacak lewat git, dan validator menolak rilis yang melanggar aturan kosakata.

## Roadmap implementasi

Setiap fase berakhir di gerbang yang bisa diperiksa, dan setiap fase sudah bisa dipakai tanpa menunggu fase berikutnya. Angka minggu di diagram adalah perkiraan.

1. **Fondasi data (minggu 1–2).**
  - Basis data kata: 513 kartu dinormalisasi, ditambah celah dari buku dan slide kelas, dan setiap kata diberi bab resmi serta classifier.
  - 40 kartu pola grammar beserta contoh orisinal, dan tabel classifier.
  - Validator berjalan.
  - Gerbang: semua data lolos validator, dan kamu memeriksa sampel 30 kata.

2. **Desain UI (minggu 2–3).**
  - Lima layar kunci (Hari ini, Pembaca, Kartu kata, Kartu pola, Latihan) di desktop dan HP, dibuat di kanvas Design.
  - Palet A/B/C diuji langsung pada layar Pembaca.
  - Gerbang: kamu menyetujui desainnya.

3. **MVP (minggu 4–7).**
  - Pembaca dengan panel kata, pinyin dan terjemahan yang bisa dinyalakan atau dimatikan terpisah, serta audio.
  - Kamus, SRS lima jejak, dan sesi otomatis.
  - 14 tipe latihan: semua tipe Kata dan Kalimat kecuali tulis goresan, ditambah pasangan minimal dan dikte.
  - Sekitar 50 bacaan untuk Bab 0–4, plus tes penempatan.
  - Gerbang: kamu memakainya sendiri selama 2 minggu dan mencatat masalahnya.

4. **Lengkap (minggu 8–11).**
  - Bacaan Bab 5–8 dan modul grammar lengkap dengan perbandingan pola.
  - Mode Persiapan Ujian format workbook/TOCFL, latihan tulis goresan, Dengar Saja, dan cerita bersambung.
  - Gerbang: simulasi ujian Bab 1–8 bisa dikerjakan dari awal sampai akhir.

5. **Lanjutan (minggu 12 dan seterusnya).** Audio neural pra-render, sinkronisasi antarperangkat, penilaian AI untuk terjemahan bebas, dan persiapan materi 時代華語 2.

Langkah pertama setelah dokumen ini disetujui adalah Fase 0. Fase ini tidak butuh coding UI, hanya data dan validator.

## Risiko dan keputusan

### Keputusan yang perlu kamu ambil

| Keputusan | Pilihan | Saran |
|---|---|---|
| Palet warna | A 青花 · B 朱砂 · C 墨竹 | A |
| Tempat platform hidup | Repo GitHub Pages (React + Vite + TS, seperti Knowledge Navigator) · artifact Claude | Repo: bisa offline di HP, kendali penuh, cocok untuk portofolio |
| Audio | Suara TTS browser (gratis, kualitas tergantung perangkat) · file audio neural zh-TW dibuat sekali (butuh akun layanan TTS, biaya kecil) | Mulai dari browser, sediakan slot file audio sejak awal |
| Nama | 字路 · 讀路 · 華語路 · usulanmu | 字路 |
| Materi kelas di mode Strict | Dihitung sebagai “sudah dipelajari” atau tidak | Dihitung, karena dosen mengajarkannya |
| Sinkronisasi antarperangkat | Lokal + ekspor/impor dulu · akun cloud sejak awal | Lokal dulu; sync di fase 4 |

### Risiko

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Kalimat bacaan orisinal kurang alami | Kamu meniru pola yang salah | Validator, reviewer kedua, tombol “kalimat aneh”, sampel penutur asli 10% |
| Bacaan hanzi dengan lebih dari satu lafal salah anotasi | Lafal salah ikut terhafal | Daftar 多音字 di materi dicek wajib: 樂 (快樂 lè / 音樂 yuè), 覺 (睡覺 jiào / 覺得 jué), 便 (便宜 pián / 方便 biàn), 還 (hái), 得 (de / dé), 了, 教 (教室 jiào), 和 (hé / hàn), 長 (cháng) |
| Suara TTS browser jelek atau beraksen daratan | Nada salah ditiru | Pilih suara zh-TW otomatis, peringatkan bila tidak ada, siapkan file audio |
| Data progres hilang saat cache browser dibersihkan | Riwayat SRS hilang | Cadangan otomatis mingguan ke file + tombol ekspor; persistent storage diminta ke browser |
| Volume konten (±110 bacaan) | Rilis molor | Dikerjakan per bab, MVP cukup Bab 1–4 |
| Hak cipta textbook | Tidak boleh mempublikasikan isi buku | Hanya daftar kata, nama pola, dan tema yang dipakai; dialog, audio, dan gambar buku tidak disalin |
| Fitur terlalu banyak | Platform tidak pernah selesai | Roadmap bertahap; setiap fase harus bisa dipakai sendiri |
