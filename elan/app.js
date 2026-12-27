/* Mon élan : sport, soir, Coran. Tout reste sur le téléphone (localStorage). */
(() => {
'use strict';
const CLE = 'mon-elan-v1', D = window.ELAN, Q = window.CORAN;
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n, l = 2) => String(n).padStart(l, '0');
const fr = n => String(n).replace('.', ',');
const I = {
  jour: '<path d="M12 3v2M5.2 7.2l1.4 1.4M3 14h2M19 14h2M17.4 8.6l1.4-1.4M7 14a5 5 0 0 1 10 0M3 18h18"/>',
  sport: '<path d="M6.5 7v10M3.5 9.5v5M17.5 7v10M20.5 9.5v5M6.5 12h11"/>',
  soir: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  coran: '<path d="M12 6.5c-2-1.3-4.5-1.7-8-1.5v13c3.5-.2 6 .2 8 1.5 2-1.3 4.5-1.7 8-1.5V5c-3.5-.2-6 .2-8 1.5zM12 6.5v13"/>',
  regl: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  ok: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  ch: '<path d="M9 6l6 6-6 6"/>',
  g: '<path d="M15 6l-6 6 6 6"/>'
};
const ico = n => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;

/* ---------- état ---------- */
const vide = () => ({ v: 1, prenom: '', coucher: '23:00', recitant: 'husary', accueil: false, onglet: 'jour', sport: { log: [], cours: null }, soir: {}, coran: { su: {}, vocal: {}, valide: {} }, rappel: { on: true, jour: 0, heure: '18:00' }, partage: '' });
let S = (() => { try { const s = JSON.parse(localStorage.getItem(CLE)); if (s && s.v === 1) return Object.assign(vide(), s); } catch (e) {} return vide(); })();
const sauver = () => { try { localStorage.setItem(CLE, JSON.stringify(S)); } catch (e) {} };
let F = null; // écran plein en cours

/* ---------- dates ---------- */
const cle = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const auj = () => cle(new Date());
if (!S.debut) { S.debut = auj(); sauver(); }
const nuit = () => new Date(Date.now() - 5 * 3600e3); // un soir fini à 0h30 compte pour la veille
const lundi = (d = new Date()) => { const x = new Date(d); x.setHours(12, 0, 0, 0); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x; };
const depart = () => { const [h, m] = S.coucher.split(':').map(Number); return ((h * 60 + m - 45) + 1440) % 1440; };
const hm = min => pad(Math.floor(min / 60)) + ':' + pad(min % 60);

/* ---------- sport ---------- */
const ORDRE = ['A', 'B', 'C'];
const base = () => S.sport.log.filter(l => l.t !== 'D');
const numero = () => base().length + 1;
const typeSuivant = () => ORDRE[base().length % 3];
const bloc = n => Math.max(1, Math.min(3, Math.ceil(n / 12)));
const dursDeSuite = () => { let k = 0; for (const l of base().slice().reverse()) { if (l.feel === 'dur') k++; else break; } return k; };
const semSport = () => { const l = cle(lundi()); return S.sport.log.filter(x => x.d >= l).length; };
const dernier = (t, id) => { for (const l of S.sport.log.slice().reverse()) if (l.t === t && l.ex && l.ex[id]) return l.ex[id]; return null; };
const dernierGenou = () => { for (const l of S.sport.log.slice().reverse()) if (l.genou != null) return l.genou; return 0; };
const veloMin = () => Math.min(20, 10 + 2 * Math.floor(S.sport.log.filter(l => l.cardio === 'velo').length / 3));
const unite = e => e.u === 's' ? ' s' : e.u === 'min' ? ' min' : '';
function prescr(t, n, mini) {
  const b = bloc(n), allege = t !== 'D' && dursDeSuite() >= 2;
  let ex = D.sport.seances[t].exos.map((e, i) => {
    let { series, min, max } = e;
    if (t !== 'D') { if (b >= 2 && i < 2) series++; if (b === 3 && i < 2) { min = 6; max = 10; } if (allege) series = Math.max(2, series - 1); }
    return Object.assign({}, e, { series, min, max });
  });
  return mini ? ex.slice(0, 3) : ex;
}
function cible(t, e) {
  const d = dernier(t, e.id), n = e.series;
  if (!d) return { c: e.corps ? null : e.depart, r: Array(n).fill(e.min), txt: e.corps ? `Vise ${e.min === e.max ? e.min : e.min + ' à ' + e.max}${unite(e)} par ${e.u === 'min' ? 'round' : 'série'}.` : 'Première fois : règle la charge pour finir chaque série avec 2 répétitions encore possibles.' };
  const haut = d.r.length > 0 && d.r.every(x => x >= e.max);
  if (!e.corps && (e.id === 'presse' || e.id === 'legext') && dernierGenou() >= 4) return { c: Math.max(0, d.c - e.pas), r: Array(n).fill(e.min), txt: 'Genou sensible la dernière fois : charge allégée aujourd’hui.' };
  if (haut && e.corps) return { c: null, r: Array(n).fill(e.max), txt: 'Tu es en haut de la fourchette : ralentis le mouvement pour corser.' };
  if (haut) return { c: Math.max(0, d.c + e.pas), r: Array(n).fill(e.min), txt: e.aide ? `Tu as tout fait à ${e.max} : ${Math.abs(e.pas)} kg d’aide en moins aujourd’hui.` : `Tu as tout fait à ${e.max} : +${fr(e.pas)} kg aujourd’hui.` };
  return { c: e.corps ? null : d.c, r: Array.from({ length: n }, (_, i) => Math.min(e.max, d.r[i] != null ? d.r[i] : d.r[d.r.length - 1])), txt: e.corps ? 'Vise un peu plus qu’à la dernière séance.' : 'Même charge. Vise une répétition de plus qu’à la dernière séance.' };
}
function demarrer(t, mini) {
  const n = t === 'D' ? 0 : numero();
  const ex = prescr(t, n, mini).map(e => { const c = cible(t, e); return { id: e.id, c: c.c, r: c.r, ok: c.r.map(() => false), txt: c.txt }; });
  S.sport.cours = { t, n, mini: !!mini, i: 0, ex }; sauver(); F = { k: 'seance' }; plein();
}
const volume = ex => { let v = 0; for (const id in ex) { const e = Object.values(D.sport.seances).flatMap(s => s.exos).find(x => x.id === id); if (e && !e.corps && !e.aide) v += ex[id].c * ex[id].r.reduce((a, b) => a + b, 0); } return Math.round(v); };
function enregistrer() {
  const c = S.sport.cours, ex = {};
  c.ex.forEach(x => { const r = x.r.filter((_, i) => x.ok[i]); if (r.length) ex[x.id] = { c: x.c, r }; });
  const avant = S.sport.log.slice().reverse().find(l => l.t === c.t && !l.mini === !c.mini);
  const e = { d: auj(), t: c.t, n: c.n, mini: c.mini, ex, feel: F.feel, cardio: F.cardio, vol: volume(ex) };
  if (D.sport.seances[c.t].genou) e.genou = F.genou;
  S.sport.log.push(e); S.sport.cours = null; sauver(); arreterRepos();
  F = { k: 'bilan', e, diff: avant ? e.vol - avant.vol : null }; plein();
}

/* ---------- soir ---------- */
const soirCle = () => cle(nuit());
const soirFini = () => !!(S.soir[soirCle()] && S.soir[soirCle()].fini);
const semSoir = () => { const l = lundi(nuit()); let n = 0; for (let i = 0; i < 7; i++) { const k = cle(new Date(l.getTime() + i * 864e5)); if (S.soir[k] && S.soir[k].fini) n++; } return n; };

/* ---------- coran ---------- */
const sour = n => Q.sourates.find(s => s.n === n);
const E = D.coran.etapes;
const versetsDe = e => E[e].flatMap(n => sour(n).v.map((_, i) => n + ':' + (i + 1)));
const sus = e => versetsDe(e).filter(k => S.coran.su[k]).length;
const etapeCour = () => { const i = E.findIndex((_, e) => !S.coran.valide[e]); return i < 0 ? E.length - 1 : i; };
const toutFini = () => E.every((_, e) => S.coran.valide[e]);
const nomsEtape = e => E[e].map(n => sour(n).nom).join(', ');
const RECIT = { husary: 'Husary_128kbps', dosari: 'Yasser_Ad-Dussary_128kbps' };
const audio = new Audio(); let file = [], joue = false;
function jouer(liste, fois) { file = []; for (let k = 0; k < fois; k++) file.push(...liste); joue = true; suivantAudio(); majAudio(); }
function suivantAudio() { const x = file.shift(); if (!x) { joue = false; majAudio(); return; } audio.src = `https://everyayah.com/data/${RECIT[S.recitant] || RECIT.husary}/${pad(x[0], 3)}${pad(x[1], 3)}.mp3`; const p = audio.play(); if (p && p.catch) p.catch(() => panneAudio()); }
function arreterAudio() { file = []; joue = false; audio.pause(); majAudio(); }
function panneAudio() { if (!joue) return; file = []; joue = false; majAudio(); toast('L’audio a besoin d’une connexion.'); }
audio.addEventListener('ended', suivantAudio); audio.addEventListener('error', panneAudio);
function majAudio() { document.querySelectorAll('[data-son]').forEach(b => { b.textContent = joue ? 'Arrêter' : b.dataset.son; }); }

/* ---------- vues ---------- */
function hero(k) {
  if (k === 'sport') {
    const c = S.sport.cours;
    if (c) return `<section class="hero"><div class="sur">Séance en pause</div><h2>${esc(D.sport.seances[c.t].nom)}</h2><p>Exercice ${c.i + 1} sur ${c.ex.length}. Tu reprends où tu t’es arrêtée.</p><button class="btn" data-a="reprendre">Reprendre</button></section>`;
    const n = numero(), t = typeSuivant(), s = D.sport.seances[t], b = bloc(n), dansBloc = (n - 1) % 12;
    return `<section class="hero"><div class="sur">Séance ${n}</div><h2>${esc(s.nom)}</h2><p>${prescr(t, n).length} exercices, ${s.duree} minutes. Bloc ${b} : ${esc(D.sport.blocs[b - 1].nom)}.</p><div class="barre"><i style="width:${Math.round(dansBloc / 12 * 100)}%"></i></div><button class="btn" data-a="seance" data-t="${t}">Commencer</button></section>`;
  }
  if (k === 'soir') {
    if (soirFini()) return `<section class="hero"><div class="sur">Ce soir</div><h2>C’est fait. Dors bien.</h2><p>${semSoir()} soir${semSoir() > 1 ? 's' : ''} sur ${D.soir.objectif} cette semaine.</p></section>`;
    const enCours = S.soir[soirCle()] && S.soir[soirCle()].i > 0;
    return `<section class="hero"><div class="sur">Ce soir</div><h2>Départ à ${hm(depart())}</h2><p>45 minutes pour dormir à ${esc(S.coucher)}. Mets une alarme à ${hm(depart())}.</p><button class="btn" data-a="soir">${enCours ? 'Reprendre' : 'Commencer'}</button></section>`;
  }
  if (toutFini()) return `<section class="hero"><div class="sur">Coran</div><h2>13 sourates apprises</h2><p>Tu peux les réviser quand tu veux, et continuer dans Mon Coran.</p><button class="btn" data-a="apprendre" data-e="0">Réviser</button></section>`;
  const e = etapeCour(), tot = versetsDe(e).length, n = sus(e);
  return `<section class="hero"><div class="sur">Étape ${e + 1} sur ${E.length}</div><h2>${esc(nomsEtape(e))}</h2><p>${n} verset${n > 1 ? 's' : ''} su${n > 1 ? 's' : ''} sur ${tot}.</p><div class="barre"><i style="width:${Math.round(n / tot * 100)}%"></i></div><button class="btn" data-a="apprendre" data-e="${e}">${n ? 'Continuer' : 'Apprendre'}</button></section>`;
}
function maintenant() {
  if (S.sport.cours) return 'sport';
  const d = new Date(), m = d.getHours() * 60 + d.getMinutes(), dep = depart();
  const tard = m < 240 || (dep < 240 ? m >= dep + 1440 - 45 : m >= dep - 45);
  if (!soirFini() && tard) return 'soir';
  if (!S.sport.log.some(l => l.d === auj()) && m < 1200 && m >= 240) return 'sport';
  return 'coran';
}
const entete = (t, p, regl) => `<div class="top"><div><h1>${t}</h1><p>${p}</p></div>${regl ? `<button class="rond" data-a="reglages" aria-label="Réglages">${ico('regl')}</button>` : ''}</div>`;
/* ---------- rappel du bilan ---------- */
const JOURS = [['1', 'Lun'], ['2', 'Mar'], ['3', 'Mer'], ['4', 'Jeu'], ['5', 'Ven'], ['6', 'Sam'], ['0', 'Dim']];
const NOMJ = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const jourBilan = () => { const d = lundi(); d.setDate(d.getDate() + (S.rappel.jour + 6) % 7); return cle(d); };
const bilanDu = () => S.rappel.on && auj() >= jourBilan() && !(S.partage >= jourBilan());
const carteBilan = () => bilanDu() ? `<div class="carte bilan"><div class="sur">Bilan de la semaine</div><h3>C’est le jour de ta route du succès</h3><p class="aide">Partage ton bilan avec la personne qui t’accompagne. On regarde ta semaine ensemble.</p><button class="btn" data-a="partager" style="margin-top:14px">Partager ma route du succès</button></div>` : '';
function icsRappel() {
  const [h, m] = S.rappel.heure.split(':').map(Number), d = new Date();
  d.setHours(h, m, 0, 0);
  let n = (S.rappel.jour - d.getDay() + 7) % 7; if (n === 0 && d <= new Date()) n = 7;
  d.setDate(d.getDate() + n);
  const loc = x => x.getFullYear() + pad(x.getMonth() + 1) + pad(x.getDate()) + 'T' + pad(x.getHours()) + pad(x.getMinutes()) + '00';
  const utc = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const lien = location.origin + location.pathname.replace(/[^/]*$/, '');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Mon elan//FR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
    'UID:route-du-succes-' + Date.now() + '@mon-elan', 'DTSTAMP:' + utc, 'DTSTART:' + loc(d), 'DURATION:PT15M',
    'RRULE:FREQ=WEEKLY;BYDAY=' + ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'][S.rappel.jour],
    'SUMMARY:La route du succès', 'DESCRIPTION:Ouvre Mon élan et partage ta route du succès.\\n' + lien, 'URL:' + lien,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:La route du succès', 'TRIGGER:PT0M', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
}
function rappelCal() {
  const url = URL.createObjectURL(new Blob([icsRappel()], { type: 'text/calendar;charset=utf-8' }));
  const a = document.createElement('a'); a.href = url; a.download = 'route-du-succes.ics';
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
  toast('Ouvre le fichier et ajoute-le à ton calendrier.');
}

function vueJour() {
  const h = new Date().getHours(), soir = h >= 18 || h < 4, e = etapeCour();
  const date = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  const k = maintenant(), reveil = h >= 4 && h < 11;
  return entete((soir ? 'Bonsoir' : 'Bonjour') + (S.prenom ? ', ' + esc(S.prenom) : ''), date.charAt(0).toUpperCase() + date.slice(1), true)
    + carteBilan()
    + hero(k)
    + `<div class="trio"><button data-a="onglet" data-o="sport"><b>${semSport()}<small>/${D.sport.objectif}</small></b><span>séances cette semaine</span></button><button data-a="onglet" data-o="soir"><b>${semSoir()}<small>/${D.soir.objectif}</small></b><span>soirs cette semaine</span></button><button data-a="onglet" data-o="coran"><b>${sus(e)}<small>/${versetsDe(e).length}</small></b><span>versets de l’étape</span></button></div>`
    + (reveil ? `<details><summary>La parole du réveil</summary><p><b style="color:var(--ink)">${esc(D.soir.reveil.ph)}</b><br>${esc(D.soir.reveil.fr)} (Bukhari 6312)</p></details>` : '')
    + `<button class="btn doux" data-a="partager">Partager ma route du succès</button>`;
}
function vueSport() {
  const al = dursDeSuite() >= 2, c = S.sport.cours, n = semSport();
  const hist = S.sport.log.slice(-5).reverse().map(l => `<div class="ligne"><div class="g"><b>${esc(D.sport.seances[l.t].nom)}${l.mini ? ' (minimum)' : ''}</b><span>${new Date(l.d + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })}${l.vol ? ' · ' + l.vol.toLocaleString('fr-FR') + ' kg soulevés' : ''}</span></div><div class="d">${{ facile: 'Facile', bien: 'Bien', dur: 'Dur' }[l.feel] || ''}</div></div>`).join('');
  return entete('Sport', 'Trois séances par semaine. Le programme t’attend.')
    + hero('sport')
    + (al && !c ? `<div class="note">Deux séances dures de suite : aujourd’hui, mêmes charges et une série en moins.</div>` : '')
    + (c ? `<button class="btn doux" data-a="annuler" style="margin-bottom:14px">Annuler cette séance</button>` : `<div class="liste"><button class="ligne" data-a="seance" data-t="${typeSuivant()}" data-m="1"><div class="g"><b>Séance minimum</b><span>20 minutes, les 3 premiers exercices. Elle compte.</span></div><div class="d">${ico('ch')}</div></button><button class="ligne" data-a="seance" data-t="D"><div class="g"><b>À la maison</b><span>25 minutes, shadow thaï et circuit au poids du corps.</span></div><div class="d">${ico('ch')}</div></button></div>`)
    + `<div class="carte"><div class="grand">${n}<small> / ${D.sport.objectif} cette semaine</small></div><p class="aide">${n >= D.sport.objectif ? 'Objectif tenu. Une quatrième, c’est du bonus.' : 'Jours conseillés : lundi, mercredi, vendredi.'}</p></div>`
    + `<details><summary>Comment ça progresse</summary><p>${esc(D.sport.regle)}</p><ul>${D.sport.blocs.map((b, i) => `<li><b>Séances ${i * 12 + 1} à ${i * 12 + 12} · ${esc(b.nom)}.</b> ${esc(b.txt)}</li>`).join('')}</ul></details>`
    + `<details><summary>Les mots de la salle</summary><ul>${D.sport.mots.map(m => `<li><b>${esc(m[0])}</b> : ${esc(m[1])}</li>`).join('')}</ul></details>`
    + `<details><summary>Le vélo, en douceur</summary><p>5 minutes pour t’échauffer, puis ${veloMin()} minutes en fin de séance à la place de la marche, à une allure où tu peux parler. L’appli ajoute 2 minutes toutes les 3 sorties, jusqu’à 20. Si le genou proteste, tu reviens à la marche.</p></details>`
    + `<details><summary>Ton genou</summary><p>Après chaque séance de jambes, tu notes ton genou de 0 à 10. À 4 ou plus, l’appli allège la presse et la leg extension la fois suivante. Une douleur qui revient se montre à un kiné ou à un médecin.</p></details>`
    + (hist ? `<div class="titre">Dernières séances</div><div class="liste">${hist}</div>` : '');
}
function vueSoir() {
  const l = lundi(nuit()), n = semSoir();
  const jours = 'LMMJVSD'.split('').map((j, i) => { const k = cle(new Date(l.getTime() + i * 864e5)); return `<div style="text-align:center"><div class="pastille ${S.soir[k] && S.soir[k].fini ? 'ok' : ''}" style="margin:0 auto 4px">${S.soir[k] && S.soir[k].fini ? ico('ok') : ''}</div><small style="color:var(--muted)">${j}</small></div>`; }).join('');
  return entete('Soir', '45 minutes, cinq soirs par semaine.')
    + hero('soir')
    + `<div class="carte"><div class="grand">${n}<small> / ${D.soir.objectif} cette semaine</small></div><div style="display:grid;grid-template-columns:repeat(7,1fr);margin-top:16px">${jours}</div><p class="aide">Les cinq soirs que tu veux. Le week-end est libre.</p></div>`
    + `<div class="titre">Le déroulé</div><div class="liste">${D.soir.etapes.map((e, i) => `<div class="ligne"><div class="pastille">${i + 1}</div><div class="g"><b>${esc(e.t)}</b></div><div class="d">${e.min} min</div></div>`).join('')}</div>`
    + `<details><summary>Pourquoi cette routine</summary><p>Le même enchaînement chaque soir apprend au corps que la journée est finie. La douche chaude et l’écran éteint aident à s’endormir, les paroles du coucher sont celles que le Prophète ﷺ disait lui-même. Les sources sont dans les réglages.</p></details>`;
}
function vueCoran() {
  const cour = etapeCour(), fin = toutFini(), tot = versetsDe(cour).length, n = sus(cour);
  const lignes = E.map((_, e) => { const ok = S.coran.valide[e], ici = e === cour && !fin; return `<button class="ligne" data-a="apprendre" data-e="${e}"><div class="pastille ${ok ? 'ok' : ici ? 'ici' : ''}">${ok ? ico('ok') : e + 1}</div><div class="g"><b>${esc(nomsEtape(e))}</b><span>${versetsDe(e).length} versets${ok ? '' : sus(e) ? ' · ' + sus(e) + ' sus' : ''}</span></div><div class="d">${ico('ch')}</div></button>`; }).join('');
  return entete('Coran', '13 sourates, une étape à la fois.')
    + hero('coran')
    + (fin ? '' : `<div class="liste"><button class="ligne" data-a="vocal"><div class="pastille ${S.coran.vocal[cour] ? 'ok' : ''}">${S.coran.vocal[cour] ? ico('ok') : ''}</div><div class="g"><b>Vocal de la semaine</b><span>Le jeudi, tu envoies ta récitation à la personne qui t’accompagne.</span></div></button></div><button class="btn" data-a="valider" ${n < tot ? 'disabled' : ''} style="margin-bottom:14px">${n < tot ? `Encore ${tot - n} verset${tot - n > 1 ? 's' : ''} avant de valider` : 'Valider l’étape ' + (cour + 1)}</button>`)
    + `<div class="titre">Les étapes</div><div class="liste">${lignes}</div>`
    + `<details><summary>La méthode</summary><ul>${D.coran.methode.map(m => `<li>${esc(m)}</li>`).join('')}</ul><p>Dix minutes par jour valent mieux qu’une heure le dimanche.</p></details>`
    + `<details><summary>Lire la phonétique</summary><ul>${D.coran.legende.map(m => `<li><b>${esc(m[0])}</b> : ${esc(m[1])}</li>`).join('')}</ul><p>${esc(Q.credits.ph)}</p></details>`
    + `<details><summary>Aller plus loin</summary><p>Quand une sourate est sue, récite-la dans <a href="${D.coran.plus}" target="_blank" rel="noopener">Mon Coran</a> : l’appli t’écoute et te dit où tu as accroché.</p></details>`
    + `<details><summary>Crédits</summary><p>${esc(Q.credits.arabe)} <a href="https://tanzil.net" target="_blank" rel="noopener">tanzil.net</a></p><p>${esc(Q.credits.fr)}</p><p>${esc(Q.credits.audio)}</p></details>`;
}
const VUES = { jour: vueJour, sport: vueSport, soir: vueSoir, coran: vueCoran };
const NOMS = { jour: 'Aujourd’hui', sport: 'Sport', soir: 'Soir', coran: 'Coran' };
function rendre() {
  if (!VUES[S.onglet]) S.onglet = 'jour';
  $('#vue').innerHTML = VUES[S.onglet]();
  $('#nav').innerHTML = Object.keys(VUES).map(o => `<button data-a="onglet" data-o="${o}" ${o === S.onglet ? 'aria-current="page"' : ''}>${ico(o)}<span>${NOMS[o]}</span></button>`).join('');
}

/* ---------- écrans pleins ---------- */
const tete = (i, n) => `<header><button class="rond" data-a="fermer" aria-label="Fermer">${ico('x')}</button><div class="barre"><i style="width:${Math.round(i / n * 100)}%"></i></div><span>${Math.min(i + 1, n)}/${n}</span></header>`;
function plein() {
  const p = $('#plein');
  if (!F) { p.hidden = true; p.innerHTML = ''; document.body.style.overflow = ''; arreterAudio(); rendre(); return; }
  p.hidden = false; document.body.style.overflow = 'hidden';
  p.innerHTML = ({ accueil: pAccueil, seance: pSeance, fin: pFin, bilan: pBilan, soir: pSoir, soirfin: pSoirFin, apprendre: pApprendre })[F.k]();
  if (F.k !== 'apprendre') p.querySelector('.corps').scrollTop = 0;
}
function pAccueil() {
  if (F.i === 0) return `<div class="corps"><div class="centre"><div class="sur">Mon élan</div><h2>Bouger, dormir, apprendre.</h2><p class="lead">Une chose à la fois, à ton rythme. Rien à rattraper : le programme t’attend là où tu t’es arrêtée.</p><div class="liste"><div class="ligne">${ico('sport')}<div class="g"><b>Sport</b><span>3 séances par semaine, les charges montent toutes seules.</span></div></div><div class="ligne">${ico('soir')}<div class="g"><b>Soir</b><span>45 minutes pour finir la journée et bien dormir.</span></div></div><div class="ligne">${ico('coran')}<div class="g"><b>Coran</b><span>13 sourates avec l’audio, la phonétique et le sens.</span></div></div></div></div></div><footer><button class="btn" data-a="acc">Commencer</button></footer>`;
  if (F.i === 1) return `<div class="corps"><div class="centre"><h2>Comment tu t’appelles ?</h2><p class="lead">Ça reste sur ton téléphone, comme tout le reste.</p><label class="champ"><span>Ton prénom (facultatif)</span><input data-i="prenom" autocomplete="given-name" maxlength="24" value="${esc(S.prenom)}"></label></div></div><footer><button class="btn" data-a="acc">Continuer</button></footer>`;
  return `<div class="corps"><div class="centre"><h2>Tu veux dormir à quelle heure ?</h2><p class="lead">Ta routine du soir démarre 45 minutes avant.</p><label class="champ"><span>Heure du coucher</span><input data-i="coucher" type="time" value="${esc(S.coucher)}"></label></div></div><footer><button class="btn" data-a="acc">C’est parti</button></footer>`;
}
function pSeance() {
  const c = S.sport.cours, defs = prescr(c.t, c.n, c.mini), e = defs[c.i], x = c.ex[c.i], s = D.sport.seances[c.t];
  const series = x.r.map((r, i) => `<div class="serie ${x.ok[i] ? 'fait' : ''}"><div class="n">${e.u === 'min' ? 'Round' : 'Série'} ${i + 1}</div><div class="r"><button class="pm" data-a="rep" data-s="${i}" data-d="-1" aria-label="Moins">−</button><b>${r}${unite(e)}</b><button class="pm" data-a="rep" data-s="${i}" data-d="1" aria-label="Plus">+</button></div><button class="ok" data-a="serie" data-s="${i}" aria-label="Série faite">${ico('ok')}</button></div>`).join('');
  const charge = x.c == null ? '' : `<div class="charge"><button class="pm" data-a="charge" data-d="-1" aria-label="Moins lourd">−</button><div class="v"><input data-i="charge" type="number" inputmode="decimal" step="any" min="0" value="${x.c}" aria-label="Charge en kilos"><small>${e.aide ? 'kg d’aide' : 'kg'}</small></div><button class="pm" data-a="charge" data-d="1" aria-label="Plus lourd">+</button></div>`;
  const dernierEx = c.i === c.ex.length - 1;
  return tete(c.i, c.ex.length) + `<div class="corps"><div class="sur">${c.t === 'D' ? 'Séance maison' : 'Séance ' + c.n}${c.mini ? ' · minimum' : ''} · ${esc(s.nom)}</div><h2>${esc(e.nom)}</h2><p class="lead">${e.series} × ${e.min === e.max ? e.min : e.min + ' à ' + e.max}${unite(e)}. ${esc(e.astuce)}</p><div class="note">${esc(x.txt)}</div>${charge}${series}</div><footer>${c.i ? `<button class="btn doux" data-a="exo" data-d="-1" style="width:64px;flex:none" aria-label="Exercice précédent">${ico('g')}</button>` : ''}<button class="btn" data-a="exo" data-d="1">${dernierEx ? 'Terminer' : 'Exercice suivant'}</button></footer>`;
}
const choix = (nom, opts, val, cls = '') => `<div class="choix ${cls}">${opts.map(o => `<button data-a="choix" data-n="${nom}" data-v="${o[0]}" aria-pressed="${String(val) === String(o[0])}">${o[1]}</button>`).join('')}</div>`;
function pFin() {
  const c = S.sport.cours, g = D.sport.seances[c.t].genou, pret = F.feel && (!g || F.genou != null);
  return `<header><button class="rond" data-a="retourSeance" aria-label="Retour">${ico('g')}</button><div class="barre"><i style="width:100%"></i></div></header><div class="corps"><div class="sur">Fin de séance</div><h2>Bien joué.</h2><p class="lead">Trois questions et c’est rangé.</p><div class="titre">Retour au calme</div>${choix('cardio', [['velo', 'Vélo ' + veloMin() + ' min'], ['marche', 'Marche 10 min'], ['rien', 'Rien']], F.cardio)}<div class="titre">C’était comment ?</div>${choix('feel', [['facile', 'Facile'], ['bien', 'Bien'], ['dur', 'Dur']], F.feel)}${g ? `<div class="titre">Ton genou, de 0 (rien) à 10</div>${choix('genou', Array.from({ length: 11 }, (_, i) => [i, i]), F.genou, 'dix')}` : ''}</div><footer><button class="btn" data-a="enregistrer" ${pret ? '' : 'disabled'}>Enregistrer</button></footer>`;
}
function pBilan() {
  const e = F.e, suiv = D.sport.seances[typeSuivant()].nom;
  const comp = F.diff == null || !e.vol ? '' : F.diff > 0 ? `${F.diff.toLocaleString('fr-FR')} kg de plus que ta dernière séance ${esc(D.sport.seances[e.t].nom)}.` : F.diff < 0 ? 'Un peu moins que la dernière fois. Ça arrive, la suivante sera meilleure.' : 'Pareil que la dernière fois : c’est tenu.';
  return `<div class="corps"><div class="centre"><div class="sur">Séance enregistrée</div>${e.vol ? `<div class="grand">${e.vol.toLocaleString('fr-FR')}<small> kg soulevés</small></div>` : '<h2>C’est fait.</h2>'}<p class="lead" style="margin-top:12px">${comp || 'Première séance de ce type : c’est ta référence.'}</p>${e.genou >= 4 ? `<div class="note">Genou à ${e.genou}/10 : la prochaine fois l’appli allège la presse et la leg extension. Si ça revient, montre-le à un kiné ou à un médecin.</div>` : ''}<div class="carte"><h3>${semSport()} séance${semSport() > 1 ? 's' : ''} sur ${D.sport.objectif} cette semaine</h3><p class="aide">Prochaine au programme : ${esc(suiv)}.</p></div></div></div><footer><button class="btn" data-a="fermer">Fermer</button></footer>`;
}
function pSoir() {
  const et = S.soir[soirCle()], i = et.i, e = D.soir.etapes[i]; let corps = '';
  if (e.id === 'sourate') { const c = etapeCour(); corps = `<div class="carte"><h3>${esc(nomsEtape(c))}</h3><p class="aide">${sus(c)} versets sus sur ${versetsDe(c).length}.</p><button class="btn" data-a="apprendre" data-e="${c}" data-r="soir" style="margin-top:14px">Ouvrir ma sourate</button></div>`; }
  if (e.id === 'qul') corps = `<div class="trois">${[0, 1, 2].map(k => `<i class="${k < (F.q || 0) ? 'ok' : ''}"></i>`).join('')}</div><button class="btn doux" data-a="tour" style="margin-bottom:14px" ${(F.q || 0) >= 3 ? 'disabled' : ''}>${(F.q || 0) >= 3 ? 'Trois tours faits' : 'Tour ' + ((F.q || 0) + 1) + ' fait'}</button>` + [112, 113, 114].map(n => `<details><summary>${esc(sour(n).nom)}</summary><p style="color:var(--ink);font-size:17px;line-height:1.7">${sour(n).v.map(v => esc(v.ph)).join('<br>')}</p></details>`).join('');
  if (e.id === 'tasbih') { const p = F.p || 0, t = D.soir.tasbih; corps = p >= t.length ? `<div class="carte" style="text-align:center"><h3>34, 33, 33 : c’est fait.</h3></div>` : `<p class="ph" style="font-size:26px;margin-bottom:2px">${esc(t[p][0])}</p><p class="sens">${esc(t[p][1])}</p><button class="tap" data-a="tap" aria-label="Compter">${F.c || 0}</button><p class="sens">sur ${t[p][2]} · parole ${p + 1} sur 3</p>`; }
  if (e.id === 'doua') corps = `<p class="ar">${D.soir.coucher.ar}</p><p class="ph">${esc(D.soir.coucher.ph)}</p><p class="sens">${esc(D.soir.coucher.fr)}</p><details style="margin-top:18px"><summary>Demain au réveil</summary><p><b style="color:var(--ink)">${esc(D.soir.reveil.ph)}</b><br>${esc(D.soir.reveil.fr)}</p></details>`;
  return tete(i, D.soir.etapes.length) + `<div class="corps"><div class="sur">${e.min} minute${e.min > 1 ? 's' : ''}</div><h2>${esc(e.t)}</h2><p class="lead">${esc(e.txt)}</p>${corps}${e.pq ? `<details><summary>Pourquoi</summary><p>${esc(e.pq)}</p></details>` : ''}</div><footer>${i ? `<button class="btn doux" data-a="etape" data-d="-1" style="width:64px;flex:none" aria-label="Étape précédente">${ico('g')}</button>` : ''}<button class="btn" data-a="etape" data-d="1">${i === D.soir.etapes.length - 1 ? 'Bonne nuit' : 'Fait'}</button></footer>`;
}
function pSoirFin() { const n = semSoir(); return `<div class="corps"><div class="centre"><div class="sur">Routine terminée</div><div class="grand">${n}<small> / ${D.soir.objectif} cette semaine</small></div><p class="lead" style="margin-top:12px">Pose le téléphone loin du lit. Dors bien.</p></div></div><footer><button class="btn" data-a="fermer">Fermer</button></footer>`; }
function pApprendre() {
  const ns = E[F.e]; if (!ns.includes(F.s)) { F.s = ns[0]; F.v = 0; }
  const s = sour(F.s), v = s.v[F.v], k = F.s + ':' + (F.v + 1), su = !!S.coran.su[k];
  const fin = F.v === s.v.length - 1, derS = ns.indexOf(F.s) === ns.length - 1;
  return `<header><button class="rond" data-a="fermer" aria-label="Fermer">${ico('x')}</button><div class="barre"><i style="width:${Math.round(sus(F.e) / versetsDe(F.e).length * 100)}%"></i></div><span>${sus(F.e)}/${versetsDe(F.e).length}</span></header><div class="corps">`
    + (ns.length > 1 ? `<div class="onglets">${ns.map(n => `<button data-a="sourate" data-n="${n}" aria-pressed="${n === F.s}">${esc(sour(n).nom)}</button>`).join('')}</div>` : '')
    + `<div class="sur">${esc(s.nom)} · ${esc(s.fr)}</div><div class="puces">${s.v.map((_, i) => `<button data-a="verset" data-v="${i}" class="${S.coran.su[F.s + ':' + (i + 1)] ? 'su' : ''}" aria-current="${i === F.v}" aria-label="Verset ${i + 1}">${i + 1}</button>`).join('')}</div>`
    + (F.v === 0 && F.s !== 1 ? `<p class="ar petit">${Q.basmala}</p>` : '')
    + `<p class="ar" lang="ar">${v.ar}</p><p class="ph ${F.cache ? 'masque' : ''}" ${F.cache ? 'aria-hidden="true"' : ''}>${esc(v.ph)}</p><p class="sens">${esc(v.fr)}</p>`
    + `<div class="outils"><button class="btn doux petit" data-a="ecouter" data-son="Écouter 3 fois">${joue ? 'Arrêter' : 'Écouter 3 fois'}</button><button class="btn doux petit" data-a="enchainer" data-son="Enchaîner depuis le 1" ${F.v ? '' : 'disabled'}>${joue ? 'Arrêter' : 'Enchaîner depuis le 1'}</button><button class="btn doux petit" data-a="cacher">${F.cache ? 'Montrer la phonétique' : 'Cacher la phonétique'}</button><button class="btn petit ${su ? '' : 'doux'}" data-a="su">${su ? 'Je le sais ✓' : 'Je le sais'}</button></div>`
    + `<details style="margin-top:14px"><summary>Le sens de la sourate</summary><p>${esc(s.sens)}</p></details></div>`
    + `<footer>${F.v ? `<button class="btn doux" data-a="verset" data-v="${F.v - 1}" style="width:64px;flex:none" aria-label="Verset précédent">${ico('g')}</button>` : ''}<button class="btn" data-a="${fin ? (derS ? 'fermer' : 'sourate') : 'verset'}" data-v="${F.v + 1}" data-n="${fin && !derS ? ns[ns.indexOf(F.s) + 1] : ''}">${fin ? (derS ? 'Terminé' : 'Sourate suivante') : 'Verset suivant'}</button></footer>`;
}

/* ---------- repos ---------- */
let R = null;
function lancerRepos(s) { arreterRepos(); R = { fin: Date.now() + s * 1000, total: s, iv: setInterval(majRepos, 250) }; majRepos(true); }
function arreterRepos() { if (R) clearInterval(R.iv); R = null; $('#repos').hidden = true; document.body.classList.remove('en-repos'); }
function majRepos(neuf) {
  if (!R) return; const reste = Math.max(0, Math.ceil((R.fin - Date.now()) / 1000)), el = $('#repos');
  if (reste <= 0) { arreterRepos(); if (navigator.vibrate) navigator.vibrate(200); toast('Repos fini, c’est reparti.'); return; }
  if (neuf || el.hidden) { el.hidden = false; document.body.classList.add('en-repos'); el.innerHTML = `<b></b><div class="barre"><i style="width:100%"></i></div><button data-a="passer">Passer</button>`; }
  el.querySelector('b').textContent = Math.floor(reste / 60) + ':' + pad(reste % 60); el.querySelector('i').style.width = Math.round(reste / R.total * 100) + '%';
}

/* ---------- feuille, toast, partage ---------- */
function feuille(html) { const f = $('#feuille'); if (!html) { f.hidden = true; $('#voile').hidden = true; f.innerHTML = ''; rendre(); return; } f.innerHTML = html; f.hidden = false; $('#voile').hidden = false; f.scrollTop = 0; }
function reglages() {
  const src = D.sources.map(g => `<p style="padding-bottom:4px"><b style="color:var(--ink)">${esc(g[0])}</b></p><ul>${g[1].map(x => `<li>${esc(x[0])} <a href="${x[2]}" target="_blank" rel="noopener">${esc(x[1])}</a></li>`).join('')}</ul>`).join('');
  return `<h2>Réglages</h2><label class="champ"><span>Ton prénom</span><input data-i="prenom" maxlength="24" value="${esc(S.prenom)}"></label><label class="champ"><span>Heure du coucher</span><input data-i="coucher" type="time" value="${esc(S.coucher)}"></label><div class="champ"><span>Voix du Coran</span>${choix('recitant', [['husary', 'Al-Husary, lent'], ['dosari', 'Al-Dosari']], S.recitant)}</div>`
    + `<div class="champ"><span>Rappel du bilan, une fois par semaine</span>${choix('rappelOn', [['1', 'Activé'], ['0', 'Coupé']], S.rappel.on ? '1' : '0')}</div>`
    + (S.rappel.on ? `<div class="champ"><span>Le jour</span>${choix('rappelJour', JOURS, S.rappel.jour, 'sept')}</div><label class="champ"><span>L’heure</span><input data-i="rappelHeure" type="time" value="${esc(S.rappel.heure)}"></label><p class="aide" style="margin:-4px 0 12px">Ce jour-là, l’appli t’affiche ton bilan en haut de l’écran. Pour que ton téléphone sonne aussi, ajoute le rappel à ton calendrier.</p><p><button class="btn doux petit" data-a="rappelCal">Ajouter le rappel à mon calendrier</button></p><details><summary>Si le calendrier ne s’ouvre pas</summary><p>Dans l’appli Calendrier, crée un événement « La route du succès » le ${NOMJ[S.rappel.jour]} à ${esc(S.rappel.heure)}, répétition « Chaque semaine », alerte « Au moment de l’événement ».</p></details>` : '')
    + `<details><summary>Installer sur l’écran d’accueil</summary><p>Sur iPhone, dans Safari : bouton Partager, puis « Sur l’écran d’accueil ». Sur Android, dans Chrome : menu, puis « Ajouter à l’écran d’accueil ». L’appli s’ouvre ensuite comme les autres et garde ta progression.</p></details>`
    + `<details><summary>D’où ça vient</summary>${src}</details>`
    + `<details><summary>Ta santé d’abord</summary><p>Cette appli ne remplace ni un médecin ni un kiné. Une douleur qui revient se montre à quelqu’un.</p><p>Si le moral reste bas plusieurs semaines, parles-en à ton médecin. Ce n’est pas un manque de volonté.</p></details>`
    + `<details><summary>Sauvegarde</summary><p>Ta progression vit seulement sur ce téléphone. Copie-la pour la garder ou la passer sur un autre appareil.</p><p><button class="btn doux petit" data-a="copier">Copier ma progression</button></p><p><button class="btn doux petit" data-a="restaurer">Restaurer une copie</button></p><p><button class="btn doux petit" data-a="effacer" style="color:var(--ko)">Tout effacer</button></p></details>`
    + `<button class="btn" data-a="fermerFeuille" style="margin-top:8px">Fermer</button>`;
}
let tt = null;
function toast(m) { let t = $('.toast'); if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); } t.textContent = m; t.hidden = false; clearTimeout(tt); tt = setTimeout(() => { t.hidden = true; }, 2600); }
async function copier(txt, ok) { try { await navigator.clipboard.writeText(txt); toast(ok); } catch (e) { window.prompt('Copie ce texte :', txt); } }
/* La route du succès : le message qu'elle envoie, fait pour donner envie et dire où ça coince */
function cheminTexte() {
  const l = lundi(), lk = cle(l), dim = new Date().getDay() === 0;
  const debut = S.debut || auj(), sem = Math.max(1, Math.round((l - lundi(new Date(debut + 'T12:00'))) / 6048e5) + 1);
  const pl = (n, m) => n + ' ' + m + (n > 1 ? 's' : '');
  // sport
  const logs = S.sport.log.filter(x => x.d >= lk), n = logs.length, oS = D.sport.objectif;
  const kg = logs.reduce((a, x) => a + (x.vol || 0), 0);
  const genoux = logs.filter(x => x.genou != null), gMax = genoux.length ? Math.max(...genoux.map(x => x.genou)) : null;
  const dures = logs.filter(x => x.feel === 'dur').map(x => D.sport.seances[x.t].nom);
  // soir
  const ln = lundi(nuit()), oR = D.soir.objectif, r = semSoir(), arrets = {};
  for (let i = 0; i < 7; i++) { const k = cle(new Date(ln.getTime() + i * 864e5)), s = S.soir[k]; if (s && !s.fini && k !== soirCle()) { const t = D.soir.etapes[s.i].t; arrets[t] = (arrets[t] || 0) + 1; } }
  // Coran
  const fini = toutFini(), e = etapeCour(), tous = versetsDe(e), su = sus(e), reste = tous.filter(k => !S.coran.su[k]);
  const susSem = Object.values(S.coran.su).filter(v => typeof v === 'string' && v >= lk).length;
  const depuis = [debut, ...Object.values(S.coran.valide)].filter(Boolean).sort().pop();
  const jours = Math.round((new Date(auj() + 'T12:00') - new Date(depuis + 'T12:00')) / 864e5);
  const groupe = {}; reste.forEach(k => { const [s, v] = k.split(':'); (groupe[s] = groupe[s] || []).push(v); });
  const resteTxt = reste.length > 6 ? reste.length + ' versets' : 'les versets ' + Object.entries(groupe).map(([s, vs]) => (Object.keys(groupe).length > 1 ? sour(+s).nom + ' ' : '') + vs.join(', ')).join(' · ');
  // l'élan de la semaine
  const actif = n + r + susSem;
  const elan = n >= oS && r >= oR ? 'Semaine pleine. Je ne lâche rien.' : actif ? 'J’avance, une marche après l’autre.' : sem === 1 ? 'Ma route commence. Lundi, premier pas.' : 'Semaine calme. Lundi, je repars.';
  const lignes = [`La route du succès · semaine ${sem}`, elan, ''];
  lignes.push(`💪 Sport : ${n} séance${n > 1 ? 's' : ''} sur ${oS}${n >= oS ? ', objectif tenu' : ''}${kg ? ' · ' + kg.toLocaleString('fr-FR') + ' kg soulevés' : ''}${gMax != null ? ' · genou ' + gMax + '/10' : ''}`);
  lignes.push(`🌙 Soir : ${r} routine${r > 1 ? 's' : ''} sur ${oR}${r >= oR ? ', objectif tenu' : ''}`);
  lignes.push(fini ? '📖 Coran : les 13 sourates apprises' : `📖 Coran : ${nomsEtape(e)}, ${su} verset${su > 1 ? 's' : ''} sur ${tous.length}${susSem ? ' (+' + susSem + ' cette semaine)' : ''}`);
  if (sem > 1) {
    const totS = S.sport.log.length, totR = Object.values(S.soir).filter(s => s.fini).length, totV = Object.values(S.coran.su).filter(Boolean).length;
    lignes.push('', `Depuis le début : ${pl(totS, 'séance')}, ${pl(totR, 'soir')}, ${pl(totV, 'verset')} appris.`);
  }
  const coince = [];
  if (dures.length) coince.push(`Séance${dures.length > 1 ? 's' : ''} dure${dures.length > 1 ? 's' : ''} : ${dures.join(', ')}`);
  if (gMax != null && gMax >= 4) coince.push(`Genou à ${gMax}/10 après une séance de jambes`);
  Object.entries(arrets).sort((a, b) => b[1] - a[1]).forEach(([t, k]) => coince.push(`Soir arrêté ${k > 1 ? k + ' fois ' : ''}à « ${t} »`));
  if (!fini && reste.length && jours >= 7) coince.push(`${nomsEtape(e)} : il me reste ${resteTxt} (${jours} jours dessus)`);
  lignes.push('', 'Là où ça coince :');
  if (coince.length) coince.forEach(c => lignes.push('· ' + c)); else lignes.push('· Rien cette semaine.');
  const visee = fini ? 'réviser mes 13 sourates' : reste.length <= 4 ? 'finir ' + nomsEtape(e) : '3 versets de plus';
  lignes.push('', `${dim ? 'La semaine prochaine' : 'D’ici dimanche'}, je vise : ${oS} séances, ${oR} soirs, ${visee}.`);
  return lignes.join('\n');
}
function partager() {
  const txt = cheminTexte();
  const fait = () => { S.partage = auj(); sauver(); if (!F && $('#feuille').hidden) rendre(); };
  if (navigator.share) navigator.share({ text: txt }).then(fait).catch(() => {}); else { copier(txt, 'Ta route du succès est copiée, colle-la où tu veux.'); fait(); }
}

