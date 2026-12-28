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
function ranking(g, lvl) {
  const best = new Map(), cmp = better(g);
  for (const x of db.games.scores) if (x.g === g && x.lvl === lvl) { const k = x.p.toLowerCase(), b = best.get(k); if (!b || cmp(x, b) < 0) best.set(k, x); }
  return [...best.values()].sort(cmp);
}
const pickSeg = (label, key, list, cur) => `<div class="lab">${label}</div><div class="seg" role="group" aria-label="${label}">${list.map((t, i) => `<button data-a="gset" data-k="${key}" data-v="${i}" aria-pressed="${i === cur}">${t}</button>`).join('')}</div>`;

Object.assign(screens, {
  games() {
    const list = kind => `<div class="grid">${Object.entries(GAMES).filter(([, g]) => g.kind === kind).map(([k, g]) => `<button class="gcard ${kind}" data-a="game" data-v="${k}"><span class="tile">${icon(g.icon)}</span><span><b>${g.name}</b><span class="soft">${g.skill}</span></span></button>`).join('')}</div>`;
    return `<h1>Juegos</h1><h2>Para tocar la pantalla</h2><p class="soft">De a un jugador. Mide aciertos y tiempo de respuesta.</p>${list('touch')}
      <h2>Para moverse en la cancha</h2><p class="soft">Apoyá el iPad donde todos lo vean. El grupo responde corriendo.</p>${list('field')}${nav()}`;
  },
  game() {
    const id = ui.id, g = GAMES[id], c = cfg(id), touch = g.kind === 'touch', names = [...new Set(db.games.scores.map(x => x.p).reverse())].slice(0, 30), top = touch ? ranking(id, c.lvl) : [];
    return `<div class="bar"><button class="link" data-a="tab" data-v="games">${icon('left')}Juegos</button></div>
    <div class="cols"><div><h1>${g.name}</h1><p class="how">${Array.isArray(g.how) ? g.how[c.lvl] : g.how}</p>
      ${touch ? `${pickSeg('Nivel', 'lvl', LEVELS, c.lvl)}<label for="g-name">Jugador</label><input id="g-name" value="${esc(db.games.player)}" placeholder="Nombre, para guardar el resultado" autocomplete="off" list="g-names"><datalist id="g-names">${names.map(n => `<option value="${esc(n)}">`).join('')}</datalist>`
      : `${pickSeg('Velocidad', 'speed', SPEEDS.map(x => x[0]), c.speed)}${pickSeg('Duración', 'min', MINUTES.map(m => m + ' min'), MINUTES.indexOf(c.min))}${g.voice ? `<label class="check"><input type="checkbox" id="g-voice" ${c.voice ? 'checked' : ''}>Decirlo también en voz alta</label>` : ''}`}
      <button class="btn go" style="margin-top:20px" data-a="play">${icon('play')}${touch ? 'Jugar' : 'Empezar'}</button></div>
      <div class="two">${touch ? `<h2>Mejores resultados, nivel ${LEVELS[c.lvl].toLowerCase()}</h2>${top.length ? `<div class="box">${top.map((x, i) => `<div class="ex"><span>${i + 1}. ${esc(x.p)}</span><span class="t num">${scoreText(id, x)}</span></div>`).join('')}</div><button class="link danger" data-a="gclear">Borrar estos resultados</button>` : '<p class="soft">Todavía no hay resultados guardados en este nivel.</p>'}` : ''}</div></div>${nav()}`;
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
  const ms = Math.round(p.ms ?? (p.times.length ? p.times.reduce((a, b) => a + b, 0) / p.times.length : 0)), x = { id: uid(), g: p.id, lvl: p.c.lvl, p: db.games.player, ok: p.ok, n, ms, date: ymd() };
  const old = ranking(p.id, p.c.lvl).find(y => y.p.toLowerCase() === x.p.toLowerCase());
  if (x.p) { db.games.scores.push(x); save(); }
  const rec = x.p && old && better(p.id)(x, old) < 0;
  stage(`<div class="res"><h1>${esc(x.p) || 'Resultado'}</h1><div class="two-n">${p.id === 'buscar' ? `<div><span class="num">${secs(ms, 1)}</span>Tiempo</div><div><span class="num">${p.bad}</span>Errores</div>` : `<div><span class="num">${p.ok} de ${n}</span>Aciertos</div><div><span class="num">${ms ? secs(ms) : '-'}</span>Tiempo de respuesta</div>`}</div>
    <p>${rec ? '¡Tu mejor resultado!' : x.p ? (old ? 'Tu mejor: ' + scoreText(p.id, old) : 'Resultado guardado') : 'Sin nombre, no se guardó.'}</p><button class="btn go" data-a="play">Jugar otra vez</button><button class="btn" data-a="gquit">Cambiar jugador o ver resultados</button></div>`);
  // Evita que un toque de más, al terminar, apriete un botón sin querer
  const btns = document.querySelectorAll('#stage .btn'); btns.forEach(b => b.disabled = true); later(() => btns.forEach(b => b.disabled = false), 700);
}
Object.assign(actions, {
  game: e => go('game', e.v),
  gset(e) { const v = +e.v; setCfg(ui.id, { [e.k]: e.k === 'min' ? MINUTES[v] : v }); render(); },
  play() { const id = ui.id; if (ui.play) stopGame(); startGame(id); },
  gquit() { stopGame(); render(); scrollTo(0, 0); },
  gclear() { const l = cfg(ui.id).lvl; if (!confirm(`¿Borrar los resultados de ${GAMES[ui.id].name} en nivel ${LEVELS[l].toLowerCase()}?`)) return; db.games.scores = db.games.scores.filter(x => x.g !== ui.id || x.lvl !== l); save(); render(); }
});
document.addEventListener('input', e => { if (e.target.id === 'g-name') { db.games.player = e.target.value.trim(); save(); } });
document.addEventListener('change', e => { if (e.target.id === 'g-voice') setCfg(ui.id, { voice: e.target.checked }); });
