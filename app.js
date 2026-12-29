'use strict';
const KEY = 'sesiones-datos';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const int = (v, min, max, def) => { v = Math.round(Number(v)); return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : def; };
const ymd = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addDays = (s, n) => { const d = new Date(s + 'T12:00'); d.setDate(d.getDate() + n); return ymd(d); };
const day = s => { const t = new Date(s + 'T12:00').toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' }); return s === ymd() ? 'Hoy, ' + t : t[0].toUpperCase() + t.slice(1); };
const hour = t => new Date(t).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false });
const p2 = n => String(n).padStart(2, '0');
const clock = s => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return h ? `${h}:${p2(m)}:${p2(s % 60)}` : `${p2(m)}:${p2(s % 60)}`; };
// 300 -> 5 min, 570 -> 9:30 min
const mins = s => (s % 60 ? `${Math.floor(s / 60)}:${p2(s % 60)}` : s / 60) + ' min';
const metres = d => d >= 1000 ? String(+(d / 1000).toFixed(2)).replace('.', ',') + ' km' : d + ' m';
const icon = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[n]}"/></svg>`;

/* ---------- Módulos ----------
   def: trabajo, descanso, series y rotación (solo donde hay "rot").
   unit: se puede cargar en minutos o en segundos (siempre se guarda en segundos).
   short: arranca en segundos. own: cada ejercicio se suma con su propio tiempo y distancia.
   manual: al cumplirse el tiempo sigue contando hasta tocar "Siguiente". Los demás avanzan solos. */
const MODS = {
  calor: { name: 'Entrada en calor', def: [300, 0, 1, 0], unit: true },
  fuerza: { name: 'Fuerza', def: [30, 20, 1, 10], rot: true },
  intermitente: { name: 'Intermitente / Fondos', def: [15, 15, 8, 0], unit: true, short: true, own: true },
  pelota: { name: 'Pelota', def: [600, 0, 1, 0], unit: true, manual: true },
  futbol: { name: 'Fútbol', def: [900, 0, 1, 0], unit: true, manual: true }
};
// Ejercicios que venían precargados en la versión anterior: se sacan de las listas guardadas
const PRESET = ['Trote suave', 'Movilidad articular', 'Skipping', 'Talones a la cola', 'Desplazamientos laterales', 'Estiramiento dinámico', 'Sentadillas', 'Zancadas', 'Peso muerto', 'Plancha', 'Flexiones', 'Fondos', 'Pasadas', 'Ida y vuelta', 'Escalera de coordinación', 'Sprints cortos', 'Pases en pareja', 'Rondo', 'Conducción entre conos', 'Control y pase', 'Definición', 'Partido reducido', 'Partido completo', 'Posesión con comodines', 'Pelota parada'];
const MK = Object.keys(MODS), isMod = m => MK.includes(m);

/* ---------- Datos ---------- */
const cleanItem = x => ({ id: String(x.id || uid()), name: String(x.name || 'Ejercicio'), work: int(x.work, 1, 36000, 30), rest: int(x.rest, 0, 3600, 0), rot: int(x.rot, 0, 3600, 0), sets: int(x.sets, 1, 99, 1), dist: int(x.dist, 0, 200000, 0), unit: x.unit === 'min' || x.unit === 's' ? x.unit : '', notes: String(x.notes || '') });
const cleanLog = l => ({ id: String(l.id || uid()), mod: isMod(l.mod) ? l.mod : 'pelota', name: String(l.name || 'Ejercicio'), plan: int(l.plan, 0, 86400, 0), real: int(l.real, 0, 86400, 0), dist: int(l.dist, 0, 999999, 0), detail: String(l.detail || ''), notes: String(l.notes || '') });
// Pasa las sesiones de la primera versión (lista de bloques) a los cinco módulos
const guess = (name, type) => /calor|movilidad/i.test(name) ? 'calor' : /fuerza/i.test(name) ? 'fuerza' : /pelota|bal[oó]n/i.test(name) ? 'pelota' : /f[uú]tbol|partido/i.test(name) ? 'futbol' : /intermitente|pasada/i.test(name) ? 'intermitente' : type === 'int' ? 'fuerza' : 'pelota';
const joinNotes = (...a) => a.filter(Boolean).join('\n');
const oldLog = l => ({ ...l, mod: guess(l.name, l.type), notes: joinNotes(l.ex, l.notes) });
function migrate(s) {
  const mods = {}; for (const m of MK) mods[m] = [];
  for (const b of s.blocks) {
    const to = mods[guess(b.name || '', b.type)], name = b.name || 'Ejercicio';
    if (b.type !== 'int') { to.push({ name, work: b.dur, notes: joinNotes(b.ex, b.notes) }); continue; }
    const ex = String(b.ex || '').split('\n').map(x => x.trim()).filter(Boolean), n = int(b.n, 1, 99, 1);
    if (!ex.length) to.push({ name, work: b.work, rest: b.rest, sets: n, notes: b.notes });
    else for (let i = 0; i < n; i++) to.push({ name: ex[i % ex.length], work: b.work, rest: b.rest, notes: i ? '' : b.notes });
  }
  return { ...s, mods, trans: int(s.trans, 0, 30, 1) * 60, rec: s.rec ? { ...s.rec, log: (s.rec.log || []).map(oldLog) } : null };
}
function cleanSession(s) {
  if (Array.isArray(s.blocks) && !s.mods) s = migrate(s);
  const mods = {}, laps = {};
  for (const m of MK) { mods[m] = (Array.isArray(s.mods?.[m]) ? s.mods[m] : []).map(cleanItem); laps[m] = int(s.laps?.[m], 1, 20, 1); }
  return { id: String(s.id || uid()), team: String(s.team || ''), date: /^\d{4}-\d\d-\d\d$/.test(s.date) ? s.date : ymd(), name: String(s.name || ''), trans: int(s.trans, 0, 1800, 60), notes: String(s.notes || ''), mods, laps,
    rec: s.rec ? { start: Number(s.rec.start) || null, pauses: int(s.rec.pauses, 0, 86400, 0), log: (Array.isArray(s.rec.log) ? s.rec.log : []).map(cleanLog) } : null };
}
// own: la lista ya tiene solo ejercicios escritos a mano
const cleanLib = (l, own) => Object.fromEntries(MK.map(m => [m, [...new Set((Array.isArray(l?.[m]) ? l[m] : []).map(String))].filter(x => own || !PRESET.includes(x))]));
// Resultados de los juegos: ok = aciertos, ms = tiempo promedio (o total)
// Cada resultado queda en el perfil de un jugador (pid). Los de la versión anterior tenían solo el nombre.
const sameName = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
function cleanGames(g) {
  const players = (Array.isArray(g?.players) ? g.players : []).map(x => ({ id: String(x.id || uid()), team: String(x.team || ''), name: String(x.name || 'Jugador').trim() }));
  const pid = x => {
    if (players.some(y => y.id === x.pid)) return x.pid;
    const name = String(x.p || '').trim(); if (!name) return '';
    let y = players.find(z => sameName(z.name, name)); if (!y) players.push(y = { id: uid(), team: '', name }); return y.id;
  };
  const scores = (Array.isArray(g?.scores) ? g.scores : []).map(x => ({ id: String(x.id || uid()), g: String(x.g), lvl: int(x.lvl, 0, 2, 1), pid: pid(x), ok: int(x.ok, 0, 999, 0), n: int(x.n, 1, 999, 1), ms: int(x.ms, 0, 9999999, 0), at: Number(x.at) || Date.parse(x.date + 'T12:00') || Date.now() })).filter(x => x.pid);
  const cur = players.find(y => y.id === g?.player) || players.find(y => sameName(y.name, String(g?.player || '')));
  return { player: cur?.id || '', set: g?.set && typeof g.set === 'object' ? g.set : {}, players, scores };
}
/* ---------- Equipos ----------
   Cada sesión y cada jugador pertenece a un equipo. Los ejercicios escritos se comparten entre equipos.
   Lo cargado antes de que hubiera equipos queda con team vacío hasta que se elige de cuál es. */
