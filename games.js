'use strict';
/* Juegos de neurociencia aplicada. Dos tipos:
   touch: un jugador toca la pantalla y se miden aciertos y tiempo.
   field: la pantalla muestra (y dice) estímulos y el grupo responde moviéndose. */
const COLORS = [['Rojo', '#e0252d'], ['Azul', '#1f6bff'], ['Amarillo', '#ffd21f'], ['Verde', '#22a84a']];
const LEVELS = ['Fácil', 'Normal', 'Difícil'];
const GAMES = {
  reaccion: { name: 'Tocá el círculo', icon: 'gtap', kind: 'touch', skill: 'Reacción', how: ['Tocá el círculo naranja apenas aparece.', 'Tocá el círculo naranja apenas aparece. Sale en cualquier parte de la pantalla.', 'Tocá solo el círculo naranja. Si es azul, no lo toques.'] },
  semaforo: { name: 'Verde sí, rojo no', icon: 'light', kind: 'touch', skill: 'Decisión e inhibición', how: 'Con verde tocá la pantalla lo más rápido que puedas. Con rojo, quieto.' },
  palabras: { name: 'Color o palabra', icon: 'palette', kind: 'touch', skill: 'Decisión e inhibición', how: 'Tocá el color con el que está pintada la palabra, no lo que dice.' },
  buscar: { name: 'Buscar números', icon: 'grid', kind: 'touch', skill: 'Atención', how: 'Tocá los números en orden, empezando por el 1. Cada error suma 2 segundos.' },
  cuentas: { name: 'Cuentas rápidas', icon: 'calc', kind: 'touch', skill: 'Atención y cálculo', how: 'Tocá el resultado correcto antes de que se termine el tiempo.' },
  fcolores: { name: 'Colores', icon: 'palette', kind: 'field', skill: 'Reacción', how: 'Poné un cono de cada color: rojo, azul, amarillo y verde. Van al del color que aparece.', voice: true },
  fsalir: { name: 'Salir o frenar', icon: 'light', kind: 'field', skill: 'Decisión e inhibición', how: 'Verde: salen. Rojo: quietos. Amarillo: trotan en el lugar.', voice: true },
  fflechas: { name: 'Flechas con engaño', icon: 'arrows', kind: 'field', skill: 'Decisión e inhibición', how: 'Con fondo negro van hacia donde apunta la flecha. Con fondo naranja, para el lado contrario.', voice: true },
  fpalabras: { name: 'Color o palabra', icon: 'palette', kind: 'field', skill: 'Decisión e inhibición', how: 'Con un cono de cada color, van al color con el que está pintada la palabra, no al que dice.' },
  fcuentas: { name: 'Cuentas y conos', icon: 'calc', kind: 'field', skill: 'Atención y cálculo', how: 'Poné 4 conos numerados del 1 al 4. Resuelven la cuenta y van al cono del resultado.', voice: true }
};
const SPEEDS = [['Lento', 4000, 6000], ['Medio', 2600, 4000], ['Rápido', 1600, 2500]], MINUTES = [1, 2, 3, 5];
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const any = a => a[rnd(0, a.length - 1)];
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const other = (list, x) => any(list.filter(y => y !== x));
const cfg = id => ({ lvl: 1, speed: 1, min: 2, voice: true, ...db.games.set[id] });
const setCfg = (id, o) => { db.games.set[id] = { ...cfg(id), ...o }; save(); };
const secs = (ms, d = 2) => (ms / 1000).toFixed(d).replace('.', ',') + ' s';
const scoreText = (g, x) => g === 'buscar' ? secs(x.ms, 1) : `${x.ok} de ${x.n}${x.ms ? ', ' + secs(x.ms) : ''}`;
const better = g => (a, b) => (g === 'buscar' ? 0 : b.ok - a.ok) || a.ms - b.ms;
const playerOf = id => db.games.players.find(p => p.id === id);
const scoresOf = (pid, g, lvl) => db.games.scores.filter(x => x.pid === pid && x.g === g && x.lvl === lvl).sort((a, b) => a.at - b.at);
function ranking(g, lvl) {
  const best = new Map(), cmp = better(g), ids = new Set(squad().map(p => p.id));
  for (const x of db.games.scores) if (x.g === g && x.lvl === lvl && ids.has(x.pid)) { const b = best.get(x.pid); if (!b || cmp(x, b) < 0) best.set(x.pid, x); }
  return [...best.values()].sort(cmp);
}
const dm = t => new Date(t).toLocaleDateString('es-AR', { day: 'numeric', month: 'numeric' });

