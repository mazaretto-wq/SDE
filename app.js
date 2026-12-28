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
const icon = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[n]}"/></svg>`;

/* ---------- Módulos ----------
   manual: al cumplirse el tiempo sigue contando hasta tocar "Siguiente". Los demás avanzan solos. */
const MODS = {
  calor: { name: 'Entrada en calor', def: [60, 0, 1], lib: ['Trote suave', 'Movilidad articular', 'Skipping', 'Talones a la cola', 'Desplazamientos laterales', 'Estiramiento dinámico'] },
  fuerza: { name: 'Fuerza', def: [30, 30, 1], lib: ['Sentadillas', 'Zancadas', 'Peso muerto', 'Plancha', 'Flexiones', 'Fondos'] },
  intermitente: { name: 'Intermitente', def: [15, 15, 8], lib: ['Pasadas', 'Ida y vuelta', 'Escalera de coordinación', 'Sprints cortos'] },
  pelota: { name: 'Pelota', def: [600, 0, 1], manual: true, lib: ['Pases en pareja', 'Rondo', 'Conducción entre conos', 'Control y pase', 'Definición'] },
  futbol: { name: 'Fútbol', def: [900, 0, 1], manual: true, lib: ['Partido reducido', 'Partido completo', 'Posesión con comodines', 'Pelota parada'] }
};
const MK = Object.keys(MODS), isMod = m => MK.includes(m);

/* ---------- Datos ---------- */
const cleanItem = x => ({ id: String(x.id || uid()), name: String(x.name || 'Ejercicio'), work: int(x.work, 1, 36000, 30), rest: int(x.rest, 0, 3600, 0), sets: int(x.sets, 1, 99, 1), notes: String(x.notes || '') });
const cleanLog = l => ({ id: String(l.id || uid()), mod: isMod(l.mod) ? l.mod : 'pelota', name: String(l.name || 'Ejercicio'), plan: int(l.plan, 0, 86400, 0), real: int(l.real, 0, 86400, 0), detail: String(l.detail || ''), notes: String(l.notes || '') });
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
  return { id: String(s.id || uid()), date: /^\d{4}-\d\d-\d\d$/.test(s.date) ? s.date : ymd(), name: String(s.name || ''), trans: int(s.trans, 0, 1800, 60), notes: String(s.notes || ''), mods, laps,
    rec: s.rec ? { start: Number(s.rec.start) || null, pauses: int(s.rec.pauses, 0, 86400, 0), log: (Array.isArray(s.rec.log) ? s.rec.log : []).map(cleanLog) } : null };
}
const cleanLib = l => Object.fromEntries(MK.map(m => [m, Array.isArray(l?.[m]) ? [...new Set(l[m].map(String))] : [...MODS[m].lib]]));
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
  const example = { name: 'Sesión de ejemplo', mods: { calor: [{ name: 'Movilidad articular', work: 300 }], fuerza: ['Sentadillas', 'Plancha', 'Zancadas', 'Flexiones', 'Fondos'].map(name => ({ name, work: 30, rest: 30 })), pelota: [{ name: 'Rondo', work: 1200 }] }, laps: { fuerza: 2 } };
  return { v: 2, sessions: (Array.isArray(d.sessions) ? d.sessions : [example]).map(cleanSession), lib: cleanLib(d.lib), defs: d.defs || {}, open: d.open || {}, live: d.live || null, loud: d.loud !== false };
}
let db = load();
function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { toast('No se pudo guardar. Guardá una copia desde Configuración.'); } }

const find = id => db.sessions.find(s => s.id === id);
const count = s => MK.reduce((a, m) => a + s.mods[m].length, 0);
// Un módulo se recorre como lista de pasos; el descanso final no cuenta
function steps(items, laps) {
  const out = [];
  for (let lap = 1; lap <= laps; lap++) for (const it of items) for (let set = 1; set <= it.sets; set++) {
    out.push({ it, kind: 'work', dur: it.work, set, lap }); if (it.rest) out.push({ it, kind: 'rest', dur: it.rest, set, lap });
  }
  if (out.at(-1)?.kind === 'rest') out.pop();
  return out;
}
const sum = a => a.reduce((x, y) => x + y.dur, 0);
const modSec = (s, m) => sum(steps(s.mods[m], s.laps[m]));
const planSec = s => { const on = MK.filter(m => s.mods[m].length); return on.reduce((a, m) => a + modSec(s, m), 0) + Math.max(0, on.length - 1) * s.trans; };
const realSec = s => s.rec.log.reduce((a, l) => a + l.real, 0) + s.rec.pauses;
const detail = x => `${x.sets > 1 ? x.sets + ' × ' : ''}${x.work} s${x.rest ? ` / ${x.rest} s` : ''}`;
const sname = s => s.name || 'Sesión de entrenamiento';
const exs = n => n + (n === 1 ? ' ejercicio' : ' ejercicios');
const strip = log => `<div class="strip" aria-hidden="true">${log.map(l => `<i class="${l.mod}" style="flex:${Math.max(1, l.real)}"></i>`).join('')}</div>`;

