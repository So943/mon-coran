// oreille.js — moteur « Récite et vérifie » de Mon Coran.
// Reconnaissance sur l'appareil (transformers.js + ONNX Runtime WASM), modèle public de Tarteel
// (whisper-tiny-ar-quran, conversion ONNX quantifiée). Rien ne sort du téléphone.
import { pipeline, env } from './vendor/transformers.min.js';

let transcriber = null, loading = null, shimInstalled = false;

// Fichiers publiés en morceaux de 8 Mo (le serveur d'artifacts refuse les fichiers de plus de ~10 Mo, mesuré le
// 03/12/2026) : nom de fichier -> nombre de morceaux « <nom sans .wasm>.partN.wasm », recollés à la volée.
export const PARTS = {
  'encoder_model.onnx': 4,                 // encodeur fp32 : 100 % sur la Fatiha et l'Ikhlas (q8 : 88 % / 67 %)
  'decoder_model_merged_quantized.onnx': 4,
  'ort-wasm-simd-threaded.jsep.wasm': 3,
};
// Tailles connues (le serveur d'artifacts ne renvoie pas Content-Length, constaté le 03/12/2026) : servent de total
// à onDownload. DL_BYTES = ce que la barre de progression mesure (les trois gros fichiers).
export const SIZES = { 'encoder_model.onnx': 32877590, 'decoder_model_merged_quantized.onnx': 30182187, 'ort-wasm-simd-threaded.jsep.wasm': 21596019 };
export const DL_BYTES = Object.values(SIZES).reduce((s, v) => s + v, 0); // ≈ 85 Mo
export const TOTAL_BYTES = DL_BYTES + 3653235 + 888173; // ≈ 89 Mo, téléchargés une fois

// Le serveur d'artifacts ne sert pas l'extension .onnx : les modèles sont publiés en « .onnx.wasm » et cette
// surcouche réécrit les requêtes de transformers.js et d'ORT (l'URL d'origine reste la clé du cache navigateur).
// Un fichier en morceaux est téléchargé morceau par morceau et rendu comme une seule réponse.
function installOnnxShim(suffix, parts, onDownload) {
  if (shimInstalled) return; shimInstalled = true;
  const real = globalThis.fetch.bind(globalThis);
  const loaded = {};
  async function fetchParts(url, n) {
    const base = url.replace(/\.wasm$/, '');
    const isWasm = /\.wasm$/.test(url);
    const resps = await Promise.all(Array.from({ length: n }, (_, i) => real(`${base}.part${i}.wasm`)));
    const bad = resps.find(r => !r.ok);
    if (bad) return bad;
    const name = url.split('/').pop();
    const total = resps.reduce((s, r) => s + (+r.headers.get('Content-Length') || 0), 0) || SIZES[name] || 0;
    loaded[name] = 0;
    const bufs = await Promise.all(resps.map(async r => {
      if (!r.body || !onDownload) return new Uint8Array(await r.arrayBuffer());
      const reader = r.body.getReader(), chunks = []; let size = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value); size += value.length; loaded[name] += value.length;
        try { onDownload({ file: name, loaded: loaded[name], total }); } catch (e) { /* ignore */ }
      }
      const out = new Uint8Array(size); let o = 0;
      for (const c of chunks) { out.set(c, o); o += c.length; }
      return out;
    }));
    const blob = new Blob(bufs, { type: isWasm ? 'application/wasm' : 'application/octet-stream' });
    return new Response(blob, { status: 200, headers: { 'Content-Type': blob.type, 'Content-Length': String(blob.size) } });
  }
  globalThis.fetch = (input, init) => {
    const url = (typeof Request !== 'undefined' && input instanceof Request) ? input.url : String(input);
    const name = url.split('?')[0].split('/').pop();
    if (parts && parts[name]) return fetchParts(url.split('?')[0], parts[name]);
    return /\.onnx$/.test(url) ? real(url + suffix, init) : real(input, init);
  };
}

