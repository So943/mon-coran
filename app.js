(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const ORDER = [1, ...Array.from({ length: 37 }, (_, i) => 114 - i), 67]; // Al-Fatiha, puis An-Nas → An-Naba, puis Al-Mulk
const INTERVALS = [1, 3, 7, 14, 30, 60, 120]; // jours avant la prochaine révision, selon le nombre de révisions réussies
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const arNum = n => String(n).replace(/\d/g, d => AR_DIGITS[d]);
const pad = n => String(n).padStart(2, '0');
const key = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const todayKey = () => key(new Date());
const parseKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (k, n) => { const d = parseKey(k); d.setDate(d.getDate() + n); return key(d); };
const frDate = k => parseKey(k).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
const TITLES = { today: "Aujourd'hui", read: 'Coran', entrainement: 'Entraînement', train: 'Entraînement', islam: 'Islam', progress: 'Progrès' };
const ICO = {
  mic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M7 4.5v15l12-7.5z"/></svg>',
  repeat: '<svg viewBox="0 0 24 24"><path d="M17 2l4 4-4 4"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>',
  eye: '<svg viewBox="0 0 24 24"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  eyeoff: '<svg viewBox="0 0 24 24"><path d="M3 3l18 18"/><path d="M10.6 10.6a3 3 0 0 0 4.2 4.2"/><path d="M9.9 5.2A10.5 10.5 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.1"/><path d="M6.6 6.6C3.6 8.6 2 12 2 12s3.5 7 10 7c1.4 0 2.7-.3 3.8-.8"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M5 12l5 5L20 7"/></svg>',
  x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  book: '<svg viewBox="0 0 24 24"><path d="M2 4h6a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H2z"/><path d="M22 4h-6a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h7z"/></svg>',
  heart: '<svg viewBox="0 0 24 24"><path d="M20.8 5.6a5 5 0 0 0-7.1 0L12 7.3l-1.7-1.7a5 5 0 1 0-7.1 7.1L12 21.5l8.8-8.8a5 5 0 0 0 0-7.1z"/></svg>',
  left: '<svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>',
  right: '<svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>',
};

const state = {
  islam: null, tajwid: null, ip: { read: {}, told: {}, hadithRead: {}, quiz: { asked: 0, right: 0, last: {} } },
  q: null, cues: {}, byPage: null, surahInfo: {}, ayahsBySurah: {},
  settings: { dose: 1, goalDate: '2027-02-08', goalLabel: 'Ramadan 2027', fs: 1 },
  progress: { cursor: 1, pagesRead: {} },
  memo: {},   // n -> { status, held:{i:true}, reps, lastReview, nextReview }
  days: {},   // 'YYYY-MM-DD' -> { d, pages:[], minutes, recited:[], reviewed:[] }
  db: null, dbState: 'loading', // loading | ready | slow | none
  tab: 'today', page: 1, pageTouched: false, sel: null, readStart: null, filter: 'prog',
  quiz: null,
  echo: null, onSegEnd: null, echoTimer: 0, audioRequest: 0,
  seg: 'memo', practice: null,
  recite: { n: 1, model: 'idle', pct: 0, phase: '', file: null, url: null, result: null, chunks: null, busy: false }, recitals: [],
};

/* ---------- données ---------- */
async function loadData() {
  try {
    const [q, cues, islam, tajwid, verses, sourates] = await Promise.all([
      fetch('data/quran.json').then(r => r.json()),
      fetch('data/cues.json').then(r => r.ok ? r.json() : {}).catch(() => ({})),
      ...['islam', 'tajwid', 'versets', 'sourates'].map(name => fetch('data/' + name + '.json').then(r => r.ok ? r.json() : null).catch(() => null)),
    ]);
    state.islam = islam; state.tajwid = tajwid; state.verses = verses?.verses || [];
    state.sens = Object.fromEntries((sourates?.surahs || []).map(x => [x.n, x])); state.sensSource = sourates?.source || '';
    state.q = q; state.cues = cues || {};
    state.byPage = Array.from({ length: 605 }, () => []);
    q.ayahs.forEach(a => { state.byPage[a[2]].push(a); (state.ayahsBySurah[a[0]] ||= []).push(a); });
    q.surahs.forEach(s => { state.surahInfo[s.n] = s; });
    if (!state.pageTouched) state.page = state.progress.cursor || 1;
    renderAll();
  } catch (e) {
    console.warn('data', e);
    $('#mushaf').innerHTML = '<p class="empty">Le texte n\'a pas pu être chargé. Recharge la page.</p>';
  }
}

const store = {
  get(path, fallback = null) { try { const v = localStorage.getItem('mc:' + path); return v === null ? fallback : JSON.parse(v); } catch (_) { return fallback; } },
  set(path, data) { try { localStorage.setItem('mc:' + path, JSON.stringify(data)); return true; } catch (_) { toast('Enregistrement impossible'); return false; } },
  entries() { try { return Object.keys(localStorage).filter(k => k.startsWith('mc:')).map(k => [k.slice(3), JSON.parse(localStorage.getItem(k))]); } catch (_) { return []; } }
};
function bootDb() {
  state.settings = { ...state.settings, ...store.get('coran/settings', {}) };
  state.progress = { ...state.progress, ...store.get('coran/progress', {}) };
  state.ip = { ...state.ip, ...store.get('islam/progress', {}) };
  for (const [path, value] of store.entries()) {
    const [kind, id] = path.split('/');
    if (kind === 'days') state.days[id] = value;
    if (kind === 'surahs') state.memo[Number(id)] = value;
    if (kind === 'recitals') state.recitals.push(value);
  }
  state.recitals.sort((a, b) => String(b.at).localeCompare(String(a.at)));
  state.dbState = 'ready'; state.page = state.progress.cursor || 1;
  navigator.storage?.persist?.().catch(() => {});
  applyFs(); renderAll();
}
function write(path, data) { store.set(path, data); return Promise.resolve(); }

/* ---------- logique ---------- */
const dose = () => Number(state.settings.dose) || 1;
function dayRec(k) { const r = state.days[k]; return r ? { d: k, pages: [], minutes: 0, recited: [], reviewed: [], story: null, told: false, hadith: null, echo: 0, quizAsked: 0, quizRight: 0, ...r } : { d: k, pages: [], minutes: 0, recited: [], reviewed: [], story: null, told: false, hadith: null, echo: 0, quizAsked: 0, quizRight: 0 }; }
function started(rec) { return (rec.pages || []).length + (rec.recited || []).length + (rec.reviewed || []).length > 0; }
function isComplete(rec) { return (rec.pages || []).length >= dose() && ((rec.recited || []).length + (rec.reviewed || []).length) > 0; }
function streak() {
  let n = 0, k = todayKey();
  if (!isComplete(dayRec(k))) k = addDays(k, -1);
  while (state.days[k] && isComplete(state.days[k])) { n++; k = addDays(k, -1); }
  return n;
}
function bestStreak() {
  const keys = Object.keys(state.days).filter(k => isComplete(state.days[k])).sort();
  let best = 0, cur = 0, prev = null;
  for (const k of keys) { cur = (prev && addDays(prev, 1) === k) ? cur + 1 : 1; best = Math.max(best, cur); prev = k; }
  return best;
}
function surahStatus(n) {
  const m = state.memo[n]; if (!m) return 'todo';
  if (m.status === 'known') return 'known';
  return Object.keys(m.held || {}).length > 0 ? 'learning' : 'todo';
}
const heldCount = n => Object.keys((state.memo[n] || {}).held || {}).length;
const currentSurah = () => ORDER.find(n => surahStatus(n) !== 'known') ?? null;
function dueSurahs() {
  const t = todayKey();
  return Object.keys(state.memo).map(Number).filter(n => state.memo[n].status === 'known' && state.memo[n].nextReview && state.memo[n].nextReview <= t).sort((a, b) => a - b);
}
const pagesReadCount = () => Object.keys(state.progress.pagesRead || {}).length;
const hasLocalAudio = n => Array.isArray(state.cues[n]) && state.cues[n].length > 1; // sourate embarquée (hors ligne)
const hasAudio = n => !!state.surahInfo[n]; // toute sourate a le son : embarquée, sinon en ligne verset par verset
function weekKeys() { const d = new Date(); const dow = (d.getDay() + 6) % 7; d.setDate(d.getDate() - dow); const k0 = key(d); return Array.from({ length: 7 }, (_, i) => addDays(k0, i)); }

/* ---------- rendu ---------- */
function applyFs() { document.documentElement.style.setProperty('--fs', String(Number(state.settings.fs) || 1)); }
function renderAll() { renderToday(); renderRead(); renderMemo(); renderTrain(); renderEntrainement(); renderIslam(); renderProgress(); }

let firstSteps = true;
function rosette(label) { return `<span class="rosette"><svg viewBox="0 0 40 40" aria-hidden="true"><rect x="7" y="7" width="26" height="26"/><rect x="7" y="7" width="26" height="26" transform="rotate(45 20 20)"/></svg><span>${label}</span></span>`; }
function renderDailyVerse() {
  const now = new Date(); let hijri = '';
  try { hijri = new Intl.DateTimeFormat('fr-FR-u-ca-islamic-umalqura', {day:'numeric',month:'long',year:'numeric'}).format(now); } catch (_) {}
  $('#todayDate').textContent = new Intl.DateTimeFormat('fr-FR', {weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(now) + (hijri ? ' · ' + hijri : '');
  const list = state.verses || [], box = $('#dailyVerse'); if (!list.length || !state.q) { box.hidden = true; return; }
  const days = Math.floor((Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()) - Date.UTC(2026,0,1))/86400000);
  const v = list[((days % list.length) + list.length) % list.length], si = state.surahInfo[v.s], ay = state.ayahsBySurah[v.s];
  if (!si || !ay) { box.hidden = true; return; }
  box.hidden = false;
  box.innerHTML = `<div class="ornament" aria-hidden="true"></div><div class="lbl">Le verset du jour</div><div class="verse-daily-ar" dir="rtl">${ay.slice(v.a-1,v.b).map(a => esc(a[4]) + ' <span class="vmark">۝' + arNum(a[1]) + '</span>').join(' ')}</div><p class="verse-daily-fr">${esc(v.fr)}</p><div class="verse-ref">${esc(si.tr)} · ${v.s}:${v.a}${v.b !== v.a ? '–' + v.b : ''} · trad. Hamidullah</div><div class="hero-acts"><button class="listen" id="dailyListen">Écouter</button>${sensOf(v.s) ? '<button class="listen" id="dailySens">Le sens de la sourate</button>' : ''}</div>`;
  if ($('#dailySens')) $('#dailySens').onclick = () => openSens(v.s);
  $('#dailyListen').onclick = () => { if (!hasAudio(v.s)) { toast('Audio indisponible'); return; } const play = i => playVerse(v.s,i,1,null, i < v.b ? () => play(i+1) : null); play(v.a); };
}

function renderToday() {
  const rec=dayRec(todayKey()), done=sessionSteps(), completed=done.filter(Boolean).length;
  renderDailyVerse();
  const now=new Date(), fmt=new Intl.DateTimeFormat('fr-FR',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
  let hijri=''; try { hijri=new Intl.DateTimeFormat('fr-FR-u-ca-islamic-umalqura',{day:'numeric',month:'long',year:'numeric'}).format(now); } catch(_) {}
  $('#todayDate').innerHTML=esc(fmt.format(now))+'<br>'+esc(hijri);
  $('#streak').textContent=streak(); $('#streakLbl').textContent=streak()===1 ? 'jour d’affilée' : 'jours d’affilée';
  $('#goalSummary').textContent=(state.settings.goalLabel||'Objectif') + (state.settings.goalDate ? ' · '+parseKey(state.settings.goalDate).toLocaleDateString('fr-FR',{day:'numeric',month:'long'}) : '');
  const delta=state.settings.goalDate ? Math.round((parseKey(state.settings.goalDate)-parseKey(todayKey()))/86400000) : null;
  $('#goalDays').textContent=delta===null ? '—' : delta>0 ? `J-${delta}` : delta===0 ? 'Aujourd’hui' : 'Passé';
  if (!state.q) { $('#steps').innerHTML='<p>Chargement…</p>'; return; }
  const target=sessionTarget(), surah=state.surahInfo[target.n], story=dailyStory() || storyById(rec.story);
  const p=state.progress.cursor || 1, remaining=Math.max(1,dose()-rec.pages.length);
  const todayN=rec.reviewed[rec.reviewed.length-1] || rec.recited[rec.recited.length-1];
  const doneN=state.surahInfo[todayN];
  const heldToday=rec.heldToday;
  const details=[done[0] ? (rec.pages.length===1 ? `Page ${rec.pages[0]} lue` : `${rec.pages.length} pages lues`) : remaining===1 ? `Page ${p}` : `Pages ${p} à ${Math.min(604,p+remaining-1)}`, done[1] ? `${doneN?.tr || 'Sourate'} · ${heldToday != null ? heldToday+' versets tenus' : rec.reviewed.includes(todayN) ? 'révisée' : 'récitée'}` : target.mode==='review' ? `Révision · ${surah.tr}` : `${surah.tr} · versets ${target.seq[0]||1} à ${target.seq[target.seq.length-1]||surah.count}`,done[2] ? 'Lue' : story?.title||'Contenu indisponible'];
  $('#steps').innerHTML=`<div class="hero"><div class="hero-head"><div class="ring">${completed}/3</div><div><strong>Ta séance du jour</strong><small>3 étapes · environ ${dose()*4+8} minutes</small></div></div><div class="hero-steps">${['Lire','Réciter',"L’histoire du jour"].map((x,i)=>`<div><span class="dot">${done[i]?'✓':i+1}</span><span><b>${x}</b><small>${esc(details[i])}</small></span></div>`).join('')}</div><button class="btn guided" data-act="guided">${completed===3 ? 'Séance faite ✓' : completed ? 'Continuer ›' : 'Commencer ›'}</button></div>`;

}

function renderRead() {
  if (!state.q) return;
  const p = Math.min(604, Math.max(1, state.page)); state.page = p;
  const list = state.byPage[p], first = list[0], si = state.surahInfo[first[0]];
  $('#coranSubtitle').textContent = `Page ${state.progress.cursor} sur 604 · ${pagesReadCount()} ${pagesReadCount()>1 ? 'pages lues' : 'page lue'}`; $('#resumePage').textContent = `page ${state.progress.cursor}`;
  $('#pgNum').textContent = `Page ${p}`;
  $('#pgWhere').textContent = `${si.tr} · Juz ${first[3]}`;
  $('#pgPrev').disabled = p <= 1; $('#pgNext').disabled = p >= 604;
  const box = $('#mushaf'); box.innerHTML = '';
  let cur = null, para = null;
  for (const a of list) {
    if (a[0] !== cur) {
      cur = a[0]; const s = state.surahInfo[cur];
      if (a[1] === 1) {
        const h = document.createElement('div'); h.className = 'surah-head';
        const ar = document.createElement('div'); ar.className = 'ar'; ar.textContent = s.ar;
        const tr = document.createElement('div'); tr.className = 'tr'; tr.textContent = `${s.tr} · ${s.fr} · ${s.count} versets`;
        h.append(ar, tr);
        if (sensOf(cur)) { const sb = document.createElement('button'); sb.className = 'sens-link'; sb.dataset.sens = cur; sb.textContent = '✦ Le sens de la sourate'; h.appendChild(sb); }
        box.appendChild(h);
        if (cur !== 1 && cur !== 9) { const b = document.createElement('div'); b.className = 'basmala'; b.textContent = state.q.basmala; box.appendChild(b); }
      }
      para = document.createElement('p'); para.className = 'mushaf'; para.dir = 'rtl'; box.appendChild(para);
    }
    const sp = document.createElement('span'); sp.className = 'ayah'; sp.dataset.s = a[0]; sp.dataset.a = a[1];
    sp.textContent = a[4] + ' ';
    const num = document.createElement('span'); num.className = 'num'; num.textContent = '۝' + arNum(a[1]);
    sp.appendChild(num); sp.appendChild(document.createTextNode(' '));
    if (state.sel && state.sel[0] === a[0] && state.sel[1] === a[1]) sp.classList.add('on');
    para.appendChild(sp);
  }
  const readOn = state.progress.pagesRead[p];
  const b = $('#btnRead');
  b.textContent = readOn ? `Relue ✓ (déjà lue le ${frDate(readOn)})` : 'Page lue ✓';
  b.className = 'btn' + (readOn ? ' done' : '');
  $('#mins').textContent = state.readStart ? Math.floor((Date.now() - state.readStart) / 60000) : 0;
}

function renderTrain() {
  renderRecite();
  $('#panEcho').innerHTML = '<p class="note">Al-Dosari lit le verset, tu le répètes dans le silence, il le relit</p><div class="list">' + ORDER.filter(n => hasAudio(n) && state.surahInfo[n]).map(n => { const s = state.surahInfo[n]; return '<button class="srow" data-echo="' + n + '"><span class="t"><b>' + esc(s.fr) + '</b><small>' + s.count + ' versets</small></span><span class="ar">' + esc(s.ar) + '</span></button>'; }).join('') + '</div>';
  ['memo', 'tajwid', 'echo', 'recite'].forEach(seg => { $('#pan' + seg[0].toUpperCase() + seg.slice(1)).hidden = state.seg !== seg; });
  $$('[data-seg]').forEach(b => { b.classList.toggle('on', b.dataset.seg === state.seg); b.setAttribute('aria-pressed', String(b.dataset.seg === state.seg)); });
  if (state.tajwid) $('#panTajwid').innerHTML = '<div class="list">' + (state.tajwid.rules || []).map(r => '<button class="srow" data-rule="' + esc(r.id) + '"><span class="t"><b>' + esc(r.name) + '</b><small>' + esc(r.short) + '</small></span><span class="i">' + ICO.right + '</span></button>').join('') + '</div>';
  if (!state.tajwid) $('#panTajwid')?.replaceChildren(Object.assign(document.createElement('p'), { className: 'empty', textContent: 'Contenu indisponible' }));
}
// Le moteur n'est chargé qu'à la demande.
let oreille = null, recTimer = 0, downloadBytes = {}, recModule = null;
const recPlayer = document.createElement('audio');
recPlayer.id = 'recPlayer'; document.body.appendChild(recPlayer);
function stopRecPlayer() { clearTimeout(recTimer); recPlayer.pause(); }
function onDownload({ file, loaded }) {
  downloadBytes[file] = loaded;
  const r = state.recite;
  const pct = Math.min(100, Math.round(Object.values(downloadBytes).reduce((a, b) => a + b, 0) / recModule.DL_BYTES * 100));
  if (pct === r.pct && r.phase.startsWith('Téléchargement')) return; // un rendu par pour cent, pas par morceau reçu
  r.pct = pct;
  r.phase = r.pct >= 100 ? 'Préparation…' : 'Téléchargement de l’oreille ' + r.pct + ' %';
  renderRecite();
}
function getOreille() {
  if (!oreille) oreille = import('./oreille.js').then(m => { recModule = m; m.configure('./', { onDownload }); return m; }).catch(e => { oreille = null; throw e; });
  return oreille;
}
async function prepareOreille() {
  const r = state.recite;
  if (r.model === 'ready') return await getOreille();
  r.model = 'loading'; r.phase = 'Ouverture de l’oreille…'; r.pct = 0; downloadBytes = {}; renderRecite();
  try { const m = await getOreille(); await m.loadModel(); r.model = 'ready'; store.set('oreilleOk', true); return m; }
  catch (e) { r.model = 'error'; throw e; }
  finally { renderRecite(); }
}
function renderRecite() {
  const r = state.recite, panel = $('#panRecite');
  const status = r.model === 'ready' ? 'Oreille : prête ✓' : r.model === 'error' ? 'L’oreille n’a pas pu s’ouvrir sur cet appareil' : r.model === 'loading' ? 'Oreille : ' + esc(r.phase) : 'Oreille : à télécharger (≈ 89 Mo, une fois, en Wi-Fi)';
  const history = state.recitals.slice(0, 5).map(x => { const s = state.surahInfo[x.n]; if (!s) return ''; const tone = x.score >= 95 ? 'ok' : x.score >= 80 ? 'warn' : 'ko'; return `<div class="srow"><span class="t"><b>${esc(s.tr)}</b><small>${esc(frDate(x.d))}</small></span><span class="chip rec-${tone}">${x.score} %</span></div>`; }).join('');
  panel.innerHTML = `<p class="note">① Ouvre Dictaphone et enregistre ta récitation d’une sourate<br>② Dans Dictaphone : « … » › Partager › Enregistrer dans Fichiers<br>③ Ici : « Choisir l’enregistrement » › Choisir un fichier</p>
    <label for="recSurah">Sourate</label><select id="recSurah" ${r.busy ? 'disabled' : ''}>${ORDER.filter(n => state.surahInfo[n]).map(n => { const s = state.surahInfo[n]; return `<option value="${n}" ${n === r.n ? 'selected' : ''}>${esc(s.tr)} · ${esc(s.fr)} · ${s.count} versets</option>`; }).join('')}</select>
    <div id="recModel">${status} ${(r.model === 'idle' || r.model === 'error') ? `<button class="btn ghost" data-act="rec-prepare" ${r.busy ? 'disabled' : ''}>Préparer l’oreille</button>` : ''}</div>
    <button class="btn" data-act="rec-record" ${r.busy ? 'disabled' : ''}>${fullRecorder && fullRecorder.state === 'recording' ? 'Stop · ' + Math.floor((Date.now()-fullStarted)/1000) + ' s' : 'Enregistrer ici'}</button>
    <button class="btn ghost" data-act="rec-pick" ${r.busy ? 'disabled' : ''}><span class="i">${ICO.mic}</span>Choisir l’enregistrement</button><input type="file" id="recFile" accept="audio/*,video/*,.m4a,.mp4,.mp3,.wav,.aac,.caf" hidden>
    <div class="rec-progress" ${r.busy || r.model === 'loading' ? '' : 'hidden'}><div class="bar"><i style="width:${r.pct}%"></i></div><small>${esc(r.phase)}</small></div>
    ${history ? '<h2>Dernières récitations</h2><div class="list">' + history + '</div>' : ''}`;
}
$('#panRecite').addEventListener('change', e => {
  if (e.target.id === 'recSurah') state.recite.n = Number(e.target.value);
  if (e.target.id === 'recFile' && e.target.files[0]) runRecite(e.target.files[0]);
});
$('#panRecite').addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  if (b.dataset.act === 'rec-record') { recordFull(); return; }
  if (b.dataset.act === 'rec-pick') $('#recFile').click();
  if (b.dataset.act === 'rec-prepare' && state.recite.model !== 'loading') prepareOreille().catch(e => { console.error(e); toast('L’oreille n’a pas réussi, réessaie'); });
});
let fullRecorder=null, fullStream=null, fullTimer=null, fullClock=null, fullStarted=0, fullKeep=false;
function stopFullRecording(keep) {
  fullKeep=keep; clearTimeout(fullTimer);clearInterval(fullClock);
  if(fullRecorder && fullRecorder.state !== 'inactive') fullRecorder.stop();
  else { fullStream?.getTracks().forEach(t=>t.stop());fullStream=null; }
}
async function recordFull() {
  if(fullRecorder && fullRecorder.state==='recording') { stopFullRecording(true);return; }
  if(!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { toast('Micro indisponible sur cet appareil');return; }
  try {
    const stream=await navigator.mediaDevices.getUserMedia({audio:true});
    if($('#panelLayer').hidden || state.seg!=='recite') {stream.getTracks().forEach(t=>t.stop());return;}
    fullStream=stream; const type=['audio/mp4','audio/webm;codecs=opus','audio/webm'].find(t=>MediaRecorder.isTypeSupported(t));
    const recorder=new MediaRecorder(stream,type?{mimeType:type}:undefined), chunks=[]; fullRecorder=recorder;fullKeep=false;
    recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
    recorder.onstop=()=>{ stream.getTracks().forEach(t=>t.stop());if(fullStream===stream)fullStream=null;const keep=fullKeep;fullRecorder=null;clearTimeout(fullTimer);clearInterval(fullClock);renderRecite();if(keep && chunks.length)runRecite(new Blob(chunks,{type:recorder.mimeType})); };
    recorder.start();fullStarted=Date.now();renderRecite();fullClock=setInterval(()=>{const b=$('[data-act="rec-record"]');if(b)b.textContent='Stop · '+Math.floor((Date.now()-fullStarted)/1000)+' s';},1000);fullTimer=setTimeout(()=>stopFullRecording(true),600000);
  } catch(_) { fullStream?.getTracks().forEach(t=>t.stop());fullStream=null;toast('Micro indisponible sur cet appareil'); }
}
async function runRecite(file) {
  const r = state.recite; if (r.busy) return;
  r.busy = true; r.file = file; if (r.url) URL.revokeObjectURL(r.url); r.url = URL.createObjectURL(file); recPlayer.src = r.url;
  r.phase = 'Ouverture de l’oreille…'; renderRecite();
  try {
    const m = await prepareOreille(); r.phase = 'Lecture de l’enregistrement…'; renderRecite();
    let decoded; try { decoded = await m.decodeToPcm16k(await file.arrayBuffer()); } catch (e) { console.error(e); toast('Format non lu : réenregistre avec Dictaphone'); return; }
    if (decoded.duration < 1.5) { toast('Enregistrement trop court'); return; }
    r.phase = 'Écoute 0 / 1'; renderRecite();
    const res = await m.transcribe(decoded.pcm, p => { if (p.status === 'segment') { r.phase = `Écoute ${p.done} / ${p.total}`; renderRecite(); } });
    const n = r.n, verses = (state.ayahsBySurah[n] || []).map(ay => ({ a: ay[1], text: ay[4] }));
    if (!verses.length) throw new Error('Texte de la sourate indisponible');
    const cmp = m.compare(verses, res.text, { basmalaInText: n === 1 }), verdict = m.verdict(cmp.score);
    r.result = { n, cmp, verdict, duration: decoded.duration, at: m.timeOfHypIndex(cmp, res.chunks) }; r.chunks = res.chunks;
    const t = todayKey(); const entry={ d: t, n, score: cmp.score, faults: cmp.faults, total: cmp.total, weak: cmp.words.filter(w => w.status !== 'ok').slice(0, 12).map(w => w.w), at: new Date().toISOString() }; write('recitals/' + t + '-' + n, entry); state.recitals=[entry,...state.recitals.filter(x=>x.d!==t || x.n!==n)];
    const rec = dayRec(t); rec.recited = [...(rec.recited || [])]; if (!rec.recited.includes(n)) rec.recited.push(n); state.days[t] = rec; write('days/' + t, rec);
    openRecital();
  } catch (e) { console.error(e); toast('L’oreille n’a pas réussi, réessaie'); }
  finally { r.busy = false; renderRecite(); }
}
function openRecital() {
  const { n, cmp, verdict, duration } = state.recite.result, s = state.surahInfo[n];
  // Les mots s'affichent avec leurs voyelles (texte d'origine) quand ils s'alignent un à un sur les mots comparés ; sinon la forme nue
  const verses = (state.ayahsBySurah[n] || []).map(ay => {
    const orig = String(ay[4] || '').trim().split(/\s+/).filter(t => recModule.normalize(t)), aligned = orig.length === recModule.words(ay[4]).length;
    return `<div class="rec-verse ar"><span class="num">۝${arNum(ay[1])}</span>${cmp.words.filter(w => w.a === ay[1]).map(w => `<button class="rw ${w.status}" data-act="rec-word" data-h="${w.hypIndex >= 0 ? w.hypIndex : ''}" data-a="${w.a}" data-i="${w.i}">${esc(aligned ? orig[w.i] : w.w)}${w.status === 'changed' && w.heard ? '<small>' + esc(w.heard) + '</small>' : ''}</button>`).join(' ')}</div>`;
  }).join('');
  openSheet(`${sheetHead(s.tr + ' · ' + s.fr, 'Récitation vérifiée · durée ' + Math.round(duration) + ' s')}<div class="summary"><div class="big">${cmp.score} %</div><h2 class="rec-${verdict.tone}">${esc(verdict.title)}</h2><p>${esc(verdict.text)}</p><p>${cmp.faults} mot(s) à vérifier sur ${cmp.total}</p></div>${cmp.basmalaSkipped ? '<p class="note">Basmala non entendue : non comptée</p>' : ''}${verses}${cmp.added.length ? '<p class="note">Mots en plus entendus : ' + cmp.added.map(x => esc(x.w)).join(' ') + '</p>' : ''}<div class="ctrls"><button class="btn ghost" data-act="rec-play-all">Réécouter tout</button><button class="btn ghost" data-act="rec-again">Réenregistrer</button><button class="btn" data-act="rec-done">Terminer</button></div><p class="note">L’oreille se trompe parfois ; elle ne juge ni les voyelles ni le tajwid. Un mot coloré est à vérifier, pas forcément faux.</p>`, true);
}
function playRecWord(b) {
  const result = state.recite.result, words = result.cmp.words; let h = b.dataset.h;
  if (h === '') { const index = words.findIndex(w => String(w.a) === b.dataset.a && String(w.i) === b.dataset.i); let closest = null; words.forEach((w, i) => { if (w.hypIndex != null && w.hypIndex >= 0 && (!closest || Math.abs(i - index) < closest.distance)) closest = { h: w.hypIndex, distance: Math.abs(i - index) }; }); if (!closest) return; h = closest.h; }
  const t = result.at(Number(h)); if (!Number.isFinite(t)) return;
  clearTimeout(recTimer); recPlayer.currentTime = Math.max(0, t - .3); recPlayer.play().catch(() => toast('Lecture impossible')); recTimer = setTimeout(() => recPlayer.pause(), 2500);
}

const stories = () => state.islam?.stories || [];
const storyById = id => stories().find(s => s.id === id);
const dailyItem = (items, read) => items.find(s => read[s.id] === todayKey()) || items.find(s => !read[s.id]);
const dailyStory = () => dailyItem(stories(), state.ip.read);
function saveIslam(rec) {
  const k = todayKey(); state.days[k] = rec;
  write('islam/progress', state.ip); write('days/' + k, rec); renderAll();
}
function markStory(id) {
  if (!storyById(id)) return;
  const k = todayKey(), rec = dayRec(k); state.ip.read[id] = k; rec.story = id; saveIslam(rec);
}
function splitParas(text) {
  const sentences = text.match(/[^.!?…]+[.!?…]+(?:\s*[»”]|[’'"])?|[^.!?…]+$/g) || [text]; let groups = [], part = [], words = 0;
  sentences.forEach(sentence => { const n = sentence.trim().split(/\s+/).length; if (part.length && (part.length >= 3 || words + n > 60)) { groups.push(part.join(' ')); part = []; words = 0; } part.push(sentence.trim()); words += n; }); if (part.length) groups.push(part.join(' '));
  return groups;
}
function storyBody(s) {
  const groups = splitParas(s.text);
  const minutes = Math.max(1, Math.ceil(s.text.trim().split(/\s+/).length / 200));
  let pos = null; const era = s.era.toLowerCase(), year = era.match(/an\s+(\d+)/);
  if (s.kind === 'sira') { if (year) pos = Math.min(100, Math.max(0, (622 + Number(year[1]) - 570) / 62 * 100)); else if (/avant la révélation|naissance|enfance/.test(era)) pos = 20; else if (/la mecque/.test(era)) pos = 73; else if (/médine/.test(era)) pos = 92; }
  const timeline = pos === null ? '' : '<div class="timeline"><i style="left:' + pos + '%"></i><span>570 Naissance</span><span>610 Révélation</span><span>622 Hégire</span><span>632 Décès</span></div>';
  return '<div class="story-title illum"><span class="badge">' + esc(s.era) + '</span> <small>' + minutes + ' min de lecture</small><h3>' + esc(s.title) + '</h3><span class="note">' + esc(s.who) + '</span></div><div class="divider" aria-hidden="true">✦</div>' + timeline + '<div class="story">' + groups.map(p => '<p>' + esc(p) + '</p>').join('') + '</div><p class="note">' + esc(s.source) + '</p>';
}
function storyActions(s) {
  return '<button class="btn" data-act="' + (state.ip.read[s.id] ? 'tell' : 'story-read') + '" data-id="' + esc(s.id) + '">' + (state.ip.read[s.id] ? 'La raconter' : 'Lue') + '</button>' +
    (state.ip.told[s.id] === todayKey() ? '<p class="checked i">Racontée ' + ICO.check + '</p>' : '');
}

/* ---------- quiz d'entraînement : ouvert à tout moment, 10 questions par manche (histoires, sourates, tajwid) ---------- */
const QUIZ_N = 10;
const shuffled = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function quizItem(id, kind, from, q, right, wrongs) {
  const choices = shuffled([right, ...wrongs]);
  return { id, kind, from, q, choices, ok: choices.indexOf(right) };
}
function quizPool() {
  const pool = [];
  stories().forEach(s => (s.quiz || []).forEach((q, i) => pool.push({ id: 'h:' + s.id + ':' + i, kind: 'Histoire', from: 'Histoire : ' + s.title, q: q.q, choices: q.choices, ok: q.ok })));
  if (state.q) {
    const all = state.q.surahs;
    all.filter(x => ORDER.includes(x.n) || state.memo[x.n]).forEach(x => {
      const others = shuffled(all.filter(y => y.n !== x.n && y.fr !== x.fr)).slice(0, 2);
      pool.push(quizItem('s:' + x.n, 'Sourate', 'Sourate ' + x.n + ' · ' + x.tr, 'Que veut dire « ' + x.tr + ' » ?', x.fr, others.map(y => y.fr)));
      const near = shuffled(all.filter(y => y.n !== x.n && Math.abs(y.n - x.n) <= 12)).slice(0, 2);
      pool.push(quizItem('n:' + x.n, 'Sourate', x.tr + ' · ' + x.fr, 'Quelle sourate porte le numéro ' + x.n + ' ?', x.tr, near.map(y => y.tr)));
    });
  }
  const rules = state.tajwid?.rules || [];
  rules.forEach(r => { const others = shuffled(rules.filter(x => x.id !== r.id)).slice(0, 2); pool.push(quizItem('t:' + r.id, 'Tajwid', '', 'Quelle règle est-ce ? « ' + r.short + ' »', r.name, others.map(x => x.name))); });
  return pool;
}
function quizPick(pool, n) {
  const last = state.ip.quiz.last || {};
  const rank = q => (last[q.id] === 0 ? 0 : last[q.id] === undefined ? 1 : 2) + Math.random() * .5; // ratées d'abord, puis jamais vues, puis réussies
  return shuffled(pool).map(q => [rank(q), q]).sort((a, b) => a[0] - b[0]).slice(0, n).map(x => x[1]);
}
function openQuiz() {
  const pool = quizPool();
  if (!pool.length) { toast('Contenu indisponible'); return; }
  const byKind = k => pool.filter(q => q.kind === k);
  let qs = [...quizPick(byKind('Histoire'), 5), ...quizPick(byKind('Sourate'), 3), ...quizPick(byKind('Tajwid'), 2)];
  if (qs.length < QUIZ_N) qs = qs.concat(quizPick(pool.filter(q => !qs.includes(q)), QUIZ_N - qs.length));
  state.quiz = { questions: shuffled(qs), i: 0, right: 0, answer: null, saved: false };
  openSheet('', true); renderQuiz();
}
function renderQuiz() {
  const q = state.quiz; if (!q) return; const n = q.questions.length;
  if (q.i >= n) {
    if (!q.saved) {
      q.saved = true; const rec = dayRec(todayKey());
      state.ip.quiz.asked += n; state.ip.quiz.right += q.right;
      rec.quizAsked = (rec.quizAsked || 0) + n; rec.quizRight = (rec.quizRight || 0) + q.right; saveIslam(rec);
    }
    const verdict = q.right === n ? 'Sans faute.' : q.right >= n * .7 ? 'Bien. Les questions ratées reviendront en premier.' : 'Les questions ratées reviendront en premier.';
    $('#sheet').innerHTML = sheetHead('Quiz terminé') + '<div class="summary"><div class="big">' + q.right + ' / ' + n + '</div><p>' + verdict + '</p></div><button class="btn" data-act="quiz">Encore ' + QUIZ_N + ' questions</button><button class="btn ghost" data-act="close">Fermer</button>'; return;
  }
  const item = q.questions[q.i], done = q.answer !== null;
  $('#sheet').innerHTML = sheetHead('Quiz d’entraînement', 'Question ' + (q.i + 1) + ' / ' + n + ' · ' + item.kind) + '<h3>' + esc(item.q) + '</h3>' +
    item.choices.map((c, i) => '<button class="btn plain quiz-choice' + (!done ? '' : i === item.ok ? ' correct' : i === q.answer ? ' wrong' : '') + '" data-act="quiz-answer" data-v="' + i + '" ' + (done ? 'disabled' : '') + '>' + esc(c) + '</button>').join('') +
    (done ? '<p role="status">' + (q.answer === item.ok ? 'Bonne réponse.' : 'Bonne réponse : ' + esc(item.choices[item.ok])) + (item.from ? '<br><small class="note">' + esc(item.from) + '</small>' : '') + '</p><button class="btn" data-act="quiz-next">' + (q.i + 1 < n ? 'Suivant' : 'Résultat') + '</button>' : '');
}
function renderEntrainement() {
  const el = $('#entrainement'); if (!el) return;
  const due = dueSurahs().length, qz = state.ip.quiz || { asked: 0, right: 0 };
  const quizSub = qz.asked ? qz.asked + ' question' + (qz.asked > 1 ? 's' : '') + ' · ' + Math.round(qz.right * 100 / qz.asked) + ' % de bonnes réponses' : 'Histoires, sourates et tajwid';
  el.innerHTML = '<div class="list">' + [
    menuRow('quiz', ICO.check, 'Quiz d’entraînement', quizSub, 'data-act'),
    menuRow('memo', ICO.heart, 'Par cœur', due ? due + ' sourate' + (due > 1 ? 's' : '') + ' à réviser' : 'Apprentissage et révisions'),
    menuRow('recite', ICO.mic, 'Récite et vérifie', 'Écouter ta récitation'),
    menuRow('echo', ICO.repeat, 'Écoute et répète', 'Verset par verset'),
    menuRow('tajwid', ICO.book, 'Règles de tajwid', 'Les règles de lecture')].join('') + '</div>';
}
function openTell(id) {
  const s = storyById(id); if (!s) return;
  openSheet(sheetHead(s.title, s.who) + '<h3>Les points pour la raconter</h3>' +
    s.points.map((p, i) => '<div class="tell-point"><button class="btn plain" data-act="point" aria-expanded="false">' + rosette(i + 1) + ' Point ' + (i + 1) + '</button><p hidden>' + esc(p) + '</p></div>').join('') +
    '<button class="link" data-act="reveal">Tout révéler</button><p>Raconte-la à quelqu’un aujourd’hui, puis valide.</p><button class="btn" data-act="told" data-id="' + esc(id) + '">Je l’ai racontée</button>', true);
}
function openStory(id) {
  const s = storyById(id); if (!s) return;
  openSheet(sheetHead(s.title, s.who) + storyBody(s) + '<h3>Les points clés</h3><ul>' + s.points.map(p => '<li>' + esc(p) + '</li>').join('') + '</ul>' + storyActions(s), true);
}
function renderIslam() {
  const s=dailyStory() || storyById(dayRec(todayKey()).story);
  if(!state.islam){$('#islam').innerHTML='<p class="empty">Contenu indisponible</p>';return;}
  const sentence=s ? (s.text.match(/^.*?[.!?…](?:\s|$)/)?.[0] || s.text).trim() : '';
  $('#islam').innerHTML=(s ? `<button class="card story-preview" data-act="story-open" data-id="${esc(s.id)}"><small class="eyebrow">L’histoire du jour</small><strong>${esc(s.title)}</strong><span class="excerpt">${esc(sentence)}</span><span class="more">Lire ›</span></button>` : '<div class="card">Programme terminé</div>') + '<div class="list">'+[menuRow('stories-list',ICO.book,'Toutes les histoires','Retrouve les histoires lues','data-act'),menuRow('hadith-open',ICO.book,'Hadith du jour','Les 40 de Nawawi','data-act'),menuRow('sens-list',ICO.heart,'Le sens des sourates','Comprendre et raconter','data-act')].join('')+'</div>';
}
function openStories() { openSheet(sheetHead('Toutes les histoires')+'<div class="list">'+stories().map(s=>`<button class="srow" data-act="story-open" data-id="${esc(s.id)}"><span class="t"><b>${esc(s.title)}</b><small>${esc(s.who)}</small></span>${state.ip.read[s.id]?'✓':''}</button>`).join('')+'</div>',true); }
function openHadith() {
 const h=dailyItem(state.islam?.hadiths||[],state.ip.hadithRead);
 openSheet(sheetHead('Hadith du jour')+(h?`<h3>Hadith n° ${h.n}</h3><p class="mushaf">${esc(h.ar)}</p><p class="story">${esc(h.fr)}</p><p class="note">${esc(h.narrator)} · ${esc(h.source)}</p><p>${esc(h.lesson)}</p>${state.ip.hadithRead[h.id]?'Lu ✓':`<button class="btn" data-act="hadith-read" data-id="${esc(h.id)}">Je l’ai lu ✓</button>`}`:'<p>Tous les hadiths ont été lus.</p>'),true);
}

function burst(rect) { if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; for (let i=0;i<10;i++) { const star=document.createElement('span'), angle=2*Math.PI*i/10; star.className='spark'; star.textContent='✦'; star.style.left=(rect.left+rect.width/2)+'px'; star.style.top=(rect.top+rect.height/2)+'px'; star.style.setProperty('--x', Math.cos(angle)*70+'px'); star.style.setProperty('--y', Math.sin(angle)*70-30+'px'); document.body.appendChild(star); setTimeout(() => star.remove(),700); } }
function islamAction(e) {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const id = b.dataset.id, act = b.dataset.act;
  if (act === 'quiz-answer' && state.quiz && state.quiz.i < state.quiz.questions.length && state.quiz.answer === null) {
    state.quiz.answer = Number(b.dataset.v); const item = state.quiz.questions[state.quiz.i], ok = state.quiz.answer === item.ok;
    if (ok) state.quiz.right++;
    state.ip.quiz.last = state.ip.quiz.last || {}; state.ip.quiz.last[item.id] = ok ? 1 : 0; write('islam/progress', state.ip);
    renderQuiz();
  }
  if (act === 'quiz-next' && state.quiz && state.quiz.i < state.quiz.questions.length && state.quiz.answer !== null) { state.quiz.i++; state.quiz.answer = null; renderQuiz(); }
  if (act === 'point') { b.nextElementSibling.hidden = false; b.setAttribute('aria-expanded', 'true'); }
  if (act === 'reveal') $$('.tell-point', $('#sheet')).forEach(p => { $('p', p).hidden = false; $('button', p).setAttribute('aria-expanded', 'true'); });
  if (act === 'told' && storyById(id)) {
    const rect = b.getBoundingClientRect(); const k = todayKey(), rec = dayRec(k); state.ip.told[id] = k; rec.told = true; saveIslam(rec); toast('Racontée.'); closeSheet(); burst(rect);
  }
  if (act === 'stories-list') openStories();
  if (act === 'hadith-open') openHadith();
  if (act === 'story-open') openStory(id);
  if (act === 'story-read') { markStory(id); if (sheetOpen()) openStory(id); }
  if (act === 'tell') openTell(id);
  if (act === 'quiz') openQuiz();
  if (act === 'sens-list') openSensList();
  if (act === 'hadith-read' && (state.islam?.hadiths || []).some(h => h.id === id) && !state.ip.hadithRead[id]) {
    const k = todayKey(), rec = dayRec(k); state.ip.hadithRead[id] = k; rec.hadith = id; saveIslam(rec); if(sheetOpen()) openHadith();
  }
}
$('#islam').addEventListener('click', islamAction);
$('#sheet').addEventListener('click', islamAction);
$('#panEcho').addEventListener('click', e => { const b = e.target.closest('[data-echo]'); if (b) openEcho(Number(b.dataset.echo)); });
function openEcho(n) {
  stopAudio(); clearInterval(state.echoTimer);
  state.echo = { n, i: 1, phase: 'idle', counted: {} };
  openSheet('', true); renderEcho();
}
function renderEcho() {
  const e = state.echo; if (!e) return;
  const s = state.surahInfo[e.n], ay = state.ayahsBySurah[e.n][e.i - 1];
  $('#sheet').innerHTML = sheetHead(s.fr, 'Verset ' + e.i + ' / ' + s.count) +
    '<div class="verse-box"><div class="ar">' + esc(ay[4]) + '</div></div><div class="thick-track"><div id="echoFill" class="thick-fill" style="width:' + (e.phase === 'done' ? 100 : 0) + '%"></div></div><p class="note" role="status">' +
    ({ idle: 'Prêt à écouter', listen: 'Écoute Al-Dosari', repeat: 'À toi', again: 'Écoute encore', done: 'Verset terminé' }[e.phase]) +
    '</p><button class="btn" data-act="echo-play">' + (e.phase === 'idle' ? 'Écouter' : e.phase === 'done' ? 'Rejouer' : 'Recommencer') + '</button>' +
    (e.phase === 'done' ? '<button class="btn ghost" data-act="echo-next" style="margin-top:10px">' + (e.i === s.count ? 'Terminer' : 'Suivant') + '</button>' : '') +
    (sensOf(e.n) ? '<p class="sens-row"><button class="sens-link" data-act="sens" data-n="' + e.n + '" data-from="echo">✦ Le sens de la sourate</button></p>' : '');
}
function echoListen() {
  const e = state.echo; if (!e) return;
  clearInterval(state.echoTimer); e.phase = 'listen'; renderEcho();
  playVerse(e.n, e.i, 1, null, () => {
    if (state.echo !== e) return;
    e.phase = 'repeat'; renderEcho();
    const duration = verseDuration(e.n, e.i) * 1000, start = Date.now();
    const update = () => {
      if (state.echo !== e) { clearInterval(state.echoTimer); return; }
      const left = Math.max(0, 1 - (Date.now() - start) / duration);
      const fill = $('#echoFill'); if (fill) fill.style.width = (left * 100) + '%';
      if (left > 0) return;
      clearInterval(state.echoTimer); e.phase = 'again'; renderEcho();
      playVerse(e.n, e.i, 1, null, () => {
        if (state.echo !== e) return;
        e.phase = 'done';
        if (!e.counted[e.i]) {
          e.counted[e.i] = true; const k = todayKey(), rec = dayRec(k);
          rec.echo = (rec.echo || 0) + 1; state.days[k] = rec; write('days/' + k, rec);
        }
        renderEcho();
      });
    };
    state.echoTimer = setInterval(update, 50); update();
  });
}
function sheetHead(title, sub = '') {
  return '<div class="sheet-head"><div><h2>' + esc(title) + '</h2><small>' + esc(sub) + '</small></div><button class="iconbtn i" data-act="close" aria-label="Fermer">' + ICO.x + '</button></div>';
}

/* ---------- le sens de la sourate ---------- */
function sensOf(n) { return state.sens ? state.sens[n] : null; }
function sensBody(n, x, s) {
  return '<div class="surah-head"><div class="ar" dir="rtl">' + esc(s.ar) + '</div><div class="tr">Sourate ' + n + ' · ' + s.count + ' versets</div></div>' +
    '<h3 class="sens-h">De quoi elle parle</h3><p class="sens-p">' + esc(x.about) + '</p>' +
    '<h3 class="sens-h">Pourquoi elle est descendue</h3><p class="sens-p">' + esc(x.why) + '</p>' +
    '<div class="divider" aria-hidden="true">✦</div>' +
    '<div class="story-title"><span class="badge">L\'histoire</span><h3>' + esc(x.story.title) + '</h3></div>' +
    '<div class="story">' + splitParas(x.story.text).map(t => '<p>' + esc(t) + '</p>').join('') + '</div>' +
    '<p class="note">' + esc(x.source) + '</p><p class="note">' + esc(state.sensSource) + '</p>';
}
function openSens(n, from) {
  const x = sensOf(n), s = state.surahInfo[n]; if (!x || !s) return;
  if (from === 'list') state.sensScroll = $('#sheet').scrollTop;
  if (from === 'practice' || from === 'echo') { stopAudio(); clearInterval(state.echoTimer); if (state.echo && state.echo.phase !== 'done') state.echo.phase = 'idle'; }
  state.sensBack = from;
  const back = { practice: 'Retour à la séance', echo: 'Retour à l\'écoute', list: 'Toutes les sourates' }[from];
  const html = sheetHead('Le sens de la sourate', s.tr + ' · ' + s.fr) + sensBody(n, x, s) +
    (back ? '<button class="btn ghost" data-act="sens-back" style="margin-top:14px">' + back + '</button>' : '<button class="btn ghost" data-act="close" style="margin-top:14px">Fermer</button>');
  if (from && sheetOpen()) { $('#sheet').innerHTML = html; $('#sheet').scrollTop = 0; }
  else openSheet(html, true);
}
function openSensList() { state.sensScroll = 0; openSheet('', true); renderSensList(); }
function renderSensList() {
  $('#sheet').innerHTML = sheetHead('Le sens des sourates', ORDER.filter(n => sensOf(n)).length + ' sourates · dans l\'ordre du programme') +
    '<div class="list">' + ORDER.filter(n => sensOf(n) && state.surahInfo[n]).map(n => { const s = state.surahInfo[n], x = sensOf(n);
      return '<button class="srow" data-act="sens" data-n="' + n + '" data-from="list"><span class="n">' + n + '</span><span class="t"><b>' + esc(s.tr) + '</b><small>' + esc(x.story.title) + '</small></span><span class="ar">' + esc(s.ar.replace(/^سُورَةُ\s*/, '')) + '</span></button>'; }).join('') + '</div>';
  $('#sheet').scrollTop = state.sensScroll || 0;
}
function openRule(id) {
  const r = state.tajwid?.rules.find(r => r.id === id); if (!r) return;
  openSheet(sheetHead(r.name) + '<p class="mushaf">' + esc(r.ar) + '</p>' +
    [["Ce que c'est", r.what], ['Comment le dire', r.how], ['Écoute chez Al-Dosari', r.listen]].map(([h, t]) => '<h3>' + h + '</h3><p>' + esc(t) + '</p>').join('') +
    r.examples.map(e => {
      const ay = state.ayahsBySurah[e.s]?.[e.a - 1], si = state.surahInfo[e.s]; if (!ay || !si) return '';
      return '<p class="mushaf">' + ay[4].split(' ').map((w, i) => e.w.includes(i) ? '<mark class="hl">' + esc(w) + '</mark>' : esc(w)).join(' ') + '</p><p class="note">Sourate ' + esc(si.fr) + ' (' + e.s + '), verset ' + e.a + '</p><p class="note">' + esc(e.hl) + ' · ' + esc(e.why) + '</p>' +
        (hasAudio(e.s) ? '<button class="btn ghost" data-act="rule-play" data-n="' + e.s + '" data-a="' + e.a + '">Écouter le verset</button>' : '');
    }).join('') + '<button class="btn" data-act="close">Fermer</button>', true);
}
$('#panTajwid').addEventListener('click', e => { const b = e.target.closest('[data-rule]'); if (b) openRule(b.dataset.rule); });

function renderMemo() {
  if (!state.q) return;
  $$('#filters button').forEach(b => b.classList.toggle('on', b.dataset.f === state.filter));
  let ns = state.filter === 'all' ? state.q.surahs.map(s => s.n) : ORDER.slice();
  if (state.filter === 'learning' || state.filter === 'known' || state.filter === 'todo') ns = ns.filter(n => surahStatus(n) === state.filter);
  const t = todayKey();
  const html = ns.map(n => {
    const s = state.surahInfo[n], st = surahStatus(n), h = heldCount(n), m = state.memo[n] || {};
    const due = st === 'known' && m.nextReview && m.nextReview <= t;
    const chip = due ? '<span class="chip due">À réviser</span>' : st === 'known' ? '<span class="chip known">Sue</span>' : st === 'learning' ? `<span class="chip">${h}/${s.count}</span>` : '<span class="chip todo">À apprendre</span>';
    const pct = st === 'known' ? 100 : Math.round(100 * h / s.count);
    const sub = st === 'known' && m.nextReview ? `révision ${m.nextReview <= t ? 'à faire' : 'le ' + frDate(m.nextReview)}` : `${esc(s.fr)} · ${s.count} verset${s.count > 1 ? 's' : ''}${hasLocalAudio(n) ? '' : ' · audio en ligne'}`;
    return `<button class="srow" data-n="${n}"><span class="n">${n}</span><span class="t"><b>${esc(s.tr)}</b><small>${sub}</small><span class="bar"><i style="width:${pct}%"></i></span></span>${chip}<span class="ar">${esc(s.ar.replace(/^سُورَةُ\s*/, ''))}</span></button>`;
  }).join('');
  $('#surahList').innerHTML = html || '<p class="empty">Rien dans cette liste pour l\'instant.</p>';
}

function renderProgress() {
  const ip = state.ip;
  $('#islamStats').innerHTML = [['Histoires lues', Object.keys(ip.read).length], ['Racontées', Object.keys(ip.told).length], ['Hadiths lus', Object.keys(ip.hadithRead).length], ['Quiz', ip.quiz.asked ? Math.round(ip.quiz.right * 100 / ip.quiz.asked) + ' %' : '—']].map(([label, value]) => '<div class="metric"><div class="lbl">' + label + '</div><div class="val">' + value + '</div></div>').join('');
  if (!state.q) return;
  const read = pagesReadCount(), d = dose(), t = todayKey();
  $('#pgRead').textContent = read;
  $('#pgFill').style.width = (100 * read / 604).toFixed(1) + '%';
  const left = 604 - read;
  $('#pgProj').textContent = left > 0 ? `À ${d} page${d > 1 ? 's' : ''} par jour, dernière page le ${frDate(addDays(t, Math.ceil(left / d)))}` : 'Le Coran entier est lu.';
  const knownProg = ORDER.filter(n => surahStatus(n) === 'known').length;
  const knownAll = Object.keys(state.memo).filter(n => state.memo[n].status === 'known').length;
  $('#knownN').textContent = knownAll;
  $('#knownSub').textContent = `${knownProg} / ${ORDER.length} au programme`;
  const progVerses = ORDER.reduce((a, n) => a + state.surahInfo[n].count, 0);
  const held = ORDER.reduce((a, n) => a + (surahStatus(n) === 'known' ? state.surahInfo[n].count : heldCount(n)), 0);
  $('#heldN').textContent = held;
  $('#heldSub').textContent = `sur ${progVerses} au programme`;
  $('#bestStreak').textContent = Math.max(bestStreak(), streak());
  const wk = weekKeys();
  const mins = wk.reduce((a, k) => a + ((state.days[k] || {}).minutes || 0), 0);
  const pages = wk.reduce((a, k) => a + ((state.days[k] || {}).pages || []).length, 0);
  $('#weekMins').innerHTML = `${mins}<small> min</small>`;
  $('#weekPages').textContent = `${pages} page${pages > 1 ? 's' : ''} lue${pages > 1 ? 's' : ''}`;
  const end = wk[6]; const start = addDays(end, -83);
  let cells = '';
  for (let i = 0; i < 84; i++) { const k = addDays(start, i); const r = state.days[k]; const c = k > t ? 'f' : r && isComplete(r) ? 'd' : r && started(r) ? 'p' : ''; cells += `<i class="${c}" title="${k}"></i>`; }
  $('#heat').innerHTML = cells;
}

/* ---------- navigation ---------- */
function showTab(tab) {
  state.tab = tab;
  $('#btnSettings').hidden = tab !== 'today';
  $$('.screen').forEach(s => { s.hidden = s.id !== tab; });
  $$('nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  $('#screenTitle').textContent = TITLES[tab];
  state.readStart = null; stopAudio();
  window.scrollTo(0, 0);
  renderAll();
}
$$('nav button').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));
$('#btnSettings').addEventListener('click', openSettings);
const menuRow = (act, icon, title, sub, attr='data-open') => `<button class="srow menu-row" ${attr}="${act}"><span class="menu-icon">${icon}</span><span class="t"><b>${title}</b><small>${sub}</small></span><span class="menu-chevron">›</span></button>`;
$('#coranMenu').innerHTML = [menuRow('sourates',ICO.book,'Les sourates','Les 114 sourates')].join('');
function openPanel(type) {
  if (!state.q) { toast('Chargement en cours'); return; }
  $('#reader').hidden=type!=='reader'; $('#train').hidden=!['memo','recite','echo','tajwid'].includes(type); $('#surahDirectory').hidden=type!=='sourates';
  const titles={reader:'Lecture',sourates:'Les sourates',memo:'Par cœur',recite:'Récite et vérifie',echo:'Écoute et répète',tajwid:'Règles de tajwid'};
  $('#panelTitle').textContent=titles[type]; $('#panelLayer').hidden=false; document.body.style.overflow='hidden';
  if(type==='reader') { state.readStart=Date.now(); renderRead(); }
  if(type==='sourates') $('#surahDirectory').innerHTML='<div class="list">'+state.q.surahs.map(x=>menuRow(x.n,ICO.book,esc(x.tr),esc(x.fr),'data-surah')).join('')+'</div>';
  if(['memo','recite','echo','tajwid'].includes(type)) { state.seg=type; renderMemo(); renderTrain(); }
  $('#panelLayer').scrollTop=0;
}
function closePanel() { stopFullRecording(false); stopAudio(); state.readStart=null; $('#panelLayer').hidden=true; document.body.style.overflow=''; renderAll(); }
$('#resumeRead').addEventListener('click',()=>{state.page=state.progress.cursor;state.pageTouched=true;openPanel('reader');});
$('#panelClose').addEventListener('click',closePanel);
$('#coranMenu').addEventListener('click',e=>{const b=e.target.closest('[data-open]');if(b)openPanel(b.dataset.open);});
$('#entrainement').addEventListener('click',e=>{const b=e.target.closest('[data-open],[data-act]');if(!b)return;if(b.dataset.open)openPanel(b.dataset.open);else if(b.dataset.act==='quiz')openQuiz();});
$('#surahDirectory').addEventListener('click',e=>{const b=e.target.closest('[data-surah]');if(!b)return; const ay=state.ayahsBySurah[Number(b.dataset.surah)]?.[0];if(ay){state.page=ay[2];state.pageTouched=true;openPanel('reader');}});
$('#steps').addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const act = b.dataset.act;
  if (act === 'guided') return sessionOpen();
  if (act === 'read') { state.page = Math.min(604, state.progress.cursor || 1); state.pageTouched = true; showTab('read'); }
  else if (act === 'story') { showTab('islam'); }
  else if (act === 'recite') { openPractice(Number(b.dataset.n), 'learn'); }
  else if (act === 'review') { const due = dueSurahs(); if (due.length) openPractice(due[0], 'review'); else { state.filter = 'known'; showTab('train'); } }
  else { state.filter = 'known'; showTab('train'); }
});
$('#pgPrev').addEventListener('click', () => { state.page--; state.pageTouched = true; state.sel = null; stopAudio(); renderRead(); window.scrollTo(0, 0); });
$('#pgNext').addEventListener('click', () => { state.page++; state.pageTouched = true; state.sel = null; stopAudio(); renderRead(); window.scrollTo(0, 0); });
$('#mushaf').addEventListener('click', e => {
  const sb = e.target.closest('[data-sens]'); if (sb) { stopAudio(); return openSens(Number(sb.dataset.sens)); }
  const sp = e.target.closest('.ayah'); if (!sp) return;
  const s = Number(sp.dataset.s), a = Number(sp.dataset.a);
  if (state.sel && state.sel[0] === s && state.sel[1] === a && !player.paused) { stopAudio(); return; }
  state.sel = [s, a];
  $$('#mushaf .ayah').forEach(x => x.classList.toggle('on', x === sp));
  playVerse(s, a, 1, sp);
});
$('#btnRead').addEventListener('click', markPageRead);
$('#train .segs').addEventListener('click', e => { const b = e.target.closest('[data-seg]'); if (b) { state.seg = b.dataset.seg; renderTrain(); } });
$('#filters').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; state.filter = b.dataset.f; renderMemo(); });
$('#surahList').addEventListener('click', e => { const b = e.target.closest('.srow'); if (!b) return; const n = Number(b.dataset.n); openPractice(n, surahStatus(n) === 'known' ? 'review' : 'learn'); });
setInterval(() => { if (state.tab === 'read' && state.readStart) $('#mins').textContent = Math.floor((Date.now() - state.readStart) / 60000); }, 15000);