/* ---------- Pantallas ---------- */
const ui = { tab: 'home', day: ymd(), sid: null, id: null, pick: null };
const planned = d => db.sessions.filter(s => s.date === d && !s.rec);
const cur = () => { const l = planned(ui.day); return l.find(s => s.id === ui.sid) || l[0] || null; };
function ensure() { let s = cur(); if (!s) { s = cleanSession({ date: ui.day }); db.sessions.push(s); } ui.sid = s.id; return s; }
const tidy = () => { db.sessions = db.sessions.filter(s => s.rec || count(s) || s.name || s.notes || s.id === ui.sid); };
function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 3000); }
const nav = () => `<nav>${[['home', 'Inicio', 'home'], ['hist', 'Historial', 'bars'], ['conf', 'Configuración', 'cog']].map(([k, t, i]) => `<button data-a="tab" data-v="${k}" ${ui.tab === k ? 'aria-current="page"' : ''}>${icon(i)}${t}</button>`).join('')}</nav>`;
const modHead = (m, sub, right, open, act) => `<button class="mh ${m}" data-a="${act}" data-m="${m}" aria-expanded="${open}"><span class="tile">${icon(m)}</span><span class="tx"><b>${MODS[m].name}</b><span class="soft">${sub}</span></span><span class="num">${right}</span><span class="ch">${icon('down')}</span></button>`;
const stepper = (label, key, val, id = 'n-' + key) => `<label for="${id}">${label}</label>${stepOnly(key, val, id)}`;
const stepOnly = (key, val, id = 'n-' + key, name = '') => `<div class="step"><button type="button" data-a="step" data-k="${key}" data-d="-1" aria-label="Restar">−</button><input id="${id}" data-n="${key}" inputmode="numeric" value="${val}" ${name ? `aria-label="${name}"` : ''}><button type="button" data-a="step" data-k="${key}" data-d="1" aria-label="Sumar">+</button></div>`;

