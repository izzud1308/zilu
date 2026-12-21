import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, DownloadSimple, UploadSimple, Trash } from '@phosphor-icons/react';
import { content } from '../lib/content';
import { useSettings, setSettings } from '../lib/settings';
import { chineseVoices, speak } from '../lib/speech';
import { downloadBackup, importProgress, resetProgress } from '../lib/backup';
import { requestPersistence } from '../lib/db';
import { Seg, Switch, toast, Ruby } from '../components/ui';

export function Settings() {
  const s = useSettings();
  const c = content();
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [usage, setUsage] = useState<string>('');
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const load = () => setVoices(chineseVoices());
    load();
    const t = setTimeout(load, 800);
    navigator.storage?.persisted?.().then(setPersisted).catch(() => {});
    navigator.storage?.estimate?.().then(e => setUsage(`${((e.usage ?? 0) / 1024 / 1024).toFixed(1)} MB`)).catch(() => {});
    return () => clearTimeout(t);
  }, []);
  const sample = c.sentences[1];
  return (
    <div className="zl-page zl-page--narrow">
      <a href="#/me" className="zl-btn zl-btn--ghost zl-btn--sm" style={{ marginBottom: 12 }}><ArrowLeft size={14} />Saya</a>
      <h1 className="display-l">設定</h1>
      <div className="zl-settings">
        <section>
          <h2 className="title-m">Aksara & tampilan</h2>
          <Row label="Aksara" hint="Tradisional mengikuti buku; Sederhana dibuat otomatis dengan OpenCC.">
            <Seg label="Aksara" value={s.script} onChange={v => setSettings({ script: v })} options={[{ value: 'trad', label: '繁體' }, { value: 'simp', label: '简体' }]} />
          </Row>
          <Row label="Gaya huruf hanzi" hint="楷體 paling dekat dengan tulisan tangan di buku hanzi.">
            <Seg label="Gaya huruf" value={s.hanziFont} onChange={v => setSettings({ hanziFont: v })} options={[{ value: 'serif', label: '明體' }, { value: 'sans', label: '黑體' }, { value: 'kai', label: '楷體' }]} />
          </Row>
          <Row label={`Ukuran hanzi bacaan: ${s.readerSize}px`}>
            <input type="range" min={20} max={36} step={2} value={s.readerSize} onChange={e => setSettings({ readerSize: Number(e.target.value) })} aria-label="Ukuran hanzi" />
          </Row>
          <Row label="Warna nada" hint="Tanda nada tetap ditulis, jadi warna tidak pernah menjadi satu-satunya penanda."><Switch checked={s.toneColors} onChange={v => setSettings({ toneColors: v })} label={s.toneColors ? 'Menyala' : 'Mati'} /></Row>
          {sample && <div className="zl-settings__preview" style={{ fontSize: s.readerSize }}>{sample.tokens.map((t, i) => t.p ? <span key={i} className="zl-zh">{t.t}</span> : <Ruby key={i} tok={t} pinyin={s.pinyin} />)}</div>}
          <Row label="Pinyin di bacaan"><Switch checked={s.pinyin} onChange={v => setSettings({ pinyin: v })} label={s.pinyin ? 'Tampil' : 'Sembunyi'} /></Row>
          <Row label="Terjemahan di bacaan"><Switch checked={s.translation} onChange={v => setSettings({ translation: v })} label={s.translation ? 'Tampil' : 'Sembunyi'} /></Row>
          <Row label="Gerak animasi"><Seg label="Gerak" value={s.motion} onChange={v => setSettings({ motion: v })} options={[{ value: 'system', label: 'Ikuti perangkat' }, { value: 'reduce', label: 'Kurangi' }]} /></Row>
        </section>
        <section>
          <h2 className="title-m">Audio</h2>
          <Row label="Suara" hint={voices.some(v => /TW/i.test(v.lang)) ? 'Suara zh-TW tersedia.' : 'Tidak ada suara zh-TW di perangkat ini; nada bisa sedikit berbeda dari pelafalan Taiwan.'}>
            <select className="zl-select" value={s.voiceURI ?? ''} onChange={e => setSettings({ voiceURI: e.target.value || undefined })}>
              <option value="">Otomatis (utamakan zh-TW)</option>
              {voices.map(v => <option key={v.voiceURI} value={v.voiceURI}>{v.name} · {v.lang}</option>)}
            </select>
            <button className="zl-btn zl-btn--secondary zl-btn--sm" onClick={() => speak('你好，我叫李中明。')}>Uji</button>
          </Row>
          <Row label="Kecepatan default"><Seg label="Kecepatan" value={s.speechRate} onChange={v => setSettings({ speechRate: v })} options={[{ value: 0.6, label: '0,6×' }, { value: 0.8, label: '0,8×' }, { value: 1, label: '1×' }]} /></Row>
        </section>
        <section>
          <h2 className="title-m">Belajar</h2>
          <Row label="Tanpa tulis" hint="Tidak ada soal yang harus mengetik atau menulis goresan; diganti soal pilihan pada kata yang sama. Berlaku di sesi, Belajar per Bab, dan Hafal Hanzi (bukan di simulasi ujian)."><Switch checked={s.noWriting} onChange={v => setSettings({ noWriting: v })} label={s.noWriting ? 'Menyala' : 'Mati'} /></Row>
          <Row label="Durasi sesi default"><Seg label="Durasi" value={s.sessionMinutes} onChange={v => setSettings({ sessionMinutes: v })} options={[{ value: 5, label: '5' }, { value: 10, label: '10' }, { value: 15, label: '15' }]} /></Row>
          <Row label={`Kata baru per hari: ${s.newPerDay}`} hint="Default 12. Kata baru tidak ditambahkan bila ulangan menumpuk lebih dari 80.">
            <input type="range" min={3} max={30} value={s.newPerDay} onChange={e => setSettings({ newPerDay: Number(e.target.value) })} aria-label="Kata baru per hari" />
          </Row>
          <Row label="Bab yang sedang dipelajari"><select className="zl-select" value={s.currentLesson} onChange={e => setSettings({ currentLesson: Number(e.target.value) })}>{c.book.lessons.map(l => <option key={l.n} value={l.n}>Bab {l.n}</option>)}</select></Row>
          <Row label="Tes penempatan"><a className="zl-btn zl-btn--secondary zl-btn--sm" href="#/start" onClick={() => setSettings({ onboarded: false })}>Ulangi</a></Row>
        </section>
        <section>
          <h2 className="title-m">Data progres</h2>
          <p className="body-s zl-muted">Semua progres tersimpan hanya di browser ini ({usage || '—'}). {persisted ? 'Penyimpanan permanen aktif — browser tidak akan menghapusnya otomatis.' : 'Penyimpanan belum permanen.'} {!persisted && <button className="zl-link" onClick={async () => { const ok = await requestPersistence(); setPersisted(ok); toast(ok ? 'Penyimpanan permanen aktif.' : 'Browser menolak; pakai ekspor rutin.'); }}>Minta penyimpanan permanen</button>}</p>
          <div className="zl-row-flex zl-gap-2 zl-wrap">
            <button className="zl-btn zl-btn--primary" onClick={downloadBackup}><DownloadSimple size={16} />Ekspor (.json)</button>
            <button className="zl-btn zl-btn--secondary" onClick={() => file.current?.click()}><UploadSimple size={16} />Impor</button>
            <input ref={file} type="file" accept="application/json,.json" hidden onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              if (!confirm('Impor akan MENGGANTI progres di perangkat ini dengan isi file. Lanjutkan?')) return;
              const r = await importProgress(f, 'replace');
              toast(r.ok ? `Progres diimpor (${r.counts.traces ?? 0} ingatan, ${r.counts.reviews ?? 0} jawaban).` : r.error, 5000);
            }} />
            <button className="zl-btn zl-btn--danger" onClick={async () => { if (confirm('Hapus SEMUA progres di perangkat ini? Ini tidak bisa dibatalkan. Ekspor dulu bila ragu.')) { await resetProgress(); toast('Progres dihapus.'); } }}><Trash size={16} />Hapus semua</button>
          </div>
          {s.lastBackup && <p className="body-s zl-faint">Ekspor terakhir: {new Date(s.lastBackup).toLocaleString('id-ID')}</p>}
        </section>
        <section>
          <h2 className="title-m">Tentang</h2>
          <p className="body-s zl-muted">字路 Zìlù {c.book.title} · {c.book.counts.words} kata · {c.book.counts.grammar} pola · {c.book.counts.texts} bacaan · {c.book.counts.chars} hanzi. Struktur bab dan daftar kosakata mengikuti 時代華語 1; semua bacaan, penjelasan, contoh, dan latihan ditulis orisinal. Data goresan: hanzi-writer-data (Arphic PL); radikal: Make Me a Hanzi; konversi aksara: OpenCC. Tanpa layanan berbayar; audio memakai suara bawaan browser.</p>
        </section>
      </div>
    </div>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="zl-settings__row">
      <div className="zl-stack"><span className="zl-field__label">{label}</span>{hint && <span className="zl-field__hint">{hint}</span>}</div>
      <div className="zl-row-flex zl-gap-2 zl-wrap">{children}</div>
    </div>
  );
}