const TEAMS = [{ id: 't-seleccion-hsm', name: 'Selección - HSM' }, { id: 't-girona', name: 'Girona' }];
// Escudo: el que se elige desde el celular (img, guardado con el equipo) o uno de los que trae la app
const CRESTS = { 't-seleccion-hsm': 'escudos/hsm.png', 't-girona': 'escudos/girona.png' };
const okImg = x => typeof x === 'string' && x.length < 600000 && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(x) ? x : '';
const crest = t => { const src = t && (t.img || CRESTS[t.id]); return src ? `<img class="crest" src="${src}" alt="">` : icon('shield'); };
const cleanTeams = l => (Array.isArray(l) ? l : TEAMS).map(t => ({ id: String(t.id || uid()), name: String(t.name || 'Equipo').trim(), img: okImg(t.img) }));
const team = () => db.teams.find(t => t.id === db.team);
const mine = () => db.sessions.filter(s => s.team === db.team);
const squad = () => db.games.players.filter(p => p.team === db.team);
const orphans = () => { const has = x => !db.teams.some(t => t.id === x.team); return { s: db.sessions.filter(x => has(x) && (x.rec || count(x))), p: db.games.players.filter(has) }; };
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const amount = (s, p) => [s && plural(s, 'sesión', 'sesiones'), p && plural(p, 'jugador', 'jugadores')].filter(Boolean).join(' y ');
// Suma jugadores a la lista; si ya hay uno con el mismo nombre en el equipo, junta sus resultados
function addPlayers(list, scores) {
  const g = db.games, ids = {}, has = new Set(g.scores.map(x => x.id));
  for (const p of list) { let y = g.players.find(z => z.id === p.id) || g.players.find(z => z.team === p.team && sameName(z.name, p.name)); if (!y) g.players.push(y = p); ids[p.id] = y.id; }
  g.scores.push(...scores.filter(x => !has.has(x.id)).map(x => ({ ...x, pid: ids[x.pid] }))); g.scores.sort((a, b) => a.at - b.at);
}
function claim() {
  const { s, p } = orphans(), g = db.games, own = new Set(p.map(x => x.id)), sc = g.scores.filter(x => own.has(x.pid));
  s.forEach(x => x.team = db.team); g.players = g.players.filter(x => !own.has(x.id)); g.scores = g.scores.filter(x => !own.has(x.pid));
  addPlayers(p.map(x => ({ ...x, team: db.team })), sc);
}
function load() {
  let d = {}; const raw = localStorage.getItem(KEY);
  try { d = JSON.parse(raw) || {}; } catch { if (raw) localStorage.setItem(KEY + '-danado', raw); }
  if (raw && d.v !== 2 && d.sessions) {
    try { localStorage.setItem(KEY + '-v1', raw); } catch {}
    // Si quedó un cronómetro andando en la versión anterior, guarda lo que ya se había hecho
    const s = d.live?.log?.length && d.sessions.find(x => x.id === d.live.id);
    if (s) s.rec = { start: d.live.start, pauses: 0, log: d.live.log };
    d.live = null;
  }
  return { v: 2, rev: String(d.rev || ''), sessions: (Array.isArray(d.sessions) ? d.sessions : []).map(cleanSession), own: true, lib: cleanLib(d.lib, d.own), defs: d.defs || {}, units: d.units || {}, last: d.last || {}, teams: cleanTeams(d.teams), team: String(d.team || ''), games: cleanGames(d.games), open: d.open || {}, live: d.live || null, loud: d.loud !== false };
}
let db = load();
function save() { let ok = true; try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { ok = false; toast('No se pudo guardar. Guardá una copia desde Configuración.'); } window.onSaved?.(); return ok; }

const find = id => db.sessions.find(s => s.id === id);
const count = s => MK.reduce((a, m) => a + s.mods[m].length, 0);
// Un módulo se recorre como lista de pasos: trabajo, rotación (al cambiar de ejercicio) y descanso.
// Después del último trabajo no hay rotación ni descanso.
function steps(items, laps) {
  const works = [], out = [];
  for (let lap = 1; lap <= laps; lap++) for (const it of items) for (let set = 1; set <= it.sets; set++) works.push({ it, set, lap });
  works.forEach((w, i) => {
    out.push({ ...w, kind: 'work', dur: w.it.work }); const next = works[i + 1]; if (!next) return;
    if (w.it.rot && next.it !== w.it) out.push({ ...w, kind: 'rot', dur: w.it.rot });
    if (w.it.rest) out.push({ ...w, kind: 'rest', dur: w.it.rest });
  });
  return out;
}
const sum = a => a.reduce((x, y) => x + y.dur, 0);
const modSec = (s, m) => sum(steps(s.mods[m], s.laps[m]));
const planSec = s => { const on = MK.filter(m => s.mods[m].length); return on.reduce((a, m) => a + modSec(s, m), 0) + Math.max(0, on.length - 1) * s.trans; };
const realSec = s => s.rec.log.reduce((a, l) => a + l.real, 0) + s.rec.pauses;
// Unidad con la que se muestra un tiempo; lo cargado antes de poder elegir usa minutos si es redondo
const unitOf = (x, m) => !MODS[m].unit ? 's' : x.unit || (x.work % 60 || x.rest % 60 ? 's' : 'min');
const inUnit = (t, u) => u === 'min' ? mins(t) : t + ' s';
const detail = (x, m) => { const u = unitOf(x, m); return (x.sets > 1 ? x.sets + ' × ' : '') + (x.dist ? metres(x.dist) + ', ' : '') + (MODS[m].rot ? `${x.work} / ${x.rot} / ${x.rest} s` : inUnit(x.work, u) + (x.rest ? ' / ' + inUnit(x.rest, u) : '')); };
const logTime = (t, m) => inUnit(t, MODS[m].unit && t >= 60 ? 'min' : 's');
const modDist = (s, m) => s.mods[m].reduce((a, x) => a + x.dist * x.sets, 0) * s.laps[m];
const withDist = (t, d) => d ? `${t}, ${metres(d)}` : t;
// Una salida a correr (sin descanso ni repeticiones) espera el "Siguiente", porque el tiempo real varía
const waits = (g, x) => MODS[g.mod].manual || (MODS[g.mod].own && !x.it.rest && x.it.sets === 1 && g.laps === 1);
const sname = s => s.name || 'Sesión de entrenamiento';
const exs = n => n + (n === 1 ? ' ejercicio' : ' ejercicios');
const strip = log => `<div class="strip" aria-hidden="true">${log.map(l => `<i class="${l.mod}" style="flex:${Math.max(1, l.real)}"></i>`).join('')}</div>`;

/* ---------- Pantallas ---------- */
const ui = { tab: 'teams', day: ymd(), sid: null, id: null, pick: null };
const planned = d => mine().filter(s => s.date === d && !s.rec);
const cur = () => { const l = planned(ui.day); return l.find(s => s.id === ui.sid) || l[0] || null; };
function ensure() { let s = cur(); if (!s) { s = cleanSession({ team: db.team, date: ui.day }); db.sessions.push(s); } ui.sid = s.id; return s; }
const tidy = () => { db.sessions = db.sessions.filter(s => s.rec || count(s) || s.name || s.notes || s.id === ui.sid); };
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 3000); }
const nav = () => `<nav><img class="side" src="logo.svg" alt=""><button class="team side-t" data-a="tab" data-v="teams" aria-label="Cambiar de equipo">${crest(team())}<span>${esc(team()?.name)}</span>${icon('swap')}</button>${[['home', 'Inicio', 'home'], ['hist', 'Historial', 'bars'], ['games', 'Juegos', 'brain'], ['conf', 'Configuración', 'cog']].map(([k, t, i]) => `<button data-a="tab" data-v="${k}" ${ui.tab === k || (k === 'hist' && ui.tab === 'done') || (k === 'games' && (ui.tab === 'game' || ui.tab === 'player')) ? 'aria-current="page"' : ''}>${icon(i)}${t}</button>`).join('')}</nav>`;
const modHead = (m, sub, right, open, act) => `<button class="mh ${m}" data-a="${act}" data-m="${m}" aria-expanded="${open}"><span class="tile">${icon(m)}</span><span class="tx"><b>${MODS[m].name}</b><span class="soft">${sub.replace(/ (k?m)$/, "&nbsp;$1")}</span></span><span class="num">${right}</span><span class="ch">${icon('down')}</span></button>`;
const seg = u => `<div class="seg" role="group" aria-label="Unidad de tiempo"><button type="button" data-a="unit" data-v="min" aria-pressed="${u === 'min'}">Minutos</button><button type="button" data-a="unit" data-v="s" aria-pressed="${u === 's'}">Segundos</button></div>`;
const uname = u => u === 'min' ? 'minutos' : 'segundos';
const stepper = (label, key, val, id = 'n-' + key) => `<label for="${id}">${label}</label>${stepOnly(key, val, id)}`;
const stepOnly = (key, val, id = 'n-' + key, name = '') => `<div class="step"><button type="button" data-a="step" data-k="${key}" data-d="-1" aria-label="Restar">−</button><input id="${id}" data-n="${key}" inputmode="decimal" value="${val}" ${name ? `aria-label="${name}"` : ''}><button type="button" data-a="step" data-k="${key}" data-d="1" aria-label="Sumar">+</button></div>`;

