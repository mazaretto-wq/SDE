'use strict';
const KEY = 'sesiones-datos';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const int = (v, min, max, def) => { v = Math.round(Number(v)); return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : def; };
const ymd = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const day = s => { const t = new Date(s + 'T12:00').toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' }); return s === ymd() ? 'Hoy, ' + t : t[0].toUpperCase() + t.slice(1); };
const hour = t => new Date(t).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false });
// Segundos -> 1:05:09 / 9:30
const clock = s => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };

/* ---------- Datos ---------- */
const newBlock = (type = 'cont') => ({ id: uid(), type, name: '', dur: 600, n: 10, work: 30, rest: 30, ex: '', notes: '' });
const cleanBlock = b => ({ id: String(b.id || uid()), type: b.type === 'int' ? 'int' : 'cont', name: String(b.name || ''), dur: int(b.dur, 60, 36000, 600), n: int(b.n, 1, 99, 10), work: int(b.work, 5, 3600, 30), rest: int(b.rest, 0, 3600, 30), ex: String(b.ex || ''), notes: String(b.notes || '') });
const cleanLog = l => ({ id: String(l.id || uid()), type: l.type === 'int' ? 'int' : 'cont', name: String(l.name || ''), plan: int(l.plan, 0, 86400, 0), real: int(l.real, 0, 86400, 0), detail: String(l.detail || ''), ex: String(l.ex || ''), notes: String(l.notes || '') });
const cleanSession = s => ({
  id: String(s.id || uid()), date: /^\d{4}-\d\d-\d\d$/.test(s.date) ? s.date : ymd(), name: String(s.name || ''), trans: int(s.trans, 0, 30, 1), notes: String(s.notes || ''),
  blocks: (Array.isArray(s.blocks) ? s.blocks : []).map(cleanBlock),
  rec: s.rec ? { start: Number(s.rec.start) || null, pauses: int(s.rec.pauses, 0, 86400, 0), log: (Array.isArray(s.rec.log) ? s.rec.log : []).map(cleanLog) } : null
});
const seed = () => ({ sessions: [cleanSession({ name: 'Sesión de ejemplo', blocks: [
  { type: 'cont', name: 'Entrada en calor', dur: 300 },
  { type: 'int', name: 'Estaciones de fuerza', n: 10, work: 30, rest: 30 },
  { type: 'cont', name: 'Trabajo con pelota', dur: 1200 }] })], live: null, loud: true });
let db;
try { const raw = localStorage.getItem(KEY); db = raw ? JSON.parse(raw) : seed(); db.sessions = db.sessions.map(cleanSession); } catch { db = seed(); }
function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { toast('No se pudo guardar. Descargá una copia desde Ajustes.'); } }

const blockSec = b => b.type === 'int' ? b.n * b.work + (b.n - 1) * b.rest : b.dur;
const planSec = s => s.blocks.reduce((a, b) => a + blockSec(b), 0) + Math.max(0, s.blocks.length - 1) * s.trans * 60;
const realSec = s => s.rec.log.reduce((a, l) => a + l.real, 0) + s.rec.pauses;
const detail = b => b.type === 'int' ? `${b.n} × ${b.work} s trabajo / ${b.rest} s descanso` : 'Tiempo continuo';
const bname = b => b.name || (b.type === 'int' ? 'Estaciones' : 'Trabajo');
const sname = s => s.name || 'Sesión sin nombre';
const find = id => db.sessions.find(s => s.id === id);
const strip = (items, sec, cls = () => '') => `<div class="strip" aria-hidden="true">${items.map((b, i) => `<i class="${b.type} ${cls(i)}" style="flex:${Math.max(1, sec(b))}"></i>`).join('')}</div>`;

/* ---------- Pantallas ---------- */
let view = { name: 'plan' };
const go = (name, id) => { view = { name, id }; render(); scrollTo(0, 0); };
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 3500); }
const tabs = () => `<nav>${[['plan', 'Sesiones'], ['hist', 'Historial'], ['conf', 'Ajustes']].map(([k, t]) => `<button data-a="tab" data-v="${k}" ${view.name === k ? 'aria-current="page"' : ''}>${t}</button>`).join('')}</nav>`;

