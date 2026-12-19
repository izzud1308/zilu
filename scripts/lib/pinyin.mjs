// Pinyin utilities: tone extraction, syllable splitting, tone-mark rendering, 一/不 sandhi.
const SYL = `a ai an ang ao ba bai ban bang bao bei ben beng bi bian biao bie bin bing bo bu ca cai can cang cao ce cen ceng
cha chai chan chang chao che chen cheng chi chong chou chu chua chuai chuan chuang chui chun chuo ci cong cou cu cuan cui cun cuo
da dai dan dang dao de dei den deng di dia dian diao die ding diu dong dou du duan dui dun duo e ei en eng er fa fan fang fei fen
feng fo fou fu ga gai gan gang gao ge gei gen geng gong gou gu gua guai guan guang gui gun guo ha hai han hang hao he hei hen heng
hong hou hu hua huai huan huang hui hun huo ji jia jian jiang jiao jie jin jing jiong jiu ju juan jue jun ka kai kan kang kao ke
kei ken keng kong kou ku kua kuai kuan kuang kui kun kuo la lai lan lang lao le lei leng li lia lian liang liao lie lin ling liu
lo long lou lu luan lun luo lv lve ma mai man mang mao me mei men meng mi mian miao mie min ming miu mo mou mu na nai nan nang nao
ne nei nen neng ni nian niang niao nie nin ning niu nong nou nu nuan nuo nv nve o ou pa pai pan pang pao pei pen peng pi pian piao
pie pin ping po pou pu qi qia qian qiang qiao qie qin qing qiong qiu qu quan que qun ran rang rao re ren reng ri rong rou ru rua
ruan rui run ruo sa sai san sang sao se sen seng sha shai shan shang shao she shei shen sheng shi shou shu shua shuai shuan shuang
shui shun shuo si song sou su suan sui sun suo ta tai tan tang tao te teng ti tian tiao tie ting tong tou tu tuan tui tun tuo wa
wai wan wang wei wen weng wo wu xi xia xian xiang xiao xie xin xing xiong xiu xu xuan xue xun ya yan yang yao ye yi yin ying yo
yong you yu yuan yue yun za zai zan zang zao ze zei zen zeng zha zhai zhan zhang zhao zhe zhei zhen zheng zhi zhong zhou zhu zhua
zhuai zhuan zhuang zhui zhun zhuo zi zong zou zu zuan zui zun zuo`.split(/\s+/);
export const SYLLABLES = new Set(SYL);

const MARKS = {
  'ā': ['a', 1], 'á': ['a', 2], 'ǎ': ['a', 3], 'à': ['a', 4],
  'ē': ['e', 1], 'é': ['e', 2], 'ě': ['e', 3], 'è': ['e', 4],
  'ī': ['i', 1], 'í': ['i', 2], 'ǐ': ['i', 3], 'ì': ['i', 4],
  'ō': ['o', 1], 'ó': ['o', 2], 'ǒ': ['o', 3], 'ò': ['o', 4],
  'ū': ['u', 1], 'ú': ['u', 2], 'ǔ': ['u', 3], 'ù': ['u', 4],
  'ǖ': ['v', 1], 'ǘ': ['v', 2], 'ǚ': ['v', 3], 'ǜ': ['v', 4], 'ü': ['v', 0],
};

// Convert one marked string (no spaces) into [{base, tone, pos}] chars
function stripMarks(s) {
  const chars = [];
  for (const ch of s) {
    const m = MARKS[ch];
    const up = ch !== ch.toLowerCase();
    if (m) chars.push({ c: m[0], tone: m[1], up });
    else chars.push({ c: ch.toLowerCase(), tone: 0, up });
    if (MARKS[ch.toLowerCase()] && up) chars[chars.length - 1] = { c: MARKS[ch.toLowerCase()][0], tone: MARKS[ch.toLowerCase()][1], up };
  }
  return chars;
}

