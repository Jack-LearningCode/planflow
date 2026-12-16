'use strict';
/* AI import, LiDAR scan, export, share and approval, brand kits, team and billing. */
(function () {
const $ = PF.$, $$ = PF.$$, esc = PF.esc;
const planById = id => PF.state.plans.find(p => p.id === id);
const kitById = id => PF.state.kits.find(k => k.id === id) || PF.state.kits[0];

/* =========================================================
   Export
   ========================================================= */
const svgToCanvas = (svg, w, h, scale) => new Promise((ok, fail) => {
  const img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas');
    c.width = Math.round(w * scale); c.height = Math.round(h * scale);
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); ok(c);
  };
  img.onerror = fail;
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
});
const canvasBytes = (c, type) => new Promise(ok => c.toBlob(async b => ok(new Uint8Array(await b.arrayBuffer())), type, 0.92));
const enc = s => new TextEncoder().encode(s);
const join = parts => { const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0)); let at = 0; parts.forEach(p => { out.set(p, at); at += p.length; }); return out; };

/* a single-page PDF holding one JPEG */
function pdfBytes(jpeg, iw, ih, orient, paper) {
  let [W, H] = paper === 'A3' ? [842, 1191] : [595, 842];
  if (orient === 'landscape') [W, H] = [H, W];
  const k = Math.min(W / iw, H / ih), w = iw * k, h = ih * k;
  const content = `q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${((W - w) / 2).toFixed(2)} ${((H - h) / 2).toFixed(2)} cm /Im0 Do Q`;
  const objs = [
    [enc('<< /Type /Catalog /Pages 2 0 R >>')], [enc('<< /Type /Pages /Kids [3 0 R] /Count 1 >>')],
    [enc(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`)],
    [enc(`<< /Type /XObject /Subtype /Image /Width ${iw} /Height ${ih} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`), jpeg, enc('\nendstream')],
    [enc(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`)]
  ];
  const parts = [enc('%PDF-1.4\n')], offsets = [];
  let size = parts[0].length;
  objs.forEach((o, i) => { offsets.push(size); const p = join([enc(`${i + 1} 0 obj\n`), ...o, enc('\nendobj\n')]); parts.push(p); size += p.length; });
  parts.push(enc(`xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${size}\n%%EOF`));
  return join(parts);
}
/* stored (uncompressed) zip */
function zipBytes(files) {
  const table = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc = d => { let c = 0xFFFFFFFF; for (let i = 0; i < d.length; i++) c = table[(c ^ d[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  const head = (sig, fields) => { const out = [sig & 255, (sig >> 8) & 255, (sig >> 16) & 255, (sig >>> 24) & 255]; fields.forEach(([v, n]) => { for (let i = 0; i < n; i++) out.push((v >>> (8 * i)) & 255); }); return new Uint8Array(out); };
  const local = [], central = [];
  let at = 0;
  files.forEach(f => {
    const name = enc(f.name), c = crc(f.data), n = f.data.length;
    const l = join([head(0x04034b50, [[20, 2], [0, 2], [0, 2], [0, 2], [0x5B8E, 2], [c, 4], [n, 4], [n, 4], [name.length, 2], [0, 2]]), name, f.data]);
    central.push(join([head(0x02014b50, [[20, 2], [20, 2], [0, 2], [0, 2], [0, 2], [0x5B8E, 2], [c, 4], [n, 4], [n, 4], [name.length, 2], [0, 2], [0, 2], [0, 2], [0, 2], [0, 4], [at, 4]]), name]));
    local.push(l); at += l.length;
  });
  const cd = join(central);
  return join([...local, cd, head(0x06054b50, [[0, 2], [0, 2], [files.length, 2], [files.length, 2], [cd.length, 4], [at, 4], [0, 2]])]);
}
function dxfText(plan, floorIds) {
  let out = '0\nSECTION\n2\nENTITIES\n', dx = 0;
  const line = (layer, x1, y1, x2, y2) => { out += `0\nLINE\n8\n${layer}\n10\n${x1.toFixed(3)}\n20\n${(-y1).toFixed(3)}\n11\n${x2.toFixed(3)}\n21\n${(-y2).toFixed(3)}\n`; };
  plan.floors.filter(f => f.walls.length && floorIds.includes(f.id)).forEach(f => {
    const faces = PF.geo.faces(f.walls);
    [...PF.geo.rooms(f).map(r => r.poly), ...faces.outer.map(o => PF.geo.inset(o.slice().map(p => Object.assign({}, p, { t: -p.t }))))].forEach(poly => poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length]; line('WALLS_' + f.name.toUpperCase(), p.x + dx, p.y, q.x + dx, q.y); }));
    f.openings.forEach(o => { const g = PF.doorGeom(f.walls.find(w => w.id === o.wall), o); line('OPENINGS_' + f.name.toUpperCase(), g.a.x + dx, g.a.y, g.b.x + dx, g.b.y); });
    dx += PF.geo.floorBox(f).w + 2;
  });
  return out + '0\nENDSEC\n0\nEOF\n';
}

const ex = { preset: 'listing', format: 'PNG', dpi: 150, paper: 'A4', orient: 'portrait', area: true, compass: true, disclaimer: true, imperialToo: true, kit: '', combine: true };
function sheetSize(format) {
  if (ex.preset === 'listing' && format !== 'PDF') return { w: 1600, h: 1200 };
  let w = 1240, h = 1754;
  if (format === 'PDF' ? ex.orient === 'landscape' : ex.preset === 'card') [w, h] = [h, w];
  return { w, h };
}
function sheetFor(plan, floors) {
  const size = sheetSize(ex.format);
  return { svg: PF.sheetSVG(plan, kitById(ex.kit || plan.kit), Object.assign({}, ex, size, { floors })), ...size };
}
const pngScale = () => ex.preset === 'listing' ? { 72: 1, 150: 1.5, 300: 2 }[ex.dpi] : ex.dpi / 150;
async function filesFor(plan) {
  const ids = plan.floors.filter(f => f.walls.length).map(f => f.id);
  if (!ids.length) return [];
  const base = PF.slug(plan.address), ext = ex.format.toLowerCase();
  if (ex.format === 'DXF') return [{ name: base + '.dxf', data: enc(dxfText(plan, ids)) }];
  const groups = ex.combine ? [ids] : ids.map(i => [i]), out = [];
  for (const g of groups) {
    const name = base + (ex.combine ? '' : '-' + g[0]) + '.' + ext, s = sheetFor(plan, g);
    if (ex.format === 'SVG') out.push({ name, data: enc(s.svg) });
    else if (ex.format === 'PNG') out.push({ name, data: await canvasBytes(await svgToCanvas(s.svg, s.w, s.h, pngScale()), 'image/png') });
    else {
      const c = await svgToCanvas(s.svg, s.w, s.h, ex.paper === 'A3' ? 2 : 1.5);
      out.push({ name, data: pdfBytes(await canvasBytes(c, 'image/jpeg'), c.width, c.height, ex.orient, ex.paper) });
    }
  }
  return out;
}

PF.openExport = ids => PF.finishGate(ids, () => PF.openExportNow(ids));
PF.openExportNow = ids => {
  const plans = ids.map(planById).filter(Boolean), bulk = plans.length > 1, producer = PF.state.account.tier === 'enterprise';
  ex.kit = bulk ? '' : plans[0].kit;
  if (!producer && ex.format === 'DXF') ex.format = 'PNG';
  const opt = (k, label) => `<label class="switch"><input type="checkbox" data-ex="${k}" ${ex[k] ? 'checked' : ''}><span></span>${label}</label>`;
  const choose = (k, opts) => `<div class="seg full" role="group" aria-label="${k}">${opts.map(([v, l, off]) => `<button type="button" data-set="${k}" data-val="${v}" aria-pressed="${String(ex[k]) === String(v)}" ${off ? 'disabled' : ''}>${l}</button>`).join('')}</div>`;
  const m = PF.modal({
    title: bulk ? `Export ${plans.length} plans` : 'Export plan', wide: true,
    body: `<div class="export"><div id="exForm"></div><div class="ex-preview"><div id="exSheet" class="sheet"></div><p class="muted small num" id="exNote"></p></div></div>`,
    foot: `<span class="promise">${PF.icon('check', 16)}Unlimited plans. No credits.</span><div class="progress" id="exProg" hidden><i></i></div><button type="button" class="btn primary" id="exGo">${PF.icon('download')}Export ${bulk ? plans.length + ' plans' : ''}</button>`
  });
  const render = () => {
    const paper = ex.format === 'PDF';
    $('#exForm', m).innerHTML = `
      <fieldset><legend>Preset</legend>${Object.entries(PF.PRESETS).map(([k, p]) => `<label class="radio card-radio"><input type="radio" name="preset" value="${k}" ${ex.preset === k ? 'checked' : ''}><span>${p.name}<small>${p.note}</small></span></label>`).join('')}</fieldset>
      <fieldset><legend>Format</legend>${choose('format', [['PNG', 'PNG'], ['PDF', 'PDF'], ['SVG', 'SVG'], ['DXF', producer ? 'DXF' : 'DXF (Enterprise)', !producer]])}
        ${ex.format === 'PNG' ? choose('dpi', [[72, '72 dpi'], [150, '150 dpi'], [300, '300 dpi']]) : ''}
        ${paper ? choose('paper', [['A4', 'A4'], ['A3', 'A3']]) + choose('orient', [['portrait', 'Portrait'], ['landscape', 'Landscape']]) : ''}</fieldset>
      <fieldset><legend>Include</legend>${opt('area', 'Total area')}${opt('compass', 'Compass')}${opt('disclaimer', 'Disclaimer')}${opt('imperialToo', 'Imperial as well as metric')}${opt('combine', 'Combine floors on one page')}</fieldset>
      <label class="field"><span>Brand kit</span><select id="exKit">${bulk ? '<option value="">Each plan\'s own kit</option>' : ''}${PF.state.kits.map(k => `<option value="${k.id}" ${ex.kit === k.id ? 'selected' : ''}>${esc(k.name)}</option>`).join('')}</select></label>`;
    const plan = plans[0];
    if (!plan.floors.some(f => f.walls.length)) { $('#exSheet', m).innerHTML = '<div class="empty small"><p>This plan has no walls yet, so there is nothing to export.</p></div>'; $('#exGo', m).disabled = true; return; }
    const floors = plan.floors.filter(f => f.walls.length).map(f => f.id);
    const s = sheetFor(plan, ex.combine ? floors : floors.slice(0, 1));
    $('#exSheet', m).innerHTML = s.svg;
    const k = ex.format === 'PNG' ? pngScale() : 1;
    $('#exNote', m).textContent = ex.format === 'PNG' ? `${Math.round(s.w * k)} × ${Math.round(s.h * k)} px${bulk ? ' each, in one zip' : ''}` : ex.format === 'PDF' ? `${ex.paper} ${ex.orient}` : ex.format === 'DXF' ? 'Walls and openings on named layers, in metres' : 'Scalable vector file';
  };
  m.addEventListener('click', e => { const b = e.target.closest('[data-set]'); if (b) { ex[b.dataset.set] = b.dataset.set === 'dpi' ? +b.dataset.val : b.dataset.val; render(); $(`[data-set="${b.dataset.set}"][data-val="${b.dataset.val}"]`, m).focus(); } });
  m.addEventListener('change', e => {
    const t = e.target;
    if (t.name === 'preset') { const p = PF.PRESETS[t.value]; ex.preset = t.value; ex.format = p.format; if (p.paper) { ex.paper = p.paper; ex.orient = p.orient; } render(); $(`[name="preset"][value="${t.value}"]`, m).focus(); }
    if (t.dataset.ex) { ex[t.dataset.ex] = t.checked; render(); $(`[data-ex="${t.dataset.ex}"]`, m).focus(); }
    if (t.id === 'exKit') { ex.kit = t.value; render(); $('#exKit', m).focus(); }
  });
  $('#exGo', m).addEventListener('click', async () => {
    const go = $('#exGo', m), bar = $('#exProg', m);
    go.disabled = true; bar.hidden = false;
    try {
      let files = [];
      for (let i = 0; i < plans.length; i++) {
        const made = await filesFor(plans[i]);
        files = files.concat(made.map(f => ({ name: (bulk ? String(i + 1).padStart(2, '0') + '-' : '') + f.name, data: f.data })));
        bar.firstChild.style.width = ((i + 1) / plans.length * 100) + '%';
      }
      if (!files.length) { PF.toast('There is nothing to export yet'); }
      else if (files.length === 1) await PF.saveFile(files[0].name, new Blob([files[0].data]));
      else await PF.saveFile('planflow-export.zip', new Blob([zipBytes(files)], { type: 'application/zip' }));
    } catch (e) { PF.toast('The export did not finish. Try SVG, or export again'); }
    if (go.isConnected) { go.disabled = false; bar.hidden = true; bar.firstChild.style.width = '0'; }
  });
  render();
};

/* =========================================================
   Share and approval
   ========================================================= */
PF.openShare = id => PF.finishGate([id], () => PF.openShareNow(id));
PF.openShareNow = id => {
  const p = planById(id);
  p.share = p.share || { code: Math.random().toString(36).slice(2, 8), password: '', expiry: '30' };
  PF.save();
  const url = 'https://planflow.example/s/' + p.share.code;
  const m = PF.modal({
    title: 'Share ' + p.address, body: `
    <label class="field"><span>View-only link</span><div class="row nowrap"><input id="shUrl" class="num" readonly value="${url}"><button type="button" class="btn" id="shCopy">${PF.icon('copy', 16)}Copy</button></div></label>
    <label class="switch"><input type="checkbox" id="shPwOn" ${p.share.password ? 'checked' : ''}><span></span>Ask for a password</label>
    <label class="field" id="shPwRow" ${p.share.password ? '' : 'hidden'}><span>Link password (prototype only, do not use a real one)</span><input id="shPw" value="${esc(p.share.password)}" maxlength="24" autocomplete="off"></label>
    <label class="field"><span>Link expires</span><select id="shExp">${[['7', 'In 7 days'], ['30', 'In 30 days'], ['90', 'In 90 days'], ['0', 'Never']].map(o => `<option value="${o[0]}" ${p.share.expiry === o[0] ? 'selected' : ''}>${o[1]}</option>`).join('')}</select></label>
    <button type="button" class="btn" id="shView">${PF.icon('share', 16)}Open the client view</button>
    <hr><form id="shSend"><h3>Send to vendor for approval</h3><label class="field"><span>Vendor name</span><input id="vName" value="Mr and Mrs Okafor"></label><label class="field"><span>Vendor email</span><input id="vMail" type="email" value="vendor@example.com"></label><button type="submit" class="btn primary">Send for approval</button><p class="muted small">Prototype: no email is sent.</p></form>`
  });
  $('#shCopy', m).addEventListener('click', async () => { try { await navigator.clipboard.writeText(url); PF.toast('Link copied'); } catch (e) { $('#shUrl', m).select(); PF.toast('Press Ctrl+C to copy the selected link'); } });
  $('#shPwOn', m).addEventListener('change', e => { $('#shPwRow', m).hidden = !e.target.checked; p.share.password = e.target.checked ? ($('#shPw', m).value || 'willen14') : ''; $('#shPw', m).value = p.share.password; PF.save(); });
  $('#shPw', m).addEventListener('input', e => { p.share.password = e.target.value; PF.save(); });
  $('#shExp', m).addEventListener('change', e => { p.share.expiry = e.target.value; PF.save(); });
  $('#shView', m).addEventListener('click', () => { PF.state.current = p.id; PF.save(); PF.go('share-view'); });
  $('#shSend', m).addEventListener('submit', e => {
    e.preventDefault();
    p.status = 'Awaiting approval'; p.vendor = $('#vName', m).value; PF.save(); PF.closeModal();
    PF.toast('Marked as awaiting approval', { label: 'Open client view', run: () => { PF.state.current = p.id; PF.save(); PF.go('share-view'); } });
    if (PF.current === 'dashboard') PF.render();
  });
};

let unlocked = null;
PF.route('share-view', root => {
  const p = PF.plan(), kit = kitById(p.kit), share = p.share || { password: '', expiry: '30' };
  p.comments = p.comments || [];
  if (share.password && unlocked !== p.id) {
    root.innerHTML = `<main id="main" class="onboard"><form class="card auth" id="gate"><h1>This plan is protected</h1><p class="muted">${esc(kit.name)} sent you a password.</p><label class="field"><span>Password</span><input id="gpw" type="password" autocomplete="off"></label><p class="err" id="gerr" role="alert" hidden>That password is not right. Check the message from your agent.</p><button type="submit" class="btn primary wide">View plan</button></form></main>`;
    $('#gate').addEventListener('submit', e => { e.preventDefault(); if ($('#gpw').value === share.password) { unlocked = p.id; PF.render(); } else $('#gerr').hidden = false; });
    return;
  }
  const floors = p.floors.filter(f => f.walls.length);
  let fi = 0, mode = '2d', commenting = false, pending = null, box = null;
  root.innerHTML = `<div class="viewer" id="main">
    <header style="--brand:${kit.primary};--brand2:${kit.accent}"><span class="avatar">${esc(kit.initials)}</span><div><strong>${esc(kit.name)}</strong><span>${esc(p.address)}</span></div><div class="spacer"></div><button type="button" class="btn" data-act="go" data-arg="dashboard">Back to PlanFlow</button></header>
    <div class="viewer-bar"><div class="seg" role="group" aria-label="Floor">${floors.map((f, i) => `<button type="button" data-f="${i}">${f.name}</button>`).join('')}</div><div class="seg" role="group" aria-label="View"><button type="button" data-m="2d">2D</button><button type="button" data-m="3d">3D</button></div>
      <button type="button" class="btn small" data-z="1.25" aria-label="Zoom in">+</button><button type="button" class="btn small" data-z="0.8" aria-label="Zoom out">−</button><button type="button" class="btn small" id="cm" aria-pressed="false">${PF.icon('pin', 15)}Add a comment</button><div class="spacer"></div><span class="muted small">View only. ${share.expiry === '0' ? 'No expiry' : 'Link expires in ' + share.expiry + ' days'}</span></div>
    <div class="viewer-body"><div class="viewer-stage" id="vs"></div>
      <aside><h2>Comments</h2><ol id="comments"></ol><div id="compose"></div>
        <div class="approve" id="approve"></div></aside></div></div>`;
  const stage = $('#vs');
  const lists = () => {
    $('#comments').innerHTML = p.comments.length ? p.comments.map((c, i) => `<li><b>${i + 1}</b><span>${esc(c.text)}<small>${esc(c.floor)} floor</small></span></li>`).join('') : '<li class="muted">No comments yet.</li>';
    $('#approve').innerHTML = p.status === 'Final' ? `<p class="ok">${PF.icon('check', 16)}Approved. The agent has been told.</p>` : `<button type="button" class="btn primary wide" data-v="ok">Approve plan</button><button type="button" class="btn wide" data-v="change">Ask for changes</button>`;
  };
  const show = () => {
    $$('[data-f]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.f === fi));
    $$('[data-m]').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === mode));
    if (!floors.length) { stage.innerHTML = '<div class="empty"><p>This plan has not been drawn yet.</p></div>'; return; }
    if (mode === '3d') { stage.innerHTML = '<canvas aria-label="3D view of the plan"></canvas>'; PF.paint3d(stage.firstChild, p); return; }
    const f = floors[fi];
    if (!box) { const b = PF.geo.floorBox(f); box = { x: b.x - 0.6, y: b.y - 0.6, w: b.w + 1.2, h: b.h + 1.2 }; }
    const px = Math.max(box.w / (stage.clientWidth || 700), box.h / (stage.clientHeight || 500));
    const pins = p.comments.map((c, i) => c.floor === f.name ? `<g transform="translate(${c.x} ${c.y})"><circle r="${11 * px}" fill="var(--highlight)"/><text y="${4 * px}" text-anchor="middle" font-size="${12 * px}" font-weight="700" fill="#111827">${i + 1}</text></g>` : '').join('');
    stage.innerHTML = `<svg viewBox="${box.x} ${box.y} ${box.w} ${box.h}" class="${commenting ? 'commenting' : ''}" role="img" aria-label="${f.name} floor plan">${PF.floorSVG(f, { px, style: PF.EDITOR_STYLE, imperial: PF.state.units === 'imperial' })}${pins}${pending ? `<circle cx="${pending.x}" cy="${pending.y}" r="${9 * px}" fill="none" stroke="var(--highlight)" stroke-width="${3 * px}"/>` : ''}</svg>`;
  };
  const compose = () => {
    $('#compose').innerHTML = pending ? `<form id="cf"><label class="field"><span>Your comment</span><textarea id="ct" rows="3"></textarea></label><button type="submit" class="btn primary small">Post comment</button></form>` : commenting ? '<p class="muted">Click the plan where your comment belongs, or <button type="button" class="link" id="centre">add it to the centre</button>.</p>' : '';
    if (pending) $('#ct').focus();
  };
  const zoom = k => { const cx = box.x + box.w / 2, cy = box.y + box.h / 2; box.w = PF.clamp(box.w / k, 2, 40); box.h = PF.clamp(box.h / k, 2, 40); box.x = cx - box.w / 2; box.y = cy - box.h / 2; show(); };
  $('#main').addEventListener('click', e => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.dataset.f) { fi = +t.dataset.f; box = null; pending = null; show(); }
    if (t.dataset.m) { mode = t.dataset.m; show(); }
    if (t.dataset.z && box) zoom(+t.dataset.z);
    if (t.id === 'cm') { commenting = !commenting; pending = null; mode = '2d'; t.setAttribute('aria-pressed', commenting); show(); compose(); }
    if (t.id === 'centre') { pending = { x: box.x + box.w / 2, y: box.y + box.h / 2 }; show(); compose(); }
    if (t.dataset.v) { p.status = t.dataset.v === 'ok' ? 'Final' : 'Draft'; PF.save(); lists(); PF.toast(t.dataset.v === 'ok' ? 'Approved. Status on the dashboard is now Final' : 'Sent back as Draft with your comments'); }
  });
  $('#main').addEventListener('submit', e => { e.preventDefault(); const v = $('#ct').value.trim(); if (!v) return; p.comments.push({ x: pending.x, y: pending.y, floor: floors[fi].name, text: v }); pending = null; commenting = false; $('#cm').setAttribute('aria-pressed', 'false'); PF.save(); show(); compose(); lists(); });
  let drag = null;
  stage.addEventListener('pointerdown', e => { if (mode === '2d') drag = { x: e.clientX, y: e.clientY, bx: box.x, by: box.y, moved: false }; });
  stage.addEventListener('pointermove', e => {
    if (!drag) return;
    const k = Math.max(box.w / stage.clientWidth, box.h / stage.clientHeight);
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 5) drag.moved = true;
    if (drag.moved) { box.x = drag.bx - (e.clientX - drag.x) * k; box.y = drag.by - (e.clientY - drag.y) * k; show(); }
  });
  PF.on(window, 'pointerup', e => {
    if (drag && !drag.moved && commenting) {
      const svg = stage.querySelector('svg'), pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
      pending = { x: pt.x, y: pt.y }; show(); compose();
    }
    drag = null;
  });
  lists(); show();
});