const screens = {
  teams() {
    const o = orphans();
    return `<img class="logo" src="logo.svg" alt="SDE"><div class="tag">ENTRENÁ MEJOR</div><h1>¿Qué equipo entrenás hoy?</h1>
    <div class="tl">${db.teams.map(t => `<div class="tc"><button data-a="team" data-id="${esc(t.id)}"><span class="tile ${t.img || CRESTS[t.id] ? 'has' : ''}">${crest(t)}</span><span><b>${esc(t.name)}</b><span class="soft">${amount(db.sessions.filter(s => s.team === t.id && (s.rec || count(s))).length, db.games.players.filter(p => p.team === t.id).length) || 'Sin datos todavía'}</span></span></button><button class="ib" data-a="editteam" data-id="${esc(t.id)}" aria-label="Editar ${esc(t.name)}">${icon('pencil')}</button></div>`).join('')}
    <button class="btn newteam" data-a="newteam">${icon('plus')}Agregar equipo</button></div>
    ${o.s.length || o.p.length ? `<p class="soft" style="margin-top:20px">Tenés ${amount(o.s.length, o.p.length)} sin equipo. Entrá al equipo que corresponda y te pregunto si son de ahí.</p>` : ''}
    ${cloud.on ? '<p class="soft cs" data-cloud role="status">' + cloudText() + '</p>' : '<button class="link cs" data-a="link">Compartir con otro aparato</button>'}`;
  },
  home() {
    const s = cur(), list = planned(ui.day), done = mine().filter(x => x.date === ui.day && x.rec);
    const wd = (new Date(ui.day + 'T12:00').getDay() + 6) % 7, mon = addDays(ui.day, -wd);
    const days = 'LMMJVSD'.split('').map((l, i) => { const d = addDays(mon, i), has = mine().filter(x => x.date === d && (x.rec || count(x))); return `<button data-a="day" data-v="${d}" aria-pressed="${d === ui.day}" aria-label="${day(d)}" class="${has.length ? 'dot' : ''} ${has.length && has.every(x => x.rec) ? 'ok' : ''}">${d === ymd() ? 'Hoy' : l}<b>${+d.slice(8)}</b></button>`; }).join('');
    const last = mine().filter(x => count(x) && x !== s).sort((a, b) => a.date < b.date ? 1 : -1)[0], empty = !s || !count(s);
    return `<div class="bar"><button class="ib" data-a="menu" aria-label="Opciones de la sesión">${icon('menu')}<span class="dk">Opciones de la sesión</span></button><button class="ib" data-a="tab" data-v="hist" aria-label="Historial">${icon('bars')}</button></div>
    <img class="logo" src="logo.svg" alt="SDE"><button class="team" data-a="tab" data-v="teams" aria-label="Cambiar de equipo. Ahora: ${esc(team()?.name)}">${crest(team())}<span>${esc(team()?.name)}</span>${icon('swap')}</button>
    <div class="week"><button class="ib" data-a="day" data-v="${addDays(ui.day, -7)}" aria-label="Semana anterior">${icon('left')}</button><div class="days">${days}</div><button class="ib" data-a="day" data-v="${addDays(ui.day, 7)}" aria-label="Semana siguiente">${icon('right')}</button></div>
    ${done.map(x => `<button class="banner" data-a="done" data-id="${esc(x.id)}"><span>Hecha: ${esc(sname(x))}</span><span class="num">${clock(realSec(x))}</span></button>`).join('')}
    ${list.length > 1 ? `<div class="chips">${list.map((x, i) => `<button data-a="sid" data-id="${esc(x.id)}" aria-pressed="${x === s}">${esc(x.name || 'Sesión ' + (i + 1))}</button>`).join('')}</div>` : ''}
    <div class="hdr"><div class="sum"><span>${s?.name ? esc(s.name) : day(ui.day)}</span><span class="num">${s ? clock(planSec(s)) : '00:00'}</span></div><div class="dock"><button class="btn go" data-a="start" ${empty ? 'disabled' : ''}>${icon('play')}${empty ? 'Agregá ejercicios para comenzar' : 'Comenzar sesión'}</button></div></div>
    <div class="grid">${MK.map(m => { const it = s ? s.mods[m] : [], open = !!db.open[m]; return `<section class="mod ${m}">${modHead(m, it.length ? withDist(exs(it.length), modDist(s, m)) : 'Sin ejercicios', it.length ? mins(modSec(s, m)) : '', open, 'toggle')}${open ? `<div class="mb">
      ${it.length && MODS[m].rot ? '<div class="soft leg">Trabajo / rotación / descanso</div>' : ''}${it.map((x, i) => `<button class="ex" data-a="item" data-m="${m}" data-i="${i}"><span>${esc(x.name)}${x.notes ? `<small>${esc(x.notes)}</small>` : ''}</span><span class="t">${detail(x, m)}</span></button>`).join('')}
      ${it.length ? `<div class="laps"><span>Vueltas al módulo</span>${stepOnly('laps.' + m, s.laps[m], 'laps-' + m, 'Vueltas')}</div>` : ''}<button class="add" data-a="pick" data-m="${m}">${icon('plus')}Agregar ejercicios</button></div>` : ''}</section>`; }).join('')}</div>
    <div class="rep">${empty && last ? '<button class="btn" data-a="repeatlast">Repetir la última sesión</button>' : ''}</div>${nav()}`;
  },
  hist() {
    const list = mine().filter(s => s.rec).sort((a, b) => a.date !== b.date ? (a.date < b.date ? 1 : -1) : (b.rec.start || 0) - (a.rec.start || 0));
    const wk = list.filter(s => s.date >= addDays(ymd(), -6) && s.date <= ymd());
    return `<h1>Historial</h1><p class="soft">${list.length ? `Últimos 7 días: ${wk.length} ${wk.length === 1 ? 'sesión' : 'sesiones'}, ${clock(wk.reduce((a, s) => a + realSec(s), 0))} en total` : 'Acá van a aparecer las sesiones que termines, con sus tiempos reales.'}</p>
    <div class="grid">${list.map(s => `<button class="hc" data-a="done" data-id="${esc(s.id)}"><div class="hd"><span>${esc(sname(s))}</span><span class="num">${clock(realSec(s))}</span></div><div class="soft">${day(s.date)}</div>${strip(s.rec.log)}</button>`).join('')}</div>${nav()}`;
  },
  conf() {
    return `<h1>Configuración</h1><h2>Sonido</h2><label class="check"><input type="checkbox" data-loud ${db.loud ? 'checked' : ''}>Sonar aunque el iPhone esté en silencio</label><p class="soft">Puede cortar la música que suene en el mismo celular. Si te pasa, desactivalo.</p><button class="btn" data-a="test">Probar sonido</button>
    <h2>Compartir entre aparatos</h2>${cloud.on ? `<p data-cloud role="status">${cloudText()}</p><button class="btn" data-a="code">Ver mi código</button><button class="btn" data-a="unlink">Dejar de compartir en este aparato</button>` : '<p class="soft">Usá un mismo código en el celular y en el iPad para ver los mismos equipos, sesiones y jugadores.</p><button class="btn go" data-a="link">Conectar</button>'}
    <h2>Copia de seguridad</h2><p class="soft">Guardá una copia cada tanto en Archivos o en tu mail, y siempre antes de borrar la app.</p><button class="btn" data-a="export">Guardar una copia</button><button class="btn" data-a="import">Recuperar una copia</button><input type="file" id="file" accept=".json,application/json" hidden>
    <h2>Agregar al inicio</h2><p>En Safari tocá Compartir y después “Agregar a inicio”. La app instalada guarda los datos aparte de Safari.</p>${nav()}`;
  },
  done() {
    const s = find(ui.id), r = s.rec;
    return `<div class="bar"><button class="link" data-a="tab" data-v="hist">${icon('left')}Historial</button><button class="link danger" data-a="del">Eliminar</button></div>
    <div class="cols"><div><label for="f-name">Nombre</label><input id="f-name" data-s="name" value="${esc(s.name)}" placeholder="Sesión de entrenamiento"><label for="f-date">Día</label><input id="f-date" type="date" data-s="date" value="${s.date}">
    <div class="big"><span>Tiempo total<br><span class="soft">${r.start ? 'Empezó a las ' + hour(r.start) : 'Registrada a mano'}</span></span><span class="num">${clock(realSec(s))}</span></div>${strip(r.log)}
    <p class="soft" style="margin-top:10px">Trabajo ${clock(realSec(s) - r.pauses)} + pausas ${clock(r.pauses)}</p></div><div class="two"><h2>Lo que hicieron</h2>
    ${MK.map(m => { const l = r.log.filter(x => x.mod === m), open = !ui['shut' + m]; return l.length ? `<section class="mod ${m}">${modHead(m, withDist(exs(l.length), l.reduce((a, x) => a + x.dist, 0)), mins(l.reduce((a, x) => a + x.real, 0)), open, 'shut')}${open ? `<div class="mb">${l.map(x => `<button class="ex" data-a="log" data-id="${esc(x.id)}"><span>${esc(x.name)}${x.dist ? `<small>${metres(x.dist)}</small>` : ''}${x.notes ? `<small>${esc(x.notes)}</small>` : ''}</span><span class="t"><span class="num" style="color:#fff">${logTime(x.real, m)}</span><small>${x.plan ? 'Plan: ' + logTime(x.plan, m) : 'Agregado'}</small></span></button>`).join('')}</div>` : ''}</section>` : ''; }).join('')}
    <button class="btn" data-a="log">${icon('plus')}Agregar ejercicio que faltó</button></div><div>
    ${stepper('Pausas en total (segundos)', 'pauses', r.pauses)}
    <label for="f-notes">Notas de la sesión</label><textarea id="f-notes" data-s="notes">${esc(s.notes)}</textarea>
    <button class="btn go" data-a="share">Compartir resumen</button><button class="btn" data-a="repeat">Repetir esta sesión</button></div></div>${nav()}`;
  },
  pick() {
    const p = ui.pick, m = p.m, u = p.unit, us = u === 'min' ? 'min' : 's', used = db.lib[m].filter(x => p.edit || MODS[m].own || !p.sel.some(y => y.name === x));
    const f = (id, k, t, v, ph = '') => `<div><label for="${id}">${t}</label><input id="${id}" data-n="${k}" inputmode="decimal" value="${v}" placeholder="${ph}"></div>`;
    const name = `<input id="newex" aria-label="Ejercicio" placeholder="${MODS[m].own ? 'Ej.: Pasadas de 100, Fondo' : 'Escribí un ejercicio'}" autocomplete="off" autocapitalize="sentences" enterkeyhint="done">`;
    return `<div class="bar"><button class="link" data-a="back">${icon('left')}Volver</button></div>
    <div class="ph">${icon(m)}<h1>${MODS[m].name}</h1></div>
    ${db.live ? `<div class="chips">${MK.map(k => `<button data-a="pickmod" data-m="${k}" aria-pressed="${k === m}">${MODS[k].name}</button>`).join('')}</div>` : ''}
    <div class="cols"><div>${MODS[m].own ? `<form class="box own" data-form="lib">${seg(u)}<label for="newex">Ejercicio o salida</label>${name}
      <div class="three four">${f('p-w', 'pw', `Trabajo (${us})`, shown('pw'))}${f('p-d', 'pd', 'Distancia (m)', p.dist || '', 'Opcional')}${f('p-r', 'pr', `Descanso (${us})`, shown('pr'))}${f('p-s', 'ps', 'Series', p.t[2])}</div>
      <button class="btn">${icon('plus')}Sumar con este tiempo</button><p class="soft" style="margin:10px 0">Cada ejercicio queda con su tiempo y distancia. Para una salida a correr poné descanso 0 y 1 serie.</p></form>`
    : `<div class="box" style="padding-bottom:14px">${MODS[m].unit ? seg(u) : ''}<div class="three ${MODS[m].rot ? 'four' : ''}">${f('p-w', 'pw', `Trabajo (${us})`, shown('pw'))}${MODS[m].rot ? f('p-o', 'po', 'Rotación (s)', p.t[3]) : ''}${f('p-r', 'pr', `Descanso (${us})`, shown('pr'))}${f('p-s', 'ps', 'Series', p.t[2])}</div>${MODS[m].rot ? '<p class="soft" style="margin:10px 0 0">La rotación se usa al cambiar de ejercicio. Entre series del mismo, solo el descanso.</p>' : ''}</div>
    <form class="row" data-form="lib">${name}<button class="btn" style="margin:0;flex:0 0 96px">Sumar</button></form>`}
    ${p.sel.length ? `<div class="box" style="margin-top:12px">${p.sel.map((x, i) => `<div class="ex"><span>${i + 1}. ${esc(x.name)}${x.t ? `<small>${detail(asItem(x), m)}</small>` : ''}</span><button class="ib" data-a="unsel" data-i="${i}" aria-label="Quitar ${esc(x.name)}">${icon('trash')}</button></div>`).join('')}</div>` : ''}</div>
    <div class="two">${used.length ? `<div class="sum" style="margin-top:14px"><b>Los que ya escribiste</b><button class="link" data-a="edlib">${p.edit ? 'Listo' : 'Borrar alguno'}</button></div><div class="box">${used.map(x => `<button class="ex ${p.edit ? 'danger' : ''}" data-a="${p.edit ? 'rmlib' : 'sel'}" data-x="${esc(x)}"><span>${esc(x)}</span>${p.edit ? icon('trash') : `<span class="plus">${icon('plus')}</span>`}</button>`).join('')}</div>` : ''}</div></div>
    <div class="dock low"><button class="btn go" data-a="addsel">${addLabel()}</button></div>`;
  }
};
// Lo elegido: con tiempos propios (own) o con los que figuran arriba para todos
const asItem = x => { const p = ui.pick, v = x.t ? x : p; return cleanItem({ name: x.name, work: v.t[0], rest: v.t[1], sets: v.t[2], rot: MODS[p.m].rot ? v.t[3] : 0, dist: x.dist, unit: v.unit }); };
const pending = () => $('#newex')?.value.trim() || '';
const addLabel = (extra = 0) => { const n = ui.pick.sel.length + extra; return n ? `Agregar ${n} al entrenamiento` : 'Escribí al menos un ejercicio'; };
function render() {
  if (db.live && !find(db.live.id)) db.live = null;
  if (!team()) ui.tab = 'teams';
  if (ui.play) return; // un juego en curso dibuja su propia pantalla
  const app = $('#app');
  if (ui.pick) { app.className = 'pick ' + ui.pick.m; app.innerHTML = screens.pick(); return; }
  if (db.live) return renderLive();
  app.className = ui.tab; app.innerHTML = screens[ui.tab]();
}
const go = (tab, id) => { if (ui.play) stopGame(); ui.tab = tab; ui.id = id; ui.pick = null; tidy(); render(); scrollTo(0, 0); };