function markPageRead() {
  const p = state.page, t = todayKey();
  const rec = dayRec(t); rec.pages = [...rec.pages]; if (!rec.pages.includes(p)) rec.pages.push(p);
  const mins = state.readStart ? Math.min(60, Math.round((Date.now() - state.readStart) / 60000)) : 0;
  rec.minutes = (rec.minutes || 0) + mins; state.readStart = Date.now();
  const pr = { cursor: state.progress.cursor || 1, pagesRead: { ...state.progress.pagesRead, [p]: t } };
  let c = 1; while (c <= 604 && pr.pagesRead[c]) c++; pr.cursor = Math.min(c, 604);
  state.days[t] = rec; state.progress = pr;
  write('days/' + t, rec); write('coran/progress', pr);
  const n = rec.pages.length, d = dose();
  toast(n >= d ? `Page ${p} lue · lecture du jour faite ✓` : `Page ${p} lue · ${n}/${d}`);
  if (p < 604) { state.page = p + 1; state.pageTouched = true; }
  state.sel = null; stopAudio();
  renderAll(); window.scrollTo(0, 0);
}

/* ---------- audio ---------- */
const RECITANT = 'Yasser_Ad-Dussary_128kbps'; // everyayah.com, un mp3 par verset (SSSAAA.mp3)
const player = $('#player');
const blobs = {};          // sourates embarquées : n → URL blob (null si KO)
const remote = new Map();  // versets en ligne : 'n:i' → URL blob, les 60 derniers gardés en mémoire (le service worker garde le reste)
let seg = null, loopLeft = 0, raf = 0, playingEl = null, loopTimer = 0;
const pad3 = x => String(x).padStart(3, '0');
const verseUrl = (n, i) => `https://everyayah.com/data/${RECITANT}/${pad3(n)}${pad3(i)}.mp3`;
async function preloadAudio(n) {
  if (!hasLocalAudio(n)) return null;
  if (blobs[n] !== undefined) return blobs[n];
  try { const r = await fetch(`data/audio/${n}.mp4`); if (!r.ok) throw new Error(r.status); blobs[n] = URL.createObjectURL(await r.blob()); }
  catch (e) { console.warn('audio', n, e); blobs[n] = null; }
  return blobs[n];
}
async function fetchVerse(n, i) {
  const k = n + ':' + i;
  if (remote.has(k)) { const u = remote.get(k); remote.delete(k); remote.set(k, u); return u; }
  try {
    const r = await fetch(verseUrl(n, i)); if (!r.ok) throw new Error(r.status);
    const u = URL.createObjectURL(await r.blob());
    remote.set(k, u);
    if (remote.size > 60) { const [k0, u0] = remote.entries().next().value; remote.delete(k0); URL.revokeObjectURL(u0); }
    return u;
  } catch (e) {
    console.warn('audio en ligne', n, i, e);
    return navigator.onLine === false ? null : verseUrl(n, i); // sans CORS sur ce verset : le lecteur lit l'URL directement
  }
}
function verseDuration(n, i) {
  const c = state.cues[n]; if (c && c[i] !== undefined) return c[i] - c[i - 1];
  return isFinite(player.duration) && player.duration > 0 ? player.duration : 5;
}
player.addEventListener('error', () => { if (seg) { toast(hasLocalAudio(seg.n) ? 'Le son n\'a pas pu être lu' : 'Vérifie ta connexion : cette sourate se lit en ligne'); stopAudio(); } });
function stopAudio() {
  state.audioRequest++; state.onSegEnd = null;
  cancelAnimationFrame(raf); clearTimeout(loopTimer); seg = null; loopLeft = 0;
  if (!player.paused) player.pause();
  if (playingEl) { playingEl.classList.remove('playing'); playingEl = null; }
  setPlayUi(false);
}
function setPlayUi(on) { const b = $('#pPlay'); if (b) b.classList.toggle('on', on); const l = $('#pLoop'); if (l) l.classList.toggle('on', on && loopLeft > 0); }
async function playVerse(n, i, times, el, onEnd = null) {
  stopAudio();
  const request = state.audioRequest;
  const local = hasLocalAudio(n), info = state.surahInfo[n];
  if (!info || i < 1 || i > info.count) return;
  let url, segment;
  if (local) {
    url = blobs[n]; if (url === undefined) url = await preloadAudio(n);
    const c = state.cues[n]; if (!c || c[i] === undefined) return;
    segment = { n, i, start: c[i - 1], end: c[i] };
  } else {
    if (navigator.onLine === false) { toast('Connecte-toi à internet : cette sourate se lit en ligne'); return; }
    url = await fetchVerse(n, i);
    segment = { n, i, start: 0, end: Infinity }; // un fichier par verset : on lit jusqu'à la fin
    if (i < info.count) fetchVerse(n, i + 1); // le verset suivant se charge pendant celui-ci
  }
  if (request !== state.audioRequest) return;
  if (!url) { toast(local ? 'Audio indisponible' : 'Vérifie ta connexion : cette sourate se lit en ligne'); return; }
  if (player.src !== url) { player.src = url; player.load(); }
  if (player.readyState < 1) await new Promise(res => { const done = () => res(); player.addEventListener('loadedmetadata', done, { once: true }); setTimeout(done, local ? 1500 : 8000); });
  if (request !== state.audioRequest) return;
  state.onSegEnd = onEnd;
  seg = segment; loopLeft = Math.max(0, times - 1);
  if (el) { playingEl = el; el.classList.add('playing'); }
  seekPlay();
}
function seekPlay() {
  if (!seg) return;
  try { player.currentTime = seg.start; } catch (e) { /* métadonnées pas prêtes */ }
  player.play().then(() => setPlayUi(true)).catch(e => { console.warn(e); toast('Touche encore une fois pour lancer le son'); });
  cancelAnimationFrame(raf); raf = requestAnimationFrame(tick);
}
function tick() {
  if (!seg) return;
  if (player.paused && !player.seeking && !player.ended) { raf = requestAnimationFrame(tick); return; }
  if (player.currentTime >= seg.end - 0.04 || player.ended) {
    player.pause();
    if (loopLeft > 0) { loopLeft--; setPlayUi(true); loopTimer = setTimeout(seekPlay, 900); }
    else { seg = null; setPlayUi(false); if (playingEl) { playingEl.classList.remove('playing'); playingEl = null; } const done = state.onSegEnd; state.onSegEnd = null; if (done) done(); }
    return;
  }
  raf = requestAnimationFrame(tick);
}