/* ---------- Evolución ----------
   Un gráfico por medida (aciertos y tiempo nunca comparten eje). Un punto por partida, en orden. */
function lineChart(title, list, val, fmt, lo, hi) {
  const W = 340, H = 170, L = 44, R = 50, T = 14, B = 26, v = list.map(val);
  if (lo === undefined) { lo = Math.min(...v); hi = Math.max(...v); const pad = (hi - lo || hi || 1) * .15; lo = Math.max(0, lo - pad); hi += pad; }
  const x = i => L + (W - L - R) * i / (list.length - 1), y = n => T + (H - T - B) * (1 - (n - lo) / (hi - lo)), pts = list.map((s, i) => [+x(i).toFixed(1), +y(v[i]).toFixed(1), `${dm(s.at)}, ${hour(s.at)}: ${fmt(v[i])}`]), last = pts.at(-1);
  const grid = [lo, (lo + hi) / 2, hi].map(n => `<line x1="${L}" x2="${W - R}" y1="${y(n)}" y2="${y(n)}" class="gr"/><text x="${L - 6}" y="${y(n) + 4}" text-anchor="end">${fmt(n)}</text>`).join('');
  return `<figure class="chart"><figcaption>${title}</figcaption><div class="cw"><svg viewBox="0 0 ${W} ${H}" data-pts="${esc(JSON.stringify(pts))}" role="img" aria-label="${title}: de ${fmt(v[0])} a ${fmt(v.at(-1))} en ${list.length} partidas">${grid}
    <text x="${L}" y="${H - 6}">${dm(list[0].at)}</text>${dm(list[0].at) !== dm(list.at(-1).at) ? `<text x="${W - R}" y="${H - 6}" text-anchor="end">${dm(list.at(-1).at)}</text>` : ''}
    <line class="cross" y1="${T}" y2="${H - B}"/><polyline points="${pts.map(p => p[0] + ',' + p[1]).join(' ')}"/>${list.length <= 20 ? pts.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="4"/>`).join('') : `<circle cx="${last[0]}" cy="${last[1]}" r="4"/>`}
    <circle class="sel" r="6"/><text class="end" x="${last[0] + 9}" y="${last[1] + 4}">${fmt(v.at(-1))}</text></svg><div class="tip"></div></div></figure>`;
}
function chartPoint(e) {
  const s = e.target.closest?.('.chart svg'); document.querySelectorAll('.chart.on').forEach(c => { if (!s || !c.contains(s)) c.classList.remove('on'); }); if (!s) return;
  const b = s.getBoundingClientRect(), k = b.width / 340, px = (e.clientX - b.left) / k, p = JSON.parse(s.dataset.pts).reduce((a, q) => Math.abs(q[0] - px) < Math.abs(a[0] - px) ? q : a), f = s.closest('.chart'), t = f.querySelector('.tip');
  f.classList.add('on'); const c = s.querySelector('.cross'), d = s.querySelector('.sel'); c.setAttribute('x1', p[0]); c.setAttribute('x2', p[0]); d.setAttribute('cx', p[0]); d.setAttribute('cy', p[1]);
  t.textContent = p[2]; t.style.left = Math.min(b.width - t.offsetWidth / 2, Math.max(t.offsetWidth / 2, p[0] * k)) + 'px'; t.style.top = p[1] * k + 'px';
}
document.addEventListener('pointermove', chartPoint); document.addEventListener('pointerdown', chartPoint);
function evolution(id, list) {
  const buscar = id === 'buscar', best = [...list].sort(better(id))[0], cell = (t, x) => `<div><span>${t}</span><b class="num">${buscar ? secs(x.ms, 1) : `${x.ok} de ${x.n}`}</b>${!buscar && x.ms ? `<b class="num">${secs(x.ms)}</b>` : ''}</div>`;
  const timed = list.filter(x => x.ms), all = ui.allOf === id + list[0].lvl, rows = [...list].reverse().slice(0, all ? undefined : 8);
  return `<div class="tri">${cell('Primera', list[0])}${cell('Última', list.at(-1))}${cell('Mejor', best)}</div>
    ${list.length > 1 ? `<div class="charts">${buscar ? '' : lineChart('Aciertos', list, x => x.ok, n => String(Math.round(n)), 0, list.at(-1).n)}${timed.length > 1 ? lineChart(buscar ? 'Tiempo total (menos es mejor)' : 'Tiempo de respuesta (menos es mejor)', timed, x => x.ms, n => secs(n, buscar ? 1 : 2)) : ''}</div>` : '<p class="soft" style="margin-top:12px">Cuando juegue otra vez vas a ver acá el gráfico de su evolución.</p>'}
    <div class="lab">Todos los registros</div>${rows.map(x => `<div class="ex"><span>${dm(x.at)}<small>${hour(x.at)}</small></span><span class="t num" style="margin-left:auto;color:#fff">${scoreText(id, x)}</span><button class="ib" data-a="rmscore" data-id="${esc(x.id)}" aria-label="Borrar registro del ${dm(x.at)}, ${hour(x.at)}">${icon('trash')}</button></div>`).join('')}
    ${rows.length < list.length ? `<button class="btn" data-a="allscores" data-v="${id + list[0].lvl}">Ver los ${list.length} registros</button>` : ''}`;
}
const pickSeg = (label, key, list, cur) => `<div class="lab">${label}</div><div class="seg" role="group" aria-label="${label}">${list.map((t, i) => `<button data-a="gset" data-k="${key}" data-v="${i}" aria-pressed="${i === cur}">${t}</button>`).join('')}</div>`;

Object.assign(screens, {
  games() {
    const list = kind => `<div class="grid">${Object.entries(GAMES).filter(([, g]) => g.kind === kind).map(([k, g]) => `<button class="gcard ${kind}" data-a="game" data-v="${k}"><span class="tile">${icon(g.icon)}</span><span><b>${g.name}</b><span class="soft">${g.skill}</span></span></button>`).join('')}</div>`;
    const pl = squad().sort((a, b) => a.name.localeCompare(b.name, 'es'));
    return `<h1>Juegos</h1><h2>Jugadores de ${esc(team().name)}</h2><p class="soft">${pl.length ? 'Tocá un nombre para ver su evolución.' : 'Creá un perfil por jugador para guardar sus resultados y ver cómo evoluciona.'}</p>
      <div class="names">${pl.map(p => `<button data-a="player" data-id="${esc(p.id)}">${esc(p.name)}<span class="soft num">${db.games.scores.filter(x => x.pid === p.id).length}</span></button>`).join('')}<button class="new" data-a="newplayer">${icon('plus')}Nuevo jugador</button></div>
      <h2>Para tocar la pantalla</h2><p class="soft">De a un jugador. Mide aciertos y tiempo de respuesta.</p>${list('touch')}
      <h2>Para moverse en la cancha</h2><p class="soft">Apoyá el iPad donde todos lo vean. El grupo responde corriendo.</p>${list('field')}${nav()}`;
  },
  player() {
    const p = playerOf(ui.id), all = db.games.scores.filter(x => x.pid === p.id).sort((a, b) => a.at - b.at), days = new Set(all.map(x => ymd(new Date(x.at)))).size;
    const groups = []; for (const id of Object.keys(GAMES)) for (let l = 0; l < 3; l++) { const list = scoresOf(p.id, id, l); if (list.length) groups.push([id, l, list]); }
    const lastKey = all.length ? all.at(-1).g + all.at(-1).lvl : '', open = ui.openEvo ?? lastKey;
    return `<div class="bar"><button class="link" data-a="tab" data-v="games">${icon('left')}Juegos</button><button class="link danger" data-a="rmplayer">Eliminar</button></div>
    <label for="pl-name">Jugador</label><input id="pl-name" value="${esc(p.name)}" maxlength="40" autocomplete="off">
    <p class="soft" style="margin-top:12px">${all.length ? `${all.length} ${all.length === 1 ? 'partida' : 'partidas'} en ${days} ${days === 1 ? 'día' : 'días'}. Última: ${dm(all.at(-1).at)}.` : 'Todavía no jugó. Elegí un juego y después su nombre.'}</p>
    ${groups.map(([id, l, list]) => { const k = id + l, on = open === k; return `<section class="mod evo"><button class="mh" data-a="evo" data-v="${on ? '' : k}" aria-expanded="${on}"><span class="tile">${icon(GAMES[id].icon)}</span><span class="tx"><b>${GAMES[id].name}</b><span class="soft">Nivel ${LEVELS[l].toLowerCase()}, ${list.length} ${list.length === 1 ? 'vez' : 'veces'}</span></span><span class="ch">${icon('down')}</span></button>${on ? `<div class="mb">${evolution(id, list)}</div>` : ''}</section>`; }).join('')}${nav()}`;
  },
  game() {
    const id = ui.id, g = GAMES[id], c = cfg(id), touch = g.kind === 'touch', pl = squad().sort((a, b) => a.name.localeCompare(b.name, 'es')), top = touch ? ranking(id, c.lvl) : [];
    return `<div class="bar"><button class="link" data-a="tab" data-v="games">${icon('left')}Juegos</button></div>
    <div class="cols"><div><h1>${g.name}</h1><p class="how">${Array.isArray(g.how) ? g.how[c.lvl] : g.how}</p>
      ${touch ? `${pickSeg('Nivel', 'lvl', LEVELS, c.lvl)}<div class="lab">¿Quién juega?</div><div class="names">${pl.map(p => `<button data-a="who" data-id="${esc(p.id)}" aria-pressed="${p.id === db.games.player}">${esc(p.name)}</button>`).join('')}<button class="new" data-a="newplayer">${icon('plus')}Nuevo jugador</button></div>${playerOf(db.games.player) ? '' : '<p class="soft">Sin elegir un jugador se puede jugar, pero no se guarda.</p>'}`
      : `${pickSeg('Velocidad', 'speed', SPEEDS.map(x => x[0]), c.speed)}${pickSeg('Duración', 'min', MINUTES.map(m => m + ' min'), MINUTES.indexOf(c.min))}${g.voice ? `<label class="check"><input type="checkbox" id="g-voice" ${c.voice ? 'checked' : ''}>Decirlo también en voz alta</label>` : ''}`}
      <button class="btn go" style="margin-top:20px" data-a="play">${icon('play')}${touch ? 'Jugar' : 'Empezar'}</button></div>
      <div class="two">${touch ? `<h2>Mejores resultados, nivel ${LEVELS[c.lvl].toLowerCase()}</h2>${top.length ? `<div class="box">${top.map((x, i) => `<button class="ex" data-a="player" data-id="${esc(x.pid)}"><span>${i + 1}. ${esc(playerOf(x.pid)?.name)}</span><span class="t num">${scoreText(id, x)}</span></button>`).join('')}</div>` : '<p class="soft">Todavía no hay resultados guardados en este nivel.</p>'}` : ''}</div></div>${nav()}`;
  }
});

/* ---------- Motor ---------- */
const now = () => performance.now();
function later(fn, ms) { const p = ui.play, t = setTimeout(() => { p.timers.delete(t); if (ui.play === p) fn(); }, ms); p.timers.add(t); return t; }
function cancel(t) { clearTimeout(t); ui.play?.timers.delete(t); }
function stopGame() { ui.play?.timers.forEach(clearTimeout); ui.play = null; try { speechSynthesis.cancel(); } catch {} if (!db.live) unwake(); }
function say(t) { try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'es-AR'; u.rate = 1.05; speechSynthesis.speak(u); } catch {} }
const stage = (html, bg = '') => { const s = $('#stage'); s.style.background = bg; s.innerHTML = html; };
const prog = t => { $('#prog').textContent = t; };
function startGame(id) {
  const g = GAMES[id], c = cfg(id);
  ui.play = { id, g, c, timers: new Set(), i: 0, ok: 0, times: [], tap: null };
  const app = $('#app'); app.className = 'play'; app.innerHTML = `<div class="gbar"><button class="ib" data-a="gquit" aria-label="Salir del juego">${icon('close')}</button><span id="prog" class="num"></span></div><div id="stage" data-g="bg"></div>`;
  scrollTo(0, 0); wake(); if (g.voice && c.voice) say('Preparados');
  const count = n => { if (!n) return RUN[id](ui.play); stage(`<div class="cd num">${n}</div>`); if (g.kind === 'field') sound('tick'); later(() => count(n - 1), 1000); };
  count(g.kind === 'field' ? 5 : 3);
}
// Los toques se leen al apoyar el dedo, para medir bien el tiempo
const onTap = (e, el) => { const p = ui.play; if (p?.tap && el) { e.preventDefault(); p.tap(el.dataset.g, el); } };
document.addEventListener('pointerdown', e => { if (e.isPrimary && e.button === 0) onTap(e, e.target.closest?.('[data-g]')); });
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) onTap(e, e.target.closest?.('button[data-g]') || (ui.play && e.target === document.body ? $('#stage') : null)); });

// Un turno: muestra algo, espera la respuesta (o que se acabe el tiempo) y avisa cómo salió
function turn(p, total, limit, right, next, el = null) {
  const t0 = now(); let out;
  const end = (ok, node) => { p.tap = null; cancel(out); p.i++; if (ok) { p.ok++; p.times.push(now() - t0); } (node || $('#stage')).classList.add(ok ? 'good' : 'bad'); later(() => { $('#stage').className = ''; p.i < total ? next() : result(p, total); }, ok ? 260 : 650); };
  p.tap = (v, node) => { if (v !== 'bg') end(v === String(right), node); };
  if (limit) { out = later(() => { const n = document.querySelector(`#stage [data-g="${right}"]`); if (n) n.classList.add('hint'); end(false, el); }, limit); const b = $('#tbar'); if (b) b.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: limit, fill: 'forwards' }); }
}
const quiz = (q, opts, cls = '') => `<div class="quiz"><div class="q num">${q}</div><div class="tb"><i id="tbar"></i></div><div class="opts ${cls}">${opts.map(([v, t]) => `<button data-g="${v}">${t}</button>`).join('')}</div></div>`;
function sumOp(lvl) {
  if (lvl === 0) { const a = rnd(1, 10), b = rnd(1, 10); return [`${a} + ${b}`, a + b]; }
  if (lvl === 2 && Math.random() < .5) { const a = rnd(3, 9), b = rnd(3, 9); return [`${a} × ${b}`, a * b]; }
  const max = lvl === 2 ? 60 : 30, a = rnd(8, max), b = rnd(3, lvl === 2 ? 39 : 15); return Math.random() < .5 || b > a ? [`${a} + ${b}`, a + b] : [`${a} − ${b}`, a - b];
}