/* ---------- Ventanas ---------- */
let sheet = null;
function openSheet(s) { sheet = s; drawSheet(); if (!$('#sheet').open) $('#sheet').showModal(); }
const closeSheet = () => $('#sheet').close();
$('#sheet').addEventListener('close', () => { if ($('#sheet').open) return; sheet = null; $('#sheet').innerHTML = ''; });
const eq = () => { const d = sheet.data, t = sheet.mode === 'log' ? d.real : sum(steps([d], 1)); return `${t} s = ${clock(t)} min`; };
const okRow = '<div class="row" style="margin-top:10px"><button class="btn" data-a="cancel">Cancelar</button><button class="btn go" data-a="ok">Guardar</button></div>';
function drawSheet() {
  const { mode, data: d, title } = sheet;
  const name = `<label for="d-name">Nombre</label><input id="d-name" data-f="name" value="${esc(d?.name)}">`, notes = `<label for="d-notes">Notas</label><textarea id="d-notes" data-f="notes">${esc(d?.notes)}</textarea>`;
  $('#sheet').innerHTML = `<h2>${esc(title)}</h2>` + ({
    item: () => name + (sheet.unit ? '<div style="height:16px"></div>' + seg(sheet.unit) : '') + stepper(`Trabajo (${uname(sheet.unit)})`, 'work', shown('work')) + (sheet.rot ? stepper('Rotación (segundos)', 'rot', d.rot) : '') + stepper(`Descanso (${uname(sheet.unit)})`, 'rest', shown('rest')) + stepper('Series', 'sets', d.sets) + (sheet.own ? stepper('Distancia por serie (metros)', 'dist', d.dist) : '') + `<p class="soft" id="eq" style="margin-top:12px">${eq()}</p>${notes}${okRow}<div class="row"><button class="btn" data-a="mv" data-d="-1" ${sheet.i ? '' : 'disabled'}>Subir</button><button class="btn" data-a="mv" data-d="1" ${sheet.i < sheet.len - 1 ? '' : 'disabled'}>Bajar</button><button class="btn danger" data-a="rm">Quitar</button></div>`,
    log: () => (sheet.add ? `<label for="d-mod">Módulo</label><select id="d-mod" data-f="mod">${MK.map(m => `<option value="${m}" ${m === d.mod ? 'selected' : ''}>${MODS[m].name}</option>`).join('')}</select>` : '') + name + (MODS[d.mod].unit ? '<div style="height:16px"></div>' + seg(sheet.unit) : '') + stepper(`Duración real (${uname(sheet.unit)})`, 'real', shown('real')) + (MODS[d.mod].own ? stepper('Distancia total (metros)', 'dist', d.dist) : '') + `<p class="soft" id="eq" style="margin-top:12px">${eq()}</p>${notes}${okRow}${sheet.add ? '' : '<button class="btn danger" data-a="rm">Quitar ejercicio</button>'}`,
    note: () => notes + okRow,
    player: () => name + okRow,
    team: () => name + `<div class="cr"><span class="tile ${d.img || CRESTS[d.id] ? 'has' : ''}">${crest(d)}</span><button class="btn" data-a="pickcrest">${d.img || CRESTS[d.id] ? 'Cambiar escudo' : 'Elegir escudo'}</button><input type="file" id="crest-file" accept="image/*" hidden></div>` + okRow + (sheet.id ? '<button class="btn danger" data-a="rmteam">Eliminar equipo</button>' : ''),
    link: () => `<h3>Si es el primer aparato</h3><p class="soft">Creá tu código. Después lo escribís una sola vez en los demás.</p><button class="btn go" data-a="newcode">Crear mi código</button><h3>Si ya tenés un código</h3><form data-form="link"><label for="c-code">Código</label><input id="c-code" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" placeholder="XXXX-XXXX-XXXX" value="${showCode(cloud.code)}"><p id="c-msg" role="status" style="min-height:24px;margin:10px 0 0"></p><button class="btn go">Entrar</button></form><button class="btn" data-a="cancel">Cancelar</button>`,
    code: () => `<p class="code">${showCode(cloud.code)}</p><p class="soft">Escribilo una sola vez en cada aparato. Guardalo en un lugar seguro: quien lo tenga puede ver y cambiar tus datos.</p><p data-cloud role="status">${cloudText()}</p><button class="btn go" data-a="sendcode">Enviar o copiar</button><button class="btn" data-a="cancel">Listo</button>`,
    claim: () => `<p style="margin-top:12px">Tenés ${amount(orphans().s.length, orphans().p.length)} sin equipo. ¿Son de ${esc(team().name)}?</p><button class="btn go" data-a="claim">Sí, son de este equipo</button><button class="btn" data-a="cancel">No, son de otro</button>`,
    menu: () => name + stepper('Pausa entre módulos (segundos)', 'trans', d.trans) + notes + okRow + `<button class="btn" data-a="manual" ${count(d) ? '' : 'disabled'}>Registrar sin cronómetro</button><button class="btn" data-a="another">Crear otra sesión este día</button><button class="btn danger" data-a="del">Eliminar sesión</button>`,
    live: () => '<button class="btn" data-a="restart">Reiniciar este ejercicio</button><button class="btn go" data-a="finish">Finalizar sesión</button><button class="btn danger" data-a="discard">Descartar los tiempos</button><button class="btn" data-a="cancel">Volver al cronómetro</button>'
  })[mode]();
}
const inSheet = (f, min, max) => [min, max, () => sheet.data[f], v => sheet.data[f] = v];
const inPick = (i, min, max) => [min, max, () => ui.pick.t[i], v => ui.pick.t[i] = v];
const nums = { work: inSheet('work', 1, 36000), rest: inSheet('rest', 0, 3600), sets: inSheet('sets', 1, 99), real: inSheet('real', 0, 86400), trans: inSheet('trans', 0, 1800), pw: inPick(0, 1, 36000), pr: inPick(1, 0, 3600), ps: inPick(2, 1, 99), po: inPick(3, 0, 3600), pd: [0, 200000, () => ui.pick.dist, v => ui.pick.dist = v], dist: inSheet('dist', 0, 999999), rot: inSheet('rot', 0, 3600),
  pauses: [0, 36000, () => find(ui.id).rec.pauses, v => find(ui.id).rec.pauses = v] };