const screens = {
  plan() {
    const list = db.sessions.filter(s => !s.rec).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
    return `<h1>Sesiones</h1><button class="btn go" data-a="new">Nueva sesión</button><h2>Planificadas</h2>
    ${list.map(s => `<button class="card" data-a="open" data-id="${esc(s.id)}"><div class="hd"><b>${esc(sname(s))}</b><span class="num">${clock(planSec(s))}</span></div><div class="soft">${esc(day(s.date))}</div>${strip(s.blocks, blockSec)}</button>`).join('') || '<p class="soft">No hay sesiones planificadas. Creá una nueva o repetí una del historial.</p>'}${tabs()}`;
  },
  hist() {
    const list = db.sessions.filter(s => s.rec).sort((a, b) => a.date !== b.date ? (a.date < b.date ? 1 : -1) : (b.rec.start || 0) - (a.rec.start || 0));
    const from = new Date(); from.setDate(from.getDate() - 6);
    const wk = list.filter(s => s.date >= ymd(from) && s.date <= ymd());
    return `<h1>Historial</h1>${list.length ? `<p class="soft">Últimos 7 días: ${wk.length} ${wk.length === 1 ? 'sesión' : 'sesiones'}, ${clock(wk.reduce((a, s) => a + realSec(s), 0))} en total</p>` : '<p class="soft">Acá van a aparecer las sesiones que termines, con sus tiempos reales.</p>'}
    ${list.map(s => `<button class="card" data-a="open" data-id="${esc(s.id)}"><div class="hd"><b>${esc(sname(s))}</b><span class="num">${clock(realSec(s))}</span></div><div class="soft">${esc(day(s.date))}</div>${strip(s.rec.log, l => l.real)}</button>`).join('')}${tabs()}`;
  },
  conf() {
    return `<h1>Ajustes</h1><h2>Sonido</h2><label class="check"><input type="checkbox" data-loud ${db.loud ? 'checked' : ''}>Sonar aunque el iPhone esté en silencio</label><p class="soft">Puede cortar la música que suene en el mismo celular. Si te pasa, desactivalo.</p><button class="btn" data-a="test">Probar sonido</button>
    <h2>Copia de seguridad</h2><p class="soft">Las sesiones están solo en este celular. Guardá una copia cada tanto, por ejemplo en Archivos o en tu mail.</p><button class="btn" data-a="export">Guardar una copia</button><button class="btn" data-a="import">Recuperar una copia</button><input type="file" id="file" accept=".json,application/json" hidden>
    <h2>Agregar al inicio</h2><p>En Safari tocá Compartir y después “Agregar a inicio”. Hacelo antes de cargar tus sesiones: la app instalada guarda los datos aparte de Safari.</p>${tabs()}`;
  },
  edit() {
    const s = find(view.id);
    return `<div class="top"><button class="link" data-a="tab" data-v="plan">‹ Sesiones</button><button class="link danger" data-a="del">Eliminar</button></div>
    <label for="f-name">Nombre</label><input id="f-name" data-s="name" value="${esc(s.name)}" placeholder="Ej.: Fuerza y pelota">
    <label for="f-date">Día</label><input id="f-date" type="date" data-s="date" value="${s.date}">
    <div class="total"><span>Tiempo total<br><span class="soft">con pausas entre trabajos</span></span><span class="num">${clock(planSec(s))}</span></div>${strip(s.blocks, blockSec)}
    <h2>Trabajos</h2>${s.blocks.map((b, i) => `<div class="block ${b.type}"><button data-a="block" data-i="${i}"><div class="hd"><b>${esc(bname(b))}</b> <span class="num">${clock(blockSec(b))}</span></div><div class="soft">${detail(b)}</div>${b.ex ? `<div class="soft ex">${esc(b.ex)}</div>` : ''}</button>
      <div class="mv"><button data-a="mv" data-i="${i}" data-d="-1" aria-label="Subir ${esc(bname(b))}" ${i ? '' : 'disabled'}>↑</button><button data-a="mv" data-i="${i}" data-d="1" aria-label="Bajar ${esc(bname(b))}" ${i < s.blocks.length - 1 ? '' : 'disabled'}>↓</button></div></div>`).join('')}
    <button class="btn" data-a="block" data-i="-1">Agregar trabajo</button>
    ${stepper('Pausa entre trabajos (minutos)', 'trans', s.trans, 1)}
    <label for="f-notes">Notas de la sesión</label><textarea id="f-notes" data-s="notes">${esc(s.notes)}</textarea>
    <div class="acts"><button class="btn go" data-a="start" ${s.blocks.length ? '' : 'disabled'}>Empezar sesión</button><button class="btn" data-a="manual">Registrar sin cronómetro</button><button class="btn" data-a="dup">Duplicar</button></div>`;
  },
  done() {
    const s = find(view.id), r = s.rec;
    return `<div class="top"><button class="link" data-a="tab" data-v="hist">‹ Historial</button><button class="link danger" data-a="del">Eliminar</button></div>
    <label for="f-name">Nombre</label><input id="f-name" data-s="name" value="${esc(s.name)}"><label for="f-date">Día</label><input id="f-date" type="date" data-s="date" value="${s.date}">
    <div class="total"><span>Tiempo total<br><span class="soft">${r.start ? 'Empezó a las ' + hour(r.start) : 'Registrada a mano'}</span></span><span class="num">${clock(realSec(s))}</span></div>${strip(r.log, l => l.real)}
    <p class="soft" style="margin-top:10px">Trabajo ${clock(realSec(s) - r.pauses)} + pausas ${clock(r.pauses)}</p>
    <h2>Lo que hicieron</h2>${r.log.map((l, i) => `<div class="block ${l.type}"><button data-a="log" data-i="${i}"><div><b>${esc(bname(l))}</b> <span class="num">${clock(l.real)}</span></div><div class="soft">${l.plan ? 'Planificado: ' + clock(l.plan) : 'Agregado después'}${l.detail ? ', ' + esc(l.detail) : ''}</div>${l.ex ? `<div class="soft ex">${esc(l.ex)}</div>` : ''}${l.notes ? `<div class="ex">${esc(l.notes)}</div>` : ''}</button></div>`).join('')}
    <button class="btn" data-a="log" data-i="-1">Agregar trabajo que faltó</button>
    ${stepper('Pausas en total (minutos)', 'pauses', Math.round(r.pauses / 60), 1)}
    <label for="f-notes">Notas de la sesión</label><textarea id="f-notes" data-s="notes">${esc(s.notes)}</textarea>
    <div class="acts"><button class="btn go" data-a="share">Compartir resumen</button><button class="btn" data-a="dup">Repetir esta sesión</button></div>`;
  }
};
const stepper = (label, key, val, by) => `<label for="n-${key}">${label}</label><div class="step"><button type="button" data-a="step" data-k="${key}" data-d="${-by}" aria-label="Restar">−</button><input id="n-${key}" data-n="${key}" inputmode="numeric" value="${val}"><button type="button" data-a="step" data-k="${key}" data-d="${by}" aria-label="Sumar">+</button></div>`;