// onDownload({file, loaded, total}) : progression des gros fichiers (encodeur, décodeur, ORT).
export function configure(base = './', { onnxSuffix = '.wasm', parts = PARTS, onDownload = null } = {}) {
  const abs = new URL(base, document.baseURI).href; // absolu : ORT résout ses chemins depuis son propre module
  env.allowRemoteModels = false;
  env.allowLocalModels = true;
  env.localModelPath = abs;                       // le modèle est servi sous <abs>model/
  env.backends.onnx.wasm.wasmPaths = abs + 'ort/';
  env.backends.onnx.wasm.numThreads = 1;          // pas de worker : la page n'est pas cross-origin isolated
  env.backends.onnx.wasm.proxy = false;
  installOnnxShim(onnxSuffix, parts, onDownload);
}

// Charge le modèle une seule fois. onProgress({file, progress, loaded, total, status})
// Encodeur fp32 par défaut : le q8 avale des mots sur une récitation lente (mesuré le 03/12/2026).
export function loadModel(onProgress, { encoderDtype = 'fp32' } = {}) {
  if (transcriber) return Promise.resolve(transcriber);
  if (!loading) {
    loading = pipeline('automatic-speech-recognition', 'model', {
      dtype: { encoder_model: encoderDtype, decoder_model_merged: 'q8' }, device: 'wasm',
      progress_callback: p => { try { onProgress && onProgress(p); } catch (e) { /* ignore */ } },
    }).then(t => { transcriber = t; return t; }).catch(e => { loading = null; throw e; });
  }
  return loading;
}

// ArrayBuffer (m4a, mp3, wav, mp4 audio) -> Float32Array mono 16 kHz
export async function decodeToPcm16k(arrayBuffer) {
  const AC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  let probe;
  try { probe = new AC(1, 16000, 16000); } catch (e) { probe = new AC(1, 44100, 44100); } // Safari peut refuser 16 kHz
  const buf = await new Promise((res, rej) => probe.decodeAudioData(arrayBuffer, res, rej));
  const frames = Math.max(1, Math.ceil(buf.duration * 16000));
  let pcm;
  try {
    const off = new AC(1, frames, 16000);
    const src = off.createBufferSource(); src.buffer = buf; src.connect(off.destination); src.start(0);
    pcm = (await off.startRendering()).getChannelData(0);
  } catch (e) {
    pcm = resample(mono(buf), buf.sampleRate, 16000, frames); // repli : rééchantillonnage linéaire à la main
  }
  return { pcm, duration: buf.duration };
}
function mono(buf) {
  const n = buf.numberOfChannels, len = buf.length;
  if (n === 1) return buf.getChannelData(0);
  const out = new Float32Array(len);
  for (let c = 0; c < n; c++) { const d = buf.getChannelData(c); for (let i = 0; i < len; i++) out[i] += d[i] / n; }
  return out;
}
function resample(x, from, to, frames) {
  const out = new Float32Array(frames), r = from / to;
  for (let i = 0; i < frames; i++) { const p = i * r, k = Math.floor(p), f = p - k; const a = x[k] ?? 0, b = x[k + 1] ?? a; out[i] = a + (b - a) * f; }
  return out;
}