/* =========================================================
   AI import
   ========================================================= */
const sketchSVG = blurry => {
  const j = (x, y) => [x + Math.sin(x * 7 + y) * 3, y + Math.cos(y * 5 + x) * 3];
  const l = (a, b, c, d) => { const p = j(a, b), q = j((a + c) / 2, (b + d) / 2), r = j(c, d); return `M${p}Q${q} ${r}`; };
  const t = (x, y, s, r = 0) => `<text x="${x}" y="${y}" transform="rotate(${r} ${x} ${y})">${s}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 460" role="img" aria-label="Hand-drawn sketch of a ground floor" ${blurry ? 'style="filter:blur(5px)"' : ''}><rect width="360" height="460" fill="#F7F3E8"/><g fill="none" stroke="#24314F" stroke-width="2.2" stroke-linecap="round"><path d="${[l(30, 30, 330, 30), l(330, 30, 330, 385), l(330, 385, 212, 383), l(212, 385, 212, 440), l(212, 440, 30, 440), l(30, 440, 30, 30), l(30, 190, 330, 192), l(212, 190, 213, 385), l(272, 190, 272, 270), l(272, 270, 330, 268), l(80, 440, 160, 442), l(90, 30, 170, 30)].join('')}"/><path d="${l(245, 190, 245, 232)}M245 232Q285 228 287 192"/></g><g fill="#24314F" font-family="'Segoe Print','Bradley Hand',cursive" font-size="17">${t(105, 110, 'Kitchen diner')}${t(140, 22, '5.9', -2)}${t(345, 130, '3.2', 90)}${t(70, 310, 'Lounge')}${t(105, 462, '3.6')}${t(18, 330, '4.8', -90)}${t(232, 310, 'Hall', 4)}${t(285, 235, 'WC')}${t(340, 255, '1.5?', 90)}</g></svg>`;
};
PF.route('import', root => {
  let stage = 'pick', original = '', items = [], timer = null;
  const tier = PF.state.account.tier;
  root.innerHTML = PF.shell('import', '<div id="imp"></div>');
  const box = $('#imp');
  const generated = () => {
    const semi = PF.semiPlan(), f = semi.floors[0];
    f.walls = f.walls.filter(w => !w.id.startsWith('x')); f.openings = f.openings.filter(o => f.walls.some(w => w.id === o.wall));
    f.fixtures = []; f.stairs = []; f.labels = f.labels.filter(l => l.name !== 'Garage');
    return { party: -0.15, compass: null, floors: [f, PF.emptyFloor('first', 'First')] };
  };
  let gen = null;
  const pick = () => {
    box.innerHTML = `<header class="page-head"><h1>Import a sketch or photo</h1></header>
      ${false ? '' : `
      <label class="drop" id="drop">${PF.icon('upload', 32)}<strong>Drop a sketch, old floor plan or photo</strong><span>JPG or PNG, up to 1.5 MB</span><input type="file" id="impFile" accept="image/png,image/jpeg"></label>
      <div class="row center"><button type="button" class="btn primary" data-i="sample">Use a sample sketch</button><button type="button" class="btn" data-i="blurry">Try a blurry photo (error state)</button></div>
      <p class="muted center">${PF.aiLeft()} of ${PF.aiAllowance()} AI imports left this month. Plans themselves are unlimited.</p>
      <p class="muted center small">Prototype: files are not uploaded or read. The result shown is sample data.</p>`}`;
    const drop = $('#drop', box);
    if (!drop) return;
    const take = file => { if (file && !/^image\/(png|jpeg)$/.test(file.type)) { PF.toast('Choose a JPG or PNG image'); return; } PF.readImage(file, url => { original = `<img src="${url}" alt="Your uploaded image">`; process(false); }); };
    $('#impFile', box).addEventListener('change', e => take(e.target.files[0]));
    drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); });
    drop.addEventListener('dragleave', () => drop.classList.remove('over'));
    drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('over'); take(e.dataTransfer.files[0]); });
  };
  const process = bad => {
    stage = 'work';
    const steps = ['Straightening the image', 'Finding walls and openings', 'Reading dimensions', 'Naming rooms'];
    box.innerHTML = `<header class="page-head"><h1>Reading your sketch</h1></header><div class="processing"><div class="scanline">${original}</div><div class="progress"><i id="bar"></i></div><p id="pstep" role="status">${steps[0]}</p><p class="muted">Usually 10 to 20 seconds.</p><button type="button" class="btn" data-i="skip">Skip the wait (prototype)</button></div>`;
    const total = bad ? 4000 : 12000, t0 = Date.now();
    const finish = () => { clearInterval(timer); bad ? failed() : review(); };
    timer = PF.every(() => {
      const k = Math.min(1, (Date.now() - t0) / total);
      if (!$('#bar')) { clearInterval(timer); return; }
      $('#bar').style.width = k * 100 + '%';
      $('#pstep').textContent = steps[Math.min(3, Math.floor(k * 4))];
      if (k >= 1) finish();
    }, 150);
    box.querySelector('[data-i="skip"]').addEventListener('click', finish);
  };
  const failed = () => {
    stage = 'error';
    box.innerHTML = `<header class="page-head"><h1>We could not read this photo</h1></header><div class="compare"><figure><figcaption>Your photo</figcaption><div class="paper">${original}</div></figure>
      <div class="card error-state" role="alert">${PF.icon('warn', 28)}<h2>Confidence too low to build a plan</h2><p>The image is blurred and the dimensions cannot be read. This has not used an AI import.</p><ul><li>Lay the sketch flat in good light</li><li>Fill the frame and hold the camera square to the page</li><li>Write dimensions clearly next to each wall</li></ul><div class="row"><button type="button" class="btn primary" data-i="again">Try another image</button><button type="button" class="btn" data-act="scratch">Draw it by hand</button></div></div></div>`;
  };
  const review = () => {
    stage = 'review';
    gen = generated();
    items = [['Reception Room', 'h', 4.8, 'Depth'], ['Kitchen/Diner', 'h', 3.2, 'Depth'], ['WC', 'h', 1.5, 'Depth']].map(([room, side, v, what]) => ({ room, side, v, what, ok: false }));
    paint();
  };
  const paint = () => {
    const f = gen.floors[0], rooms = PF.geo.rooms(f), left = items.filter(i => !i.ok).length;
    const marks = items.map((it, i) => { const r = rooms.find(x => x.name === it.room); return r ? `<g transform="translate(${r.c.x} ${r.box.y + r.box.h - 0.22})"><rect x="-0.5" y="-0.19" width="1" height="0.34" rx="0.08" fill="${it.ok ? 'var(--success-soft)' : 'var(--highlight-soft)'}" stroke="${it.ok ? 'var(--success)' : 'var(--highlight)'}" stroke-width="0.035"/><text y="0.07" text-anchor="middle" font-size="0.21" fill="var(--ink)" font-family="JetBrains Mono, monospace">${it.ok ? '✓' : '?'} ${it.v.toFixed(2)}m</text></g>` : ''; }).join('');
    box.innerHTML = `<header class="page-head"><h1>Check your plan</h1><div class="spacer"></div><button type="button" class="btn" data-i="again">Start again</button><button type="button" class="btn primary" data-i="accept">Accept and edit</button></header>
      <div class="compare"><figure><figcaption>Original</figcaption><div class="paper">${original}</div></figure><figure><figcaption>Editable plan</figcaption><div class="paper"><svg viewBox="-0.6 -0.6 7.3 9.5" role="img" aria-label="Generated ground floor plan">${PF.floorSVG(f, { px: 0.017, style: PF.EDITOR_STYLE, rooms })}${marks}</svg></div></figure></div>
      <section class="card confirm"><h2>${left ? `${left} dimension${left > 1 ? 's' : ''} to confirm` : 'All dimensions confirmed'}</h2><p class="muted">We were less sure about the values marked in amber. Check them against your notes.</p>
      ${items.map((it, i) => `<div class="confirm-row ${it.ok ? 'done' : ''}"><span>${it.room}, ${it.what.toLowerCase()}</span><input class="num" id="cv${i}" inputmode="decimal" value="${it.v.toFixed(2)}" aria-label="${it.room} ${it.what} in metres">m<button type="button" class="btn small" data-i="ok" data-n="${i}">${it.ok ? PF.icon('check', 14) + 'Confirmed' : 'Confirm'}</button></div>`).join('')}</section>`;
  };
  box.addEventListener('click', e => {
    const b = e.target.closest('[data-i]'); if (!b) return;
    const a = b.dataset.i;
    if (a === 'sample') { original = sketchSVG(false); process(false); }
    if (a === 'blurry') { original = sketchSVG(true); process(true); }
    if (a === 'again') { stage = 'pick'; pick(); }
    if (a === 'ok') {
      const it = items[+b.dataset.n], v = parseFloat($('#cv' + b.dataset.n).value.replace(',', '.'));
      if (!(v >= 0.5 && v <= 15)) { PF.toast('Enter a length between 0.5 and 15 metres'); return; }
      const f = gen.floors[0], r = PF.geo.rooms(f).find(x => x.name === it.room);
      if (r && Math.abs(v - r.box.h) > 0.001) {
        const before = PF.clone(f), n = PF.geo.rooms(f).length, xs = r.face.map(p => p.x);
        PF.moveLine(f, 'y', Math.max(...r.face.map(p => p.y)), Math.min(...xs), Math.max(...xs), v - r.box.h);
        if (PF.geo.rooms(f).length < n) { gen.floors[0] = before; PF.toast('That length would remove a neighbouring room'); return; }
      }
      it.v = v; it.ok = true; paint();
    }
    if (a === 'accept') {
      const left = items.filter(i => !i.ok).length;
      const done = () => {
        PF.state.account.aiUsed++;
        if (!PF.gate()) return; PF.newPlan(Object.assign({ address: 'Imported sketch, 14 Willen Road, Milton Keynes MK15' }, gen));
        PF.go('editor');
      };
      if (!left) { done(); return; }
      const m = PF.modal({ title: `${left} dimension${left > 1 ? 's are' : ' is'} unconfirmed`, body: '<p>You can fix them in the editor, but check them before the plan goes to a portal.</p>', foot: '<button type="button" class="btn" data-close2>Go back</button><button type="button" class="btn primary" id="anyway">Edit anyway</button>' });
      $('[data-close2]', m).addEventListener('click', () => PF.closeModal());
      $('#anyway', m).addEventListener('click', () => { PF.closeModal(); done(); });
    }
  });
  pick();
});

