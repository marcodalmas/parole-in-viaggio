{
  const $ = id => document.getElementById(id), PER = 10, KEY = 'parole-in-viaggio';
  const PERS = PERSONAGGI; // [file, nome] da personaggi.js
  const img = a => `img/v_${PERS.some(p => p[0] === a) ? a : PERS[0][0]}.webp`;
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const oggi = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  let LIV = [], S = { cur: null, suono: true, g: [] };

  // ---------- salvataggio: subito sul telefono, poi in automatico sugli altri dispositivi ----------
  try { const x = JSON.parse(localStorage.getItem(KEY)); if (x && Array.isArray(x.g)) S = x; } catch { }
  const vivi = () => S.g.filter(p => !p.del), io = () => vivi().find(p => p.id === S.cur);
  let ref = null, pronto = false, remoto = '', scrive = false, timer = 0;
  const locale = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { } };
  const salva = () => { const p = io(); if (p) p.ts = Date.now(); locale(); clearTimeout(timer); timer = setTimeout(spedisci, 700); };
  const firma = g => JSON.stringify([...g].sort((a, b) => a.id < b.id ? -1 : 1).map(p => [p.id, p.lv, p.ts, !!p.del]));
  async function spedisci() {
    if (!ref || !pronto || scrive || firma(S.g) === remoto) return; scrive = true; const f = firma(S.g);
    try { await ref.set({ g: JSON.parse(JSON.stringify(S.g)) }); remoto = f; } catch { } scrive = false;
    if (firma(S.g) !== f) { clearTimeout(timer); timer = setTimeout(spedisci, 1500); }
  }
  const migliore = (a, b) => !a ? b : !b ? a : a.del ? a : b.del ? b : a.lv !== b.lv ? (a.lv > b.lv ? a : b) : (a.ts || 0) >= (b.ts || 0) ? a : b;
  function unisci(g) {
    const prima = firma(S.g), ids = new Set([...S.g, ...g].map(p => p.id));
    S.g = [...ids].map(id => migliore(S.g.find(p => p.id === id), g.find(p => p.id === id)));
    if (firma(S.g) === prima) return; locale();
    if (!io()) S.cur = null; if ($('gioco').hidden) { if (!S.cur && vivi().length && !$('velo').hidden) { chiudi(); } mappa(true); if (!S.cur) scegli(); } else gemme();
  }
  (async () => {
    try {
      if (!window.claude?.use) return; const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]); if (!db || !user) return;
      const id = await user.id(); if (!id) return; ref = db.doc(`data/users/${id}/stato`);
      ref.onSnapshot(s => { const g = s.exists ? s.data().g || [] : []; if (s.exists) { remoto = firma(g); unisci(JSON.parse(JSON.stringify(g))); } if (!s.metadata?.fromCache) { pronto = true; spedisci(); } }, () => { });
    } catch { }
  })();

  // Fuori da Claude: Supabase, solo se configurato. Si passa da due funzioni che chiedono il codice famiglia (vedi SUPABASE.md).
  const FUORI = !window.claude?.use, KS = KEY + '-sync'; let conf = null, esito = '';
  try { conf = JSON.parse(localStorage.getItem(KS)); } catch { }
  async function rpc(f, dati, c = conf) {
    const r = await fetch(`${c.url}/rest/v1/rpc/${f}`, { method: 'POST', headers: { apikey: c.chiave, 'Content-Type': 'application/json' }, body: JSON.stringify(dati) });
    if (!r.ok) throw new Error(r.status === 404 ? 'mancano le funzioni in Supabase (passo 1 della guida)' : r.status === 401 || r.status === 403 ? 'chiave non valida' : `errore ${r.status}`); const t = await r.text(); return t ? JSON.parse(t) : null;
  }
  let leggendo = false;
  async function ricevi() {
    if (!FUORI || !conf || leggendo) return; leggendo = true;
    try {
      const d = await rpc('parole_leggi', { codice: conf.codice }), g = Array.isArray(d?.g) ? d.g : []; if (d) { remoto = firma(g); unisci(g); }
      ref = { set: async () => { const o = await rpc('parole_leggi', { codice: conf.codice }); if (Array.isArray(o?.g)) unisci(o.g); await rpc('parole_salva', { codice: conf.codice, dati: { g: S.g } }); } };
      pronto = true; await spedisci(); if (!scrive && !remoto) throw new Error('salvataggio non riuscito, controlla il passo 1 della guida'); esito = `Sincronizzato alle ${new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}`;
    } catch (e) { esito = `Non sincronizzato: ${e instanceof TypeError ? 'nessuna connessione' : e.message}`; } leggendo = false;
  }
  addEventListener('online', ricevi); document.addEventListener('visibilitychange', () => { if (document.hidden) { clearTimeout(timer); spedisci(); } else { ricevi(); controlla(); } });
  const b64 = t => btoa(unescape(encodeURIComponent(t))), da64 = t => decodeURIComponent(escape(atob(t.trim())));
  function sincro() {
    const campo = (id, et, v, ph) => { const l = el('label', '', et), i = el('input'); i.id = id; i.value = v || ''; i.placeholder = ph; i.autocomplete = 'off'; i.autocapitalize = 'off'; i.spellcheck = false; l.append(i); return [l, i]; }, st = el('p', '', esito); st.setAttribute('role', 'status');
    const attiva = async c => { st.textContent = 'Provo il collegamento…'; try { await rpc('parole_leggi', { codice: c.codice }, c); } catch (e) { st.textContent = `Non riesco a collegarmi: ${e instanceof TypeError ? 'controlla indirizzo e connessione' : e.message}.`; return; } conf = c; try { localStorage.setItem(KS, JSON.stringify(c)); } catch { } await ricevi(); if ($('velo').hidden || st.isConnected) sincro(); };
    if (conf) {
      const cod = b64(JSON.stringify(conf)), a = el('input'); a.id = 'collega'; a.readOnly = true; a.value = cod; a.setAttribute('aria-label', 'Codice di collegamento'); a.onfocus = () => a.select();
      const cp = bott('Copia il codice', async () => { try { await navigator.clipboard.writeText(cod); cp.textContent = 'Copiato'; } catch { a.focus(); a.setSelectionRange(0, 9999); } });
      return apri([el('h2', '', 'Sincronizzazione'), st, el('p', '', 'Per collegare un altro telefono, apri lì questa schermata e incolla il codice. Tienilo in famiglia: chi lo ha vede e modifica i progressi.'), a, cp, bott('Scollega questo telefono', () => { conf = ref = null; pronto = false; esito = ''; try { localStorage.removeItem(KS); } catch { } sincro(); }, 'due'), bott('Indietro', impostazioni, 'due')]);
    }
    const [l0, i0] = campo('codcoll', 'Hai già un altro telefono collegato? Incolla il suo codice', '', 'Codice di collegamento'), [l1, i1] = campo('sburl', 'Primo telefono: indirizzo del progetto Supabase', '', 'https://….supabase.co'), [l2, i2] = campo('sbkey', 'Chiave publishable', '', 'sb_publishable_…');
    apri([el('h2', '', 'Sincronizzazione'), el('p', '', 'I progressi restano su questo telefono finché non lo colleghi.'), l0, l1, l2, st, bott('Collega', () => {
      if (i0.value.trim()) { let c; try { c = JSON.parse(da64(i0.value)); } catch { } if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(c?.url || '') || !c.chiave || !c.codice) { st.textContent = 'Il codice non è completo: copialo di nuovo dall’altro telefono.'; return; } return attiva({ url: c.url, chiave: c.chiave, codice: c.codice }); }
      const url = i1.value.trim().replace(/\/(rest\/v1\/?)?$/, ''), chiave = i2.value.trim(); if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)) { st.textContent = 'L’indirizzo deve essere del tipo https://nome.supabase.co'; return; }
      let ruolo = ''; try { ruolo = JSON.parse(atob(chiave.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role; } catch { } if (!chiave || /^sb_secret/.test(chiave) || ruolo === 'service_role') { st.textContent = 'Serve la chiave publishable, mai quella secret.'; return; }
      attiva({ url, chiave, codice: [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join('') });
    }), bott('Indietro', impostazioni, 'due')]);
  }

  // ---------- aggiornamenti dell'app installata ----------
  const VERSIONE = '1.1.0'; let reg = null, chiesto = false;
  if (FUORI && 'serviceWorker' in navigator && isSecureContext) { navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => { reg = r; segui(r.installing); r.addEventListener('updatefound', () => segui(r.installing)); avviso(); }).catch(() => { }); navigator.serviceWorker.addEventListener('controllerchange', () => { if (chiesto) location.reload(); }); }
  const installa = () => { chiesto = true; reg.waiting?.postMessage('salta'); };
  function avviso() { const b = $('nuova'); b.hidden = !reg?.waiting; b.textContent = 'C’è una nuova versione: tocca per aggiornare'; b.onclick = () => { b.textContent = 'Aggiorno…'; installa(); }; }
  const segui = w => w?.addEventListener('statechange', () => { if (w.state === 'installed') avviso(); });
  async function controlla() { if (!reg) return; try { await reg.update(); } catch { } avviso(); }
  function aggiorna(b, st) {
    const pronta = () => { st.textContent = 'Nuova versione: tocca per aggiornare'; b.onclick = () => { st.textContent = 'Aggiorno…'; installa(); }; }, attendi = w => { st.textContent = 'Scarico la nuova versione…'; w.addEventListener('statechange', () => { if (w.state === 'installed') pronta(); else if (w.state === 'redundant') st.textContent = 'Non riuscito, riprova'; }); };
    st.textContent = `Versione ${VERSIONE}`; if (reg?.waiting) return pronta();
    b.onclick = async () => {
      if (!FUORI) { st.textContent = `Hai già l’ultima versione (${VERSIONE})`; return; } if (!reg) { st.textContent = 'Non disponibile in questo browser'; return; }
      st.textContent = 'Controllo…'; try { await reg.update(); } catch { st.textContent = 'Nessuna connessione, riprova più tardi'; return; }
      if (reg.waiting) pronta(); else if (reg.installing) attendi(reg.installing); else st.textContent = `Hai già l’ultima versione (${VERSIONE})`;
    };
  }

  // ---------- suoni ----------
  let ac;
  const nota = (f, t = 0, d = .16, v = .12, tipo = 'triangle') => { if (!S.suono || !ac) return; const o = ac.createOscillator(), g = ac.createGain(), q = ac.currentTime + t; o.type = tipo; o.frequency.value = f; g.gain.setValueAtTime(0, q); g.gain.linearRampToValueAtTime(v, q + .012); g.gain.exponentialRampToValueAtTime(.0008, q + d); o.connect(g).connect(ac.destination); o.start(q); o.stop(q + d + .02); };
  const SC = [523, 587, 659, 784, 880, 1047, 1175, 1319], su = { sel: i => nota(SC[i % 8], 0, .14, .09), si: () => [0, 2, 4].forEach((k, i) => nota(SC[k], i * .07, .22)), ex: () => [5, 7].forEach((k, i) => nota(SC[k], i * .08, .2, .08)), no: () => nota(196, 0, .18, .09, 'sine'), fine: () => [0, 2, 3, 5, 7].forEach((k, i) => nota(SC[k], i * .1, .4)) };
  addEventListener('pointerdown', () => { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); } catch { } }, true);

  // ---------- fogli ----------
  let suChiudi = null;
  function apri(pezzi, col, chiudibile = true) { const f = $('foglio'); f.replaceChildren(...pezzi.filter(Boolean)); f.style.setProperty('--a', col || '#c4502f'); f.style.animation = 'none'; f.offsetWidth; f.style.animation = ''; $('velo').hidden = false; $('velo').dataset.x = chiudibile ? 1 : ''; f.scrollTop = 0; f.focus({ preventScroll: true }); }
  function chiudi() { $('velo').hidden = true; const s = suChiudi; suChiudi = null; s?.(); }
  $('velo').addEventListener('click', e => { if (e.target === $('velo') && $('velo').dataset.x) chiudi(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !$('velo').hidden && $('velo').dataset.x) chiudi(); });
  const bott = (txt, fn, cls = 'vai') => { const b = el('button', cls, txt); b.onclick = fn; return b; };
  const premio = n => { const p = el('span', 'premio'); p.innerHTML = '<svg class="gem"><use href="#g"/></svg>'; p.append(`+${n} gemme`); return p; };
  function gemme() { const p = io(); document.querySelectorAll('.gemme').forEach(e => e.textContent = p ? p.gem : 0); if (p) { $('alettera').disabled = p.gem < 10; $('aparola').disabled = p.gem < 25; } }

  // ---------- giocatori ----------
  function scheda(p) {
    let av = p?.av || PERS.find(x => !vivi().some(q => q.av === x[0]))?.[0] || PERS[0][0], toccato = !!p || !NOMI_PRONTI;
    const n = el('input'); n.id = 'nome'; n.maxLength = 14; n.autocomplete = 'off'; n.setAttribute('aria-label', 'Nome'); n.placeholder = 'Il tuo nome'; n.value = p?.nome || (NOMI_PRONTI ? PERS.find(x => x[0] === av)[1] : ''); n.oninput = () => toccato = true;
    const gr = el('div', 'pers'); const dis = () => gr.replaceChildren(...PERS.map(([k, t]) => { const b = el('button', k === av ? 'si' : ''); const i = el('img'); i.src = img(k); i.alt = ''; b.append(i, t); b.onclick = () => { av = k; if (!toccato) n.value = t; dis(); }; return b; })); dis();
    const ok = bott(p ? 'Salva' : 'Si parte', () => {
      const nome = n.value.trim() || PERS.find(x => x[0] === av)[1];
      if (p) Object.assign(p, { nome, av, ts: Date.now() }); else { const q = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), nome, av, lv: 0, gem: 50, f: [], h: [], b: [], giorno: oggi(), ts: Date.now() }; S.g.push(q); S.cur = q.id; }
      salva(); chiudi(); mappa(true);
    });
    let sicuro = false; const via = p && bott('Elimina giocatore', () => { if (!sicuro) { sicuro = true; via.textContent = `Tocca ancora: ${p.nome} perderà i suoi ${p.lv} livelli`; return; } p.del = true; p.ts = Date.now(); if (S.cur === p.id) S.cur = vivi()[0]?.id || null; salva(); chiudi(); mappa(true); if (!S.cur) scheda(); }, 'due');
    const h = el('h3', '', 'Nome'); apri([el('h2', '', p ? 'Modifica giocatore' : 'Chi parte?'), gr, h, n, ok, via || (vivi().length ? bott('Annulla', () => scegli(), 'due') : null)], null, !!vivi().length);
  }
  function scegli() {
    if (!vivi().length) return scheda();
    const righe = vivi().map(p => { const r = el('div', 'riga' + (p.id === S.cur ? ' si' : '')), b = el('button'), i = el('img'), t = el('span'); i.src = img(p.av); i.alt = ''; t.append(el('b', 't', p.nome), el('small', '', p.lv >= LIV.length ? 'Viaggio completato' : `${LUOGHI.nome(p.lv / PER | 0)}, livello ${p.lv % PER + 1}`)); b.append(i, t); b.onclick = () => { S.cur = p.id; locale(); chiudi(); mappa(true); regalo(); }; const m = el('button', 'm'); m.setAttribute('aria-label', `Modifica ${p.nome}`); m.innerHTML = '<svg class="i"><path d="M4 20l1-5L16 4l4 4L9 19z"/></svg>'; m.onclick = () => scheda(p); r.append(b, m); return r; });
    apri([el('h2', '', 'Chi gioca?'), ...righe, bott('Nuovo giocatore', () => scheda()), bott('Chiudi', chiudi, 'due')], null, !!S.cur);
  }
  function impostazioni() {
    const riga = (t, v, fn) => { const b = el('button', 'riga'), st = el('small', '', v); b.append(el('span', '', t), st); b.onclick = fn; return [b, st]; };
    const [suoni, ss] = riga('Suoni', S.suono ? 'Accesi' : 'Spenti', () => { S.suono = !S.suono; ss.textContent = S.suono ? 'Accesi' : 'Spenti'; locale(); su.si(); }), [gio] = riga('Giocatori', io()?.nome || '', () => scegli()), [agg, sa] = riga('Cerca aggiornamenti', ''), [sin] = riga('Sincronizzazione', FUORI ? conf ? 'Attiva' : 'Non attiva' : 'Automatica', () => FUORI && sincro()); aggiorna(agg, sa);
    const ul = el('ul'); ['Scorri il dito da una lettera all’altra e stacca: la parola va nel cruciverba.', 'Più comodo a tocchi? Tocca le lettere una alla volta, poi la parola con la spunta.', 'Le parole giuste che non sono nello schema valgono una gemma ciascuna.', 'La lampadina scopre una lettera, i tre quadretti una parola intera.', 'Ogni giorno ricevi 15 gemme in regalo.'].forEach(t => ul.append(el('li', '', t)));
    apri([el('h2', '', 'Impostazioni'), agg, suoni, gio, sin, el('h3', '', 'Come si gioca'), ul, bott('Chiudi', chiudi, 'due')]);
  }
  function regalo() { const p = io(); if (!p || p.giorno === oggi()) return; p.giorno = oggi(); p.gem += 15; salva(); gemme(); apri([el('h2', '', `Si riparte, ${p.nome}!`), el('p', '', 'Ecco il regalo di oggi.'), premio(15), bott('Grazie', chiudi)]); }

  // ---------- mappa ----------
  const grigio = cv => { const c = cv.getContext('2d'); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'saturation'; c.fillStyle = 'rgba(128,128,128,.8)'; c.fillRect(0, 0, cv.width, cv.height); c.globalCompositeOperation = 'source-over'; c.fillStyle = 'rgba(225,232,240,.38)'; c.fillRect(0, 0, cv.width, cv.height); c.restore(); };
  const occhio = new IntersectionObserver(v => v.forEach(x => { if (!x.isIntersecting) return; occhio.unobserve(x.target); const cv = x.target, i = +cv.dataset.i, r = cv.clientWidth / cv.clientHeight, W = Math.round(Math.min(1300, cv.clientWidth * Math.min(3, devicePixelRatio || 1))); cv.width = W; cv.height = W / r; const h = 430 / r; LUOGHI.disegna(cv, i, [0, i ? 330 : 548 - h, 430, h]); if (cv.dataset.g) grigio(cv); }), { root: $('mappa'), rootMargin: '500px' });
  function mappa(centra) {
    const p = io(); gemme(); $('chinome').textContent = p?.nome || ''; $('chiimg').src = img(p?.av); const lv = p?.lv || 0, qui = Math.min(LUOGHI.n - 1, lv / PER | 0), m = $('mappa'), y = m.scrollTop;
    m.replaceChildren(el('h1', '', 'Words')); occhio.disconnect();
    for (let i = 0; i < LUOGHI.n; i++) {
      const fatti = Math.max(0, Math.min(PER, lv - i * PER)), chiusa = i > qui, b = el('button', 'tappa' + (chiusa ? ' chiusa' : '') + (i ? '' : ' prima')); b.style.setProperty('--c', LUOGHI.col(i));
      const cv = el('canvas'); cv.dataset.i = i; if (chiusa) cv.dataset.g = 1; const r = el('div', 'barra'); r.append(el('b', 't', LUOGHI.nome(i)));
      if (chiusa) r.insertAdjacentHTML('beforeend', '<svg class="i" aria-label="Da scoprire"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>'); else if (fatti === PER) r.append(el('span', '', 'Cartolina')); else { const q = el('span', 'punti'); q.setAttribute('aria-label', `${fatti} livelli su ${PER}`); q.innerHTML = Array.from({ length: PER }, (_, k) => `<i class="${k < fatti ? 'si' : ''}"></i>`).join(''); r.append(q); }
      b.append(cv, r); if (i === qui && p) { const a = el('img', 'auto'); a.src = img(p.av); a.alt = ''; a.style.left = `calc(${fatti * 10}% - ${fatti * 9.2}px)`; b.append(a); b.id = 'qui'; }
      b.onclick = () => { if (chiusa) { b.animate?.([{ transform: 'none' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'none' }], 220); su.no(); } else if (fatti === PER) cartolina(i); else gioca(lv); };
      m.append(b); occhio.observe(cv);
    }
    $('continua').textContent = lv >= LIV.length ? 'Rivedi le cartoline' : lv ? `Continua: ${LUOGHI.nome(qui)}, livello ${lv % PER + 1}` : 'Inizia il viaggio';
    $('continua').onclick = () => lv >= LIV.length ? cartolina(LUOGHI.n - 1) : p ? gioca(lv) : scegli();
    const q = $('qui'); m.scrollTop = !centra ? y : qui && q ? q.offsetTop - (m.clientHeight - q.offsetHeight) / 2 : 0;
  }
  function carto(i) { const d = el('div', 'carto'), cv = el('canvas'); cv.width = 1075; cv.height = 725; LUOGHI.disegna(cv, i, [0, 280, 430, 290]); d.append(cv, el('h2', '', LUOGHI.nome(i)), el('p', '', LUOGHI.fatto(i))); return d; }
  function cartolina(i) { const g = el('div', 'liv'); for (let k = 0; k < PER; k++) { const b = bott(k + 1, () => { chiudi(); gioca(i * PER + k); }, ''); b.setAttribute('aria-label', `Rigioca il livello ${k + 1}`); g.append(b); } apri([carto(i), el('h3', '', 'Rigioca un livello'), g, bott('Chiudi', chiudi, 'due')], LUOGHI.col(i)); }
  $('chi').onclick = () => scegli(); $('opzioni').onclick = impostazioni;

  // ---------- partita ----------
  let G = null, sel = [], tocco = false, giu = false, ult = null, mosso = false, nt = 0, occupato = false;
  const vero = () => G.n === io().lv; // livello nuovo, non rigiocato
  function sfondo() { const cv = $('sfondo'), W = cv.clientWidth, H = cv.clientHeight; if (!W || !H) return; const d = Math.min(3, devicePixelRatio || 1); cv.width = W * d; cv.height = H * d; const a = W / H; let w = 430, h = 430 / a; if (h > 932) { h = 932; w = 932 * a; } const y = h < 420 ? 200 : (932 - h) * .4; LUOGHI.disegna(cv, G.t, [(430 - w) / 2, y, w, h]); }
  function gioca(n) {
    const p = io(), d = LIV[n]; if (!p || !d) return; const v = n === p.lv; if (v) { p.f ||= []; p.h ||= []; p.b ||= []; }
    G = { n, d, t: n / PER | 0, f: new Set(v ? p.f.filter(w => d.p.some(x => x[0] === w)) : []), h: new Set(v ? p.h : []), b: new Set(v ? p.b : []), l: [...d.l], q: {} };
    sel = []; tocco = giu = occupato = false; $('casa').hidden = true; $('gioco').hidden = false; $('app').style.setProperty('--a', LUOGHI.col(G.t));
    $('dove').textContent = `${LUOGHI.nome(G.t)} ${n % PER + 1}/${PER}`; $('nextra').textContent = G.b.size; gemme(); griglia(); ruota(true); sfondo(); mostra(); $('nota').className = 'via';
    if (n === 0 && !G.f.size) dici('Scorri sulle lettere per formare una parola', 6000);
    if (G.f.size === d.p.length) finito();
  }
  const celle = ([w, x, y, o]) => [...w].map((c, i) => [`${x + (o ? i : 0)},${y + (o ? 0 : i)}`, c]);
  function griglia() {
    const g = $('griglia'), { w, h, p } = G.d; g.replaceChildren(); G.q = {}; for (const x of p) for (const [k, c] of celle(x)) G.q[k] ||= { c, e: null };
    for (const k in G.q) { const e = el('div', 'q'); G.q[k].e = e; g.append(e); } misura(); stato();
  }
  function misura() { if (!G) return; const a = $('area'), { w, h } = G.d, s = Math.min(54, Math.floor((a.clientWidth + 4) / w), Math.floor((a.clientHeight + 4) / h)), g = $('griglia'); g.style.width = w * s - 4 + 'px'; g.style.height = h * s - 4 + 'px'; for (const k in G.q) { const [x, y] = k.split(',').map(Number); G.q[k].e.style.cssText = `left:${x * s}px;top:${y * s}px;width:${s - 4}px;height:${s - 4}px;font-size:${(s - 4) * .66}px`; } }
  function stato() { const piene = new Set(); for (const x of G.d.p) if (G.f.has(x[0])) celle(x).forEach(([k]) => piene.add(k)); for (const k in G.q) { const { c, e } = G.q[k], s = piene.has(k); e.classList.toggle('si', s); e.textContent = s || G.h.has(k) ? c.toUpperCase() : ''; } }
  function ruota(nuove) {
    const n = G.l.length, z = [0, 0, 0, 0, 27, 26, 24, 22.5][n], box = $('lettere'); if (nuove) box.replaceChildren(...G.l.map(c => el('div', 'l', c.toUpperCase()))); G.pos ||= G.l.map((_, i) => i);
    const Z = $('ruota').clientWidth; [...box.children].forEach((e, i) => { const a = G.pos[i] / n * Math.PI * 2 - Math.PI / 2; e._x = 50 + 34.5 * Math.cos(a); e._y = 50 + 34.5 * Math.sin(a); e.style.cssText = `left:${e._x}%;top:${e._y}%;width:${z}%;height:${z}%;font-size:${Z * z * .0072}px`; }); G.r = z / 200;
  }
  const lett = () => [...$('lettere').children], testo = () => sel.map(i => G.l[i]).join('');
  function mostra(px) {
    lett().forEach((e, i) => e.classList.toggle('si', sel.includes(i))); const Z = $('ruota').clientWidth, pt = sel.map(i => [lett()[i]._x * Z / 100, lett()[i]._y * Z / 100]); if (px && sel.length) pt.push(px); $('traccia').setAttribute('points', pt.join(' '));
    const b = $('parola'); b.hidden = !sel.length; if (sel.length) { $('nota').className = 'via'; b.textContent = testo().toUpperCase(); if (tocco && sel.length > 1) b.insertAdjacentHTML('beforeend', '<svg class="i" aria-label="Conferma"><path d="M5 13l4 4L19 7"/></svg>'); }
  }
  function dici(t, ms = 1500) { const n = $('nota'); n.textContent = t; n.className = ''; clearTimeout(nt); nt = setTimeout(() => n.className = 'via', ms); }
  function pulisci() { sel = []; tocco = false; mostra(); }
  function prova() {
    const w = testo(); if (w.length < 2) return pulisci(); const x = G.d.p.find(q => q[0] === w);
    if (x && !G.f.has(w)) { pulisci(); trovata(x); }
    else if (x) { celle(x).forEach(([k]) => anima(G.q[k].e, 'gia')); pulisci(); dici('Già trovata'); }
    else if (G.d.b.includes(w)) { pulisci(); if (G.b.has(w)) dici(`${w.toUpperCase()}: extra già presa`); else { G.b.add(w); $('nextra').textContent = G.b.size; su.ex(); if (vero()) { const p = io(); p.b = [...G.b]; p.gem++; salva(); gemme(); dici(`${w.toUpperCase()}: parola extra, +1 gemma`); } else dici(`${w.toUpperCase()}: parola extra`); } }
    else { const b = $('parola'); su.no(); occupato = true; anima(b, 'no'); setTimeout(() => { occupato = false; pulisci(); }, 380); }
  }
  function anima(e, c, d = 0) { e.classList.remove(c); e.offsetWidth; e.style.animationDelay = d + 'ms'; e.classList.add(c); setTimeout(() => e.classList.remove(c), 600 + d); }
  function trovata(x) {
    G.f.add(x[0]); su.si(); stato(); celle(x).forEach(([k], i) => anima(G.q[k].e, 'pop', i * 50));
    const p = io(); if (vero()) { p.f = [...G.f]; salva(); } if (G.f.size === G.d.p.length) { occupato = true; setTimeout(finito, 900); }
  }
  function finito() {
    const p = io(), v = vero(), n = G.n, t = G.t, ultimo = n % PER === PER - 1, viaggio = n === LIV.length - 1; su.fine(); festa(); occupato = false;
    const g = !v ? 0 : ultimo ? 25 : 3; if (v) { p.lv++; p.gem += g; p.f = []; p.h = []; p.b = []; salva(); gemme(); }
    const casa = () => { chiudi(); esci(); }, avanti = () => { chiudi(); gioca(n + 1); }, testo = ['Bravissimi!', 'Fantastico!', 'Che occhio!', 'Perfetto!', 'Evviva!'][n % 5];
    if (ultimo && v) apri([carto(t), el('p', '', viaggio ? 'Ultima cartolina: il viaggio è completo!' : 'Nuova cartolina per l’album.'), premio(g), bott(viaggio ? 'Torna alla mappa' : `Parti per ${LUOGHI.nome(t + 1)}`, viaggio ? casa : avanti), viaggio ? null : bott('Torna alla mappa', casa, 'due')], LUOGHI.col(t), false);
    else apri([el('h2', '', testo), el('p', '', `Livello ${n % PER + 1} di ${LUOGHI.nome(t)} completato${G.b.size ? `, con ${G.b.size} ${G.b.size === 1 ? 'parola' : 'parole'} extra` : ''}.`), g ? premio(g) : null, viaggio || (!v && n + 1 > p.lv) || (!v && ultimo) ? null : bott('Avanti', avanti), bott('Torna alla mappa', casa, 'due')], LUOGHI.col(t), false);
  }
  function festa() { if (matchMedia('(prefers-reduced-motion:reduce)').matches) return; for (let i = 0; i < 34; i++) { const e = el('i', 'conf'); e.style.cssText = `left:${Math.random() * 100}%;background:${['#ffc62e', '#e4583c', '#2f9fe0', '#26b89a', '#ff9fb0'][i % 5]};--dx:${Math.random() * 120 - 60}px;--r:${Math.random() * 900 - 450}deg;animation-delay:${Math.random() * .5}s`; $('app').append(e); setTimeout(() => e.remove(), 3000); } }
  function esci() { G = null; $('gioco').hidden = true; $('casa').hidden = false; mappa(true); }
  $('indietro').onclick = esci; $('parola').onclick = () => { if (tocco && !occupato) prova(); };
  $('mescola').onclick = () => { if (occupato) return; pulisci(); const v = G.pos.join(); do { for (let i = G.pos.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0;[G.pos[i], G.pos[j]] = [G.pos[j], G.pos[i]]; } } while (G.pos.join() === v); ruota(); su.sel(3); };
  $('extra').onclick = () => dici(G.b.size ? [...G.b].join(', ') : 'Trova parole che non sono nello schema: +1 gemma', 3500);
  function rivela(k) { G.h.add(k); if (vero()) io().h = [...G.h]; anima(G.q[k].e, 'pop'); }
  $('alettera').onclick = () => {
    const p = io(); if (occupato || p.gem < 10) return; const vuote = [...new Set(G.d.p.filter(x => !G.f.has(x[0])).flatMap(x => celle(x).map(c => c[0])))].filter(k => !G.q[k].e.textContent); if (!vuote.length) return dici('Le lettere ci sono tutte: ora componi le parole', 2500);
    p.gem -= 10; pulisci(); rivela(vuote[Math.random() * vuote.length | 0]); stato(); su.ex(); salva(); gemme();
  };
  $('aparola').onclick = () => { const p = io(); if (occupato || p.gem < 25) return; const m = G.d.p.filter(x => !G.f.has(x[0])); if (!m.length) return; p.gem -= 25; pulisci(); trovata(m.sort((a, b) => b[0].length - a[0].length)[0]); salva(); gemme(); };

  // ---------- dito sul cerchio ----------
  const R = $('ruota'), punto = e => { const r = R.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const sotto = ([x, y], k = 1.05) => { const Z = R.clientWidth; return lett().findIndex(e => Math.hypot(e._x * Z / 100 - x, e._y * Z / 100 - y) < G.r * Z * k); };
  R.addEventListener('pointerdown', e => {
    if (occupato || e.target.closest('#mescola') || giu) return; const q = punto(e), i = sotto(q, 1.15); if (i < 0) return; e.preventDefault(); try { R.setPointerCapture(e.pointerId); } catch { }
    giu = e.pointerId ?? 1; mosso = false; ult = q; if (tocco) { if (sel.at(-1) === i) { sel.pop(); G.tolta = true; } else if (!sel.includes(i)) { sel.push(i); su.sel(sel.length - 1); } } else { sel = [i]; su.sel(0); } G.inizio = i; mostra();
  });
  R.addEventListener('pointermove', e => {
    if (giu === false || e.pointerId !== giu) return; const q = punto(e), d = Math.hypot(q[0] - ult[0], q[1] - ult[1]), n = Math.max(1, Math.ceil(d / 8));
    for (let k = 1; k <= n; k++) { const i = sotto([ult[0] + (q[0] - ult[0]) * k / n, ult[1] + (q[1] - ult[1]) * k / n], .95); if (i < 0) continue; if (i === G.inizio && !mosso) continue; if (!mosso) { mosso = true; if (tocco) { tocco = false; sel = [G.inizio]; } } if (sel.length > 1 && i === sel.at(-2)) sel.pop(); else if (!sel.includes(i)) { sel.push(i); su.sel(sel.length - 1); } }
    ult = q; mostra(mosso ? q : null);
  });
  const su_ = e => { if (giu === false || e.pointerId !== giu) return; giu = false; if (e.type === 'pointercancel') return pulisci(); if (mosso) { mostra(); prova(); } else { tocco = sel.length > 0; mostra(); } };
  R.addEventListener('pointerup', su_); R.addEventListener('pointercancel', su_);
  addEventListener('keydown', e => { if (!G || occupato || !$('velo').hidden || e.metaKey || e.ctrlKey) return; if (e.key === 'Enter' && sel.length) { e.preventDefault(); prova(); } else if (e.key === 'Backspace') { sel.pop(); mostra(); } else if (/^[a-z]$/i.test(e.key)) { const i = G.l.findIndex((c, k) => c === e.key.toLowerCase() && !sel.includes(k)); if (i >= 0) { tocco = true; sel.push(i); su.sel(sel.length - 1); mostra(); } } });
  const ro = new ResizeObserver(() => { if (G) { misura(); ruota(); mostra(); sfondo(); } }); ro.observe($('app'));

  fetch('livelli.json').then(r => r.json()).then(d => { LIV = d; mappa(true); if (!io()) S.cur = vivi().length === 1 ? vivi()[0].id : null; if (!S.cur) scegli(); else { mappa(true); regalo(); } ricevi(); }).catch(() => { $('mappa').textContent = 'Non riesco a caricare i livelli: controlla la connessione e riapri il gioco.'; });
}
