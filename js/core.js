'use strict';
window.PF = {};

/* ---------- helpers ---------- */
PF.$ = (s, r = document) => r.querySelector(s);
PF.$$ = (s, r = document) => Array.from(r.querySelectorAll(s));
PF.esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
PF.uid = p => (p || 'id') + Math.random().toString(36).slice(2, 8);
PF.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
PF.clone = o => JSON.parse(JSON.stringify(o));
PF.html = (node, markup) => { node.innerHTML = markup; return node; };
PF.reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- units ---------- */
PF.fm = v => v.toFixed(2) + 'm';
PF.ftin = v => { let t = Math.round(v / 0.0254); return Math.floor(t / 12) + "'" + (t % 12) + '"'; };
PF.area = a => a.toFixed(1) + ' m²';
PF.sqft = a => Math.round(a * 10.7639).toLocaleString('en-GB') + ' sq ft';
PF.dims = (w, h, imperialFirst) => {
  const a = Math.max(w, h), b = Math.min(w, h);
  const m = PF.fm(a) + ' x ' + PF.fm(b), f = PF.ftin(a) + ' x ' + PF.ftin(b);
  return imperialFirst ? [f, m] : [m, f];
};
PF.money = v => '£' + (Number.isInteger(v) ? v.toLocaleString('en-GB') : v.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
PF.date = d => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/* ---------- icons (24px line set) ---------- */
const I = {
  select: 'M5 3l13 8-6 1.5L9 19z', wall: 'M3 6h18v4H3zM3 14h18v4H3zM9 6v4M15 14v4', room: 'M4 5h16v14H4z',
  door: 'M5 21V4h9v17M14 4a14 14 0 0 1 6 13M3 21h14', window: 'M3 8h18v8H3zM3 12h18', stairs: 'M3 20h5v-4h4v-4h4V8h5',
  opening: 'M4 21V10a8 8 0 0 1 16 0v11', text: 'M5 6V4h14v2M12 4v16M9 20h6', measure: 'M3 17L17 3l4 4L7 21zM7 13l2 2M10 10l3 3M13 7l2 2',
  sofa: 'M5 11V7h14v4M3 11h3v4h12v-4h3v7H3zM6 18v2M18 18v2', undo: 'M9 7L4 12l5 5M4 12h11a5 5 0 0 1 0 10', redo: 'M15 7l5 5-5 5M20 12H9a5 5 0 0 0 0 10',
  plus: 'M12 5v14M5 12h14', search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5', grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h1M3 12h1M3 18h1', chevron: 'M6 9l6 6 6-6', back: 'M15 5l-7 7 7 7', download: 'M12 4v11M7 11l5 5 5-5M5 20h14',
  share: 'M8 12l8-5M8 13l8 5M6 10a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM18 3.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM18 15.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
  cube: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9', check: 'M5 12l5 5L20 7', x: 'M6 6l12 12M18 6L6 18', warn: 'M12 4l9 16H3zM12 10v4M12 17v1',
  camera: 'M4 8h4l2-3h4l2 3h4v11H4zM12 10a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z', upload: 'M12 16V4M7 8l5-5 5 5M4 17v3h16v-3', scan: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M7 12h10',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1', archive: 'M3 5h18v4H3zM5 9v11h14V9M10 13h4', sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5',
  moon: 'M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10z', home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', brush: 'M14 4l6 6-9 9-6-6zM5 13l-2 8 8-2', users: 'M9 5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM3 20a6 6 0 0 1 12 0M16 6a3 3 0 0 1 0 6M18 15a5 5 0 0 1 3 5',
  play: 'M7 4l12 8-12 8z', pause: 'M7 5h3v14H7zM14 5h3v14h-3z', clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2', menu: 'M4 7h16M4 12h16M4 17h16', map: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14',
  help: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 1-1 1.7M12 17v.5', rotate: 'M20 12a8 8 0 1 1-3-6.2M20 3v5h-5', flip: 'M12 3v18M8 7l-5 5 5 5zM16 7l5 5-5 5z', trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
  pin: 'M12 21s7-6.5 7-11a7 7 0 0 0-14 0c0 4.500 7 11 7 11zM12 8a2 2 0 1 0 0 4 2 2 0 0 0 0-4z', lock: 'M6 11h12v10H6zM8 11V8a4 4 0 0 1 8 0v3', fit: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5'
};
PF.icon = (n, size = 18) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="${I[n] || I.room}"/></svg>`;
PF.logo = () => `<span class="logo"><svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true"><rect width="26" height="26" rx="7" fill="var(--accent)"/><path d="M7 19V7h12v7h-7v5" fill="none" stroke="var(--on-accent)" stroke-width="2.4"/></svg><span>PlanFlow</span></span>`;

/* ---------- persisted state ---------- */
const KEY = 'planflow-proto-v1';
PF.state = null;
PF.load = defaults => {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY)); } catch (e) { saved = null; }
  PF.state = Object.assign(defaults, saved || {});
};
PF.save = () => { try { localStorage.setItem(KEY, JSON.stringify(PF.state)); } catch (e) { /* private window: keep working in memory */ } };
PF.reset = () => { try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } location.hash = '#landing'; location.reload(); };