function render() {
  if (db.live && !find(db.live.id)) db.live = null;
  const live = !!db.live;
  document.body.className = live ? 'live' : '';
  if (live) return renderLive();
  $('meta[name=theme-color]').content = getComputedStyle(document.body).getPropertyValue('--bg').trim();
  $('#app').innerHTML = screens[view.name]();
}

/* ---------- Ventana para cargar un trabajo ---------- */
let sheet = null; // {mode:'block'|'log'|'note', data, save, remove}
function openSheet(s) { sheet = s; drawSheet(); if (!$('#sheet').open) $('#sheet').showModal(); }
function closeSheet() { $('#sheet').close(); }
$('#sheet').addEventListener('close', () => { sheet = null; $('#sheet').innerHTML = ''; });
function drawSheet() {
  const { mode, data: d, remove, title } = sheet;
  const name = mode === 'note' ? '' : `<label for="d-name">Nombre</label><input id="d-name" data-f="name" value="${esc(d.name)}" placeholder="Ej.: Trabajo con pelota">`;
  const time = mode === 'block' ? `<div class="seg"><button data-a="type" data-v="cont" aria-pressed="${d.type === 'cont'}">Tiempo continuo</button><button data-a="type" data-v="int" aria-pressed="${d.type === 'int'}">Estaciones</button></div>${name}
      ${d.type === 'cont' ? stepper('Duración (minutos)', 'min', Math.round(d.dur / 60), 1) : stepper('Cantidad de estaciones', 'n', d.n, 1) + stepper('Trabajo (segundos)', 'work', d.work, 5) + stepper('Descanso (segundos)', 'rest', d.rest, 5)}
      <p class="soft" style="margin-top:12px">Dura <b id="d-total">${clock(blockSec(d))}</b>${d.type === 'int' ? '. No cuenta el descanso después de la última estación.' : ''}</p>`
    : mode === 'log' ? name + stepper('Duración real (minutos)', 'rmin', Math.floor(d.real / 60), 1) + stepper('Segundos', 'rsec', d.real % 60, 5) : '';
  $('#sheet').innerHTML = `<h2>${esc(title)}</h2>${time}
    <label for="d-ex">Ejercicios (uno por renglón)</label><textarea id="d-ex" data-f="ex">${esc(d.ex)}</textarea>${d.type === 'int' && mode === 'block' ? '<p class="soft">Cada renglón es una estación. Si hay menos renglones que estaciones, se repiten en orden.</p>' : ''}
    <label for="d-notes">Notas</label><textarea id="d-notes" data-f="notes" style="min-height:76px">${esc(d.notes)}</textarea>
    <div class="row acts"><button class="btn" data-a="cancel">Cancelar</button><button class="btn go" data-a="ok">Guardar</button></div>${remove ? '<button class="btn danger" data-a="rm">Quitar trabajo</button>' : ''}`;
}
// Límites de cada número: [mínimo, máximo, leer, escribir]
const nums = {
  trans: [0, 30, () => find(view.id).trans, v => find(view.id).trans = v],
  pauses: [0, 600, () => Math.round(find(view.id).rec.pauses / 60), v => find(view.id).rec.pauses = v * 60],
  min: [1, 600, () => Math.round(sheet.data.dur / 60), v => sheet.data.dur = v * 60],
  n: [1, 99, () => sheet.data.n, v => sheet.data.n = v],
  work: [5, 3600, () => sheet.data.work, v => sheet.data.work = v],
  rest: [0, 3600, () => sheet.data.rest, v => sheet.data.rest = v],
  rmin: [0, 600, () => Math.floor(sheet.data.real / 60), v => sheet.data.real = v * 60 + sheet.data.real % 60],
  rsec: [0, 59, () => sheet.data.real % 60, v => sheet.data.real = Math.floor(sheet.data.real / 60) * 60 + v]
};
function setNum(k, raw) {
  const [min, max, get, set] = nums[k]; set(int(raw === '' ? NaN : raw, min, max, get()));
  if (sheet) { const t = $('#d-total'); if (t) t.textContent = clock(blockSec(sheet.data)); $('#n-' + k).value = get(); }
  else { save(); render(); }
}