const screens = {
  home() {
    const s = cur(), list = planned(ui.day), done = db.sessions.filter(x => x.date === ui.day && x.rec);
    const wd = (new Date(ui.day + 'T12:00').getDay() + 6) % 7, mon = addDays(ui.day, -wd);
    const days = 'LMMJVSD'.split('').map((l, i) => { const d = addDays(mon, i), has = db.sessions.filter(x => x.date === d && (x.rec || count(x))); return `<button data-a="day" data-v="${d}" aria-pressed="${d === ui.day}" aria-label="${day(d)}" class="${has.length ? 'dot' : ''} ${has.length && has.every(x => x.rec) ? 'ok' : ''}">${d === ymd() ? 'Hoy' : l}<b>${+d.slice(8)}</b></button>`; }).join('');
    const last = db.sessions.filter(x => count(x) && x !== s).sort((a, b) => a.date < b.date ? 1 : -1)[0], empty = !s || !count(s);
    return `<div class="bar"><button class="ib" data-a="menu" aria-label="Opciones de la sesión">${icon('menu')}</button><button class="ib" data-a="tab" data-v="hist" aria-label="Historial">${icon('bars')}</button></div>
    <img class="logo" src="logo.svg" alt="SDE"><div class="tag">ENTRENÁ MEJOR</div>
    <div class="week"><button class="ib" data-a="day" data-v="${addDays(ui.day, -7)}" aria-label="Semana anterior">${icon('left')}</button><div class="days">${days}</div><button class="ib" data-a="day" data-v="${addDays(ui.day, 7)}" aria-label="Semana siguiente">${icon('right')}</button></div>
    ${done.map(x => `<button class="banner" data-a="done" data-id="${esc(x.id)}"><span>Hecha: ${esc(sname(x))}</span><span class="num">${clock(realSec(x))}</span></button>`).join('')}
    ${list.length > 1 ? `<div class="chips">${list.map((x, i) => `<button data-a="sid" data-id="${esc(x.id)}" aria-pressed="${x === s}">${esc(x.name || 'Sesión ' + (i + 1))}</button>`).join('')}</div>` : ''}
    <div class="sum"><span>${s?.name ? esc(s.name) : day(ui.day)}</span><span class="num">${s ? clock(planSec(s)) : '00:00'}</span></div>
    ${MK.map(m => { const it = s ? s.mods[m] : [], open = !!db.open[m]; return `<section class="mod ${m}">${modHead(m, it.length ? exs(it.length) : 'Sin ejercicios', it.length ? modSec(s, m) + ' s' : '', open, 'toggle')}${open ? `<div class="mb">
      ${it.map((x, i) => `<button class="ex" data-a="item" data-m="${m}" data-i="${i}"><span>${esc(x.name)}${x.notes ? `<small>${esc(x.notes)}</small>` : ''}</span><span class="t">${detail(x)}</span></button>`).join('')}
      ${it.length ? `<div class="laps"><span>Vueltas al módulo</span>${stepOnly('laps.' + m, s.laps[m], 'laps-' + m, 'Vueltas')}</div>` : ''}<button class="add" data-a="pick" data-m="${m}">${icon('plus')}Agregar ejercicios</button></div>` : ''}</section>`; }).join('')}
    ${empty && last ? '<button class="btn" data-a="repeatlast">Repetir la última sesión</button>' : ''}
    <div class="dock"><button class="btn go" data-a="start" ${empty ? 'disabled' : ''}>${icon('play')}${empty ? 'Agregá ejercicios para comenzar' : 'Comenzar sesión'}</button></div>${nav()}`;
  },
  hist() {
    const list = db.sessions.filter(s => s.rec).sort((a, b) => a.date !== b.date ? (a.date < b.date ? 1 : -1) : (b.rec.start || 0) - (a.rec.start || 0));
    const wk = list.filter(s => s.date >= addDays(ymd(), -6) && s.date <= ymd());
    return `<h1>Historial</h1><p class="soft">${list.length ? `Últimos 7 días: ${wk.length} ${wk.length === 1 ? 'sesión' : 'sesiones'}, ${clock(wk.reduce((a, s) => a + realSec(s), 0))} en total` : 'Acá van a aparecer las sesiones que termines, con sus tiempos reales.'}</p>
    ${list.map(s => `<button class="hc" data-a="done" data-id="${esc(s.id)}"><div class="hd"><span>${esc(sname(s))}</span><span class="num">${clock(realSec(s))}</span></div><div class="soft">${day(s.date)}</div>${strip(s.rec.log)}</button>`).join('')}${nav()}`;
  },
  conf() {
    return `<h1>Configuración</h1><h2>Sonido</h2><label class="check"><input type="checkbox" data-loud ${db.loud ? 'checked' : ''}>Sonar aunque el iPhone esté en silencio</label><p class="soft">Puede cortar la música que suene en el mismo celular. Si te pasa, desactivalo.</p><button class="btn" data-a="test">Probar sonido</button>
    <h2>Copia de seguridad</h2><p class="soft">Las sesiones están solo en este celular. Guardá una copia cada tanto, y siempre antes de borrar la app.</p><button class="btn" data-a="export">Guardar una copia</button><button class="btn" data-a="import">Recuperar una copia</button><input type="file" id="file" accept=".json,application/json" hidden>
    <h2>Agregar al inicio</h2><p>En Safari tocá Compartir y después “Agregar a inicio”. La app instalada guarda los datos aparte de Safari.</p>${nav()}`;
  },
  done() {
    const s = find(ui.id), r = s.rec;
    return `<div class="bar"><button class="link" data-a="tab" data-v="hist">${icon('left')}Historial</button><button class="link danger" data-a="del">Eliminar</button></div>
    <label for="f-name">Nombre</label><input id="f-name" data-s="name" value="${esc(s.name)}" placeholder="Sesión de entrenamiento"><label for="f-date">Día</label><input id="f-date" type="date" data-s="date" value="${s.date}">
    <div class="big"><span>Tiempo total<br><span class="soft">${r.start ? 'Empezó a las ' + hour(r.start) : 'Registrada a mano'}</span></span><span class="num">${clock(realSec(s))}</span></div>${strip(r.log)}
    <p class="soft" style="margin-top:10px">Trabajo ${clock(realSec(s) - r.pauses)} + pausas ${clock(r.pauses)}</p><h2>Lo que hicieron</h2>
    ${MK.map(m => { const l = r.log.filter(x => x.mod === m), open = !ui['shut' + m]; return l.length ? `<section class="mod ${m}">${modHead(m, exs(l.length), l.reduce((a, x) => a + x.real, 0) + ' s', open, 'shut')}${open ? `<div class="mb">${l.map(x => `<button class="ex" data-a="log" data-id="${esc(x.id)}"><span>${esc(x.name)}${x.notes ? `<small>${esc(x.notes)}</small>` : ''}</span><span class="t"><span class="num" style="color:#fff">${x.real} s</span><small>${x.plan ? 'Plan: ' + x.plan + ' s' : 'Agregado'}</small></span></button>`).join('')}</div>` : ''}</section>` : ''; }).join('')}
    <button class="btn" data-a="log">${icon('plus')}Agregar ejercicio que faltó</button>
    ${stepper('Pausas en total (segundos)', 'pauses', r.pauses)}
    <label for="f-notes">Notas de la sesión</label><textarea id="f-notes" data-s="notes">${esc(s.notes)}</textarea>
    <button class="btn go" data-a="share">Compartir resumen</button><button class="btn" data-a="repeat">Repetir esta sesión</button>`;
  },
  pick() {
    const p = ui.pick, m = p.m, lib = db.lib[m], n = p.sel.length;
    return `<div class="bar"><button class="link" data-a="back">${icon('left')}Volver</button><button class="link" data-a="edlib">${p.edit ? 'Listo' : 'Editar lista'}</button></div>
    <div class="ph">${icon(m)}<h1>${MODS[m].name}</h1></div>
    ${db.live ? `<div class="chips">${MK.map(k => `<button data-a="pickmod" data-m="${k}" aria-pressed="${k === m}">${MODS[k].name}</button>`).join('')}</div>` : ''}
    <div class="box" style="padding-bottom:14px"><div class="three"><div><label for="p-w">Trabajo (s)</label><input id="p-w" data-n="pw" inputmode="numeric" value="${p.t[0]}"></div><div><label for="p-r">Descanso (s)</label><input id="p-r" data-n="pr" inputmode="numeric" value="${p.t[1]}"></div><div><label for="p-s">Series</label><input id="p-s" data-n="ps" inputmode="numeric" value="${p.t[2]}"></div></div></div>
    <div class="box">${lib.map((x, i) => p.edit ? `<button class="ex danger" data-a="rmlib" data-i="${i}" aria-label="Borrar ${esc(x)} de la lista"><span>${esc(x)}</span>${icon('trash')}</button>` : `<button class="ex" data-a="sel" data-i="${i}" aria-pressed="${p.sel.includes(x)}"><span>${esc(x)}</span><span class="plus">${icon(p.sel.includes(x) ? 'check' : 'plus')}</span></button>`).join('') || '<p class="soft" style="margin:12px 0">La lista está vacía. Escribí tu primer ejercicio abajo.</p>'}</div>
    <form class="row" data-form="lib"><input id="newex" aria-label="Nuevo ejercicio" placeholder="Escribir otro ejercicio" autocomplete="off" enterkeyhint="done"><button class="btn" style="margin:0;flex:0 0 96px">Sumar</button></form>
    <div class="dock low"><button class="btn go" data-a="addsel" ${n ? '' : 'disabled'}>${n ? `Agregar ${n} al entrenamiento` : 'Elegí al menos un ejercicio'}</button></div>`;
  }
};
function render() {
  if (db.live && !find(db.live.id)) db.live = null;
  const app = $('#app');
  if (ui.pick) { app.className = 'pick ' + ui.pick.m; app.innerHTML = screens.pick(); return; }
  if (db.live) return renderLive();
  app.className = ui.tab; app.innerHTML = screens[ui.tab]();
}
const go = (tab, id) => { ui.tab = tab; ui.id = id; ui.pick = null; tidy(); render(); scrollTo(0, 0); };