/* ---------- router ---------- */
PF.routes = {};
PF.current = null;
PF.route = (name, fn) => { PF.routes[name] = fn; };
PF.go = name => { if (location.hash === '#' + name) PF.render(); else location.hash = '#' + name; };
PF.render = () => {
  const name = location.hash.slice(1) || 'landing';
  if (name === 'main') return;
  if (PF.cleanup) { PF.cleanup.forEach(f => f()); }
  PF.cleanup = [];
  PF.closeModal(true);
  PF.$('#overlay').innerHTML = '';
  const same = PF.current === name;
  PF.current = PF.routes[name] ? name : 'landing';
  const root = PF.$('#root');
  root.innerHTML = '';
  PF.routes[PF.current](root);
  if (PF.proto) PF.proto();
  if (!same) window.scrollTo(0, 0);
};
/* listeners registered through PF.on are removed when the screen changes */
PF.on = (target, type, fn, opts) => { target.addEventListener(type, fn, opts); PF.cleanup.push(() => target.removeEventListener(type, fn, opts)); };
PF.later = (fn, ms) => { const t = setTimeout(fn, ms); PF.cleanup.push(() => clearTimeout(t)); return t; };
PF.every = (fn, ms) => { const t = setInterval(fn, ms); PF.cleanup.push(() => clearInterval(t)); return t; };

/* one delegated click handler: <button data-act="name" data-arg="x"> */
PF.actions = {};
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]');
  if (!t || t.disabled) return;
  const fn = PF.actions[t.dataset.act];
  if (fn) { e.preventDefault(); fn(t.dataset.arg, t, e); }
});
PF.actions.go = a => PF.go(a);

/* ---------- toast ---------- */
PF.toast = (msg, action) => {
  const box = PF.$('#toasts');
  const t = document.createElement('div');
  t.className = 'toast';
  t.innerHTML = `<span>${PF.esc(msg)}</span>`;
  if (action) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = action.label;
    b.addEventListener('click', () => { t.remove(); action.run(); });
    t.appendChild(b);
  }
  box.appendChild(t);
  setTimeout(() => t.remove(), action ? 7000 : 3800);
};

/* ---------- modal with focus trap ---------- */
let modalState = null;
PF.modal = ({ title, body, foot = '', wide = false, onClose }) => {
  PF.closeModal(true);
  const prev = document.activeElement;
  const wrap = document.createElement('div');
  wrap.className = 'scrim';
  wrap.innerHTML = `<div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-labelledby="mtitle">
    <header><h2 id="mtitle">${PF.esc(title)}</h2><button type="button" class="btn icon ghost" data-close aria-label="Close">${PF.icon('x')}</button></header>
    <div class="modal-body">${body}</div>${foot ? `<footer>${foot}</footer>` : ''}</div>`;
  document.body.appendChild(wrap);
  const key = e => {
    if (e.key === 'Escape') { e.stopPropagation(); PF.closeModal(); }
    if (e.key === 'Tab') {
      const f = PF.$$('button:not([disabled]),input,select,textarea,a[href],[tabindex="0"]', wrap).filter(x => x.offsetParent !== null);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  };
  document.addEventListener('keydown', key, true);
  wrap.addEventListener('mousedown', e => { if (e.target === wrap) PF.closeModal(); });
  PF.$('[data-close]', wrap).addEventListener('click', () => PF.closeModal());
  modalState = { wrap, key, prev, onClose };
  const first = PF.$('.modal-body input,.modal-body select,.modal-body button, footer button', wrap);
  (first || PF.$('[data-close]', wrap)).focus();
  return wrap;
};
PF.closeModal = silent => {
  if (!modalState) return;
  const m = modalState; modalState = null;
  document.removeEventListener('keydown', m.key, true);
  m.wrap.remove();
  if (!silent && m.prev && m.prev.isConnected) m.prev.focus();
  if (m.onClose) m.onClose();
};
PF.modalOpen = () => !!modalState;

/* ---------- file saving ---------- */
PF.saveFile = async (filename, blob) => {
  try {
    if (window.claude && window.claude.use) {
      const d = await window.claude.use('downloads');
      if (d) { await d.save({ filename, data: blob }); PF.toast('Saved ' + filename); return true; }
      PF.toast('Downloads are not available in this view');
      return false;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    PF.toast('Saved ' + filename);
    return true;
  } catch (e) {
    PF.toast('The file was not saved');
    return false;
  }
};

/* ---------- theme ---------- */
PF.isDark = () => {
  const t = document.documentElement.getAttribute('data-theme');
  return t ? t === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
};
PF.actions.theme = () => {
  const next = PF.isDark() ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  PF.state.theme = next; PF.save(); PF.render();
};
PF.themeButton = () => `<button type="button" class="btn icon ghost" data-act="theme" aria-label="Switch to ${PF.isDark() ? 'light' : 'dark'} mode">${PF.icon(PF.isDark() ? 'sun' : 'moon')}</button>`;