/* ---------- Cronómetro ----------
   Todo se calcula con la hora real, así sigue bien aunque se bloquee la pantalla o se cierre la app. */
const curBlock = l => find(l.id).blocks[l.i];
const elapsed = (l, now) => ((l.pausedAt || now) - l.t0 - l.paused) / 1000;
function phase(b, pos) {
  if (b.type === 'cont') return pos < b.dur ? { k: 'cont', label: 'Trabajo', left: b.dur - pos, i: 0 } : { k: 'over', label: 'Tiempo cumplido', over: pos - b.dur, i: 0 };
  const c = b.work + b.rest, i = Math.min(b.n - 1, Math.floor(pos / c)), x = pos - i * c;
  return x < b.work ? { k: 'work', label: `Trabajo ${i + 1} de ${b.n}`, left: b.work - x, i, at: i * c } : { k: 'rest', label: 'Descanso', left: c - x, i, at: i * c + b.work };
}
const exAt = (b, i) => { const e = b.ex.split('\n').map(x => x.trim()).filter(Boolean); return e.length ? e[i % e.length] : ''; };
function startLive(s) {
  const now = Date.now(); s.date = ymd();
  db.live = { id: s.id, i: 0, mode: 'block', start: now, t0: now, paused: 0, pausedAt: null, skip: 0, log: [] };
  save(); lastKey = lastBeep = ''; sound('start'); wake(); render();
}
function endBlock(l, at) {
  const b = curBlock(l);
  l.log.push({ id: b.id, type: b.type, name: bname(b), plan: blockSec(b), real: Math.max(0, Math.round((at - l.t0 - l.paused) / 1000)), detail: b.type === 'int' ? detail(b) : '', ex: b.ex, notes: b.notes });
  Object.assign(l, { mode: 'pause', i: l.i + 1, t0: at, paused: 0, pausedAt: null, skip: 0, lastEnd: at }); save();
}
function finish() {
  const l = db.live, s = find(l.id);
  if (l.mode === 'block') endBlock(l, l.pausedAt || Date.now());
  // El total corta al terminar el último trabajo, aunque se toque "Finalizar" más tarde
  const total = Math.round((l.lastEnd - l.start) / 1000);
  s.rec = { start: l.start, pauses: Math.max(0, total - l.log.reduce((a, x) => a + x.real, 0)), log: l.log.map(cleanLog) };
  db.live = null; save(); unwake(); go('done', s.id); toast('Sesión guardada');
}
let lastKey = '', lastBeep = '', lastTick = 0;
function tick() {
  const l = db.live; if (!l || !find(l.id)) return;
  const now = Date.now(), fresh = now - lastTick < 1500; lastTick = now;
  if (l.mode === 'block' && !l.pausedAt) {
    const b = curBlock(l), tot = blockSec(b), pos = elapsed(l, now) + l.skip;
    if (b.type === 'int' && pos >= tot) { endBlock(l, Math.round(now - (pos - tot) * 1000)); if (fresh) sound('end'); return render(); }
    const p = phase(b, pos), key = `${l.i}/${p.i}/${p.k}`;
    if (key !== lastKey) { if (lastKey && fresh && lastKey.startsWith(l.i + '/')) sound(p.k === 'over' ? 'end' : p.k === 'work' ? 'start' : 'rest'); lastKey = key; return render(); }
    const c = Math.ceil(p.left);
    if (c <= 3 && c >= 1 && lastBeep !== key + c) { lastBeep = key + c; if (fresh) sound('tick'); }
  }
  updateLive();
}
function liveInfo() {
  const l = db.live, s = find(l.id), now = Date.now(), b = s.blocks[l.i], el = elapsed(l, now);
  const next = s.blocks.slice(l.mode === 'block' ? l.i + 1 : l.i);
  let left = next.reduce((a, x) => a + blockSec(x), 0) + (l.mode === 'block' ? next.length : Math.max(0, next.length - 1)) * s.trans * 60;
  const p = l.mode === 'block' ? phase(b, el + l.skip) : null;
  if (p) left += Math.max(0, blockSec(b) - el - l.skip);
  return { l, s, b, p, now, el, left, big: p ? (p.k === 'over' ? '+' + clock(p.over) : clock(Math.ceil(p.left))) : clock(el) };
}
function renderLive() {
  const { l, s, b, p } = liveInfo();
  const ph = l.pausedAt || !p ? 'pause' : p.k;
  document.body.className = 'live ph-' + ph;
  $('meta[name=theme-color]').content = getComputedStyle(document.body).getPropertyValue('--ph').trim();
  const nx = s.blocks[p ? l.i + 1 : l.i];
  let ex = '';
  if (p) ex = b.type === 'cont' ? b.ex : p.k === 'work' ? exAt(b, p.i) : exAt(b, p.i + 1) && 'Sigue: ' + exAt(b, p.i + 1);
  else ex = nx ? 'Sigue: ' + bname(nx) : '';
  $('#app').innerHTML = `<div class="lt"><div><span>Sesión</span><div class="num" id="l-total"></div></div><div><span>Termina aprox.</span><div class="num" id="l-end"></div></div></div>
    ${strip(s.blocks, blockSec, i => p && i === l.i ? 'now' : '')}
    <div class="mid"><div class="bn">${esc(p ? bname(b) : nx ? 'Pausa entre trabajos' : 'Terminaron todos los trabajos')}</div><div class="pl">${l.pausedAt ? 'En pausa' : p ? p.label : nx ? 'Van' : 'Tocá Finalizar para guardar'}</div>
      <div class="num clock" id="l-big"></div><div class="ce">${esc(ex)}</div></div>
    ${p ? `<div class="row"><button class="btn" data-a="pause">${l.pausedAt ? 'Seguir' : 'Pausar'}</button><button class="btn go" data-a="endblock">Terminar trabajo</button></div>${b.type === 'int' ? '<div class="row"><button class="btn" data-a="skip" data-d="-1">‹ Reiniciar fase</button><button class="btn" data-a="skip" data-d="1">Saltar fase ›</button></div>' : ''}`
      : nx ? `<button class="btn go" data-a="next">Empezar ${esc(bname(nx))}</button>` : '<button class="btn go" data-a="finish">Finalizar sesión</button>'}
    <div class="row"><button class="btn" data-a="note">Anotar</button><button class="btn" data-a="addlive">Agregar trabajo</button></div>
    <div class="top" style="margin-top:8px"><button class="link" data-a="discard">Descartar</button>${p || nx ? '<button class="link" data-a="finish">Finalizar sesión</button>' : ''}</div>
    ${wakeFail ? '<p class="warn">La pantalla puede apagarse y ahí no suena. Poné Bloqueo automático en “Nunca” mientras entrenás.</p>' : ''}`;
  updateLive();
}
function updateLive() {
  const x = liveInfo(), e = $('#l-big'); if (!e) return;
  e.textContent = x.big; e.classList.toggle('long', x.big.length > 4);
  const nothing = !x.p && x.l.i >= x.s.blocks.length;
  $('#l-total').textContent = clock(((nothing ? x.l.lastEnd : x.now) - x.l.start) / 1000);
  $('#l-end').textContent = hour(nothing ? x.l.lastEnd : x.now + x.left * 1000);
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
  const notes = { tick: [[700, 0, .1]], start: [[1200, 0, .5]], rest: [[480, 0, .5]], end: [[1000, 0, .22], [1000, .32, .22], [1000, .64, .6]] }[kind];
  for (const [f, at, len] of notes) {
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at + .02;
    o.type = 'square'; o.frequency.value = f; g.gain.setValueAtTime(.6, t); g.gain.setValueAtTime(.6, t + len - .03); g.gain.linearRampToValueAtTime(0, t + len);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len);
  }
}
let lock = null, wakeFail = false;
async function wake() {
  if (!db.live || document.visibilityState !== 'visible' || (lock && !lock.released)) return;
  const was = wakeFail;
  try { lock = await navigator.wakeLock.request('screen'); wakeFail = false; if (!db.live) unwake(); } catch { wakeFail = true; }
  if (was !== wakeFail && db.live) render();
}
function unwake() { lock?.release().catch(() => {}); lock = null; }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { tick(); wake(); } });

