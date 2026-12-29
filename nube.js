'use strict';
/* Sincronización con Firebase.
   La app siempre trabaja con los datos del aparato (db). Acá se comparan con lo último que se sabe que
   está en la nube (shadow: una huella de cada campo), se suben las diferencias y se bajan las ajenas.
   Si no hay internet, las diferencias quedan pendientes y se suben cuando vuelve la conexión. */
const FB = { apiKey: 'AIzaSyC6wE3GqQgj9iUnFawPp2G7a13K0iWBZw8', authDomain: 'fir-d-e-535cd.firebaseapp.com', projectId: 'fir-d-e-535cd', storageBucket: 'fir-d-e-535cd.firebasestorage.app', messagingSenderId: '262288131176', appId: '1:262288131176:web:3e858adeaf249e601767dd' };
const CK = 'sde-nube', COLS = ['teams', 'sessions', 'players', 'meta'];
const cloud = { state: 'off', email: '', uid: '', shadow: {}, first: true, at: 0, latest: {}, inflight: new Map(), stops: [], stale: false };
try { const c = JSON.parse(localStorage.getItem(CK)); if (c) Object.assign(cloud, { uid: c.uid || '', email: c.email || '', shadow: c.shadow || {}, first: c.first !== false, on: !!c.on, at: c.at || 0, rev: c.rev || '' }); } catch {}
// La marca (rev) se guarda junto con los datos. Si no coincide, este aparato perdió datos o no pudo guardarlos:
// se vuelve a juntar todo, para no confundirlo con algo borrado a propósito y borrarlo también de la nube.
try { if (!cloud.first && JSON.parse(localStorage.getItem(KEY))?.rev !== cloud.rev) cloud.first = true; } catch { cloud.first = true; }
const keep = () => { try { localStorage.setItem(CK, JSON.stringify({ uid: cloud.uid, email: cloud.email, shadow: cloud.shadow, first: cloud.first, on: cloud.on, at: cloud.at, rev: cloud.rev })); } catch { toast('No queda lugar para guardar en este aparato.'); } };

/* ---------- Huellas y documentos ---------- */
const canon = v => Array.isArray(v) ? '[' + v.map(canon).join() + ']' : v && typeof v === 'object' ? '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canon(v[k])).join() + '}' : JSON.stringify(v) ?? 'null';
function hash(v) { // cyrb53
  const s = canon(v); let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
const hashes = f => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, hash(v)]));
const isScore = k => k.startsWith('scores/');
// Los resultados van dentro del documento de su jugador, en forma compacta, para gastar pocas lecturas
const packScore = x => [x.g, x.lvl, x.ok, x.n, x.ms, x.at].join('|');
const openScore = (id, pid, t) => { const [g, lvl, ok, n, ms, at] = String(t).split('|'); return { id, pid, g, lvl: int(lvl, 0, 2, 1), ok: int(ok, 0, 999, 0), n: int(n, 1, 999, 1), ms: int(ms, 0, 9999999, 0), at: Number(at) || 0 }; };
function localDocs() {
  const out = new Map(), without = ({ id, ...r }) => r;
  db.teams.forEach(t => out.set('teams/' + t.id, without(t)));
  db.sessions.forEach(s => { if (s.rec || count(s) || s.name || s.notes) out.set('sessions/' + s.id, without(s)); });
  db.games.players.forEach(p => out.set('players/' + p.id, { name: p.name, team: p.team }));
  db.games.scores.forEach(x => { const d = out.get('players/' + x.pid); if (d) d['scores/' + x.id] = packScore(x); });
  out.set('meta/lib', { ...db.lib });
  return out;
}
const flat = d => { const { scores, ...r } = d; for (const [k, v] of Object.entries(scores || {})) r['scores/' + k] = v; return r; };
// Escribe en db un documento que viene de la nube
function putLocal(path, f) {
  const [col, id] = path.split('/');
  const into = (list, x) => { const y = list.find(z => z.id === id); if (y) Object.assign(y, x); else list.push(x); };
  if (col === 'teams') into(db.teams, cleanTeams([{ ...f, id }])[0]);
  if (col === 'sessions') into(db.sessions, cleanSession({ ...f, id }));
  if (col === 'meta') db.lib = cleanLib(f, true);
  if (col === 'players') {
    into(db.games.players, { id, team: String(f.team || ''), name: String(f.name || 'Jugador') });
    db.games.scores = db.games.scores.filter(x => x.pid !== id).concat(Object.keys(f).filter(isScore).map(k => openScore(k.slice(7), id, f[k]))).sort((a, b) => a.at - b.at);
  }
}
function dropLocal(path) {
  const [col, id] = path.split('/'), not = x => x.id !== id;
  if (col === 'teams') db.teams = db.teams.filter(not);
  if (col === 'sessions') db.sessions = db.sessions.filter(not);
  if (col === 'players') { db.games.players = db.games.players.filter(not); db.games.scores = db.games.scores.filter(x => x.pid !== id); }
}