// Découpe l'audio sur les silences en segments de moins de maxLen s. Le modèle a appris sur des versets isolés
// (quelques secondes) : à 28 s il saute des versets et se répète, à 12 s il lit juste (mesuré le 03/12/2026).
// Il ne produit pas d'horodatage, donc le découpage automatique de transformers.js perdrait la fin.
export function segment(pcm, sr = 16000, { maxLen = 12, minSil = 0.3, pad = 0.2, minTail = 2.5 } = {}) {
  const frame = Math.round(sr * 0.02), n = Math.floor(pcm.length / frame);
  if (n < 2) return [{ start: 0, end: pcm.length / sr }];
  const rms = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0; const o = i * frame; for (let k = 0; k < frame; k++) { const v = pcm[o + k]; s += v * v; } rms[i] = Math.sqrt(s / frame); }
  const sorted = Float32Array.from(rms).sort();
  const floor = sorted[Math.floor(n * 0.15)], peak = sorted[Math.floor(n * 0.95)];
  const thr = Math.max(floor * 3, peak * 0.08, 0.004);
  const silent = i => rms[i] < thr;
  // silences : [debFrame, finFrame[
  const sils = []; let i = 0;
  while (i < n) { if (silent(i)) { let j = i; while (j < n && silent(j)) j++; if ((j - i) * frame / sr >= minSil) sils.push([i, j]); i = j; } else i++; }
  const toSec = f => f * frame / sr, total = pcm.length / sr;
  // bornes de la parole
  const speechStart = sils.length && sils[0][0] === 0 ? toSec(sils[0][1]) : 0;
  const speechEnd = sils.length && sils[sils.length - 1][1] >= n ? toSec(sils[sils.length - 1][0]) : total;
  const cuts = sils.filter(s => s[0] > 0 && s[1] < n).map(s => toSec((s[0] + s[1]) / 2));
  const segs = []; let start = speechStart;
  while (speechEnd - start > maxLen) {
    const inWin = cuts.filter(c => c > start + 2 && c <= start + maxLen);
    const cut = inWin.length ? inWin[inWin.length - 1] : start + maxLen;
    segs.push({ start, end: cut }); start = cut;
  }
  if (speechEnd - start > 0.3) segs.push({ start, end: speechEnd });
  // une queue trop courte rejoint le segment précédent : Whisper hallucine sur un bout de son (« حم » sur 2 s)
  if (segs.length > 1) {
    const last = segs[segs.length - 1], prev = segs[segs.length - 2];
    if (last.end - last.start < minTail && last.end - prev.start <= maxLen + 4) { prev.end = last.end; segs.pop(); }
  }
  return segs.map(s => ({ start: Math.max(0, s.start - pad), end: Math.min(total, s.end + pad) }));
}

// Transcrit : { text, chunks:[{timestamp:[s,e], text}] } ; onProgress({status:'segment', done, total})
export async function transcribe(pcm, onProgress) {
  const t = await loadModel(onProgress);
  const segs = segment(pcm);
  const chunks = [];
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    const slice = pcm.subarray(Math.floor(s.start * 16000), Math.floor(s.end * 16000));
    const r = await t(slice, { language: 'arabic', task: 'transcribe' });
    chunks.push({ timestamp: [s.start, s.end], text: (r.text || '').trim() });
    try { onProgress && onProgress({ status: 'segment', done: i + 1, total: segs.length }); } catch (e) { /* ignore */ }
  }
  return { text: chunks.map(c => c.text).join(' '), chunks };
}

/* ---------- comparaison ---------- */
const MARKS = /[ؐ-ًؚ-ٰٟۖ-ۭـۥۦ]/g;
export function normalize(s) {
  return String(s || '')
    .replace(MARKS, '')
    .replace(/[إأآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/ء/g, '')
    .replace(/[^ء-ي]+/g, ' ')
    .replace(/\s+/g, ' ').trim();
}
export const words = s => normalize(s).split(' ').filter(Boolean);

function lev(a, b) {
  const m = a.length, n = b.length; if (!m) return n; if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j), cur = new Array(n + 1);
  for (let i = 1; i <= m; i++) {
    cur[0] = i;
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    [prev, cur] = [cur, prev];
  }
  return prev[n];
}
export function similarity(a, b) { if (a === b) return 1; const L = Math.max(a.length, b.length); return L ? 1 - lev(a, b) / L : 1; }

const BASMALA = words('بسم الله الرحمن الرحيم');
const ISTIADHA = words('أعوذ بالله من الشيطان الرجيم');
function stripPrefix(hyp, prefix) {
  if (hyp.length < prefix.length) return hyp;
  let ok = 0; for (let i = 0; i < prefix.length; i++) if (similarity(hyp[i], prefix[i]) >= 0.6) ok++;
  return ok >= prefix.length - 1 ? hyp.slice(prefix.length) : hyp;
}