/* ---------- feuilles ---------- */
let closeTimer = 0;
function sheetOpen() { const l = $('#sheetlayer'); return !l.hidden && !l.classList.contains('closing'); }
function openSheet(html, full) {
  clearTimeout(closeTimer); $('#sheetlayer').classList.remove('closing');
  const sh = $('#sheet'); sh.className = 'sheet' + (full ? ' full' : ''); sh.innerHTML = html;
  $('#sheetlayer').hidden = false; document.body.style.overflow = 'hidden';
}
function closeSheet() {
  clearInterval(state.echoTimer); state.echo = null; state.quiz = null; document.body.style.overflow = $('#panelLayer').hidden ? '' : 'hidden'; stopAudio(); stopRecPlayer(); state.practice = null; renderAll();
  const layer = $('#sheetlayer'); if (layer.hidden || layer.classList.contains('closing')) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { layer.hidden = true; return; }
  layer.classList.add('closing'); clearTimeout(closeTimer);
  closeTimer = setTimeout(() => { layer.hidden = true; layer.classList.remove('closing'); }, 200);
}
$('#sheetlayer').addEventListener('click', e => { if (e.target === e.currentTarget) closeSheet(); });
$('#sheet').addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const act = b.dataset.act, p = state.practice;
  if (act === 'close') return closeSheet();
  if (act === 'rec-word') return playRecWord(b);
  if (act === 'rec-play-all') { clearTimeout(recTimer); recPlayer.currentTime = 0; recPlayer.play().catch(() => toast('Lecture impossible')); return; }
  if (act === 'rec-again') { closeSheet(); $('#recFile').click(); return; }
  if (act === 'rec-done') return closeSheet();
  if (act === 'export') return exportProgress();
  if (act === 'restore-pick') return $('#restoreFile').click();
  if (act === 'restore-apply') return restoreProgress();
  if (act === 'dose') { state.settings.dose = Number(b.dataset.v); saveSettings(); return renderSettings(); }
  if (act === 'fs') { state.settings.fs = Number(b.dataset.v); applyFs(); saveSettings(); return renderSettings(); }
  if (act === 'echo-play') return echoListen();
  if (act === 'echo-next' && state.echo) {
    if (state.echo.i >= state.surahInfo[state.echo.n].count) return closeSheet();
    state.echo.i++; state.echo.phase = 'idle'; return renderEcho();
  }
  if (act === 'rule-play') return playVerse(Number(b.dataset.n), Number(b.dataset.a), 1, b);
  if (act === 'sens') return openSens(Number(b.dataset.n), b.dataset.from);
  if (act === 'sens-back') { const f = state.sensBack; return f === 'practice' && state.practice ? renderPractice() : f === 'echo' && state.echo ? renderEcho() : f === 'list' ? renderSensList() : closeSheet(); }
  if (!p) return;
  if (act === 'play') return playVerse(p.n, p.i, 1);
  if (act === 'loop') return playVerse(p.n, p.i, 3);
  if (act === 'hide') { p.hidden = !p.hidden; return renderPractice(); }
  if (act === 'prev') { if (p.i > 1) { p.i--; p.hidden = p.mode === 'review'; stopAudio(); renderPractice(); } return; }
  if (act === 'next') { if (p.i < state.surahInfo[p.n].count) { p.i++; p.hidden = p.mode === 'review'; stopAudio(); renderPractice(); } return; }
  if (act === 'ok' || act === 'ko') return grade(act === 'ok');
  if (act === 'known') return markKnown(p.n);
  if (act === 'redo') { p.summary = null; const miss = Object.keys(p.results).filter(i => !p.results[i]).map(Number); p.i = miss[0] || 1; p.results = {}; p.hidden = p.mode === 'review'; p.only = miss.length ? miss : null; return renderPractice(); }
});
$('#sheet').addEventListener('change', e => {
  if (e.target.id === 'restoreFile') { const f=e.target.files[0]; if(f) f.text().then(text => { try { const data=JSON.parse(text); if (!data || typeof data !== 'object' || Array.isArray(data) || Object.keys(data).some(k => !k.startsWith('mc:'))) throw Error(); state.restore=data; $('#restoreNote').innerHTML='Sauvegarde prête. Les données actuelles seront remplacées. <button class="btn" data-act="restore-apply">Confirmer la restauration</button>'; } catch (_) { $('#restoreNote').textContent='Fichier de sauvegarde invalide.'; } }); }
  if (e.target.id === 'arabicSize') { state.settings.fs=Number(e.target.value); applyFs(); saveSettings(); }
  if (e.target.id === 'goalDate') { state.settings.goalDate = e.target.value; saveSettings(); renderToday(); }
  if (e.target.id === 'goalLabel') { state.settings.goalLabel = e.target.value.trim() || 'Objectif'; saveSettings(); renderToday(); }
});
function saveSettings() { write('coran/settings', { ...state.settings }); }