for (const m of MK) nums['laps.' + m] = [1, 20, () => cur().laps[m], v => cur().laps[m] = v];
// Los tiempos se guardan en segundos; si el campo está en minutos se convierte al mostrar y al leer
const TIMES = ['work', 'rest', 'real', 'pw', 'pr'];
const isMin = k => TIMES.includes(k) && (sheet || ui.pick)?.unit === 'min';
const shown = k => { const v = nums[k][2](); return isMin(k) ? String(+(v / 60).toFixed(2)).replace('.', ',') : v; };
function setSec(k, v) {
  const [min, max, get, set] = nums[k]; set(int(v, min, max, get()));
  if (sheet || ui.pick) { const e = $(`[data-n="${k}"]`); if (e) e.value = shown(k); if ($('#eq')) $('#eq').textContent = eq(); } else { save(); render(); }
}
function setNum(k, raw) {
  raw = String(raw).trim().replace(',', '.'); if (raw === String(shown(k)).replace(',', '.')) return;
  setSec(k, raw === '' ? NaN : raw * (isMin(k) ? 60 : 1));
}
// Los botones + y − avanzan de a 1 min, o de a 5 s (30 s cuando el tiempo es largo)
function inc(k, v, d) {
  if (/sets|laps/.test(k)) return v + d;
  if (k === 'dist') return v + d * ((d > 0 ? v >= 1000 : v > 1000) ? 500 : 50);
  if (isMin(k)) return v + d * 60 < nums[k][0] ? v : v + d * 60;
  return v + d * ((d > 0 ? v >= 120 : v > 120) ? 30 : 5);
}

/* ---------- Cronómetro ----------
   Usa la hora real, así sigue bien aunque se bloquee la pantalla o se cierre la app.
   live.segs es una copia de los módulos con ejercicios; seg y step dicen por dónde va. */