/* =========================================================
   LiDAR scan (iPad and iPhone mock-ups)
   ========================================================= */
const SCAN = ['Reception Room', 'Kitchen/Diner', 'Hallway', 'WC'];
PF.route('scan', root => {
  let done = 0, pct = 0, phase = 'ready';
  root.innerHTML = PF.shell('scan', `<header class="page-head"><h1>Scan with iPhone or iPad</h1></header><p class="muted">These mock-ups show the capture app. Press the buttons on either device. Processing happens on your device.</p><div class="devices"><figure><div class="device phone"><div class="screen" data-screen></div></div><figcaption>iPhone, 390 px</figcaption></figure><figure class="ipad-fig"><div class="device tablet"><div class="screen" data-screen></div></div><figcaption>iPad</figcaption></figure></div>`);
  const roomScene = () => `<svg class="ar" viewBox="0 0 300 260" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><rect width="300" height="260" fill="#2B3138"/><path d="M0 260L70 180H230L300 260Z" fill="#4A4238"/><path d="M70 180V60H230V180Z" fill="#59616B"/><path d="M0 0L70 60V180L0 260Z" fill="#48505A"/><path d="M300 0L230 60V180L300 260Z" fill="#414852"/><rect x="115" y="85" width="70" height="55" fill="#8FB8C9"/><g stroke="#F59E0B" stroke-width="2.5" fill="none" stroke-dasharray="${pct * 9} 2000"><path d="M70 180H230V60H70Z"/><path d="M70 180L0 260M230 180L300 260M70 60L0 0M230 60L300 0"/></g></svg>`;
  const merged = () => { const f = PF.semiPlan().floors[0]; f.walls = f.walls.filter(w => !w.id.startsWith('x')); f.openings = f.openings.filter(o => f.walls.some(w => w.id === o.wall)); f.labels = f.labels.filter(l => l.name !== 'Garage'); f.fixtures = []; return f; };
  const view = () => {
    if (phase === 'merged') {
      const f = merged();
      return `<div class="scan-merged"><h3>Ground floor merged</h3><svg viewBox="-0.6 -0.6 7.3 9.5" role="img" aria-label="Merged floor preview">${PF.floorSVG(f, { px: 0.022, style: PF.EDITOR_STYLE })}</svg><p class="num">${PF.area(PF.floorArea({ party: -0.15 }, f, PF.state.areaOpts))} ${PF.basisLabel()}</p><button type="button" class="btn primary wide" data-s="open">Open in editor</button><button type="button" class="btn wide" data-s="reset">Scan again</button></div>`;
    }
    return `${roomScene()}<div class="scan-ui"><div class="scan-top"><strong>${SCAN[Math.min(done, SCAN.length - 1)]}</strong><span>Room ${Math.min(done + 1, SCAN.length)} of ${SCAN.length}</span></div>
      <div class="scan-rooms">${SCAN.map((r, i) => `<span class="${i < done ? 'ok' : i === done ? 'now' : ''}">${i < done ? PF.icon('check', 12) : ''}${r}</span>`).join('')}</div>
      <div class="scan-bottom"><div class="progress"><i style="width:${pct}%"></i></div><p role="status">${phase === 'ready' ? 'Stand in a corner and move slowly round the room' : phase === 'scanning' ? 'Scanning, ' + pct + '%' : SCAN[done - 1] + ' captured'}</p>
      ${phase === 'scanning' ? '<button type="button" class="btn wide" data-s="stop">Cancel room</button>' : `<button type="button" class="btn primary wide" data-s="${done >= SCAN.length ? 'merge' : 'start'}">${done >= SCAN.length ? 'Merge ' + SCAN.length + ' rooms' : done ? 'Scan next room' : 'Start scanning'}</button>`}
      <p class="device-note">${PF.icon('lock', 13)}Processing happens on your device</p></div></div>`;
  };
  const paint = () => $$('[data-screen]').forEach(s => { s.innerHTML = view(); });
  let timer = null;
  $('#main').addEventListener('click', e => {
    const b = e.target.closest('[data-s]'); if (!b) return;
    const a = b.dataset.s;
    if (a === 'start') {
      phase = 'scanning'; pct = 0;
      timer = PF.every(() => { pct += 4; if (pct >= 100) { clearInterval(timer); done++; phase = 'captured'; pct = 100; } paint(); }, 90);
    }
    if (a === 'stop') { clearInterval(timer); phase = done ? 'captured' : 'ready'; pct = 0; }
    if (a === 'merge') phase = 'merged';
    if (a === 'reset') { done = 0; pct = 0; phase = 'ready'; }
    if (a === 'open') { const f = merged(); if (!PF.gate()) return; PF.newPlan({ address: 'LiDAR scan, 14 Willen Road, Milton Keynes MK15', party: -0.15, floors: [f, PF.emptyFloor('first', 'First')] }); PF.go('editor'); return; }
    paint();
  });
  paint();
});

