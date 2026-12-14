'use strict';
/* Marketing, pricing, sign-up, onboarding and dashboard. */
(function () {
const $ = PF.$, $$ = PF.$$, esc = PF.esc;
const site = (inner) => `
  <header class="site-head"><a href="#landing" class="plain" aria-label="PlanFlow home">${PF.logo()}</a>
    <nav aria-label="Main"><a href="#pricing">Pricing</a><a href="#scan">LiDAR scan</a><a href="#system">Design system</a></nav>
    <div class="spacer"></div>${PF.themeButton()}<a href="#dashboard" class="btn ghost">Sign in</a><button type="button" class="btn primary" data-act="go" data-arg="signup">Start free trial</button></header>
  <main id="main">${inner}</main>
  <footer class="site-foot"><p>${PF.logo()}</p><p>Prototype. PlanFlow is a working name. All agencies, people, addresses and prices shown are for illustration.</p></footer>`;

/* looping or one-off drawing animation of the sample semi, used on the landing page and in onboarding */
PF.miniDemo = (host, { loop = true } = {}) => {
  const target = PF.semiPlan();
  target.floors.forEach(f => { f.walls = f.walls.filter(w => !w.id.startsWith('x')); f.fixtures = f.fixtures.filter(x => x.type !== 'car'); f.labels = f.labels.filter(l => l.name !== 'Garage'); f.openings = f.openings.filter(o => f.walls.some(w => w.id === o.wall)); });
  const steps = PF.buildSteps(target), total = steps.reduce((s, x) => s + x.ms, 0);
  host.innerHTML = `<div class="demo-top"><span class="timer-badge num">${PF.icon('clock', 14)}<span class="t">0m 00s</span></span><span class="demo-cap">Drawing 14 Willen Road</span><button type="button" class="btn ghost small replay">${PF.icon('rotate', 14)}Replay</button></div>
    <svg class="demo-plan" viewBox="-0.8 -0.8 14.6 10" role="img" aria-label="A three bedroom semi-detached house being drawn, ground floor then first floor"></svg>`;
  const svg = $('.demo-plan', host), time = $('.t', host), cap = $('.demo-cap', host);
  let floors, i, t, last, done, raf = null;
  const render = partial => {
    let s = '';
    floors.forEach((f, k) => {
      let p = PF.floorSVG(f, { px: 0.018, style: PF.EDITOR_STYLE });
      if (partial && partial.fi === k) { const w = partial.wall; p += `<path d="M${w.x1} ${w.y1}L${w.x1 + (w.x2 - w.x1) * partial.k} ${w.y1 + (w.y2 - w.y1) * partial.k}" stroke="var(--accent)" stroke-width="${w.t}" stroke-linecap="square"/><path d="M${w.x1 - (w.y1 === w.y2 ? 1 : 0)} ${w.y1 - (w.x1 === w.x2 ? 1 : 0)}L${w.x2 + (w.y1 === w.y2 ? 1 : 0)} ${w.y2 + (w.x1 === w.x2 ? 1 : 0)}" stroke="var(--highlight)" stroke-width="0.03" stroke-dasharray="0.12 0.08" fill="none"/>`; }
      s += `<g transform="translate(${k * 7} 0)">${p}${f.walls.length ? `<text x="2.9" y="8.95" text-anchor="middle" font-size="0.3" fill="var(--ink-2)">${f.name} floor</text>` : ''}</g>`;
    });
    svg.innerHTML = s;
  };
  const reset = () => { floors = target.floors.map(f => PF.emptyFloor(f.id, f.name)); i = 0; t = 0; done = 0; last = performance.now(); };
  const finish = () => { floors = target.floors; render(); time.textContent = '2m 41s'; cap.textContent = 'Drawn in 2m 41s'; host.classList.add('done'); };
  const frame = now => {
    if (!svg.isConnected) return;
    t += Math.min(80, now - last); last = now;
    let s = steps[i];
    while (s && t >= s.ms) { t -= s.ms; done += s.ms; PF.applyStep(floors, s); i++; s = steps[i]; }
    if (!s) {
      finish(); raf = null;
      if (loop) PF.later(start, 6000);
      return;
    }
    render(s.wall ? { fi: s.fi, wall: s.wall, k: t / s.ms } : null);
    time.textContent = PF.clock(161 * (done + t) / total);
    cap.textContent = s.note || s.caption;
    raf = requestAnimationFrame(frame);
  };
  function start() { if (raf) cancelAnimationFrame(raf); host.classList.remove('done'); reset(); raf = requestAnimationFrame(frame); }
  $('.replay', host).addEventListener('click', start);
  PF.cleanup.push(() => cancelAnimationFrame(raf));
  if (PF.reducedMotion()) { reset(); finish(); } else start();
};

const faq = [
  ['Do prices include VAT?', 'No. Prices are shown excluding VAT, which is added at the standard UK rate of 20%. Every payment produces a VAT invoice you can download.'],
  ['How accurate are the plans?', 'They are as accurate as the measurements you enter or capture. Type exact lengths from your laser measure for the best result. Plans carry a disclaimer that they are for illustrative purposes and measurements are approximate.'],
  ['Which area basis do you use?', 'Gross internal area (GIA) by default, with IPMS 3B as an option. The basis is labelled on screen and on exports. You can leave out areas under 1.5m headroom and garages or outbuildings. Check which basis your instruction requires.'],
  ['What happens to our data?', 'Your plans belong to you. You can export or delete them at any time, and we act as your data processor under UK GDPR. LiDAR scans are processed on your device. Hosting region and subprocessors: [to be confirmed before launch].'],
  ['Is there a limit on plans?', 'Office and Producer include unlimited plans, subject to a fair-use policy that stops reselling of accounts and automated bulk generation. AI imports have a monthly allowance.']
];

PF.route('landing', root => {
  root.innerHTML = site(`
    <section class="hero">
      <div><h1>Portal-ready floor plans in minutes. One flat price. Unlimited plans. No credits.</h1>
        <p class="lead">For UK estate and letting agents, assessors and property photographers. Draw, brand and send a plan to Rightmove, Zoopla or OnTheMarket the same day.</p>
        <div class="row"><button type="button" class="btn primary lg" data-act="go" data-arg="signup">Start your 14-day free trial</button><button type="button" class="btn lg" data-act="go" data-arg="pricing">See pricing</button></div>
        <p class="muted">No card needed. From £19 a month, excluding VAT.</p></div>
      <div class="demo-card" id="heroDemo"></div>
    </section>
    <ul class="strip" aria-label="What makes PlanFlow different">${['No credits', 'No plan caps', 'No 24-hour redraw wait', 'Cancel in two clicks'].map(x => `<li>${PF.icon('check')}${x}</li>`).join('')}</ul>
    <section class="band three">
      <div><h2>Measure, type, done</h2><p>Type 4.25 and press Enter. Walls snap square, corners join and rooms name themselves. Areas update as you go.</p></div>
      <div><h2>Your brand on every plan</h2><p>Logo, colours, wall style and disclaimer are applied on export, so nothing needs redoing in another tool.</p></div>
      <div><h2>Sketch to plan in seconds</h2><p>Photograph a hand-drawn sketch or an old plan, check the dimensions we were unsure of, and edit straight away.</p></div>
    </section>
    <section class="band"><h2>What agents say</h2><div class="three">${[1, 2, 3].map(n => `<figure class="placeholder"><blockquote>Customer quote ${n}, to be collected from trial users</blockquote><figcaption>Name, role, agency</figcaption></figure>`).join('')}</div>
      <div class="logos">${['Agency logo', 'Agency logo', 'Agency logo', 'Agency logo'].map(l => `<span class="placeholder">${l}</span>`).join('')}</div></section>
    <section class="band narrow"><h2>Questions</h2>${faq.map(f => `<details><summary>${f[0]}</summary><p>${f[1]}</p></details>`).join('')}</section>
    <section class="band cta"><h2>Draw your first plan today</h2><button type="button" class="btn primary lg" data-act="go" data-arg="signup">Start free trial</button></section>`);
  PF.miniDemo($('#heroDemo'));
});

const TIERS = [
  { id: 'ppp', name: 'Pay per plan', price: 6, unit: 'per plan', blurb: 'No subscription.', items: ['One branded export per plan, re-export as often as you like', '1 brand', 'PNG, PDF and SVG'], cta: 'Buy a plan' },
  { id: 'starter', name: 'Starter', price: 19, blurb: 'For occasional listings.', items: ['10 plans a month', '1 brand', '2 users', 'PNG and PDF export'] },
  { id: 'office', name: 'Office', price: 49, popular: true, blurb: 'For one busy branch.', items: ['Unlimited plans', 'Unlimited users in one office', '1 brand', '30 AI imports a month', 'iPhone and iPad LiDAR capture', 'PNG, PDF and SVG export'] },
  { id: 'producer', name: 'Producer', price: 99, blurb: 'For assessors and photographers.', items: ['Unlimited plans', '100 AI imports a month', 'Unlimited client brands (white-label)', 'Client portal', 'DXF export', 'Bulk export'] },
  { id: 'ent', name: 'Enterprise', price: null, blurb: 'Multi-branch groups.', items: ['Several offices', 'Single sign-on (SSO)', 'CRM and portal integrations', 'API access'], cta: 'Talk to us' }
];
PF.TIERS = TIERS;
let annual = false, volume = 20, rival = 10;
PF.route('pricing', root => {
  root.innerHTML = site(`
    <section class="band center"><h1>One flat price. No credits.</h1><p class="lead">All prices exclude VAT. Cancel any time, no contract.</p>
      <div class="seg" role="group" aria-label="Billing period"><button type="button" data-bill="m">Monthly</button><button type="button" data-bill="y">Annual, 2 months free</button></div></section>
    <section class="tiers" id="tiers"></section>
    <section class="band calc"><h2>How many plans do you draw a month?</h2>
      <label class="field"><span class="sr">Plans per month</span><input type="range" id="vol" min="1" max="160" value="${volume}"></label>
      <div class="calc-out" id="calcOut" aria-live="polite"></div>
      <label class="field inline"><span>What a per-plan service charges you now (£, our starting assumption)</span><input id="rival" class="num" type="number" min="1" max="60" value="${rival}"></label></section>
    <section class="band narrow small-print"><h2>Small print</h2><p><strong>Fair use.</strong> Unlimited plans are for the normal work of your business. They do not cover sharing one account with other companies, reselling access, or generating plans automatically. If usage looks outside this, we will talk to you before changing anything, and we will never add charges without your agreement.</p><p>Prices exclude VAT at 20%. Cancel any time, no contract. Cancelling keeps your plans available to download until the end of the period you have paid for.</p></section>`);
  const render = () => {
    $$('[data-bill]').forEach(b => b.setAttribute('aria-pressed', (b.dataset.bill === 'y') === annual));
    $('#tiers').innerHTML = TIERS.map(t => {
      const sub = t.price && t.id !== 'ppp';
      const big = t.price == null ? 'Custom' : sub && annual ? PF.money(t.price * 10) : PF.money(t.price);
      const per = t.price == null ? '' : t.unit || (annual ? 'a year' : 'a month');
      const note = sub ? (annual ? `Works out at ${PF.money(Math.round(t.price * 1000 / 12) / 100)} a month. ${PF.money(t.price * 12)} inc. VAT` : `${PF.money(Math.round(t.price * 120) / 100)} a month inc. VAT`) : t.price ? '£7.20 inc. VAT' : 'Priced per group';
      return `<article class="price-card ${t.popular ? 'popular' : ''}">${t.popular ? '<span class="ribbon">Most popular</span>' : ''}<h2>${t.name}</h2><p class="muted">${t.blurb}</p><p class="price"><span class="num">${big}</span> <small>${per}</small></p><p class="muted small">${note}</p><ul>${t.items.map(i => `<li>${PF.icon('check', 16)}<span>${i}</span></li>`).join('')}</ul><button type="button" class="btn ${t.popular ? 'primary' : ''}" data-act="choose" data-arg="${t.id}">${t.cta || 'Start free trial'}</button></article>`;
    }).join('');
    const opts = [['Pay per plan', volume * 6]];
    if (volume <= 10) opts.push(['Starter', 19]);
    opts.push(['Office', 49]);
    const best = opts.slice().sort((a, b) => a[1] - b[1])[0];
    const other = volume * rival;
    $('#calcOut').innerHTML = `<div><span class="muted">Plans a month</span><strong class="num">${volume}</strong></div>
      <div class="accent"><span class="muted">Cheapest with us: ${best[0]}</span><strong class="num">${PF.money(Math.round(best[1] / volume * 100) / 100)} a plan</strong><span class="num">${PF.money(best[1])} a month</span></div>
      <div><span class="muted">Per-plan service at ${PF.money(rival)}</span><strong class="num">${PF.money(rival)} a plan</strong><span class="num">${PF.money(other)} a month</span></div>
      <p>${other > best[1] ? `You would keep about <strong>${PF.money(other - best[1])}</strong> a month.` : 'At this volume a per-plan service costs about the same or less.'}${volume > 30 ? ' If you work for several agencies, Producer at £99 adds white-label brands and bulk export.' : ''}</p>`;
  };
  $('#main').addEventListener('click', e => { const b = e.target.closest('[data-bill]'); if (b) { annual = b.dataset.bill === 'y'; render(); } });
  $('#vol').addEventListener('input', e => { volume = +e.target.value; render(); });
  $('#rival').addEventListener('input', e => { rival = PF.clamp(+e.target.value || 1, 1, 60); render(); });
  render();
});
PF.actions.choose = id => {
  if (id === 'ent') { PF.modal({ title: 'Talk to us', body: '<p>In the live product this opens a short enquiry form for multi-branch groups.</p><p class="muted">Prototype: nothing is sent.</p>' }); return; }
  PF.state.account.tier = id === 'ppp' ? 'starter' : id; PF.save(); PF.go('signup');
};

/* ---------- sign-up and onboarding ---------- */
const stepper = n => `<ol class="stepper" aria-label="Step ${n} of 3">${['Sign up', 'Your brand', 'First plan'].map((s, i) => `<li ${i + 1 === n ? 'aria-current="step"' : ''} class="${i + 1 < n ? 'done' : ''}"><span>${i + 1 < n ? PF.icon('check', 14) : i + 1}</span>${s}</li>`).join('')}</ol>`;
const onboard = (n, inner) => `<header class="site-head"><a href="#landing" class="plain">${PF.logo()}</a><div class="spacer"></div>${PF.themeButton()}</header><main id="main" class="onboard">${stepper(n)}${inner}</main>`;
const trialDates = 'Your trial ends on 28 December 2026. We will remind you 3 days before, on 25 December.';

PF.route('signup', root => {
  root.innerHTML = onboard(1, `<div class="card auth"><h1>Start your 14-day free trial</h1><p class="muted">No card required.</p>
    <button type="button" class="btn lg wide" data-act="sso" data-arg="Google">Continue with Google</button>
    <button type="button" class="btn lg wide" data-act="sso" data-arg="Microsoft">Continue with Microsoft</button>
    <div class="or">or</div>
    <form id="su" novalidate><label class="field"><span>Work email</span><input id="email" type="email" autocomplete="off" value="sarah@willenandco.example"></label><p class="err" id="emailErr" role="alert" hidden>Enter an email address such as name@agency.co.uk</p><button type="submit" class="btn primary lg wide">Continue with email</button></form>
    <p class="notice">${PF.icon('clock', 16)}<span>${trialDates}</span></p></div>`);
  $('#su').addEventListener('submit', e => {
    e.preventDefault();
    const v = $('#email').value.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) { $('#emailErr').hidden = false; $('#email').setAttribute('aria-invalid', 'true'); $('#email').focus(); return; }
    PF.state.account.email = v; PF.state.account.trial = true; PF.save(); PF.go('onboarding');
  });
});
PF.actions.sso = p => { PF.state.account.trial = true; PF.save(); PF.toast('Prototype: signed in with ' + p); PF.go('onboarding'); };

PF.route('onboarding', root => {
  const kit = PF.state.kits[0];
  root.innerHTML = onboard(2, `<div class="split"><form class="card" id="ob"><h1>Set up your brand</h1><p class="muted">You can change all of this later.</p>
    <label class="field"><span>Agency name</span><input id="obName" value="${esc(kit.name)}"></label>
    <label class="field"><span>Logo (PNG, JPG or SVG)</span><input type="file" id="obLogo" accept="image/png,image/jpeg,image/svg+xml"></label>
    <div class="row"><label class="field"><span>Main colour</span><input type="color" id="obP" value="${kit.primary}"></label><label class="field"><span>Accent colour</span><input type="color" id="obA" value="${kit.accent}"></label></div>
    <fieldset><legend>Units</legend><label class="radio"><input type="radio" name="u" value="metric" ${PF.state.units === 'metric' ? 'checked' : ''}>Metric first (m, with ft in)</label><label class="radio"><input type="radio" name="u" value="imperial" ${PF.state.units === 'imperial' ? 'checked' : ''}>Feet and inches first</label></fieldset>
    <fieldset><legend>Area basis</legend><label class="radio"><input type="radio" name="b" value="GIA" ${PF.state.areaOpts.basis === 'GIA' ? 'checked' : ''}>Gross internal area (GIA), recommended</label><label class="radio"><input type="radio" name="b" value="IPMS" ${PF.state.areaOpts.basis === 'IPMS' ? 'checked' : ''}>IPMS 3B</label></fieldset>
    <button type="submit" class="btn primary lg wide">Continue</button></form>
    <div class="card preview"><h2>How your plans will look</h2><div id="obPrev" class="sheet"></div></div></div>`);
  const prev = () => { $('#obPrev').innerHTML = PF.sheetSVG(PF.samplePlan(), kit, { w: 1600, h: 1200, area: true, compass: true, disclaimer: true, imperialToo: true }); };
  $('#ob').addEventListener('input', e => {
    if (e.target.id === 'obName') { kit.name = e.target.value; kit.initials = kit.name.split(/\s+/).filter(w => /^[A-Za-z&]/.test(w)).slice(0, 3).map(w => w[0]).join('').toUpperCase(); }
    if (e.target.id === 'obP') { kit.primary = e.target.value; kit.wallColour = e.target.value; }
    if (e.target.id === 'obA') kit.accent = e.target.value;
    if (e.target.name === 'u') PF.state.units = e.target.value;
    if (e.target.name === 'b') PF.state.areaOpts.basis = e.target.value;
    if (e.target.id !== 'obLogo') { PF.save(); prev(); }
  });
  $('#obLogo').addEventListener('change', e => PF.readImage(e.target.files[0], url => { kit.logo = url; PF.save(); prev(); }));
  $('#ob').addEventListener('submit', e => { e.preventDefault(); PF.go('firstplan'); });
  prev();
});
PF.readImage = (file, done) => {
  if (!file) return;
  if (file.size > 1500000) { PF.toast('Choose an image under 1.5 MB'); return; }
  const r = new FileReader(); r.onload = () => done(r.result); r.onerror = () => PF.toast('That file could not be read'); r.readAsDataURL(file);
};
PF.route('firstplan', root => {
  root.innerHTML = onboard(3, `<div class="card wide-card"><h1>Draw your first plan</h1><p class="muted">Here is a 3-bed semi drawn from start to finish. Then draw it yourself with the same steps.</p><div class="demo-card" id="obDemo"></div>
    <ol class="guide"><li>Drag or type each wall. Corners join themselves.</li><li>Rooms are named as soon as walls close.</li><li>Click a wall to add doors and windows.</li></ol>
    <div class="row"><button type="button" class="btn primary lg" data-act="guided">Draw it with me in the editor</button><button type="button" class="btn lg" data-act="go" data-arg="dashboard">Go to my dashboard</button></div></div>`);
  PF.miniDemo($('#obDemo'), { loop: false });
});

/* ---------- new plans ---------- */
PF.newPlan = extra => {
  const p = Object.assign({ id: PF.uid('p'), address: 'New plan', status: 'Draft', kit: PF.state.kits[0].id, edited: '2026-12-14', archived: false, party: null, compass: null, floors: [PF.emptyFloor('ground', 'Ground'), PF.emptyFloor('first', 'First')] }, extra);
  PF.state.plans.unshift(p); PF.state.current = p.id; PF.save();
  return p;
};
PF.actions.guided = () => { PF.newPlan(); PF.pendingDemo = true; PF.go('editor'); };
PF.actions.scratch = () => { PF.newPlan(); PF.go('editor'); };
PF.actions.duplicatePast = () => {
  const list = PF.state.plans.filter(p => !p.archived);
  const m = PF.modal({ title: 'Duplicate a past plan', body: `<form id="dup"><label class="field"><span>Plan to copy</span><select id="dupFrom">${list.map(p => `<option value="${p.id}">${esc(p.address)}</option>`).join('')}</select></label><label class="field"><span>New address</span><input id="dupAddr" value="Flat 5, 22 Station Approach, Bletchley MK2"></label><p class="muted">Useful for flats in the same block: copy one layout and change what differs.</p></form>`, foot: '<button type="submit" form="dup" class="btn primary">Duplicate and edit</button>' });
  const sel = $('#dupFrom', m), flat = list.find(p => p.id === 'p2'); if (flat) sel.value = flat.id;
  $('#dup', m).addEventListener('submit', e => {
    e.preventDefault();
    const src = list.find(p => p.id === sel.value);
    const copy = Object.assign(PF.clone(src), { id: PF.uid('p'), address: $('#dupAddr', m).value.trim() || src.address + ' (copy)', status: 'Draft', edited: '2026-12-14', comments: [], share: null });
    PF.state.plans.unshift(copy); PF.state.current = copy.id; PF.save(); PF.closeModal(); PF.go('editor');
  });
};

/* ---------- application shell ---------- */
PF.shell = (active, inner) => {
  const a = PF.state.account;
  const nav = [['dashboard', 'Plans', 'grid'], ['import', 'AI import', 'upload'], ['scan', 'LiDAR scan', 'scan'], ['brand-kits', 'Brand kits', 'brush'], ['billing', 'Team and billing', 'users']];
  return `<div class="app"><aside class="side"><a href="#landing" class="plain">${PF.logo()}</a>
    <nav aria-label="App">${nav.map(n => `<a href="#${n[0]}" ${n[0] === active ? 'aria-current="page"' : ''}>${PF.icon(n[2])}<span>${n[1]}</span></a>`).join('')}</nav>
    <div class="usage"><strong>Unlimited plans</strong><span>No credits</span>${a.tier === 'starter' ? '<span class="muted">Starter: 10 plans a month</span>' : `<span class="muted"><b class="num">${PF.aiLeft()}</b> of <span class="num">${PF.aiAllowance()}</span> AI imports left this month</span>`}
      <label class="field"><span>Demo account</span><select data-tier id="tierSel">${['starter', 'office', 'producer'].map(t => `<option value="${t}" ${a.tier === t ? 'selected' : ''}>${TIERS.find(x => x.id === t).name}</option>`).join('')}</select></label></div>
    ${PF.themeButton()}</aside><main id="main" class="content">${inner}</main></div>`;
};
PF.aiAllowance = () => PF.state.account.tier === 'producer' ? 100 : PF.state.account.tier === 'office' ? 30 : 0;
PF.aiLeft = () => Math.max(0, PF.aiAllowance() - PF.state.account.aiUsed);
document.addEventListener('change', e => { if (e.target.matches('[data-tier]')) { PF.state.account.tier = e.target.value; PF.save(); PF.render(); } });

/* ---------- dashboard ---------- */
const filt = { q: '', status: '', kit: '', date: '', view: 'grid', archived: false };
const picked = new Set();
const pill = s => `<span class="pill s-${s.split(' ')[0].toLowerCase()}">${s}</span>`;
const tag = id => { const k = PF.state.kits.find(x => x.id === id) || PF.state.kits[0]; return `<span class="brandtag"><i style="background:${k.primary};border-color:${k.accent}"></i>${esc(k.name)}</span>`; };
function visiblePlans() {
  const days = { '7': '2026-12-07', '30': '2026-11-14' };
  return PF.state.plans.filter(p => !!p.archived === filt.archived && p.address.toLowerCase().includes(filt.q.toLowerCase().trim()) && (!filt.status || p.status === filt.status) && (!filt.kit || p.kit === filt.kit) && (!filt.date || p.edited >= days[filt.date]));
}
PF.route('dashboard', root => {
  const producer = PF.state.account.tier === 'producer';
  root.innerHTML = PF.shell('dashboard', `
    <header class="page-head"><h1>Plans</h1><div class="spacer"></div>
      <div class="splitbtn"><button type="button" class="btn primary" data-act="scratch">${PF.icon('plus')}New plan</button><button type="button" class="btn primary" id="newMore" aria-haspopup="menu" aria-expanded="false" aria-label="More ways to start a plan">${PF.icon('chevron')}</button>
        <div class="menu" id="newMenu" role="menu" hidden>
          <button type="button" role="menuitem" data-act="scratch">${PF.icon('wall')}<span>Draw from scratch<small>Blank canvas with snapping</small></span></button>
          <button type="button" role="menuitem" data-act="go" data-arg="import">${PF.icon('upload')}<span>Import sketch or photo (AI)<small>Editable plan in seconds</small></span></button>
          <button type="button" role="menuitem" data-act="go" data-arg="scan">${PF.icon('scan')}<span>Scan with iPhone or iPad<small>LiDAR, room by room</small></span></button>
          <button type="button" role="menuitem" data-act="duplicatePast">${PF.icon('copy')}<span>Duplicate a past plan<small>Flats in the same block</small></span></button></div></div></header>
    ${PF.state.account.trial ? '<p class="notice">' + PF.icon('clock', 16) + '<span>Free trial: 14 days left, ending 28 December. We will remind you on 25 December. <a href="#billing">Billing settings</a></span></p>' : ''}
    ${producer ? `<div class="clients" role="group" aria-label="Client">${[['', 'All clients'], ...PF.state.clients.map(c => [c.kit, c.name])].map(([v, l]) => `<button type="button" data-client="${v}" aria-pressed="${filt.kit === v}">${v ? tag(v) : l}</button>`).join('')}</div>` : ''}
    <div class="toolbar">
      <label class="search">${PF.icon('search', 16)}<input id="q" type="search" placeholder="Search address or postcode" value="${esc(filt.q)}" aria-label="Search address or postcode"></label>
      <select id="fStatus" aria-label="Status"><option value="">All statuses</option>${['Draft', 'Awaiting approval', 'Final'].map(s => `<option ${filt.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
      <select id="fKit" aria-label="Brand"><option value="">All brands</option>${PF.state.kits.map(k => `<option value="${k.id}" ${filt.kit === k.id ? 'selected' : ''}>${esc(k.name)}</option>`).join('')}</select>
      <select id="fDate" aria-label="Last edited"><option value="">Any date</option><option value="7" ${filt.date === '7' ? 'selected' : ''}>Last 7 days</option><option value="30" ${filt.date === '30' ? 'selected' : ''}>Last 30 days</option></select>
      <label class="switch"><input type="checkbox" id="fArch" ${filt.archived ? 'checked' : ''}><span></span>Archived</label>
      <div class="spacer"></div>
      <div class="seg" role="group" aria-label="Layout"><button type="button" data-view="grid" aria-label="Grid view">${PF.icon('grid', 16)}</button><button type="button" data-view="list" aria-label="List view">${PF.icon('list', 16)}</button></div>
    </div>
    <div class="bulk" id="bulk"></div><div id="plans"></div>`);
  const list = () => {
    const plans = visiblePlans();
    [...picked].forEach(id => { if (!plans.some(p => p.id === id)) picked.delete(id); });
    $$('[data-view]').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === filt.view));
    $('#bulk').innerHTML = `<label class="check"><input type="checkbox" id="all" ${plans.length && picked.size === plans.length ? 'checked' : ''}>${picked.size ? picked.size + ' selected' : 'Select all'}</label>${picked.size ? `
      <button type="button" class="btn small" data-bulk="export">${PF.icon('download', 15)}Export</button><button type="button" class="btn small" data-bulk="duplicate">${PF.icon('copy', 15)}Duplicate</button><button type="button" class="btn small" data-bulk="archive">${PF.icon('archive', 15)}${filt.archived ? 'Restore' : 'Archive'}</button>
      ${producer ? `<select id="bulkKit" aria-label="Set brand kit for selected plans"><option value="">Set brand kit…</option>${PF.state.kits.map(k => `<option value="${k.id}">${esc(k.name)}</option>`).join('')}</select>` : ''}` : ''}
      ${producer && !picked.size ? '<button type="button" class="btn small" data-bulk="five">Select first 5</button>' : ''}`;
    const box = $('#plans');
    if (!plans.length) {
      const none = !PF.state.plans.length;
      box.innerHTML = `<div class="empty">${PF.icon(none ? 'room' : 'search', 32)}<h2>${none ? 'No plans yet' : filt.archived ? 'Nothing archived' : 'No plans match'}</h2><p>${none ? 'Your first plan takes a few minutes.' : 'Try another address or postcode, or clear the filters.'}</p><button type="button" class="btn primary" ${none ? 'data-act="scratch">Draw a plan' : 'data-bulk="clear">Clear filters'}</button></div>`;
      return;
    }
    const info = p => { const a = PF.areas(p).total; return { a: PF.area(a), f: PF.sqft(a), n: p.floors.filter(f => f.walls.length).length }; };
    const chk = p => `<input type="checkbox" class="pick" data-id="${p.id}" ${picked.has(p.id) ? 'checked' : ''} aria-label="Select ${esc(p.address)}">`;
    if (filt.view === 'grid') box.innerHTML = `<div class="plan-grid">${plans.map(p => { const i = info(p); return `<article class="plan-card ${picked.has(p.id) ? 'on' : ''}">${chk(p)}<button type="button" class="thumb" data-open="${p.id}" aria-label="Open ${esc(p.address)}">${PF.thumbSVG(p)}</button><div class="meta"><h2>${esc(p.address)}</h2><p>${pill(p.status)}<span class="muted">${i.n} floor${i.n === 1 ? '' : 's'}</span></p><p class="num">${i.a} <span class="muted">${i.f}</span></p><p>${tag(p.kit)}</p><p class="muted small">Edited ${PF.date(p.edited)}</p></div></article>`; }).join('')}</div>`;
    else box.innerHTML = `<div class="table-wrap"><table class="data"><thead><tr><th><span class="sr">Select</span></th><th>Address</th><th>Status</th><th>Floors</th><th>Total area</th><th>Brand</th><th>Edited</th></tr></thead><tbody>${plans.map(p => { const i = info(p); return `<tr><td>${chk(p)}</td><td><button type="button" class="link" data-open="${p.id}">${esc(p.address)}</button></td><td>${pill(p.status)}</td><td class="num">${i.n}</td><td class="num">${i.a}<br><span class="muted">${i.f}</span></td><td>${tag(p.kit)}</td><td>${PF.date(p.edited)}</td></tr>`; }).join('')}</tbody></table></div>`;
  };
  const main = $('#main');
  const closeMenu = () => { $('#newMenu').hidden = true; $('#newMore').setAttribute('aria-expanded', 'false'); };
  PF.on(document, 'keydown', e => { if (e.key === 'Escape') closeMenu(); });
  PF.on(document, 'click', e => { if (!e.target.closest('.splitbtn')) closeMenu(); });
  main.addEventListener('click', e => {
    const t = e.target;
    if (t.closest('#newMore')) { const m = $('#newMenu'); m.hidden = !m.hidden; $('#newMore').setAttribute('aria-expanded', !m.hidden); if (!m.hidden) m.querySelector('button').focus(); return; }
    const v = t.closest('[data-view]'); if (v) { filt.view = v.dataset.view; list(); return; }
    const o = t.closest('[data-open]'); if (o) { PF.state.current = o.dataset.open; PF.save(); PF.go('editor'); return; }
    const c = t.closest('[data-client]'); if (c) { filt.kit = c.dataset.client; picked.clear(); $('#fKit').value = filt.kit; $$('[data-client]').forEach(b => b.setAttribute('aria-pressed', b === c)); list(); return; }
    const b = t.closest('[data-bulk]'); if (!b) return;
    const act = b.dataset.bulk, sel = PF.state.plans.filter(p => picked.has(p.id));
    if (act === 'clear') { Object.assign(filt, { q: '', status: '', kit: '', date: '', archived: false }); PF.render(); return; }
    if (act === 'five') { visiblePlans().slice(0, 5).forEach(p => picked.add(p.id)); list(); return; }
    if (act === 'export') { PF.openExport([...picked]); return; }
    if (act === 'duplicate') { sel.forEach(p => PF.state.plans.unshift(Object.assign(PF.clone(p), { id: PF.uid('p'), address: p.address + ' (copy)', status: 'Draft', edited: '2026-12-14' }))); PF.toast(sel.length + ' duplicated'); }
    if (act === 'archive') { const to = !filt.archived; sel.forEach(p => { p.archived = to; }); PF.toast(sel.length + (to ? ' archived' : ' restored'), { label: 'Undo', run: () => { sel.forEach(p => { p.archived = !to; }); PF.save(); PF.render(); } }); }
    picked.clear(); PF.save(); list();
  });
  main.addEventListener('change', e => {
    const t = e.target;
    if (t.classList.contains('pick')) { t.checked ? picked.add(t.dataset.id) : picked.delete(t.dataset.id); list(); const again = $(`.pick[data-id="${t.dataset.id}"]`); if (again) again.focus(); return; }
    if (t.id === 'all') { picked.clear(); if (t.checked) visiblePlans().forEach(p => picked.add(p.id)); list(); return; }
    if (t.id === 'bulkKit' && t.value) { PF.state.plans.filter(p => picked.has(p.id)).forEach(p => { p.kit = t.value; }); PF.save(); PF.toast('Brand kit applied to ' + picked.size + ' plans'); list(); return; }
    if (t.id === 'fStatus') filt.status = t.value;
    if (t.id === 'fKit') { filt.kit = t.value; $$('[data-client]').forEach(b => b.setAttribute('aria-pressed', b.dataset.client === t.value)); }
    if (t.id === 'fDate') filt.date = t.value;
    if (t.id === 'fArch') filt.archived = t.checked;
    list();
  });
  $('#q').addEventListener('input', e => { filt.q = e.target.value; list(); });
  list();
});
})();