function openSettings() { openSheet('', false); renderSettings(); }
function renderSettings() {
  const s = state.settings;
  const seg = (name, opts, cur) => `<div class="seg">${opts.map(([v, l]) => `<button data-act="${name}" data-v="${v}" class="${Number(v) === Number(cur) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  $('#sheet').innerHTML = `
    <div class="sheet-head"><div><h2>Progrès et réglages</h2><small>${streak()} ${streak()>1 ? 'jours' : 'jour'} · record ${bestStreak()} · ${pagesReadCount()} / 604 pages · ${ORDER.filter(n => surahStatus(n)==='known').length} / 39 sourates</small></div><button class="iconbtn i" data-act="close" aria-label="Fermer">${ICO.x}</button></div>
    <div class="week progress-week">${weekKeys().map((k,i)=>`<div>${['L','M','M','J','V','S','D'][i]}<i class="${state.days[k] && isComplete(state.days[k]) ? 'd' : ''}"></i></div>`).join('')}</div><p>${streak()} ${streak()>1 ? 'jours' : 'jour'} d’affilée · meilleure série ${bestStreak()}</p><p>${pagesReadCount()} / 604 pages · ${ORDER.filter(n => surahStatus(n)==='known').length} / 39 sourates</p><h3>Dernières récitations</h3>${state.recitals.slice(0,5).map(x=>`<div class="history-item">${esc(state.surahInfo[x.n]?.tr || x.n)} · ${x.score} % · ${esc(frDate(x.d))}</div>`).join('') || '<p class="note">Aucune récitation pour le moment</p>'}<h3>Réglages</h3>
    <div class="field"><label>Lecture par jour</label>${seg('dose', [[1, '1 page'], [2, '2 pages'], [3, '3 pages'], [5, '5 pages']], s.dose || 1)}</div>
    <div class="field"><label>Taille du texte arabe</label><input id="arabicSize" type="range" min="0.9" max="1.4" step="0.1" value="${Number(s.fs)||1}"></div>
    <div class="field"><label>Objectif</label><input type="text" id="goalLabel" value="${esc(s.goalLabel || '')}" placeholder="Ramadan 2027" maxlength="40"></div>
    <div class="field"><label>Date de l'objectif</label><input type="date" id="goalDate" value="${esc(s.goalDate || '')}"></div>
    <div class="field"><button class="btn ghost" data-act="export">Exporter ma progression</button><button class="btn plain" data-act="restore-pick">Restaurer</button><input id="restoreFile" type="file" accept="application/json" hidden><p id="restoreNote"></p></div><p class="note">Sources : texte du Coran du <a href="https://tanzil.net" target="_blank" rel="noopener">Tanzil Project</a> (tanzil.net, licence CC BY 3.0, texte reproduit sans modification, notice dans data/tanzil-licence.txt), traduction Hamidullah, récitation de Yasser Al-Dosari via everyayah.com, Whisper Coran de Tarteel (Apache 2.0), transformers.js, onnxruntime-web, polices Google Fonts. Récits et traductions écrits par Claude : à relire dans la source avant de les raconter en public.</p><p class="note">Version 20261203-2157-a24dc4</p><p class="note">Récitant : Yasser Al-Dosari (murattal). Al-Fatiha, Al-Mulk et le Juz ʻAmma sont dans l'appli et s'écoutent hors ligne ; les 75 autres sourates se lisent en ligne, verset par verset, et chaque verset entendu reste en cache. Texte : Tanzil Uthmani, <a href="https://tanzil.net" target="_blank" rel="noopener">tanzil.net</a>.</p>
    <p class="note">${state.dbState === 'none' ? 'Rien n\'est enregistré hors de claude.ai.' : state.dbState === 'ready' ? 'Données enregistrées dans la page.' : 'Connexion aux données…'}</p>`;
}

/* ---------- par cœur ---------- */
function openPractice(n, mode) {
  state.practice = { n, i: 1, mode, hidden: mode === 'review', results: {}, summary: null, only: null };
  preloadAudio(n).then(url => { if (url && state.practice && state.practice.n === n && player.src !== url) { player.src = url; player.load(); } });
  openSheet('', true); renderPractice();
}
function renderPractice() {
  const p = state.practice; if (!p) return;
  const s = state.surahInfo[p.n], ay = state.ayahsBySurah[p.n][p.i - 1];
  const head = `<div class="sheet-head"><div><h2>${esc(s.tr)} <span style="font-weight:500;color:var(--muted)">· ${esc(s.fr)}</span></h2><small id="pSub"></small></div><button class="iconbtn i" data-act="close" aria-label="Fermer">${ICO.x}</button></div>`;
  if (p.summary) {
    const { held, count, all } = p.summary;
    $('#sheet').innerHTML = head + `
      <div class="summary"><div class="big">${held}<small> / ${count}</small></div>
      <p>${all ? (p.mode === 'review' ? 'Révision réussie. Prochaine le ' + frDate(state.memo[p.n].nextReview) + '.' : 'Tous les versets tenus : la sourate est sue. Première révision demain.') : (count - held) + ' verset' + (count - held > 1 ? 's' : '') + ' à retravailler.'}</p>
      ${all ? '' : '<button class="btn" data-act="redo">Refaire les versets manqués</button>'}
      <button class="btn ${all ? '' : 'ghost'}" data-act="close" style="margin-top:10px">Fermer</button></div>`;
    $('#pSub').textContent = p.mode === 'review' ? 'Révision terminée' : 'Séance terminée';
    return;
  }
  const dots = Array.from({ length: s.count }, (_, k) => { const i = k + 1; const r = p.results[i]; return `<i class="${r === true ? 'ok' : r === false ? 'ko' : ''}${i === p.i ? ' cur' : ''}"></i>`; }).join('');
  const bsm = p.i === 1 && p.n !== 1 && p.n !== 9 ? `<div class="bsm">${esc(state.q.basmala)}</div>` : '';
  const body = p.hidden
    ? `<div class="hidden-note"><b>Verset ${p.i}</b>Récite de mémoire, puis révèle pour vérifier.</div>`
    : `${bsm}<div class="ar">${esc(ay[4])} <span class="num">۝${arNum(p.i)}</span></div>`;
  $('#sheet').innerHTML = head + `
    <div class="dots">${dots}</div>
    <div class="verse-box">${body}</div>
    <div class="ctrls">
      <button id="pPlay" data-act="play" ${hasAudio(p.n) ? '' : 'disabled'}><span class="i">${ICO.play}</span>Écouter</button>
      <button id="pLoop" data-act="loop" ${hasAudio(p.n) ? '' : 'disabled'}><span class="i">${ICO.repeat}</span>×3</button>
      <button data-act="hide" class="${p.hidden ? 'on' : ''}"><span class="i">${p.hidden ? ICO.eye : ICO.eyeoff}</span>${p.hidden ? 'Révéler' : 'Masquer'}</button>
    </div>
    <div class="grade"><button class="btn warn" data-act="ko">Encore un peu</button><button class="btn" data-act="ok">Je la tiens</button></div>
    <div class="row"><button class="btn plain" data-act="prev" ${p.i <= 1 ? 'disabled' : ''}>◀ Précédent</button><button class="btn plain" data-act="next" ${p.i >= s.count ? 'disabled' : ''}>Suivant ▶</button></div>
    ${sensOf(p.n) ? `<p class="sens-row"><button class="sens-link" data-act="sens" data-n="${p.n}" data-from="practice">✦ Le sens de la sourate</button></p>` : ''}
    ${surahStatus(p.n) === 'known' ? '' : '<button class="link" data-act="known">Je connais déjà toute la sourate</button>'}`;
  $('#pSub').textContent = `Verset ${p.i} / ${s.count} · ${p.mode === 'review' ? 'révision' : 'apprentissage'}${hasLocalAudio(p.n) ? '' : ' · audio en ligne'}`;
}
function grade(ok) {
  const p = state.practice; if (!p) return;
  const count = state.surahInfo[p.n].count;
  p.results[p.i] = ok; stopAudio();
  const seq = p.only || Array.from({ length: count }, (_, k) => k + 1);
  const next = seq.find(i => i > p.i && p.results[i] === undefined);
  if (next) { p.i = next; p.hidden = p.mode === 'review'; renderPractice(); }
  else finishPractice();
}
function finishPractice() {
  const p = state.practice, n = p.n, t = todayKey(), count = state.surahInfo[n].count;
  const m = { status: 'learning', held: {}, reps: 0, lastReview: null, nextReview: null, ...(state.memo[n] || {}) };
  m.held = { ...(m.held || {}) };
  Object.entries(p.results).forEach(([i, ok]) => { if (ok) m.held[i] = true; else delete m.held[i]; });
  const held = Object.keys(m.held).length, all = held >= count;
  const rec = dayRec(t); rec.recited = [...rec.recited]; rec.reviewed = [...rec.reviewed];
  if (p.mode === 'review') {
    if (all) { m.status = 'known'; m.reps = (m.reps || 0) + 1; m.lastReview = t; m.nextReview = addDays(t, INTERVALS[Math.min(m.reps, INTERVALS.length - 1)]); }
    else { m.status = 'learning'; m.reps = 0; m.nextReview = null; }
    if (!rec.reviewed.includes(n)) rec.reviewed.push(n);
  } else {
    if (all) { m.status = 'known'; m.reps = 0; m.lastReview = t; m.nextReview = addDays(t, INTERVALS[0]); }
    else m.status = 'learning';
    if (!rec.recited.includes(n)) rec.recited.push(n);
  }
  state.memo[n] = m; state.days[t] = rec;
  write('surahs/' + n, m); write('days/' + t, rec);
  p.summary = { held, count, all }; p.only = null;
  renderPractice(); renderToday();
}
function markKnown(n) {
  const t = todayKey(), count = state.surahInfo[n].count;
  const held = {}; for (let i = 1; i <= count; i++) held[i] = true;
  const m = { status: 'known', held, reps: 2, lastReview: t, nextReview: addDays(t, 7) };
  state.memo[n] = m; write('surahs/' + n, m);
  toast(`${state.surahInfo[n].tr} marquée sue · révision dans 7 jours`);
  closeSheet();
}

/* ---------- divers ---------- */
function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
let toastT = 0;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 2200); }


async function exportProgress() {
  const data={}; for(const [path,value] of store.entries()) data['mc:'+path]=value;
  const file=new File([JSON.stringify(data,null,2)],'mon-coran-progression.json',{type:'application/json'});
  if(navigator.canShare?.({files:[file]})) { try { await navigator.share({files:[file],title:'Mon Coran'}); return; } catch(e) { if(e.name==='AbortError') return; } }
  const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
function restoreProgress() {
  if(!state.restore)return;
  try { Object.keys(localStorage).filter(k=>k.startsWith('mc:')).forEach(k=>localStorage.removeItem(k)); for(const [k,v] of Object.entries(state.restore))localStorage.setItem(k,JSON.stringify(v)); location.reload(); }
  catch(_) { $('#restoreNote').textContent='Restauration impossible.'; }
}

/* Parcours guidé et outils de sauvegarde. */
let seance = null, media = null, mediaStream = null, mediaTimer = null, mediaClock = null;
function sessionSteps() {
  const r = dayRec(todayKey());
  return [r.pages.length >= dose(), r.recited.length + r.reviewed.length > 0, !!r.story];
}
function sessionSurah() {
  const due = dueSurahs();
  if (due.length) return { n: due[0], mode: 'review' };
  const n = currentSurah();
  if (n) return { n, mode: 'learn' };
  const known = ORDER.filter(x => state.memo[x]?.status === 'known').sort((a,b) => String(state.memo[a].lastReview || '').localeCompare(String(state.memo[b].lastReview || '')));
  return { n: known[0] || 1, mode: 'review' };
}
function sessionTarget() {
  const target = sessionSurah(), count = state.surahInfo[target.n]?.count || 0;
  const all = Array.from({length: count}, (_, i) => i + 1);
  const seq = target.mode === 'review' ? all : all.filter(i => !state.memo[target.n]?.held?.[i]).slice(0, 5);
  return {...target, seq};
}
function sessionOpen(step) {
  if (!state.q) { toast('Chargement en cours'); return; }
  const done = sessionSteps();
  seance = { step: step || (done.findIndex(x => !x) + 1 || 1), page: state.progress.cursor || 1, practice: null };
  $('#session').hidden = false; document.body.style.overflow = 'hidden'; sessionRender();
}
function sessionClose() { stopCapture(); stopAudio(); seance = null; $('#session').hidden = true; document.body.style.overflow = ''; renderAll(); }
function sessionHeader(step, name) {
  return `<div class="session-top"><button class="iconbtn i" data-session="close" aria-label="Fermer">${ICO.x}</button><div class="bars">${[1,2,3].map(i => `<i class="${i <= step ? 'done' : ''}"></i>`).join('')}</div><b>${step} / 3</b></div><p class="eyebrow">Étape ${step} · ${name}</p>`;
}
function sessionRender() {
  if (!seance) return;
  const panel = $('#session');
  if (seance.step === 4) { panel.innerHTML = `<div class="session-inner session-finish"><h1>Séance faite</h1><p class="big-number">${streak()}</p><p>jour${streak() > 1 ? 's' : ''} d’affilée</p><button class="btn" data-session="close">Fermer</button></div>`; return; }
  if (seance.step === 1) {
    const p = seance.page, list = state.byPage[p] || []; let html = '', last = null;
    for (const ay of list) {
      if (ay[0] !== last) { last = ay[0]; if (ay[1] === 1) { const si = state.surahInfo[last]; html += `<div class="surah-head"><div class="ar">${esc(si.ar)}</div><b>${esc(si.tr)}</b></div>`; if (last !== 1 && last !== 9) html += `<div class="basmala">${esc(state.q.basmala)}</div>`; } }
      html += `<button class="verse-inline" data-session="verse-audio" data-n="${ay[0]}" data-i="${ay[1]}">${esc(ay[4])} <span class="num">۝${arNum(ay[1])}</span></button> `;
    }
    panel.innerHTML = `<div class="session-inner">${sessionHeader(1,'Lire')}<h1>Page ${p}</h1><div class="sheetpage mushaf" dir="rtl">${html}</div><button class="btn" data-session="read">J’ai lu la page ✓</button></div>`; return;
  }
  if (seance.step === 2) {
    const p = seance.practice ||= { ...sessionTarget(), pos: 0, results: {}, hidden: sessionSurah().mode === 'review', result: null };
    if (p.pos >= p.seq.length) {
      panel.innerHTML = `<div class="session-inner">${sessionHeader(2,'Réciter')}<h1>${Object.values(p.results).filter(Boolean).length} / ${p.seq.length} versets tenus</h1><button class="btn" data-session="next-story">Étape suivante ›</button></div>`; return;
    }
    const i = p.seq[p.pos], ay = state.ayahsBySurah[p.n][i-1], s = state.surahInfo[p.n];
    const words = p.result ? `<div class="rec-verse">${p.result.words.map(w => `<span class="rw ${esc(w.status)}">${esc(w.w)}${w.heard && w.status === 'changed' ? `<small>${esc(w.heard)}</small>` : ''}</span>`).join(' ')}</div><p>${p.result.score} %</p>` : '';
    panel.innerHTML = `<div class="session-inner">${sessionHeader(2,'Réciter')}<h1>${esc(s.tr)}</h1><p class="note">Verset ${i} sur ${s.count}</p><div class="verse-box">${p.hidden ? '<p>Récite de mémoire</p><button class="btn ghost" data-session="reveal">Révéler</button>' : `<div class="ar">${esc(ay[4])}</div>`}${words}</div><div class="ctrls"><button data-session="listen" ${hasAudio(p.n) ? '' : 'disabled'}><span class="i">${ICO.play}</span>Écouter</button><button class="mic-button" data-session="record"><span class="i">${ICO.mic}</span>Je récite</button><button data-session="skip">Suivant ›</button></div><div class="grade"><button class="link" data-session="held">Je la tiens</button><button class="link" data-session="again">Encore un peu</button></div><p class="note" id="microNote"></p></div>`;
    if (store.get('oreilleOk', false) && state.recite.model === 'idle') prepareOreille().catch(() => {});
    return;
  }
  const story = dailyStory() || storyById(dayRec(todayKey()).story);
  panel.innerHTML = `<div class="session-inner">${sessionHeader(3,"L'histoire du jour")}${story ? `<h1>${esc(story.title)}</h1><div class="story">${splitParas(story.text).map(x => `<p>${esc(x)}</p>`).join('')}</div><p class="note">${esc(story.source)}</p><button class="btn" data-session="story" data-id="${esc(story.id)}">Je l’ai lue ✓</button><button class="link" data-session="tell" data-id="${esc(story.id)}">La raconter à voix haute</button>` : '<p>Contenu indisponible</p>'}</div>`;
}
function sessionGrade(ok) {
  const p = seance.practice, i = p.seq[p.pos]; p.results[i] = ok; p.result = null; p.pos++; p.hidden = p.mode === 'review';
  if (p.pos >= p.seq.length) {
    const old = state.practice; state.practice = {n:p.n, mode:p.mode, results:p.results, summary:null, only:null};
    const t=todayKey(), count=state.surahInfo[p.n].count, m={status:'learning',held:{},reps:0,lastReview:null,nextReview:null,...state.memo[p.n]};
    m.held={...m.held}; Object.entries(p.results).forEach(([v,yes]) => { if (yes) m.held[v]=true; else delete m.held[v]; });
    const all=Object.keys(m.held).length>=count, rec=dayRec(t); rec.heldToday=Object.values(p.results).filter(Boolean).length;
    if(p.mode==='review') { if(all) {m.status='known';m.reps=(m.reps||0)+1;m.lastReview=t;m.nextReview=addDays(t,INTERVALS[Math.min(m.reps,INTERVALS.length-1)]);} else {m.status='learning';m.reps=0;m.nextReview=null;} if(!rec.reviewed.includes(p.n)) rec.reviewed.push(p.n); }
    else { if(all) {m.status='known';m.reps=0;m.lastReview=t;m.nextReview=addDays(t,INTERVALS[0]);} else m.status='learning'; if(!rec.recited.includes(p.n)) rec.recited.push(p.n); }
    state.memo[p.n]=m;state.days[t]=rec;write('surahs/'+p.n,m);write('days/'+t,rec);state.practice=old;
  }
  sessionRender();
}
function stopCapture() { clearTimeout(mediaTimer);clearInterval(mediaClock);if(media && media.state !== 'inactive') media.stop();mediaStream?.getTracks().forEach(t=>t.stop());mediaStream=null; }
async function recordVerse() {
  if (media && media.state === 'recording') { stopCapture(); return; }
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { $('#microNote').textContent='Micro indisponible · utilise l’auto-évaluation.'; return; }
  if (!store.get('oreilleOk', false)) { $('#microNote').innerHTML='L’oreille se télécharge une fois · environ 89 Mo · en Wi-Fi de préférence. <button class="btn ghost" data-session="download">Télécharger</button>'; return; }
  try {
    mediaStream=await navigator.mediaDevices.getUserMedia({audio:true});
    const type=['audio/mp4','audio/webm;codecs=opus','audio/webm'].find(x=>MediaRecorder.isTypeSupported(x));
    media = new MediaRecorder(mediaStream,type ? {mimeType:type} : undefined); const chunks=[];
    media.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
    const current=seance, practice=seance.practice, verse=practice.seq[practice.pos];
    media.onstop=async()=>{ mediaStream?.getTracks().forEach(t=>t.stop()); mediaStream=null; if(!chunks.length || seance!==current) return;
      try { $('#microNote').textContent='Analyse en cours…'; const m=await prepareOreille(); const decoded=await m.decodeToPcm16k(await new Blob(chunks,{type:media.mimeType}).arrayBuffer()); m.segment(decoded.pcm); const transcription=await m.transcribe(decoded.pcm); const text=transcription.text; const ay=state.ayahsBySurah[practice.n][verse-1]; practice.result=m.compare([{a:verse,text:ay[4]}],text,{basmalaInText:practice.n===1 && verse===1}); sessionRender(); }
      catch(e) { if(seance===current) $('#microNote').textContent='Analyse indisponible · utilise l’auto-évaluation.'; }
    };
    media.start(); const start=Date.now(); const b=$('[data-session="record"]'); b.textContent='Stop · 0 s'; mediaClock=setInterval(()=>{if(b.isConnected)b.textContent='Stop · '+Math.floor((Date.now()-start)/1000)+' s';},1000); mediaTimer=setTimeout(stopCapture,60000);
  } catch (_) { stopCapture(); $('#microNote').textContent='Micro indisponible · utilise l’auto-évaluation.'; }
}
$('#session').addEventListener('click', async e => {
  const b=e.target.closest('[data-session]'); if(!b || !seance)return; const act=b.dataset.session;
  if(act==='close') return sessionClose();
  if(act==='verse-audio') return playVerse(Number(b.dataset.n),Number(b.dataset.i),1,b);
  if(act==='read') { state.page=seance.page; markPageRead(); if(dayRec(todayKey()).pages.length>=dose()) seance.step=2; else seance.page=state.progress.cursor; return sessionRender(); }
  if(act==='listen') return playVerse(seance.practice.n,seance.practice.seq[seance.practice.pos],1,b);
  if(act==='record') return recordVerse();
  if(act==='download') { b.disabled=true; try { await prepareOreille(); if(seance) { sessionRender(); toast('Oreille prête'); } } catch(_) { if(seance) $('#microNote').textContent='Téléchargement impossible · réessaie.'; } return; }
  if(act==='reveal') {seance.practice.hidden=false;return sessionRender();}
  if(act==='held')return sessionGrade(true);
  if(act==='again')return sessionGrade(false);
  if(act==='skip')return sessionGrade(seance.practice.result?.score>=80);
  if(act==='next-story'){seance.step=3;return sessionRender();}
  if(act==='story'){markStory(b.dataset.id);seance.step=4;return sessionRender();}
  if(act==='tell'){const id=b.dataset.id;sessionClose();openTell(id);}
});

bootDb();
showTab('today');
loadData();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').then(reg => {
  const offer = () => { const worker = reg.waiting; if (!worker || !navigator.serviceWorker.controller) return; const t = $('#update'); t.hidden = false; t.onclick = () => worker.postMessage('skipWaiting'); };
  offer(); reg.addEventListener('updatefound', () => reg.installing?.addEventListener('statechange', offer));
  let refreshing = false; navigator.serviceWorker.addEventListener('controllerchange', () => { if (!refreshing) { refreshing = true; location.reload(); } });
}).catch(() => {});
})();