/* =========================================================
   Brand kits and white-label
   ========================================================= */
let kitSel = 'willen';
PF.route('brand-kits', root => {
  const producer = PF.state.account.tier === 'enterprise';
  if (!producer) kitSel = PF.state.kits[0].id;
  const kit = kitById(kitSel); kitSel = kit.id;
  const sample = PF.samplePlan();
  const col = (k, l, v) => `<label class="field"><span>${l}</span><input type="color" data-k="${k}" value="${v}"></label>`;
  const sel = (k, l, opts) => `<label class="field"><span>${l}</span><select data-k="${k}">${opts.map(([v, n]) => `<option value="${v}" ${String(kit[k]) === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`;
  root.innerHTML = PF.shell('brand-kits', `<header class="page-head"><h1>Brand kits</h1><div class="spacer"></div><button type="button" class="btn" id="newKit" ${producer ? '' : 'disabled'}>${PF.icon('plus')}New brand kit</button></header>
    ${producer ? '' : '<p class="notice">Your plan includes 1 brand. Enterprise adds unlimited client brands. Switch the demo account at the bottom left to try it.</p>'}
    <div class="kit-layout"><div><ul class="kit-list">${PF.state.kits.slice(0, producer ? undefined : 1).map(k => `<li><button type="button" data-kit="${k.id}" aria-pressed="${k.id === kit.id}"><span class="avatar" style="background:${k.primary};color:${k.accent}">${esc(k.initials)}</span>${esc(k.name)}</button></li>`).join('')}</ul>
      ${producer ? `<h2>Clients</h2><ul class="client-list">${PF.state.clients.map((c, i) => { const k = kitById(c.kit); return `<li><span class="avatar" style="background:${k.primary};color:${k.accent}">${esc(k.initials)}</span><label class="field"><span>${esc(c.name)}</span><select data-client-kit="${i}">${PF.state.kits.map(x => `<option value="${x.id}" ${x.id === c.kit ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label></li>`; }).join('')}</ul>` : ''}</div>
    <form class="card kit-form" onsubmit="return false">
      <label class="field"><span>Name on plans</span><input data-k="name" value="${esc(kit.name)}"></label>
      <label class="field"><span>Logo</span><input type="file" id="kLogo" accept="image/png,image/jpeg,image/svg+xml"></label>${kit.logo ? '<button type="button" class="link" id="kNoLogo">Remove logo</button>' : ''}
      <div class="row">${col('primary', 'Main', kit.primary)}${col('accent', 'Accent', kit.accent)}${col('wallColour', 'Walls', kit.wallColour)}</div>
      ${sel('font', 'Font', [['Inter', 'Inter'], ['Serif', 'Serif'], ['Mono', 'Monospaced']])}
      ${sel('wallStyle', 'Wall style', [['solid', 'Solid'], ['hatched', 'Hatched']])}
      <label class="switch"><input type="checkbox" data-k="mono" ${kit.mono ? 'checked' : ''}><span></span>Monochrome rooms</label>
      <div class="row">${[['living', 'Living'], ['bed', 'Bedrooms'], ['kitchen', 'Kitchen'], ['bath', 'Bathrooms']].map(([k, l]) => `<label class="field"><span>${l} fill</span><input type="color" data-fill="${k}" value="${kit.fills[k]}" ${kit.mono ? 'disabled' : ''}></label>`).join('')}</div>
      ${sel('labelStyle', 'Room labels', [['full', 'Name, metric and imperial'], ['metric', 'Name and metric'], ['name', 'Name only']])}
      <label class="field"><span>Disclaimer</span><textarea data-k="disclaimer" rows="2">${esc(kit.disclaimer)}</textarea></label>
      <label class="field"><span>Footer contact details</span><input data-k="footer" value="${esc(kit.footer)}"></label>
    </form>
    <div class="card preview"><h2>Live preview</h2><div class="sheet" id="kPrev"></div></div></div>`);
  const prev = () => { $('#kPrev').innerHTML = PF.sheetSVG(sample, kit, { w: 1600, h: 1200, area: true, compass: true, disclaimer: true, imperialToo: true }); };
  const main = $('#main');
  main.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.k && t.type !== 'checkbox') kit[t.dataset.k] = t.value;
    else if (t.dataset.fill) kit.fills[t.dataset.fill] = t.value;
    else return;
    PF.save(); prev();
  });
  main.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.k === 'mono') { kit.mono = t.checked; $$('[data-fill]').forEach(x => { x.disabled = t.checked; }); PF.save(); prev(); }
    if (t.id === 'kLogo') PF.readImage(t.files[0], url => { kit.logo = url; PF.save(); PF.render(); });
    if (t.dataset.clientKit) { const c = PF.state.clients[+t.dataset.clientKit]; c.kit = t.value; PF.save(); PF.toast(kitById(t.value).name + ' kit assigned to ' + c.name); }
  });
  main.addEventListener('click', e => {
    const b = e.target.closest('[data-kit]'); if (b) { kitSel = b.dataset.kit; PF.render(); }
    if (e.target.closest('#kNoLogo')) { kit.logo = ''; PF.save(); PF.render(); }
    if (e.target.closest('#newKit')) { const k = Object.assign(PF.clone(PF.state.kits[0]), { id: PF.uid('k'), name: 'New client', initials: 'NC', primary: '#1F3A5F', accent: '#F4A261', wallColour: '#1F2937', logo: '', footer: 'Contact details' }); PF.state.kits.push(k); PF.state.clients.push({ name: k.name, kit: k.id }); kitSel = k.id; PF.save(); PF.render(); }
  });
  prev();
});