const RUN = {
  reaccion(p) {
    const total = 12, lvl = p.c.lvl, fail = msg => { p.tap = null; p.i++; stage(`<div class="msg">${msg}</div>`, '#5a1518'); later(round, 900); };
    const round = () => {
      if (p.i >= total) return result(p, total);
      prog(`${p.i + 1} de ${total}`); stage('<div class="msg wait">Esperá…</div>');
      let wait; p.tap = () => { cancel(wait); fail('Antes de tiempo'); };
      wait = later(() => {
        const decoy = lvl === 2 && Math.random() < .3, pos = lvl ? `left:${rnd(14, 86)}%;top:${rnd(16, 84)}%` : 'left:50%;top:50%', t0 = now();
        stage(`<button class="dot ${decoy ? 'blue' : ''} l${lvl}" data-g="dot" style="${pos}" aria-label="Círculo"></button>`);
        const out = later(() => decoy ? round() : fail('Muy lento'), decoy ? 1000 : 2500);
        p.tap = v => { if (v !== 'dot') return; cancel(out); if (decoy) return fail('Azul no'); p.tap = null; p.i++; p.ok++; const t = now() - t0; p.times.push(t); stage(`<div class="msg num">${secs(t)}</div>`); later(round, 600); };
      }, rnd(900, 2800));
    }; round();
  },
  semaforo(p) {
    const total = 24, show = [1300, 950, 700][p.c.lvl], list = shuffle(Array.from({ length: total }, (_, i) => i >= 7));
    const round = () => {
      if (p.i >= total) return result(p, total);
      prog(`${p.i + 1} de ${total}`); stage('');
      later(() => {
        const green = list[p.i], t0 = now(); stage(`<div class="light ${green ? 'g' : 'r'}">${icon(green ? 'check' : 'close')}</div>`);
        const end = ok => { p.tap = null; cancel(out); p.i++; if (ok) p.ok++; $('#stage').classList.add(ok ? 'good' : 'bad'); later(() => { $('#stage').className = ''; round(); }, ok ? 180 : 500); };
        const out = later(() => end(!green), show);
        p.tap = () => { if (green) p.times.push(now() - t0); end(green); };
      }, rnd(350, 900));
    }; round();
  },
  palabras(p) {
    const total = 20, round = () => {
      const ink = any(COLORS), word = Math.random() < .8 ? other(COLORS, ink) : ink; prog(`${p.i + 1} de ${total}`);
      stage(quiz(`<span style="color:${ink[1]}">${word[0].toUpperCase()}</span>`, COLORS.map(c => [c[0], c[0]])));
      turn(p, total, [5000, 3000, 1800][p.c.lvl], ink[0], round);
    }; round();
  },
  cuentas(p) {
    const total = 15, round = () => {
      const [q, r] = sumOp(p.c.lvl), set = new Set([r]); while (set.size < 4) { const x = r + any([-10, -3, -2, -1, 1, 2, 3, 10]); if (x >= 0) set.add(x); }
      prog(`${p.i + 1} de ${total}`); stage(quiz(q, shuffle([...set]).map(x => [x, x]), 'n')); turn(p, total, [9000, 7000, 7000][p.c.lvl], r, round);
    }; round();
  },
  buscar(p) {
    const n = 4 + p.c.lvl, total = n * n, t0 = now(); let next = 1, bad = 0;
    stage(`<div class="sch" style="--n:${n}">${shuffle(Array.from({ length: total }, (_, i) => i + 1)).map(x => `<button class="num" data-g="${x}">${x}</button>`).join('')}</div>`); prog('Buscá el 1');
    p.tap = (v, el) => {
      if (v === 'bg' || +v < next) return;
      if (+v !== next) { bad++; el.classList.remove('bad'); void el.offsetWidth; el.classList.add('bad'); return; }
      if (p.c.lvl < 2) el.classList.add('hit'); // en difícil no se marcan los que ya encontró
      if (++next > total) { p.ok = total; p.bad = bad; p.ms = now() - t0 + bad * 2000; return result(p, total); }
      prog(`Buscá el ${next}`);
    };
  },
  fcolores: p => field(p, () => { const c = any(COLORS); return { bg: c[1], html: `<div class="word" style="color:${c[0] === 'Amarillo' ? '#1a1500' : '#fff'}">${c[0]}</div>`, say: c[0] }; }),
  fsalir: p => field(p, () => { const [bg, t, ink] = any([['#1a9a43', 'SALIR', '#fff'], ['#1a9a43', 'SALIR', '#fff'], ['#d81f27', 'QUIETOS', '#fff'], ['#ffd21f', 'EN EL LUGAR', '#1a1500']]); return { bg, html: `<div class="word" style="color:${ink}">${t}</div>`, say: t.toLowerCase() }; }),
  fflechas: p => field(p, () => { const [t, deg] = any([['arriba', 0], ['derecha', 90], ['abajo', 180], ['izquierda', 270]]), opp = Math.random() < .4; return { bg: opp ? '#ff7a1a' : '#000', html: `<div class="arrow" style="transform:rotate(${deg}deg);color:${opp ? '#1c0d03' : '#fff'}">${icon('up')}</div>`, say: (opp ? 'contrario, ' : '') + t }; }),
  fpalabras: p => field(p, () => { const ink = any(COLORS), w = Math.random() < .8 ? other(COLORS, ink) : ink; return { bg: '#0b0e14', html: `<div class="word" style="color:${ink[1]}">${w[0].toUpperCase()}</div>` }; }),
  fcuentas: p => field(p, () => { const r = rnd(1, 4), plus = r > 1 && Math.random() < .3, b = plus ? rnd(1, r - 1) : rnd(1, 9), a = plus ? r - b : r + b; return { bg: '#0b0e14', html: `<div class="word num" style="color:#fff">${a} ${plus ? '+' : '−'} ${b}</div>`, say: `${a} ${plus ? 'más' : 'menos'} ${b}` }; })
};
function field(p, make) {
  const [, lo, hi] = SPEEDS[p.c.speed], until = now() + p.c.min * 60000; let prev = '';
  const clockTick = () => { prog(clock(Math.ceil(Math.max(0, until - now()) / 1000))); later(clockTick, 250); }; clockTick();
  const round = () => {
    if (now() >= until) { sound('end'); p.timers.forEach(clearTimeout); p.timers.clear(); prog(''); return stage(`<div class="res"><h1>¡Terminó!</h1><p>${p.i} estímulos en ${p.c.min} min</p><div class="row"><button class="btn go" data-a="play">Repetir</button><button class="btn" data-a="gquit">Volver</button></div></div>`); }
    let x = make(); for (let k = 0; k < 2 && x.html + x.bg === prev; k++) x = make(); prev = x.html + x.bg; // pocas repeticiones seguidas
    const gap = rnd(lo, hi); p.i++; stage(x.html, x.bg); if (x.say && p.c.voice) say(x.say); else sound('tick');
    later(() => stage(''), gap * .7); later(round, gap);
  }; round();
}
function result(p, n) {
  p.tap = null; prog('');
  const ms = Math.round(p.ms ?? (p.times.length ? p.times.reduce((a, b) => a + b, 0) / p.times.length : 0)), x = { id: uid(), g: p.id, lvl: p.c.lvl, pid: playerOf(db.games.player)?.id || '', ok: p.ok, n, ms, at: Date.now() }, who = playerOf(x.pid);
  const old = ranking(p.id, p.c.lvl).find(y => y.pid === x.pid);
  if (who) { db.games.scores.push(x); save(); }
  const rec = who && old && better(p.id)(x, old) < 0;
  stage(`<div class="res"><h1>${who ? esc(who.name) : 'Resultado'}</h1><div class="two-n">${p.id === 'buscar' ? `<div><span class="num">${secs(ms, 1)}</span>Tiempo</div><div><span class="num">${p.bad}</span>Errores</div>` : `<div><span class="num">${p.ok} de ${n}</span>Aciertos</div><div><span class="num">${ms ? secs(ms) : '-'}</span>Tiempo de respuesta</div>`}</div>
    <p>${rec ? '¡Tu mejor resultado!' : who ? (old ? 'Tu mejor: ' + scoreText(p.id, old) : 'Resultado guardado') : 'Sin jugador elegido, no se guardó.'}</p><button class="btn go" data-a="play">Jugar otra vez</button><button class="btn" data-a="gquit">Cambiar jugador</button>${who ? `<button class="btn" data-a="player" data-id="${esc(who.id)}">Ver evolución</button>` : ''}</div>`);
  // Evita que un toque de más, al terminar, apriete un botón sin querer
  const btns = document.querySelectorAll('#stage .btn'); btns.forEach(b => b.disabled = true); later(() => btns.forEach(b => b.disabled = false), 700);
}
Object.assign(actions, {
  game: e => go('game', e.v),
  gset(e) { const v = +e.v; setCfg(ui.id, { [e.k]: e.k === 'min' ? MINUTES[v] : v }); render(); },
  play() { const id = ui.id; if (ui.play) stopGame(); startGame(id); },
  gquit() { stopGame(); render(); scrollTo(0, 0); },
  who(e) { db.games.player = e.id === db.games.player ? '' : e.id; save(); render(); },
  player(e) { ui.openEvo = undefined; go('player', e.id); },
  newplayer() {
    openSheet({ mode: 'player', title: 'Nuevo jugador', data: { name: '' }, save: d => {
      const name = d.name.trim().slice(0, 40); if (!name) return toast('Escribí un nombre.');
      let p = squad().find(x => sameName(x.name, name)); if (p) toast('Ese jugador ya existe.'); else db.games.players.push(p = { id: uid(), team: db.team, name });
      db.games.player = p.id;
    } }); $('#d-name').focus();
  },
  evo(e) { ui.openEvo = e.v; render(); },
  allscores(e) { ui.allOf = e.v; render(); },
  rmscore(e) { if (!confirm('¿Borrar este registro?')) return; const x = db.games.scores.find(y => y.id === e.id); ui.openEvo = x.g + x.lvl; db.games.scores = db.games.scores.filter(y => y !== x); save(); render(); },
  rmplayer() {
    const p = playerOf(ui.id), n = db.games.scores.filter(x => x.pid === p.id).length; if (!confirm(`¿Eliminar a ${p.name} y sus ${n} registros? No se puede deshacer.`)) return;
    db.games.players = db.games.players.filter(x => x !== p); db.games.scores = db.games.scores.filter(x => x.pid !== p.id); if (db.games.player === p.id) db.games.player = ''; save(); go('games');
  }
});
document.addEventListener('change', e => {
  const t = e.target; if (t.id === 'g-voice') setCfg(ui.id, { voice: t.checked });
  if (t.id !== 'pl-name') return;
  const p = playerOf(ui.id), v = t.value.trim();
  if (!v || squad().some(x => x !== p && sameName(x.name, v))) { t.value = p.name; return toast(v ? 'Ya hay un jugador con ese nombre.' : 'El nombre no puede quedar vacío.'); }
  p.name = v; save();
});