const segSteps = g => steps(g.items, g.laps);
const elapsed = (l, now) => ((l.pausedAt || now) - l.t0 - l.paused) / 1000;
const reset = (l, at) => Object.assign(l, { t0: at, paused: 0, pausedAt: null, skip: 0 });
function startLive(s) {
  $('#toast').classList.remove('on');
  const now = Date.now(); s.date = ymd(); ui.day = s.date;
  db.live = { id: s.id, start: now, lastEnd: now, seg: 0, step: 0, mode: 'step', real: {}, last: null, segs: JSON.parse(JSON.stringify(MK.filter(m => s.mods[m].length).map(m => ({ mod: m, laps: s.laps[m], items: s.mods[m] })))) };
  reset(db.live, now); save(); lastBeep = ''; sound('start'); wake(); render(); scrollTo(0, 0);
}
// Cierra el paso actual en el momento "at" y pasa al que sigue
function advance(l, at) {
  const g = l.segs[l.seg], st = segSteps(g), x = st[l.step];
  l.real[x.it.id] = (l.real[x.it.id] || 0) + Math.max(0, (at - l.t0 - l.paused) / 1000); l.last = x.it.id; l.lastEnd = at;
  if (x.kind === 'work') { l.reps ||= {}; l.reps[x.it.id] = (l.reps[x.it.id] || 0) + 1; }
  if (++l.step >= st.length) { l.seg++; l.step = 0; l.mode = l.seg < l.segs.length ? 'pause' : 'end'; }
  reset(l, at);
}
let lastBeep = '', lastTick = 0;
function tick() {
  const l = db.live; if (!l || !find(l.id)) return;
  const now = Date.now(), fresh = now - lastTick < 1500; lastTick = now;
  let moved = false;
  while (l.mode === 'step' && !l.pausedAt) {
    const g = l.segs[l.seg], x = segSteps(g)[l.step], left = x.dur - elapsed(l, now) - l.skip;
    if (left > 0) { const c = Math.ceil(left), k = `${l.seg}/${l.step}/${c}`; if (c <= 3 && lastBeep !== k) { lastBeep = k; if (fresh) sound('tick'); } break; }
    if (x.kind === 'work' && waits(g, x)) { const k = `${l.seg}/${l.step}/over`; if (lastBeep !== k) { lastBeep = k; moved = true; if (fresh) sound('end'); } break; }
    advance(l, Math.round(now + left * 1000)); moved = true;
    if (fresh) sound(l.mode !== 'step' ? 'end' : { work: 'start', rot: 'rot', rest: 'rest' }[segSteps(l.segs[l.seg])[l.step].kind]);
  }
  if (moved) { save(); if (!ui.pick) return render(); }
  updateLive();
}
function finish() {
  const l = db.live, s = find(l.id);
  if (l.mode === 'step') advance(l, l.pausedAt || Date.now());
  const log = l.segs.flatMap(g => g.items.filter(x => x.id in l.real).map(x => cleanLog({ id: x.id, mod: g.mod, name: x.name, plan: segSteps(g).filter(y => y.it === x).reduce((a, y) => a + y.dur, 0), real: l.real[x.id], dist: x.dist * (l.reps?.[x.id] || 0), detail: detail(x, g.mod), notes: x.notes })));
  // El total corta al terminar el último ejercicio, aunque se toque "Finalizar" más tarde
  const total = Math.round((l.lastEnd - l.start) / 1000);
  s.rec = { start: l.start, pauses: Math.max(0, total - log.reduce((a, x) => a + x.real, 0)), log };
  db.live = null; save(); unwake(); go('done', s.id); toast('Sesión guardada');
}
// Suma ejercicios durante la sesión: al módulo si todavía no terminó, o como módulo nuevo al final
function addLive(m, items) {
  const l = db.live, was = l.mode === 'step' ? segSteps(l.segs[l.seg])[l.step] : null, g = l.segs.slice(l.seg).find(x => x.mod === m);
  if (g) g.items.push(...items); else l.segs.push({ mod: m, laps: 1, items });
  if (l.mode === 'end') l.mode = 'pause';
  if (was) l.step = segSteps(l.segs[l.seg]).findIndex(x => x.it.id === was.it.id && x.kind === was.kind && x.set === was.set && x.lap === was.lap);
}
function info() {
  const l = db.live, s = find(l.id), now = Date.now(), g = l.segs[l.seg], st = g ? segSteps(g) : [], x = l.mode === 'step' ? st[l.step] : null, el = elapsed(l, now);
  const rest = x ? x.dur - el - l.skip : 0, later = l.segs.slice(l.mode === 'step' ? l.seg + 1 : l.seg);
  const left = (x ? Math.max(0, rest) + sum(st.slice(l.step + 1)) : 0) + later.reduce((a, y) => a + sum(segSteps(y)), 0) + (x ? later.length : Math.max(0, later.length - 1)) * s.trans;
  return { l, s, g, st, x, now, el, rest, left, over: x && rest <= 0, next: x ? st.slice(l.step + 1).find(y => y.kind === 'work') : st[0] };
}
const CIRC = 2 * Math.PI * 148;
function renderLive() {
  const { l, g, st, x, over, next } = info(), nextSeg = l.segs[l.seg + 1];
  const cls = l.pausedAt || !x ? 'pause' : over ? 'over' : x.kind;
  let head, label, name, pill = '', sub = '';
  if (x) {
    const works = st.filter(y => y.kind === 'work'), k = st.slice(0, l.step + 1).filter(y => y.kind === 'work').length;
    head = MODS[g.mod].name; label = l.pausedAt ? 'En pausa' : over ? 'Tiempo cumplido' : { work: 'Trabajo', rot: 'Rotación', rest: 'Descanso' }[x.kind];
    name = x.kind !== 'work' && next ? (x.kind === 'rot' ? 'Rotan a: ' : 'Sigue: ') + next.it.name : withDist(x.it.name, x.it.dist); pill = `${k} / ${works.length}`;
    sub = x.kind !== 'work' ? '' : next ? 'Después: ' + next.it.name : nextSeg ? 'Después: ' + MODS[nextSeg.mod].name : 'Último ejercicio';
  } else if (g) { head = 'Pausa entre módulos'; label = 'Pausa'; name = 'Sigue: ' + MODS[g.mod].name; sub = exs(g.items.length) + ', ' + mins(sum(st)); }
  else { head = 'Sesión completa'; label = 'Terminaron'; name = 'Tocá Finalizar para guardar'; }
  const app = $('#app'); app.className = 'live p-' + cls;
  app.innerHTML = `<div class="bar" style="margin-top:0"><button class="ib" data-a="livemenu" aria-label="Opciones">${icon('menu')}</button><b>${head}</b>${x ? `<button class="ib" data-a="pause" aria-label="${l.pausedAt ? 'Seguir' : 'Pausar'}">${icon(l.pausedAt ? 'play' : 'pause')}</button>` : '<span style="width:48px"></span>'}</div>
    <div class="st"><div><span>Tiempo de sesión</span><div class="num" id="l-total"></div></div><div><span>Termina aprox.</span><div class="num" id="l-end"></div></div></div>
    <div class="mid"><div class="ring"><svg viewBox="0 0 320 320" aria-hidden="true"><circle cx="160" cy="160" r="148"/><circle id="arc" cx="160" cy="160" r="148" stroke-dasharray="${CIRC}"/></svg><div class="num" id="l-big"></div><div class="lb">${label}</div></div>
      <div class="inf"><div class="nm">${esc(name)}</div>${pill ? `<div class="pill num">${pill}</div>` : ''}<div class="soft">${esc(sub)}</div></div></div>
    <div class="ctl">${l.pausedAt ? `<button class="btn nx" data-a="pause">${icon('play')}Seguir</button>` : x ? `<button class="btn nx" data-a="next">Siguiente${icon('right')}</button>` : g ? `<button class="btn nx" data-a="nextmod">${icon('play')}Empezar ${MODS[g.mod].name}</button>` : '<button class="btn nx" data-a="finish">Finalizar sesión</button>'}
    <div class="row"><button class="btn" data-a="note">Anotar</button><button class="btn" data-a="picklive">Agregar ejercicio</button></div></div>
    ${wakeFail ? '<p class="warn">La pantalla puede apagarse y ahí no suena. Poné Bloqueo automático en “Nunca” mientras entrenás.</p>' : ''}`;
  updateLive();
}
function updateLive() {
  const e = $('#l-big'); if (!e || !db.live) return;
  const i = info(), end = i.l.mode === 'end', t = i.x ? (i.over ? '+' + clock(-i.rest) : clock(Math.ceil(i.rest))) : end ? clock((i.l.lastEnd - i.l.start) / 1000) : clock(i.el);
  e.textContent = t; e.classList.toggle('long', t.length > 5);
  $('#arc').style.strokeDashoffset = CIRC * (1 - (i.x && !i.over ? Math.min(1, i.rest / i.x.dur) : 1));
  $('#l-total').textContent = clock(((end ? i.l.lastEnd : i.now) - i.l.start) / 1000);
  $('#l-end').textContent = hour(end ? i.l.lastEnd : i.now + i.left * 1000);
}
setInterval(tick, 200);