/* ---------- Copias y compartir ---------- */
async function exportData() {
  const f = new File([JSON.stringify({ app: 'sesiones', sessions: db.sessions }, null, 1)], `sesiones-${ymd()}.json`, { type: 'application/json' });
  if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9999);
}
async function importData(file) {
  try {
    const d = JSON.parse(await file.text()); if (d.app !== 'sesiones' || !Array.isArray(d.sessions)) throw 0;
    const list = d.sessions.map(cleanSession), ids = new Set(list.map(s => s.id));
    if (!confirm(`La copia tiene ${list.length} sesiones. Se suman a las tuyas; las que ya existan se reemplazan por las de la copia. ¿Continuar?`)) return;
    db.sessions = db.sessions.filter(s => !ids.has(s.id)).concat(list); save(); go('plan'); toast('Copia recuperada');
  } catch { toast('Ese archivo no es una copia de esta app.'); }
}
async function shareSummary(s) {
  const text = [`${sname(s)} (${day(s.date)})`, `Tiempo total: ${clock(realSec(s))}`, '', ...s.rec.log.map((l, i) => `${i + 1}. ${bname(l)}: ${clock(l.real)}${l.detail ? ` (${l.detail})` : ''}${l.ex ? '\n' + l.ex.split('\n').filter(x => x.trim()).map(x => '   - ' + x.trim()).join('\n') : ''}${l.notes ? '\n   ' + l.notes : ''}`), ...(s.notes ? ['', s.notes] : [])].join('\n');
  try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); toast('Resumen copiado'); } } catch (e) { if (e.name !== 'AbortError') toast('No se pudo compartir.'); }
}