// refVerses: [{ a: numéro de verset, text }] ; hypText: transcription ; opts.basmalaInText: la basmala fait partie du verset 1 (sourate 1)
// Rend { words:[{a, i, w, status:'ok'|'changed'|'missed', heard}], added:[{after, w}], noise:[...], perVerse:{a:{ok,changed,missed,added}},
//        total, faults, score, basmalaSkipped, hyp }
// Jugé : les mots (sauté, changé, ajouté). Pas jugé : les voyelles (retirées avant comparaison) et le tajwid.
export function compare(refVerses, hypText, opts = {}) {
  const THR = opts.threshold ?? 0.7;
  const ref = []; refVerses.forEach(v => words(v.text).forEach((w, i) => ref.push({ a: v.a, i, w })));
  let hyp = words(hypText);
  hyp = stripPrefix(hyp, ISTIADHA);
  if (!opts.basmalaInText) hyp = stripPrefix(hyp, BASMALA);
  const m = ref.length, n = hyp.length;
  // DP : coût sub = 0 si similaires, sinon 1 ; ins = del = 1
  const D = Array.from({ length: m + 1 }, () => new Float32Array(n + 1));
  for (let i = 1; i <= m; i++) D[i][0] = i; for (let j = 1; j <= n; j++) D[0][j] = j;
  const sim = Array.from({ length: m }, () => new Float32Array(n));
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
    const s = similarity(ref[i - 1].w, hyp[j - 1]); sim[i - 1][j - 1] = s;
    const sub = D[i - 1][j - 1] + (s >= THR ? 0 : 1.01);
    D[i][j] = Math.min(sub, D[i - 1][j] + 1, D[i][j - 1] + 1);
  }
  const out = ref.map(r => ({ ...r, status: 'missed', heard: null, hypIndex: -1 })); const added = [];
  let i = m, j = n;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && D[i][j] === D[i - 1][j - 1] + (sim[i - 1][j - 1] >= THR ? 0 : 1.01)) {
      out[i - 1].status = sim[i - 1][j - 1] >= THR ? 'ok' : 'changed'; out[i - 1].heard = hyp[j - 1]; out[i - 1].hypIndex = j - 1; i--; j--;
    } else if (j > 0 && (i === 0 || D[i][j] === D[i][j - 1] + 1)) { added.unshift({ after: i - 1, w: hyp[j - 1], hypIndex: j - 1 }); j--; }
    else { i--; }
  }
  // Fatiha : le modèle ignore souvent la basmala en tête d'enregistrement (appris sur des versets sans elle) ;
  // si rien n'en a été entendu, elle n'est pas jugée plutôt que comptée comme 4 mots sautés.
  let basmalaSkipped = false;
  if (opts.basmalaInText && out.length >= BASMALA.length && out.slice(0, BASMALA.length).every(w => w.status === 'missed')) {
    out.splice(0, BASMALA.length); basmalaSkipped = true;
    added.forEach(x => { x.after = Math.max(-1, x.after - BASMALA.length); });
  }
  // un « mot » ajouté de 2 lettres ou moins est du bruit du modèle (« حم », « مِ »), pas une faute
  const noise = added.filter(x => x.w.length <= 2), real = added.filter(x => x.w.length > 2);
  const perVerse = {};
  out.forEach(w => { const v = perVerse[w.a] ||= { ok: 0, changed: 0, missed: 0, added: 0 }; v[w.status]++; });
  real.forEach(x => { const a = out[Math.max(0, x.after)]?.a; if (a != null) (perVerse[a] ||= { ok: 0, changed: 0, missed: 0, added: 0 }).added++; });
  const total = out.length, faults = out.filter(w => w.status !== 'ok').length + real.length;
  return { words: out, added: real, noise, perVerse, total, faults, score: total ? Math.max(0, Math.round(100 * (1 - faults / total))) : 0, basmalaSkipped, hyp };
}

// Verdict en clair à partir du score
export function verdict(score) {
  if (score >= 95) return { tone: 'ok', title: 'Belle récitation', text: 'Tous les mots sont là. Les voyelles et le tajwid restent à ton oreille : l\'appli ne les juge pas.' };
  if (score >= 80) return { tone: 'warn', title: 'Bien, quelques mots à revoir', text: 'Réécoute les mots marqués : l\'oreille se trompe parfois, toi aussi.' };
  return { tone: 'ko', title: 'À retravailler', text: 'Reprends la sourate verset par verset dans Par cœur, puis réenregistre.' };
}

// Donne l'instant (s) où un mot entendu a été prononcé, d'après les segments de la transcription
export function timeOfHypIndex(result, chunks) {
  let k = 0; const map = [];
  (chunks || []).forEach(c => { const n = words(c.text).length; for (let q = 0; q < n; q++) map[k++] = c.timestamp?.[0] ?? 0; });
  return idx => (idx >= 0 && map[idx] != null) ? map[idx] : 0;
}