/** Split a pinyin string into exactly n syllables. Returns [{base, tone}] or null. */
export function splitPinyin(str, n) {
  const clean = str.replace(/['’\-]/g, ' ').trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  const all = [];
  for (const p of parts) {
    const res = splitChunk(p);
    if (!res) return null;
    all.push(res);
  }
  // choose a combination whose total length is n (each chunk may have several splits)
  const pick = (i, acc) => {
    if (i === all.length) return acc.length === n ? acc : null;
    for (const opt of all[i]) {
      const r = pick(i + 1, acc.concat(opt));
      if (r) return r;
    }
    return null;
  };
  return pick(0, []);
}

// All ways to split a chunk into valid syllables (with an optional trailing erhua r)
function splitChunk(chunk) {
  const cs = stripMarks(chunk);
  const s = cs.map(x => x.c).join('');
  const out = [];
  const rec = (i, acc) => {
    if (i === s.length) { out.push(acc); return; }
    for (let j = Math.min(s.length, i + 6); j > i; j--) {
      const sub = s.slice(i, j);
      let base = sub, er = false;
      if (!SYLLABLES.has(base) && base.length > 1 && base.endsWith('r') && SYLLABLES.has(base.slice(0, -1))) { base = base.slice(0, -1); er = true; }
      if (i > 0 && /^[aeo]/.test(base)) continue; // vowel-initial syllable needs an apostrophe
      if (SYLLABLES.has(base) || (base === 'r' && (i > 0 || s.length === 1))) {
        const tone = cs.slice(i, j).reduce((t, x) => x.tone || t, 0);
        const syl = { base, tone: tone || 5, er };
        if (cs[i].up) syl.cap = true;
        if (base === 'r') syl.tone = 5;
        rec(j, acc.concat([syl]));
      }
    }
  };
  rec(0, []);
  // prefer splits with fewer syllables first is NOT desired; keep all, caller filters by count
  out.sort((a, b) => a.length - b.length);
  return out.length ? out : null;
}

const VOWELS = { a: 'āáǎàa', e: 'ēéěèe', i: 'īíǐìi', o: 'ōóǒòo', u: 'ūúǔùu', v: 'ǖǘǚǜü' };
/** Render a syllable with tone mark. tone 5 = neutral. */
export function mark(base, tone, er = false, cap = false) {
  let b = base;
  const t = tone >= 1 && tone <= 4 ? tone - 1 : 4;
  let idx = -1;
  if (b.includes('a')) idx = b.indexOf('a');
  else if (b.includes('e')) idx = b.indexOf('e');
  else if (b.includes('ou')) idx = b.indexOf('o');
  else {
    for (let k = b.length - 1; k >= 0; k--) if ('iouv'.includes(b[k])) { idx = k; break; }
  }
  let res = '';
  for (let k = 0; k < b.length; k++) {
    const ch = b[k];
    if (k === idx) res += VOWELS[ch][t];
    else res += ch === 'v' ? 'ü' : ch;
  }
  res += er ? 'r' : '';
  return cap ? res[0].toUpperCase() + res.slice(1) : res;
}
export const numbered = (s) => s.base.replace(/v/g, 'v') + (s.er ? 'r' : '') + (s.tone === 5 ? '5' : s.tone);

/**
 * Apply 一/不 sandhi to a flat syllable list (each item {hanzi, base, tone, word}).
 * Rules follow the textbook: 不 → bú before tone 4; 一 → yí before tone 4, yì before 1/2/3,
 * except in numbers (十一, 一月, 第一, 星期一) and at the end.
 */
export function applySandhi(syls) {
  for (let i = 0; i < syls.length; i++) {
    const s = syls[i];
    const next = syls[i + 1];
    if (!s.single) continue; // only standalone 一 / 不 tokens; words carry their own pinyin
    if (s.hanzi === '不' && next) {
      const nt = next.underTone || next.tone;
      s.tone = nt === 4 ? 2 : 4;
    }
    if (s.hanzi === '一' && next) {
      const prev = syls[i - 1];
      const numeric = (x) => x && /[一二三四五六七八九十百千萬零兩幾]/.test(x.hanzi);
      if (next.hanzi === '月' || next.hanzi === '號' || next.hanzi === '日' || (prev && (prev.hanzi === '第' || prev.hanzi === '期' || prev.hanzi === '十'))) continue;
      if (numeric(next) && !/[百千萬]/.test(next.hanzi)) continue;
      const nt = next.underTone || next.tone;
      s.tone = nt === 4 ? 2 : 4;
    }
  }
  return syls;
}