/* ---------- Ventanas ---------- */
let sheet = null;
function openSheet(s) { sheet = s; drawSheet(); if (!$('#sheet').open) $('#sheet').showModal(); }
const closeSheet = () => $('#sheet').close();
$('#sheet').addEventListener('close', () => { sheet = null; $('#sheet').innerHTML = ''; });
const eq = () => { const d = sheet.data, t = sheet.mode === 'log' ? d.real : sum(steps([d], 1)); return `${t} s = ${clock(t)} min`; };
const okRow = '<div class="row" style="margin-top:10px"><button class="btn" data-a="cancel">Cancelar</button><button class="btn go" data-a="ok">Guardar</button></div>';
function drawSheet() {
  const { mode, data: d, title } = sheet;
  const name = `<label for="d-name">Nombre</label><input id="d-name" data-f="name" value="${esc(d?.name)}">`, notes = `<label for="d-notes">Notas</label><textarea id="d-notes" data-f="notes">${esc(d?.notes)}</textarea>`;
  $('#sheet').innerHTML = `<h2>${esc(title)}</h2>` + ({
    item: () => name + stepper('Trabajo (segundos)', 'work', d.work) + stepper('Descanso (segundos)', 'rest', d.rest) + stepper('Series', 'sets', d.sets) + `<p class="soft" id="eq" style="margin-top:12px">${eq()}</p>${notes}${okRow}<div class="row"><button class="btn" data-a="mv" data-d="-1" ${sheet.i ? '' : 'disabled'}>Subir</button><button class="btn" data-a="mv" data-d="1" ${sheet.i < sheet.len - 1 ? '' : 'disabled'}>Bajar</button><button class="btn danger" data-a="rm">Quitar</button></div>`,
    log: () => (sheet.add ? `<label for="d-mod">Módulo</label><select id="d-mod" data-f="mod">${MK.map(m => `<option value="${m}" ${m === d.mod ? 'selected' : ''}>${MODS[m].name}</option>`).join('')}</select>` : '') + name + stepper('Duración real (segundos)', 'real', d.real) + `<p class="soft" id="eq" style="margin-top:12px">${eq()}</p>${notes}${okRow}${sheet.add ? '' : '<button class="btn danger" data-a="rm">Quitar ejercicio</button>'}`,
    note: () => notes + okRow,
    menu: () => name + stepper('Pausa entre módulos (segundos)', 'trans', d.trans) + notes + okRow + `<button class="btn" data-a="manual" ${count(d) ? '' : 'disabled'}>Registrar sin cronómetro</button><button class="btn" data-a="another">Crear otra sesión este día</button><button class="btn danger" data-a="del">Eliminar sesión</button>`,
    live: () => '<button class="btn" data-a="restart">Reiniciar este ejercicio</button><button class="btn go" data-a="finish">Finalizar sesión</button><button class="btn danger" data-a="discard">Descartar los tiempos</button><button class="btn" data-a="cancel">Volver al cronómetro</button>'
  })[mode]();
}
const inSheet = (f, min, max) => [min, max, () => sheet.data[f], v => sheet.data[f] = v];
const inPick = (i, min, max) => [min, max, () => ui.pick.t[i], v => ui.pick.t[i] = v];
const nums = { work: inSheet('work', 1, 36000), rest: inSheet('rest', 0, 3600), sets: inSheet('sets', 1, 99), real: inSheet('real', 0, 86400), trans: inSheet('trans', 0, 1800), pw: inPick(0, 1, 36000), pr: inPick(1, 0, 3600), ps: inPick(2, 1, 99),
  pauses: [0, 36000, () => find(ui.id).rec.pauses, v => find(ui.id).rec.pauses = v] };