/* ---------- actions ---------- */
const A = {
  onglet(el) { S.onglet = el.dataset.o; sauver(); rendre(); window.scrollTo(0, 0); },
  reglages() { feuille(reglages()); },
  fermerFeuille() { feuille(null); },
  partager,
  rappelCal,
  acc() { if (F.i < 2) { F.i++; plein(); return; } S.accueil = true; sauver(); F = null; plein(); if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); },
  fermer() { const r = F && F.r; arreterAudio(); if (r === 'soir') { F = { k: 'soir' }; plein(); return; } F = null; plein(); },
  seance(el) { demarrer(el.dataset.t, el.dataset.m === '1'); },
  reprendre() { F = { k: 'seance' }; plein(); },
  annuler() { if (window.confirm('Annuler la séance en cours ? Rien ne sera enregistré.')) { S.sport.cours = null; sauver(); arreterRepos(); rendre(); } },
  rep(el) { const x = S.sport.cours.ex[S.sport.cours.i], i = +el.dataset.s; x.r[i] = Math.max(1, x.r[i] + (+el.dataset.d) * (prescr(S.sport.cours.t, S.sport.cours.n, S.sport.cours.mini)[S.sport.cours.i].u === 's' ? 5 : 1)); sauver(); plein(); },
  charge(el) { const c = S.sport.cours, x = c.ex[c.i], e = prescr(c.t, c.n, c.mini)[c.i]; x.c = Math.max(0, Math.round((x.c + (+el.dataset.d) * Math.abs(e.pas)) * 100) / 100); sauver(); plein(); },
  serie(el) { const c = S.sport.cours, x = c.ex[c.i], i = +el.dataset.s, e = prescr(c.t, c.n, c.mini)[c.i]; x.ok[i] = !x.ok[i]; sauver(); plein(); const reste = x.ok.some(o => !o) || c.i < c.ex.length - 1; if (x.ok[i] && reste) lancerRepos(e.repos || D.sport.repos); else arreterRepos(); },
  exo(el) { const c = S.sport.cours, d = +el.dataset.d; arreterRepos(); if (d > 0 && c.i === c.ex.length - 1) { if (!c.ex.some(x => x.ok.some(Boolean))) { toast('Valide au moins une série avant de terminer.'); return; } F = { k: 'fin', cardio: null, feel: null, genou: null }; plein(); return; } c.i = Math.max(0, Math.min(c.ex.length - 1, c.i + d)); sauver(); plein(); },
  retourSeance() { F = { k: 'seance' }; plein(); },
  choix(el) { const n = el.dataset.n, v = el.dataset.v; if (n === 'recitant' || n === 'rappelOn' || n === 'rappelJour') { if (n === 'recitant') S.recitant = v; else if (n === 'rappelOn') S.rappel.on = v === '1'; else S.rappel.jour = +v; sauver(); const f = $('#feuille'), y = f.scrollTop; feuille(reglages()); f.scrollTop = y; return; } F[n] = n === 'genou' ? +v : v; plein(); },
  enregistrer,
  passer() { arreterRepos(); },
  soir() { const k = soirCle(); if (!S.soir[k]) S.soir[k] = { i: 0, fini: false }; sauver(); F = { k: 'soir' }; plein(); },
  etape(el) { const et = S.soir[soirCle()], d = +el.dataset.d; F.q = 0; F.p = 0; F.c = 0; if (d > 0 && et.i === D.soir.etapes.length - 1) { et.fini = true; et.i = 0; sauver(); F = { k: 'soirfin' }; plein(); return; } et.i = Math.max(0, et.i + d); sauver(); plein(); },
  tour() { F.q = (F.q || 0) + 1; plein(); },
  tap() { const t = D.soir.tasbih; F.p = F.p || 0; F.c = (F.c || 0) + 1; if (F.c >= t[F.p][2]) { F.p++; F.c = 0; if (navigator.vibrate) navigator.vibrate(120); plein(); return; } const b = $('.tap'); if (b) b.textContent = F.c; },
  apprendre(el) { const e = +el.dataset.e, k = versetsDe(e).find(x => !S.coran.su[x]) || versetsDe(e)[0], [s, v] = k.split(':').map(Number); F = { k: 'apprendre', e, s, v: v - 1, cache: false, r: el.dataset.r || '' }; plein(); },
  sourate(el) { arreterAudio(); F.s = +el.dataset.n; F.v = 0; F.cache = false; plein(); },
  verset(el) { arreterAudio(); F.v = +el.dataset.v; F.cache = false; plein(); $('#plein .corps').scrollTop = 0; },
  ecouter() { if (joue) return arreterAudio(); jouer([[F.s, F.v + 1]], 3); },
  enchainer() { if (joue) return arreterAudio(); jouer(Array.from({ length: F.v + 1 }, (_, i) => [F.s, i + 1]), 1); },
  cacher() { F.cache = !F.cache; plein(); },
  su() { const k = F.s + ':' + (F.v + 1); if (S.coran.su[k]) delete S.coran.su[k]; else S.coran.su[k] = auj(); sauver(); plein(); },
  vocal() { const e = etapeCour(); S.coran.vocal[e] = !S.coran.vocal[e]; sauver(); rendre(); },
  valider() { const e = etapeCour(); if (sus(e) < versetsDe(e).length) return; S.coran.valide[e] = auj(); sauver(); rendre(); toast(toutFini() ? 'Les 13 sourates sont apprises.' : 'Étape ' + (e + 1) + ' validée. La suivante t’attend.'); window.scrollTo(0, 0); },
  copier() { copier(JSON.stringify(S), 'Progression copiée.'); },
  restaurer() { const t = window.prompt('Colle ici ta copie :'); if (!t) return; try { const s = JSON.parse(t); if (!s || s.v !== 1) throw 0; S = Object.assign(vide(), s); sauver(); feuille(null); toast('Progression restaurée.'); } catch (e) { toast('Cette copie n’est pas lisible.'); } },
  effacer() { if (window.confirm('Tout effacer ? Ta progression sera perdue.')) { localStorage.removeItem(CLE); S = vide(); feuille(null); F = { k: 'accueil', i: 0 }; plein(); } }
};
document.addEventListener('click', ev => { const el = ev.target.closest('[data-a]'); if (el && !el.disabled && A[el.dataset.a]) A[el.dataset.a](el); else if (ev.target.id === 'voile') feuille(null); });
document.addEventListener('input', ev => {
  const i = ev.target.dataset.i; if (!i) return;
  if (i === 'prenom') S.prenom = ev.target.value.trim().slice(0, 24);
  if (i === 'coucher' && /^\d\d:\d\d$/.test(ev.target.value)) S.coucher = ev.target.value;
  if (i === 'rappelHeure' && /^\d\d:\d\d$/.test(ev.target.value)) S.rappel.heure = ev.target.value;
  if (i === 'charge') { const v = parseFloat(String(ev.target.value).replace(',', '.')); if (isFinite(v) && v >= 0) S.sport.cours.ex[S.sport.cours.i].c = v; }
  sauver();
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && !F && $('#feuille').hidden) rendre(); });

/* ---------- départ ---------- */
rendre();
if (!S.accueil) { F = { k: 'accueil', i: 0 }; plein(); }
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