/* ---------- Acciones ---------- */
const actions = {
  tab: e => go(e.v),
  open: e => go(find(e.id).rec ? 'done' : 'edit', e.id),
  new() { const s = cleanSession({}); db.sessions.push(s); save(); go('edit', s.id); },
  del() { const s = find(view.id); if (confirm(`¿Eliminar “${sname(s)}”? No se puede deshacer.`)) { db.sessions = db.sessions.filter(x => x !== s); save(); go(s.rec ? 'hist' : 'plan'); } },
  dup() { const o = find(view.id), s = cleanSession({ ...o, id: '', date: ymd(), rec: null, notes: '', blocks: o.blocks.map(b => ({ ...b, id: '', notes: '' })) }); db.sessions.push(s); save(); go('edit', s.id); toast('Copia lista para editar'); },
  mv(e) { const b = find(view.id).blocks, i = +e.i, j = i + +e.d; [b[i], b[j]] = [b[j], b[i]]; save(); render(); },
  block(e) {
    const s = find(view.id), i = +e.i, add = i < 0;
    openSheet({ mode: 'block', title: add ? 'Nuevo trabajo' : 'Editar trabajo', data: add ? newBlock() : { ...s.blocks[i] }, save: d => add ? s.blocks.push(d) : s.blocks[i] = d, remove: add ? null : () => s.blocks.splice(i, 1) });
  },
  log(e) {
    const s = find(view.id), i = +e.i, add = i < 0;
    openSheet({ mode: 'log', title: add ? 'Trabajo que faltó' : 'Editar lo realizado', data: add ? cleanLog({ real: 600 }) : { ...s.rec.log[i] },
      save: d => { if (add) { s.rec.log.push(d); s.blocks.push(cleanBlock({ name: d.name, dur: d.real, ex: d.ex })); } else s.rec.log[i] = d; }, remove: add ? null : () => s.rec.log.splice(i, 1) });
  },
  type(e) { sheet.data.type = e.v; drawSheet(); },
  step: e => setNum(e.k, nums[e.k][2]() + +e.d),
  cancel: closeSheet,
  ok() { sheet.save(sheet.data); save(); closeSheet(); render(); },
  rm() { if (!confirm('¿Quitar este trabajo?')) return; sheet.remove(); save(); closeSheet(); render(); },
  start() { startLive(find(view.id)); },
  manual() { const s = find(view.id); s.rec = { start: null, pauses: Math.max(0, s.blocks.length - 1) * s.trans * 60, log: s.blocks.map(b => cleanLog({ ...b, name: bname(b), plan: blockSec(b), real: blockSec(b), detail: b.type === 'int' ? detail(b) : '' })) }; save(); go('done', s.id); toast('Registrada. Corregí los tiempos que cambiaron.'); },
  pause() { const l = db.live; if (l.pausedAt) { l.paused += Date.now() - l.pausedAt; l.pausedAt = null; wake(); } else l.pausedAt = Date.now(); save(); render(); },
  endblock() { endBlock(db.live, db.live.pausedAt || Date.now()); render(); },
  next() { const l = db.live; Object.assign(l, { mode: 'block', t0: Date.now(), paused: 0, pausedAt: null, skip: 0 }); lastKey = ''; save(); sound('start'); wake(); render(); },
  skip(e) { const l = db.live, b = curBlock(l), pos = elapsed(l, Date.now()) + l.skip, p = phase(b, pos); l.skip += e.d > 0 ? p.left : p.at - pos; save(); tick(); if (db.live) render(); },
  finish() { const l = db.live, n = find(l.id).blocks.length - l.i - (l.mode === 'block' ? 1 : 0); if ((l.mode === 'block' || n > 0) && !confirm(n > 0 ? `Faltan ${n} trabajo(s) por hacer. ¿Finalizar igual?` : '¿Finalizar la sesión?')) return; if (db.live) finish(); },
  discard() { if (confirm('¿Descartar los tiempos de esta sesión? El plan se conserva.')) { const id = db.live.id; db.live = null; save(); unwake(); go('edit', id); } },
  note() {
    const l = db.live, d = l.mode === 'block' ? curBlock(l) : l.log.at(-1);
    openSheet({ mode: 'note', title: bname(d), data: { ...d }, save: x => { const t = db.live.log.find(y => y.id === d.id) || d; t.ex = x.ex; t.notes = x.notes; } });
  },
  addlive() { const s = find(db.live.id); openSheet({ mode: 'block', title: 'Agregar al final', data: newBlock(), save: d => s.blocks.push(d) }); },
  share: () => shareSummary(find(view.id)),
  test: () => sound('end'), export: exportData, import: () => $('#file').click()
};
document.addEventListener('click', e => { audio(); const b = e.target.closest('[data-a]'); if (b && !b.disabled) actions[b.dataset.a](b.dataset); });
document.addEventListener('input', e => {
  const d = e.target.dataset;
  if (d.f) sheet.data[d.f] = e.target.value;
  else if (d.s && (d.s !== 'date' || e.target.value)) { find(view.id)[d.s] = e.target.value; save(); }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.n) setNum(t.dataset.n, t.value);
  else if ('loud' in t.dataset) { db.loud = t.checked; save(); audio(); }
  else if (t.id === 'file' && t.files[0]) { importData(t.files[0]); t.value = ''; }
});

save(); render(); tick(); wake();
navigator.storage?.persist?.().catch(() => {});
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