/* ---------- Sonido y pantalla encendida ---------- */
let ac;
function audio() {
  try { if (navigator.audioSession) navigator.audioSession.type = db.loud ? 'playback' : 'ambient'; } catch {}
  try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume().catch(() => {}); } catch {}
}
function sound(kind) {
  audio(); if (!ac) return;
  const notes = { tick: [[700, 0, .1]], start: [[1200, 0, .5]], rest: [[480, 0, .5]], rot: [[820, 0, .15], [820, .22, .15]], end: [[1000, 0, .22], [1000, .32, .22], [1000, .64, .6]] }[kind];
  for (const [f, at, len] of notes) {
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at + .02;
    o.type = 'square'; o.frequency.value = f; g.gain.setValueAtTime(.6, t); g.gain.setValueAtTime(.6, t + len - .03); g.gain.linearRampToValueAtTime(0, t + len);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len);
  }
}
let lock = null, wakeFail = false;
async function wake() {
  if (!(db.live || ui.play) || document.visibilityState !== 'visible' || (lock && !lock.released)) return;
  const was = wakeFail;
  try { lock = await navigator.wakeLock.request('screen'); wakeFail = false; if (!(db.live || ui.play)) unwake(); } catch { wakeFail = true; }
  if (was !== wakeFail && db.live && !ui.pick) render();
}
function unwake() { lock?.release().catch(() => {}); lock = null; }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { tick(); wake(); } });

/* ---------- Copias y compartir ---------- */
async function exportData() {
  const f = new File([JSON.stringify({ app: 'sesiones', v: 2, own: true, sessions: db.sessions, lib: db.lib, teams: db.teams, games: db.games }, null, 1)], `sde-${ymd()}.json`, { type: 'application/json' });
  if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9999);
}
async function importData(file) {
  try {
    const d = JSON.parse(await file.text()); if (d.app !== 'sesiones' || !Array.isArray(d.sessions)) throw 0;
    const list = d.sessions.map(cleanSession), ids = new Set(list.map(s => s.id));
    if (!confirm(`La copia tiene ${list.length} sesiones y ${d.games?.players?.length || 0} jugadores. Se suman a lo tuyo; las sesiones que ya existan se reemplazan por las de la copia. ¿Continuar?`)) return;
    const to = {}; // equipos de la copia -> equipos de acá (por identificador o por nombre)
    for (const t of Array.isArray(d.teams) ? cleanTeams(d.teams) : []) { let y = db.teams.find(z => z.id === t.id) || db.teams.find(z => sameName(z.name, t.name)); if (!y) db.teams.push(y = t); else y.img ||= t.img; to[t.id] = y.id; }
    list.forEach(s => s.team = to[s.team] || '');
    db.sessions = db.sessions.filter(s => !ids.has(s.id)).concat(list);
    if (d.lib) { const l = cleanLib(d.lib, d.own); for (const m of MK) db.lib[m] = [...new Set([...db.lib[m], ...l[m]])]; }
    if (d.games) { const c = cleanGames(d.games); addPlayers(c.players.map(p => ({ ...p, team: to[p.team] || '' })), c.scores); }
    const o = orphans(); save(); go(o.s.length || o.p.length ? 'teams' : 'hist'); toast('Copia recuperada');
  } catch { toast('Ese archivo no es una copia de esta app.'); }
}
async function shareSummary(s) {
  const out = [...(team() ? [team().name] : []), `${sname(s)} (${day(s.date).replace('Hoy, ', '')})`, `Tiempo total: ${clock(realSec(s))}`];
  for (const m of MK) { const l = s.rec.log.filter(x => x.mod === m); if (l.length) out.push('', `${MODS[m].name}: ${mins(l.reduce((a, x) => a + x.real, 0))}`, ...l.map(x => `- ${x.name}: ${withDist(logTime(x.real, m), x.dist)}${x.notes ? ' (' + x.notes.replace(/\n/g, ', ') + ')' : ''}`)); }
  if (s.notes) out.push('', s.notes);
  const text = out.join('\n');
  try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); toast('Resumen copiado'); } } catch (e) { if (e.name !== 'AbortError') toast('No se pudo compartir.'); }
}
function repeat(o, date) {
  const mods = Object.fromEntries(MK.map(m => [m, o.mods[m].map(x => ({ ...x, id: '' }))]));
  const s = cleanSession({ ...o, id: '', team: db.team, date, rec: null, notes: '', mods }); db.sessions.push(s);
  ui.day = date; ui.sid = s.id; go('home'); save(); toast('Sesión copiada, lista para editar');
}