/* ---------- Subir ---------- */
let pushT;
window.onSaved = () => { if (cloud.state !== 'off') { clearTimeout(pushT); pushT = setTimeout(push, 700); } };
function push() {
  if (cloud.first || !cloud.fs) return;
  const { sdk, fs } = cloud, L = localDocs(), jobs = [];
  for (const [path, f] of L) {
    const S = cloud.shadow[path] || {}, h = hashes(f), key = hash(h); if (cloud.inflight.get(path) === key) continue;
    const up = Object.keys(f).filter(k => h[k] !== S[k]), del = Object.keys(S).filter(k => isScore(k) && !(k in f)); if (!up.length && !del.length) continue;
    const data = {}, fields = [];
    for (const k of [...up, ...del]) { const v = k in f ? JSON.parse(JSON.stringify(f[k])) : sdk.deleteField(); if (isScore(k)) { (data.scores ||= {})[k.slice(7)] = v; fields.push(new sdk.FieldPath('scores', k.slice(7))); } else { data[k] = v; fields.push(new sdk.FieldPath(k)); } }
    jobs.push({ path, key, run: b => b.set(ref(path), data, { mergeFields: fields }) });
  }
  for (const path of Object.keys(cloud.shadow)) if (!L.has(path) && cloud.inflight.get(path) !== 'del') jobs.push({ path, key: 'del', run: b => b.delete(ref(path)) });
  for (let i = 0; i < jobs.length; i += 100) {
    const part = jobs.slice(i, i + 100), b = sdk.writeBatch(fs); part.forEach(j => { j.run(b); cloud.inflight.set(j.path, j.key); });
    const done = () => part.forEach(j => { if (cloud.inflight.get(j.path) === j.key) cloud.inflight.delete(j.path); });
    b.commit().then(() => { part.forEach(j => { if (j.key === 'del') delete cloud.shadow[j.path]; }); done(); cloud.at = Date.now(); keep(); status(); }, e => { done(); fail(e); });
  }
  status();
}
const ref = path => cloud.sdk.doc(cloud.fs, 'users', cloud.uid, ...path.split('/'));