for (const m of MK) nums['laps.' + m] = [1, 20, () => cur().laps[m], v => cur().laps[m] = v];
function setNum(k, raw) {
  const [min, max, get, set] = nums[k]; set(int(raw === '' ? NaN : raw, min, max, get()));
  if (sheet || ui.pick) { const e = $(`[data-n="${k}"]`); if (e) e.value = get(); if ($('#eq')) $('#eq').textContent = eq(); } else { save(); render(); }
}
// Los botones + y − avanzan de a 5 s, y de a 30 s cuando el tiempo es largo
const inc = (k, v, d) => /sets|laps/.test(k) ? v + d : v + d * ((d > 0 ? v >= 120 : v > 120) ? 30 : 5);

/* ---------- Cronómetro ----------
   Usa la hora real, así sigue bien aunque se bloquee la pantalla o se cierre la app.
   live.segs es una copia de los módulos con ejercicios; seg y step dicen por dónde va. */
const segSteps = g => steps(g.items, g.laps);
const elapsed = (l, now) => ((l.pausedAt || now) - l.t0 - l.paused) / 1000;
const reset = (l, at) => Object.assign(l, { t0: at, paused: 0, pausedAt: null, skip: 0 });
function startLive(s) {
  const now = Date.now(); s.date = ymd(); ui.day = s.date;
  db.live = { id: s.id, start: now, lastEnd: now, seg: 0, step: 0, mode: 'step', real: {}, last: null, segs: JSON.parse(JSON.stringify(MK.filter(m => s.mods[m].length).map(m => ({ mod: m, laps: s.laps[m], items: s.mods[m] })))) };
  reset(db.live, now); save(); lastBeep = ''; sound('start'); wake(); render(); scrollTo(0, 0);
}
// Cierra el paso actual en el momento "at" y pasa al que sigue
function advance(l, at) {
  const g = l.segs[l.seg], st = segSteps(g), x = st[l.step];
  l.real[x.it.id] = (l.real[x.it.id] || 0) + Math.max(0, (at - l.t0 - l.paused) / 1000); l.last = x.it.id; l.lastEnd = at;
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
    if (MODS[g.mod].manual && x.kind === 'work') { const k = `${l.seg}/${l.step}/over`; if (lastBeep !== k) { lastBeep = k; moved = true; if (fresh) sound('end'); } break; }
    advance(l, Math.round(now + left * 1000)); moved = true;
    if (fresh) sound(l.mode !== 'step' ? 'end' : segSteps(l.segs[l.seg])[l.step].kind === 'rest' ? 'rest' : 'start');
  }
  if (moved) { save(); if (!ui.pick) return render(); }
  updateLive();
}
function finish() {
  const l = db.live, s = find(l.id);
  if (l.mode === 'step') advance(l, l.pausedAt || Date.now());
  const log = l.segs.flatMap(g => g.items.filter(x => x.id in l.real).map(x => cleanLog({ id: x.id, mod: g.mod, name: x.name, plan: segSteps(g).filter(y => y.it === x).reduce((a, y) => a + y.dur, 0), real: l.real[x.id], detail: detail(x), notes: x.notes })));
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
    head = MODS[g.mod].name; label = l.pausedAt ? 'En pausa' : over ? 'Tiempo cumplido' : x.kind === 'rest' ? 'Descanso' : 'Trabajo';
    name = x.kind === 'rest' && next ? 'Sigue: ' + next.it.name : x.it.name; pill = `${k} / ${works.length}`;
    sub = x.kind === 'rest' ? '' : next ? 'Después: ' + next.it.name : nextSeg ? 'Después: ' + MODS[nextSeg.mod].name : 'Último ejercicio';
  } else if (g) { head = 'Pausa entre módulos'; label = 'Pausa'; name = 'Sigue: ' + MODS[g.mod].name; sub = exs(g.items.length) + ', ' + sum(st) + ' s'; }
  else { head = 'Sesión completa'; label = 'Terminaron'; name = 'Tocá Finalizar para guardar'; }
  const app = $('#app'); app.className = 'live p-' + cls;
  app.innerHTML = `<div class="bar" style="margin-top:0"><button class="ib" data-a="livemenu" aria-label="Opciones">${icon('menu')}</button><b>${head}</b>${x ? `<button class="ib" data-a="pause" aria-label="${l.pausedAt ? 'Seguir' : 'Pausar'}">${icon(l.pausedAt ? 'play' : 'pause')}</button>` : '<span style="width:48px"></span>'}</div>
    <div class="st"><div><span>Tiempo de sesión</span><div class="num" id="l-total"></div></div><div><span>Termina aprox.</span><div class="num" id="l-end"></div></div></div>
    <div class="mid"><div class="ring"><svg viewBox="0 0 320 320" aria-hidden="true"><circle cx="160" cy="160" r="148"/><circle id="arc" cx="160" cy="160" r="148" stroke-dasharray="${CIRC}"/></svg><div class="num" id="l-big"></div><div class="lb">${label}</div></div>
      <div class="nm">${esc(name)}</div>${pill ? `<div class="pill num">${pill}</div>` : ''}<div class="soft">${esc(sub)}</div></div>
    ${l.pausedAt ? `<button class="btn nx" data-a="pause">${icon('play')}Seguir</button>` : x ? `<button class="btn nx" data-a="next">Siguiente${icon('right')}</button>` : g ? `<button class="btn nx" data-a="nextmod">${icon('play')}Empezar ${MODS[g.mod].name}</button>` : '<button class="btn nx" data-a="finish">Finalizar sesión</button>'}
    <div class="row"><button class="btn" data-a="note">Anotar</button><button class="btn" data-a="picklive">Agregar ejercicio</button></div>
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
  if (was !== wakeFail && db.live && !ui.pick) render();
}
function unwake() { lock?.release().catch(() => {}); lock = null; }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { tick(); wake(); } });

/* ---------- Copias y compartir ---------- */
async function exportData() {
  const f = new File([JSON.stringify({ app: 'sesiones', v: 2, sessions: db.sessions, lib: db.lib }, null, 1)], `sde-${ymd()}.json`, { type: 'application/json' });
  if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9999);
}
async function importData(file) {
  try {
    const d = JSON.parse(await file.text()); if (d.app !== 'sesiones' || !Array.isArray(d.sessions)) throw 0;
    const list = d.sessions.map(cleanSession), ids = new Set(list.map(s => s.id));
    if (!confirm(`La copia tiene ${list.length} sesiones. Se suman a las tuyas; las que ya existan se reemplazan por las de la copia. ¿Continuar?`)) return;
    db.sessions = db.sessions.filter(s => !ids.has(s.id)).concat(list);
    if (d.lib) { const l = cleanLib(d.lib); for (const m of MK) db.lib[m] = [...new Set([...db.lib[m], ...l[m]])]; }
    save(); go('hist'); toast('Copia recuperada');
  } catch { toast('Ese archivo no es una copia de esta app.'); }
}
async function shareSummary(s) {
  const out = [`${sname(s)} (${day(s.date).replace('Hoy, ', '')})`, `Tiempo total: ${clock(realSec(s))}`];
  for (const m of MK) { const l = s.rec.log.filter(x => x.mod === m); if (l.length) out.push('', `${MODS[m].name}: ${l.reduce((a, x) => a + x.real, 0)} s`, ...l.map(x => `- ${x.name}: ${x.real} s${x.notes ? ' (' + x.notes.replace(/\n/g, ', ') + ')' : ''}`)); }
  if (s.notes) out.push('', s.notes);
  const text = out.join('\n');
  try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); toast('Resumen copiado'); } } catch (e) { if (e.name !== 'AbortError') toast('No se pudo compartir.'); }
}
function repeat(o, date) {
  const mods = Object.fromEntries(MK.map(m => [m, o.mods[m].map(x => ({ ...x, id: '' }))]));
  const s = cleanSession({ ...o, id: '', date, rec: null, notes: '', mods }); db.sessions.push(s);
  ui.day = date; ui.sid = s.id; go('home'); save(); toast('Sesión copiada, lista para editar');
}

/* ---------- Acciones ---------- */
const openPick = m => { ui.pick = { m, sel: [], edit: false, t: [0, 1, 2].map(i => int(db.defs[m]?.[i], i === 1 ? 0 : 1, 36000, MODS[m].def[i])) }; render(); scrollTo(0, 0); };
const actions = {
  tab: e => { if (e.v === 'home') ui.day = ui.tab === 'home' ? ymd() : ui.day; go(e.v); },
  day(e) { ui.day = e.v; ui.sid = null; tidy(); render(); },
  sid(e) { ui.sid = e.id; render(); },
  toggle(e) { db.open[e.m] = !db.open[e.m]; save(); render(); },
  shut(e) { ui['shut' + e.m] = !ui['shut' + e.m]; render(); },
  done: e => go('done', e.id),
  menu() { const s = ensure(); openSheet({ mode: 'menu', title: 'Opciones de la sesión', data: { ...s }, save: d => Object.assign(s, { name: d.name, notes: d.notes, trans: d.trans }) }); },
  another() { closeSheet(); const s = cleanSession({ date: ui.day, name: 'Sesión ' + (planned(ui.day).length + 1) }); db.sessions.push(s); ui.sid = s.id; save(); render(); },
  manual() {
    const s = cur(); closeSheet(); const on = MK.filter(m => s.mods[m].length);
    s.rec = { start: null, pauses: Math.max(0, on.length - 1) * s.trans, log: on.flatMap(m => { const st = steps(s.mods[m], s.laps[m]); return s.mods[m].map(x => { const t = sum(st.filter(y => y.it === x)); return cleanLog({ id: x.id, mod: m, name: x.name, plan: t, real: t, detail: detail(x), notes: x.notes }); }); }) };
    save(); go('done', s.id); toast('Registrada. Corregí los tiempos que cambiaron.');
  },
  del() { const s = ui.tab === 'done' ? find(ui.id) : cur(); if (!confirm(`¿Eliminar “${sname(s)}”? No se puede deshacer.`)) return; if (sheet) closeSheet(); db.sessions = db.sessions.filter(x => x !== s); go(s.rec ? 'hist' : 'home'); save(); },
  repeat() { repeat(find(ui.id), ymd()); },
  repeatlast() { const c = cur(), o = db.sessions.filter(x => count(x) && x !== c).sort((a, b) => a.date < b.date ? 1 : -1)[0]; repeat(o, ui.day); },
  item(e) {
    const s = cur(), l = s.mods[e.m], i = +e.i;
    openSheet({ mode: 'item', title: 'Editar ejercicio', i, len: l.length, data: { ...l[i] }, save: d => l[i] = cleanItem(d), remove: () => l.splice(i, 1), move: d => { l[i] = cleanItem(sheet.data); [l[i], l[i + d]] = [l[i + d], l[i]]; } });
  },
  mv(e) { sheet.move(+e.d); save(); closeSheet(); render(); },
  log(e) {
    const l = find(ui.id).rec.log, i = l.findIndex(x => x.id === e.id), add = i < 0;
    openSheet({ mode: 'log', add, title: add ? 'Ejercicio que faltó' : 'Editar lo realizado', data: add ? { ...cleanLog({ real: 300 }), name: '' } : { ...l[i] },
      save: d => { d = cleanLog(d); if (add) { l.push(d); find(ui.id).mods[d.mod].push(cleanItem({ name: d.name, work: d.real })); } else l[i] = d; }, remove: () => l.splice(i, 1) });
  },
  step: e => setNum(e.k, inc(e.k, nums[e.k][2](), +e.d)),
  cancel: closeSheet,
  ok() { sheet.save(sheet.data); save(); closeSheet(); render(); },
  rm() { if (!confirm('¿Quitar este ejercicio?')) return; sheet.remove(); save(); closeSheet(); render(); },
  pick: e => openPick(e.m), picklive() { const l = db.live; openPick((l.segs[l.seg] || l.segs.at(-1)).mod); }, pickmod: e => openPick(e.m),
  back() { ui.pick = null; render(); scrollTo(0, 0); },
  edlib() { ui.pick.edit = !ui.pick.edit; render(); },
  rmlib(e) { const [x] = db.lib[ui.pick.m].splice(+e.i, 1); ui.pick.sel = ui.pick.sel.filter(y => y !== x); save(); render(); },
  sel(e) { const p = ui.pick, x = db.lib[p.m][+e.i]; p.sel = p.sel.includes(x) ? p.sel.filter(y => y !== x) : [...p.sel, x]; render(); },
  addsel() {
    const { m, sel, t } = ui.pick, mk = () => sel.map(name => cleanItem({ name, work: t[0], rest: t[1], sets: t[2] })), items = mk();
    db.defs[m] = t; ui.pick = null;
    if (db.live) { find(db.live.id).mods[m].push(...items.map(x => ({ ...x }))); addLive(m, items); } else { ensure().mods[m].push(...items); db.open[m] = true; }
    save(); render(); toast(`${exs(items.length)} en ${MODS[m].name}`); if (!db.live) $(`.mod.${m}`)?.scrollIntoView({ block: 'center' });
  },
  start() { startLive(cur()); },
  pause() { const l = db.live; if (l.pausedAt) { l.paused += Date.now() - l.pausedAt; l.pausedAt = null; wake(); } else l.pausedAt = Date.now(); save(); render(); },
  next() { const l = db.live; advance(l, Date.now()); sound(l.mode !== 'step' ? 'end' : segSteps(l.segs[l.seg])[l.step].kind === 'rest' ? 'rest' : 'start'); save(); render(); },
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
document.addEventListener('submit', e => {
  e.preventDefault(); const v = $('#newex').value.trim(), p = ui.pick; if (!v) return;
  const l = db.lib[p.m], x = l.find(y => y.toLowerCase() === v.toLowerCase()) || v; if (!l.includes(x)) l.push(x); if (!p.sel.includes(x)) p.sel.push(x);
  p.edit = false; save(); render();
});
document.addEventListener('input', e => {
  const d = e.target.dataset;
  if (d.f) sheet.data[d.f] = e.target.value;
  else if (d.s && (d.s !== 'date' || e.target.value)) { find(ui.id)[d.s] = e.target.value; save(); }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.n) setNum(t.dataset.n, t.value);
  else if ('loud' in t.dataset) { db.loud = t.checked; save(); audio(); }
  else if (t.id === 'file' && t.files[0]) { importData(t.files[0]); t.value = ''; }
});

save(); render(); tick(); wake();
navigator.storage?.persist?.().catch(() => {});
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  const had = navigator.serviceWorker.controller;
  // Versión nueva: recarga una vez, salvo que haya algo a medio hacer
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !db.live && !ui.pick && !sheet) location.reload(); });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
}