/* ---------- Acciones ---------- */
const openPick = m => { ui.pick = { m, sel: [], edit: false, dist: 0, unit: MODS[m].unit ? db.units[m] || (MODS[m].short ? 's' : 'min') : '', t: [0, 1, 2, 3].map(i => int(db.defs[m]?.[i], i % 2 ? 0 : 1, 36000, MODS[m].def[i])) }; render(); scrollTo(0, 0); };
// Guarda lo escrito a mano para no tener que volver a tipearlo otro día
function addTyped(v) {
  document.querySelectorAll('#app [data-n]').forEach(e => setNum(e.dataset.n, e.value));
  if (!v) return; const p = ui.pick, l = db.lib[p.m], x = l.find(y => y.toLowerCase() === v.toLowerCase()) || v;
  if (!l.includes(x)) l.push(x); p.edit = false;
  if (!MODS[p.m].own) return p.sel.push({ name: x });
  const vals = { t: [...p.t], unit: p.unit, dist: p.dist }; p.sel.push({ name: x, ...vals });
  (db.last[p.m] ||= {})[x] = vals; // la próxima vez aparece con el mismo tiempo y distancia
}
function keepText(fn) { const t = $('#newex').value; fn(); render(); $('#newex').value = t; typed(); }
const typed = () => { $('[data-a=addsel]').textContent = addLabel(pending() ? 1 : 0); };
// Achica la imagen elegida para que ocupe poco y la deja en la ventana del equipo
async function loadCrest(file) {
  const url = URL.createObjectURL(file), im = new Image();
  try {
    im.src = url; await im.decode(); const k = Math.min(1, 256 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k)); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    if (sheet?.mode === 'team') { sheet.data.img = okImg(c.toDataURL('image/png')); drawSheet(); }
  } catch { toast('No se pudo abrir esa imagen.'); } finally { URL.revokeObjectURL(url); }
}
// Guarda el nombre y el escudo de un equipo nuevo o existente
function saveTeam(t, d) {
  const name = d.name.trim().slice(0, 40);
  if (!name || db.teams.some(x => x !== t && sameName(x.name, name))) return toast(name ? 'Ya hay un equipo con ese nombre.' : 'Escribí un nombre.');
  if (t) Object.assign(t, { name, img: d.img }); else db.teams.push({ id: uid(), name, img: d.img });
}
const actions = {
  tab: e => { if (e.v === 'home') ui.day = ui.tab === 'home' ? ymd() : ui.day; go(e.v); },
  team(e) {
    if (db.team !== e.id) db.games.player = ''; db.team = e.id; ui.day = ymd(); ui.sid = null; go('home'); save();
    const o = orphans(); if (o.s.length || o.p.length) openSheet({ mode: 'claim', title: 'Lo que ya tenías cargado' });
  },
  claim() { claim(); save(); closeSheet(); render(); toast('Listo, ya están en ' + team().name); },
  newteam() { openSheet({ mode: 'team', title: 'Nuevo equipo', data: { name: '', img: '' }, save: d => saveTeam(null, d) }); $('#d-name').focus(); },
  editteam(e) { const t = db.teams.find(x => x.id === e.id); openSheet({ mode: 'team', id: t.id, title: 'Editar equipo', data: { ...t }, save: d => saveTeam(t, d) }); },
  pickcrest: () => $('#crest-file').click(),
  rmteam() {
    const t = db.teams.find(x => x.id === sheet.id), s = db.sessions.filter(x => x.team === t.id), p = new Set(db.games.players.filter(x => x.team === t.id).map(x => x.id)), n = amount(s.length, p.size);
    if (!confirm(`¿Eliminar ${t.name}?${n ? ` También se borran ${n} con todos sus registros.` : ''} No se puede deshacer.`)) return;
    db.teams = db.teams.filter(x => x !== t); db.sessions = db.sessions.filter(x => x.team !== t.id); db.games.players = db.games.players.filter(x => !p.has(x.id)); db.games.scores = db.games.scores.filter(x => !p.has(x.pid));
    if (db.team === t.id) db.team = ''; save(); closeSheet(); render();
  },
  day(e) { ui.day = e.v; ui.sid = null; tidy(); render(); },
  sid(e) { ui.sid = e.id; render(); },
  toggle(e) { db.open[e.m] = !db.open[e.m]; save(); render(); },
  shut(e) { ui['shut' + e.m] = !ui['shut' + e.m]; render(); },
  done: e => go('done', e.id),
  menu() { const s = ensure(); openSheet({ mode: 'menu', title: 'Opciones de la sesión', data: { ...s }, save: d => Object.assign(s, { name: d.name, notes: d.notes, trans: d.trans }) }); },
  another() { closeSheet(); const s = cleanSession({ team: db.team, date: ui.day, name: 'Sesión ' + (planned(ui.day).length + 1) }); db.sessions.push(s); ui.sid = s.id; save(); render(); },
  manual() {
    const s = cur(); closeSheet(); const on = MK.filter(m => s.mods[m].length);
    s.rec = { start: null, pauses: Math.max(0, on.length - 1) * s.trans, log: on.flatMap(m => { const st = steps(s.mods[m], s.laps[m]); return s.mods[m].map(x => { const t = sum(st.filter(y => y.it === x)); return cleanLog({ id: x.id, mod: m, name: x.name, plan: t, real: t, dist: x.dist * x.sets * s.laps[m], detail: detail(x, m), notes: x.notes }); }); }) };
    save(); go('done', s.id); toast('Registrada. Corregí los tiempos que cambiaron.');
  },
  del() { const s = ui.tab === 'done' ? find(ui.id) : cur(); if (!confirm(`¿Eliminar “${sname(s)}”? No se puede deshacer.`)) return; if (sheet) closeSheet(); db.sessions = db.sessions.filter(x => x !== s); go(s.rec ? 'hist' : 'home'); save(); },
  repeat() { repeat(find(ui.id), ymd()); },
  repeatlast() { const c = cur(), o = mine().filter(x => count(x) && x !== c).sort((a, b) => a.date < b.date ? 1 : -1)[0]; repeat(o, ui.day); },
  item(e) {
    const s = cur(), l = s.mods[e.m], i = +e.i;
    openSheet({ mode: 'item', title: 'Editar ejercicio', rot: MODS[e.m].rot, own: MODS[e.m].own, unit: MODS[e.m].unit ? unitOf(l[i], e.m) : '', i, len: l.length, data: { ...l[i] }, save: d => l[i] = cleanItem(d), remove: () => l.splice(i, 1), move: d => { l[i] = cleanItem(sheet.data); [l[i], l[i + d]] = [l[i + d], l[i]]; } });
  },
  mv(e) { sheet.move(+e.d); save(); closeSheet(); render(); },
  log(e) {
    const l = find(ui.id).rec.log, i = l.findIndex(x => x.id === e.id), add = i < 0;
    openSheet({ mode: 'log', add, unit: MODS[add ? 'pelota' : l[i].mod].unit ? (add || l[i].real % 60 === 0 ? 'min' : 's') : '', title: add ? 'Ejercicio que faltó' : 'Editar lo realizado', data: add ? { ...cleanLog({ real: 300 }), name: '' } : { ...l[i] },
      save: d => { d = cleanLog(d); if (add) { l.push(d); find(ui.id).mods[d.mod].push(cleanItem({ name: d.name, work: d.real, dist: d.dist })); } else l[i] = d; }, remove: () => l.splice(i, 1) });
  },
  step: e => setSec(e.k, inc(e.k, nums[e.k][2](), +e.d)),
  unit(e) {
    if (!sheet) return keepText(() => { ui.pick.unit = e.v; });
    sheet.unit = e.v; if (sheet.mode === 'item') sheet.data.unit = e.v; drawSheet();
  },
  cancel: closeSheet,
  ok() { sheet.save(sheet.data); save(); closeSheet(); render(); },
  rm() { if (!confirm('¿Quitar este ejercicio?')) return; sheet.remove(); save(); closeSheet(); render(); },
  pick: e => openPick(e.m), picklive() { const l = db.live; openPick((l.segs[l.seg] || l.segs.at(-1)).mod); }, pickmod: e => openPick(e.m),
  back() { ui.pick = null; render(); scrollTo(0, 0); },
  edlib() { keepText(() => ui.pick.edit = !ui.pick.edit); },
  rmlib(e) { const l = db.lib[ui.pick.m]; l.splice(l.indexOf(e.x), 1); save(); render(); },
  sel(e) {
    const p = ui.pick, v = db.last[p.m]?.[e.x];
    if (!MODS[p.m].own) return keepText(() => p.sel.push({ name: e.x }));
    if (v) Object.assign(p, { t: [...v.t], unit: v.unit, dist: v.dist }); // se carga arriba para ajustar el tiempo antes de sumarlo
    render(); $('#newex').value = e.x; typed(); scrollTo(0, 0);
  },
  unsel(e) { keepText(() => ui.pick.sel.splice(+e.i, 1)); },
  addsel() {
    addTyped(pending()); const { m, sel, t } = ui.pick; if (!sel.length) return $('#newex').focus();
    const items = sel.map(asItem);
    db.defs[m] = t; db.units[m] = ui.pick.unit; ui.pick = null;
    if (db.live) { find(db.live.id).mods[m].push(...items.map(x => ({ ...x }))); addLive(m, items); } else { ensure().mods[m].push(...items); db.open[m] = true; }
    save(); render(); toast(`${exs(items.length)} en ${MODS[m].name}`); if (!db.live) $(`.mod.${m}`)?.scrollIntoView({ block: 'center' });
  },
  start() { startLive(cur()); },
  pause() { const l = db.live; if (l.pausedAt) { l.paused += Date.now() - l.pausedAt; l.pausedAt = null; wake(); } else l.pausedAt = Date.now(); save(); render(); },
  next() { const l = db.live; advance(l, Date.now()); sound(l.mode !== 'step' ? 'end' : { work: 'start', rot: 'rot', rest: 'rest' }[segSteps(l.segs[l.seg])[l.step].kind]); save(); render(); },
  nextmod() { const l = db.live; l.mode = 'step'; reset(l, Date.now()); save(); sound('start'); wake(); render(); },
  livemenu() { openSheet({ mode: 'live', title: 'Sesión en curso' }); if (db.live.mode !== 'step') $('[data-a=restart]').remove(); },
  restart() { const l = db.live; closeSheet(); if (l.mode === 'step') { l.skip = -elapsed(l, Date.now()); lastBeep = ''; save(); } render(); },
  finish() {
    const l = db.live; if (l.mode !== 'end' && !confirm('Todavía quedan ejercicios. ¿Finalizar igual?')) return;
    if (sheet) closeSheet(); finish();
  },
  discard() { if (!confirm('¿Descartar los tiempos de esta sesión? El plan se conserva.')) return; closeSheet(); db.live = null; save(); unwake(); go('home'); },
  note() {
    const l = db.live, id = l.mode === 'step' ? segSteps(l.segs[l.seg])[l.step].it.id : l.last, it = l.segs.flatMap(g => g.items).find(x => x.id === id);
    openSheet({ mode: 'note', title: it.name, data: { ...it }, save: d => it.notes = d.notes });
  },
  share: () => shareSummary(find(ui.id)), test: () => sound('end'), export: exportData, import: () => $('#file').click()
};
document.addEventListener('click', e => { audio(); const b = e.target.closest('[data-a]'); if (b && !b.disabled) actions[b.dataset.a](b.dataset); });
document.addEventListener('submit', e => { e.preventDefault(); if (e.target.dataset.form !== 'lib' || !pending()) return; addTyped(pending()); save(); render(); $('#newex').focus({ preventScroll: true }); });
document.addEventListener('input', e => {
  const d = e.target.dataset;
  if (e.target.id === 'newex') typed();
  else if (d.f) sheet.data[d.f] = e.target.value;
  else if (d.s && (d.s !== 'date' || e.target.value)) { find(ui.id)[d.s] = e.target.value; save(); }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'd-mod') { sheet.unit = MODS[t.value].unit ? 'min' : ''; drawSheet(); }
  else if (t.dataset.n) setNum(t.dataset.n, t.value);
  else if ('loud' in t.dataset) { db.loud = t.checked; save(); audio(); }
  else if (t.id === 'crest-file' && t.files[0]) loadCrest(t.files[0]);
  else if (t.id === 'file' && t.files[0]) { importData(t.files[0]); t.value = ''; }
});

if (db.live) { ui.tab = 'home'; db.team = find(db.live.id)?.team || db.team; }
window.addEventListener('DOMContentLoaded', () => { save(); render(); tick(); wake(); });
navigator.storage?.persist?.().catch(() => {});
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  const had = navigator.serviceWorker.controller;
  // Versión nueva: recarga una vez, salvo que haya algo a medio hacer
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !db.live && !ui.pick && !ui.play && !sheet) location.reload(); });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
}