/* ---------- Bajar ---------- */
// No se tocan los datos mientras la persona está escribiendo, eligiendo ejercicios o jugando
const busy = () => !!(sheet || ui.pick || ui.play || document.activeElement?.matches('input,textarea,select'));
function pull() {
  if (busy()) { cloud.stale = true; return; } cloud.stale = false;
  if (COLS.some(c => !cloud.latest[c])) return;
  if (cloud.first) firstSync(); else {
    let changed = false; const L = localDocs(); // lo que todavía no se subió se respeta
    for (const col of COLS) changed = reconcile(col, cloud.latest[col], L) || changed;
    if (changed) refresh();
  }
  cloud.at = Date.now(); db.rev = cloud.rev = uid(); if (saveQuiet()) keep(); push(); status();
}
function reconcile(col, snap, L) {
  let changed = false; const seen = new Set();
  for (const { path, data, pending } of snap) {
    seen.add(path); if (pending) continue;
    const R = flat(data), h = hashes(R), S = cloud.shadow[path], f = L.get(path);
    cloud.shadow[path] = h;
    if (!f) { if (!S) { putLocal(path, R); changed = true; } continue; } // si lo borraron acá, push() lo borra allá
    const lh = hashes(f), out = { ...R }; let dif = false;
    for (const k of new Set([...Object.keys(R), ...Object.keys(f)])) {
      const mine = k in f && (S ? lh[k] !== S[k] : isScore(k) && !(k in R)), gone = !(k in f) && S && isScore(k) && k in S; // cambiado o borrado acá y sin subir
      if (mine) out[k] = f[k]; else if (gone) delete out[k]; else if (!(k in R) && !isScore(k)) out[k] = f[k];
      if ((k in out ? hash(out[k]) : '') !== (lh[k] || '')) dif = true;
    }
    if (dif) { putLocal(path, out); changed = true; }
  }
  for (const path of Object.keys(cloud.shadow)) if (path.startsWith(col + '/') && !seen.has(path)) {
    const S = cloud.shadow[path], f = L.get(path); delete cloud.shadow[path];
    if (!f) continue;
    const lh = hashes(f), dirty = Object.keys(f).some(k => lh[k] !== S[k]);
    if (dirty || path === 'sessions/' + db.live?.id || col === 'meta') continue; // tiene cambios propios: se vuelve a subir
    dropLocal(path); changed = true;
  }
  return changed;
}
// Primera vez en este aparato: junta lo de acá con lo de la nube sin borrar nada
function firstSync() {
  try { localStorage.setItem(KEY + '-antes-nube', localStorage.getItem(KEY)); } catch {}
  const mineDb = { teams: db.teams, sessions: db.sessions, players: db.games.players, scores: db.games.scores, lib: db.lib }, all = COLS.flatMap(c => cloud.latest[c]), has = new Set(all.map(d => d.path)), empty = !all.some(d => d.path.startsWith('teams/'));
  cloud.shadow = {}; db.teams = []; db.sessions = []; db.games.players = []; db.games.scores = [];
  for (const d of all) { const f = flat(d.data); cloud.shadow[d.path] = hashes(f); putLocal(d.path, f); }
  const to = {}, used = id => mineDb.sessions.some(s => s.team === id && (s.rec || count(s))) || mineDb.players.some(p => p.team === id);
  for (const t of mineDb.teams) {
    let y = db.teams.find(z => z.id === t.id) || db.teams.find(z => sameName(z.name, t.name));
    if (!y) { if (!empty && TEAMS.some(z => z.id === t.id) && !used(t.id)) continue; db.teams.push(y = t); } else y.img ||= t.img;
    to[t.id] = y.id;
  }
  for (const s of mineDb.sessions) {
    s.team = to[s.team] || ''; const i = db.sessions.findIndex(x => x.id === s.id);
    if (i < 0) db.sessions.push(s); else if ((s.rec && !db.sessions[i].rec) || s.id === db.live?.id) db.sessions[i] = s;
  }
  addPlayers(mineDb.players.map(p => ({ ...p, team: to[p.team] || '' })), mineDb.scores);
  for (const m of MK) db.lib[m] = [...new Set([...(has.has('meta/lib') ? db.lib[m] : []), ...mineDb.lib[m]])];
  db.team = to[db.team] || db.team; if (!playerOf(db.games.player)) db.games.player = '';
  cloud.first = false; refresh(); toast('Listo, este aparato ya comparte los datos');
}
const saveQuiet = () => { const f = window.onSaved; window.onSaved = null; let ok = save(); if (!ok) { localStorage.removeItem(KEY + '-antes-nube'); ok = save(); } window.onSaved = f; return ok; };
function refresh() {
  if ((ui.tab === 'done' && !find(ui.id)?.rec) || (ui.tab === 'player' && !playerOf(ui.id))) { ui.tab = ui.tab === 'done' ? 'hist' : 'games'; ui.id = null; }
  render();
}
setInterval(() => { if (cloud.stale && !busy()) pull(); }, 1000);