/* =========================================================
   Team and billing
   ========================================================= */
let tab = 'billing';
const INVOICES = [['PF-2026-0012', '2026-12-01'], ['PF-2026-0011', '2026-11-01'], ['PF-2026-0010', '2026-10-01'], ['PF-2026-0009', '2026-09-01']];
PF.route('billing', root => {
  const a = PF.state.account, tier = PF.TIERS.find(t => t.id === a.tier), net = tier.price, gross = net * 1.2;
  root.innerHTML = PF.shell('billing', `<header class="page-head"><h1>Team and billing</h1></header>
    <div class="seg tabs" role="group" aria-label="Section">${[['billing', 'Billing and invoices'], ['users', 'Users and roles'], ['offices', 'Offices'], ['reminders', 'Reminders']].map(t => `<button type="button" data-tab="${t[0]}">${t[1]}</button>`).join('')}</div><div id="tabBody"></div>`);
  const body = $('#tabBody');
  const paint = () => {
    $$('[data-tab]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === tab));
    if (tab === 'billing' && !a.subscribed) body.innerHTML = `<section class="card plan-now"><div><h2>Free plan <span class="pill s-draft">Not subscribed</span></h2><p class="muted">${PF.freeStatus()}</p><p class="muted">Nothing is charged until you subscribe.</p></div><div class="stack"><a class="btn" href="#pricing">Compare plans</a><button type="button" class="btn primary" data-b="subscribe">Subscribe</button></div></section><section class="card"><h2>VAT invoices</h2><p class="muted">No invoices yet. You get a VAT invoice after each payment.</p></section>`;
    else if (tab === 'billing') body.innerHTML = `
      <section class="card plan-now"><div><h2>${tier.name}${a.cancelled ? ' <span class="pill s-draft">Cancelled</span>' : ''}</h2>
        <p class="num big">${PF.money(net)}<small> a month + VAT (${PF.money(Math.round(gross * 100) / 100)} total)</small></p>
        <p class="muted">${a.cancelled ? 'You will not be charged again. Your plans stay available until 28 December 2026.' : 'Next payment 1 January 2027.'}</p></div>
        <div class="stack"><a class="btn" href="#pricing">Change plan</a>${a.cancelled ? '<button type="button" class="btn primary" data-b="resume">Resume subscription</button>' : '<button type="button" class="btn danger" data-b="cancel">Cancel subscription</button>'}</div></section>
      <section class="card"><h2>VAT invoices</h2><p class="muted">Sample history for this demo account.</p><div class="table-wrap"><table class="data"><thead><tr><th>Invoice</th><th>Date</th><th>Net</th><th>VAT 20%</th><th>Total</th><th><span class="sr">Actions</span></th></tr></thead><tbody>${INVOICES.map((i, n) => `<tr><td class="num">${i[0]}</td><td>${PF.date(i[1])}</td><td class="num">£${net.toFixed(2)}</td><td class="num">£${(net * 0.2).toFixed(2)}</td><td class="num">£${gross.toFixed(2)}</td><td><button type="button" class="link" data-b="invoice" data-n="${n}">View</button></td></tr>`).join('')}</tbody></table></div></section>`;
    if (tab === 'users') body.innerHTML = `<section class="card"><div class="page-head"><h2>Users</h2><div class="spacer"></div><button type="button" class="btn primary" data-b="invite">Invite someone</button></div><div class="table-wrap"><table class="data"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th><span class="sr">Actions</span></th></tr></thead><tbody>${PF.state.users.map((u, i) => `<tr><td>${esc(u.name)}</td><td>${esc(u.email)}</td><td><select data-role="${i}" aria-label="Role for ${esc(u.name)}">${['Admin', 'Editor', 'Viewer'].map(r => `<option ${u.role === r ? 'selected' : ''}>${r}</option>`).join('')}</select></td><td><button type="button" class="link" data-b="remove" data-n="${i}">Remove</button></td></tr>`).join('')}</tbody></table></div><p class="muted">${PF.state.users.length} of ${PF.userLimit() === Infinity ? 'unlimited' : PF.userLimit()} users on ${tier.name}.${PF.state.users.length > PF.userLimit() ? ' You have more users than this plan includes, so you would need Business to keep them all.' : ''}</p><p class="muted">Admins manage billing, users and brand kits. Editors draw, export and share. Viewers can only look.</p></section>`;
    if (tab === 'offices') body.innerHTML = `<section class="card"><h2>Offices</h2><div class="table-wrap"><table class="data"><thead><tr><th>Office</th><th>Address</th><th>Users</th></tr></thead><tbody><tr><td>Milton Keynes</td><td>14 Silbury Boulevard, MK9</td><td class="num">${PF.state.users.length}</td></tr></tbody></table></div><p class="muted">Every plan covers one office in this prototype. Enterprise adds single sign-on and more branches.</p></section>`;
    if (tab === 'reminders') body.innerHTML = `<section class="card"><h2>Reminders</h2>${[['renew', 'Email me 3 days before each renewal'], ['invoice', 'Email me each VAT invoice']].map(r => `<label class="switch"><input type="checkbox" data-rem="${r[0]}" ${a.reminders[r[0]] ? 'checked' : ''}><span></span>${r[1]}</label>`).join('')}<p class="muted">Sent to ${esc(a.email)}.</p></section>`;
  };
  const invoice = n => {
    const [no, date] = INVOICES[n];
    const lines = [['PlanFlow', 22, 700], ['VAT invoice ' + no, 16, 700], ['Date: ' + PF.date(date), 13], ['Supplier VAT number: [to be issued]', 13], ['To: Willen & Co Estate Agents, 14 Silbury Boulevard, Milton Keynes MK9', 13], [`${tier.name} subscription, one month`, 13], ['Net: £' + net.toFixed(2), 13], ['VAT at 20%: £' + (net * 0.2).toFixed(2), 13], ['Total: £' + gross.toFixed(2), 16, 700]];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="595" height="420" viewBox="0 0 595 420"><rect width="595" height="420" fill="#fff"/>${lines.map((l, i) => `<text x="40" y="${56 + i * 40}" font-family="Arial, sans-serif" font-size="${l[1]}" font-weight="${l[2] || 400}" fill="#111827">${esc(l[0])}</text>`).join('')}</svg>`;
    const m = PF.modal({ title: 'Invoice ' + no, body: `<div class="sheet">${svg}</div>`, foot: '<button type="button" class="btn primary" id="invDl">Download PDF</button>' });
    $('#invDl', m).addEventListener('click', async () => { const c = await svgToCanvas(svg, 595, 420, 2); PF.saveFile(no + '.pdf', new Blob([pdfBytes(await canvasBytes(c, 'image/jpeg'), c.width, c.height, 'portrait', 'A4')], { type: 'application/pdf' })); });
  };
  $('#main').addEventListener('click', e => {
    const t = e.target.closest('[data-tab]'); if (t) { tab = t.dataset.tab; paint(); return; }
    const b = e.target.closest('[data-b]'); if (!b) return;
    const act = b.dataset.b;
    if (act === 'cancel') {
      const m = PF.modal({ title: 'Cancel your subscription?', body: '<p>You keep full access until 28 December 2026, and you can download every plan. You will not be charged again.</p>', foot: '<button type="button" class="btn" id="keep">Keep my plan</button><button type="button" class="btn danger" id="yes">Cancel subscription</button>' });
      $('#keep', m).addEventListener('click', () => PF.closeModal());
      $('#yes', m).addEventListener('click', () => { a.cancelled = true; PF.save(); PF.closeModal(); PF.toast('Cancelled. Thank you for using PlanFlow'); paint(); });
    }
    if (act === 'resume') { a.cancelled = false; PF.save(); paint(); PF.toast('Subscription resumed'); }
    if (act === 'invoice') invoice(+b.dataset.n);
    if (act === 'remove') {
      const i = +b.dataset.n, u = PF.state.users[i];
      if (u.role === 'Admin' && PF.state.users.filter(x => x.role === 'Admin').length === 1) { PF.toast('Make someone else an Admin first'); return; }
      PF.state.users.splice(i, 1); PF.save(); paint();
      PF.toast(u.name + ' removed', { label: 'Undo', run: () => { PF.state.users.splice(i, 0, u); PF.save(); paint(); } });
    }
    if (act === 'subscribe') { PF.subscribe(); return; }
    if (act === 'invite') {
      if (PF.state.users.length >= PF.userLimit()) { PF.modal({ title: 'Your plan is full', body: `<p>${tier.name} includes ${PF.userLimit()} user${PF.userLimit() === 1 ? '' : 's'}. ${a.tier === 'solo' ? 'Business covers up to 10 users for £79.99 a month.' : 'Enterprise has unlimited users for £149.99 a month.'}</p>`, foot: '<button type="button" class="btn" data-close>Not now</button><a class="btn primary" href="#pricing">Change plan</a>' }); return; }
      const m = PF.modal({ title: 'Invite someone', body: '<form id="inv"><label class="field"><span>Name</span><input id="iName" value="Priya Shah" required></label><label class="field"><span>Email</span><input id="iMail" type="email" value="priya@willenandco.example" required></label><label class="field"><span>Role</span><select id="iRole"><option>Editor</option><option>Admin</option><option>Viewer</option></select></label><p class="muted small">Prototype: no email is sent.</p></form>', foot: '<button type="submit" form="inv" class="btn primary">Send invite</button>' });
      $('#inv', m).addEventListener('submit', ev => { ev.preventDefault(); PF.state.users.push({ name: $('#iName', m).value, email: $('#iMail', m).value, role: $('#iRole', m).value }); PF.save(); PF.closeModal(); paint(); PF.toast('Invite added'); });
    }
  });
  body.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.role) {
      const u = PF.state.users[+t.dataset.role];
      if (u.role === 'Admin' && t.value !== 'Admin' && PF.state.users.filter(x => x.role === 'Admin').length === 1) { t.value = 'Admin'; PF.toast('At least one person must be an Admin'); return; }
      u.role = t.value; PF.save(); PF.toast(u.name + ' is now ' + t.value);
    }
    if (t.dataset.rem) { a.reminders[t.dataset.rem] = t.checked; PF.save(); }
  });
  paint();
});
})();
