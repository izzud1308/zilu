// Free audio through the Web Speech API. Prefers a Taiwan (zh-TW) voice.
import { getSettings } from './settings';

let voices: SpeechSynthesisVoice[] = [];
const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined;

function loadVoices() {
  if (!synth) return;
  voices = synth.getVoices().filter(v => /^zh|^cmn|yue/i.test(v.lang));
}
if (synth) {
  loadVoices();
  synth.addEventListener?.('voiceschanged', loadVoices);
}

export function chineseVoices() {
  loadVoices();
  return voices;
}

export function pickVoice(): SpeechSynthesisVoice | undefined {
  loadVoices();
  const pref = getSettings().voiceURI;
  return voices.find(v => v.voiceURI === pref)
    ?? voices.find(v => /zh[-_]TW/i.test(v.lang))
    ?? voices.find(v => /zh[-_](Hant|HK)/i.test(v.lang))
    ?? voices.find(v => /^zh|cmn/i.test(v.lang));
}

export const speechAvailable = () => !!synth;
export const hasTaiwanVoice = () => chineseVoices().some(v => /zh[-_]TW/i.test(v.lang));

export type SpeakOpts = { rate?: number; onEnd?: () => void; onBoundary?: (charIndex: number) => void };

export function speak(text: string, opts: SpeakOpts = {}) {
  if (!synth) { opts.onEnd?.(); return; }
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  const v = pickVoice();
  if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'zh-TW';
  u.rate = opts.rate ?? getSettings().speechRate;
  u.onend = () => opts.onEnd?.();
  u.onerror = () => opts.onEnd?.();
  if (opts.onBoundary) u.onboundary = (e) => opts.onBoundary!(e.charIndex);
  synth.speak(u);
}

/** Speak several utterances in order, with an optional pause between them. */
export function speakQueue(items: { text: string; lang?: string; pause?: number }[], onIndex?: (i: number) => void, onDone?: () => void) {
  if (!synth) { onDone?.(); return () => {}; }
  let cancelled = false;
  let i = 0;
  const next = () => {
    if (cancelled) return;
    if (i >= items.length) { onDone?.(); return; }
    const it = items[i];
    onIndex?.(i);
    const u = new SpeechSynthesisUtterance(it.text);
    if (it.lang && !it.lang.startsWith('zh')) {
      u.lang = it.lang;
      const v = synth.getVoices().find(v => v.lang.startsWith(it.lang!.slice(0, 2)));
      if (v) u.voice = v;
      u.rate = 1;
    } else {
      const v = pickVoice();
      if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'zh-TW';
      u.rate = getSettings().speechRate;
    }
    u.onend = () => { i++; setTimeout(next, it.pause ?? 300); };
    u.onerror = () => { i++; setTimeout(next, 100); };
    synth.speak(u);
  };
  synth.cancel();
  next();
  return () => { cancelled = true; synth.cancel(); };
}

export function stopSpeech() {
  synth?.cancel();
}