/* ---------- Conexión ---------- */
async function connect() {
  if (cloud.sdk) return; const sdk = await import('./vendor/firebase.js'), emu = window.SDE_EMU, app = sdk.initializeApp(emu ? { ...FB, projectId: 'demo-sde' } : FB);
  const auth = sdk.initializeAuth(app, { persistence: [sdk.indexedDBLocalPersistence, sdk.browserLocalPersistence] }), fs = sdk.initializeFirestore(app, { localCache: sdk.memoryLocalCache() });
  if (emu) { sdk.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); sdk.connectFirestoreEmulator(fs, '127.0.0.1', 8085); }
  Object.assign(cloud, { sdk, auth, fs });
  sdk.onAuthStateChanged(auth, u => u ? listen(u) : quiet());
}
function quiet() { cloud.stops.forEach(f => f()); cloud.stops = []; cloud.latest = {}; cloud.inflight.clear(); cloud.state = 'off'; status(); }
function listen(u) {
  quiet(); if (cloud.uid !== u.uid) Object.assign(cloud, { uid: u.uid, shadow: {}, first: true });
  Object.assign(cloud, { email: u.email, on: true, state: 'wait', error: '' }); keep(); status();
  for (const c of COLS) cloud.stops.push(cloud.sdk.onSnapshot(cloud.sdk.collection(cloud.fs, 'users', u.uid, c), { includeMetadataChanges: true }, s => {
    if (s.metadata.fromCache) { cloud.state = 'wait'; return status(); } // sin conexión: se espera lo del servidor
    cloud.latest[c] = s.docs.map(d => ({ path: c + '/' + d.id, data: d.data(), pending: d.metadata.hasPendingWrites })); cloud.state = 'ok'; pull();
  }, fail));
}
function fail(e) { console.warn('nube', e?.code); cloud.state = 'error'; cloud.error = e?.code === 'permission-denied' ? 'Firebase no dio permiso. Revisá las reglas de Firestore.' : 'No se pudo sincronizar. Tus datos siguen en este aparato.'; status(); }
const cloudText = () => !cloud.on ? 'Sin conectar' : cloud.state === 'error' ? cloud.error : cloud.state !== 'ok' ? 'Sin conexión. Los cambios se suben cuando vuelva internet.' : cloud.inflight.size ? 'Subiendo cambios…' : 'Todo al día';
function status() { document.querySelectorAll('[data-cloud]').forEach(e => { e.textContent = cloudText(); }); }
const authError = c => ({ 'auth/invalid-credential': 'El mail o la contraseña no coinciden.', 'auth/wrong-password': 'El mail o la contraseña no coinciden.', 'auth/user-not-found': 'El mail o la contraseña no coinciden.', 'auth/invalid-email': 'Ese mail no es válido.', 'auth/too-many-requests': 'Demasiados intentos. Esperá unos minutos.', 'auth/network-request-failed': 'No hay conexión a internet.', 'auth/configuration-not-found': 'Falta activar Authentication en Firebase.', 'auth/operation-not-allowed': 'Falta activar “Correo electrónico/contraseña” en Firebase.' })[c] || 'No se pudo entrar. Probá de nuevo.';
Object.assign(actions, {
  login() { openSheet({ mode: 'login', title: 'Compartir entre aparatos', data: { name: '' } }); connect().catch(() => {}); },
  async forgot() {
    const m = $('#c-mail').value.trim(); if (!m) return loginMsg('Escribí tu mail arriba y volvé a tocar.');
    try { await connect(); await cloud.sdk.sendPasswordResetEmail(cloud.auth, m); loginMsg('Si ese mail tiene usuario, te llega un correo para cambiar la contraseña.'); } catch (e) { loginMsg(authError(e?.code)); }
  },
  async logout() {
    if (!confirm('¿Dejar de compartir en este aparato? Los datos quedan guardados acá, pero no se van a actualizar.')) return;
    cloud.on = false; quiet(); keep(); try { await connect(); await cloud.sdk.signOut(cloud.auth); } catch {} render();
  }
});
const loginMsg = t => { const e = $('#c-msg'); if (e) e.textContent = t; };
document.addEventListener('submit', async e => {
  if (e.target.dataset.form !== 'login') return; const b = e.target.querySelector('.go'); b.disabled = true; loginMsg('Conectando…');
  try { await connect(); await cloud.sdk.signInWithEmailAndPassword(cloud.auth, $('#c-mail').value.trim(), $('#c-pass').value); if (sheet?.mode === 'login') closeSheet(); render(); toast('Conectado. Juntando los datos…'); }
  catch (x) { loginMsg(authError(x?.code)); b.disabled = false; }
});
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { clearTimeout(pushT); push(); } });
if (cloud.on) connect().catch(() => { cloud.state = 'wait'; status(); });
window.addEventListener('online', () => { if (cloud.on && !cloud.sdk) connect().catch(() => {}); });
