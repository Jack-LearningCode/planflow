'use strict';
/* Marketing, pricing, sign-up, onboarding and dashboard. */
(function () {
const $ = PF.$, $$ = PF.$$, esc = PF.esc;
const site = (inner) => `
  <header class="site-head"><a href="#landing" class="plain" aria-label="PlanFlow home">${PF.logo()}</a>
    <nav aria-label="Main"><a href="#pricing">Pricing</a><a href="#scan">LiDAR scan</a><a href="#system">Design system</a></nav>
    <div class="spacer"></div>${PF.themeButton()}<a href="#dashboard" class="btn ghost">Sign in</a><button type="button" class="btn primary" data-act="go" data-arg="signup">Draw a plan free</button></header>
  <main id="main">${inner}</main>
  <footer class="site-foot"><p>${PF.logo()}</p><p>Prototype. PlanFlow is a working name. All agencies, people, addresses and prices shown are for illustration.</p></footer>`;

/* looping or one-off drawing animation of the sample semi, used on the landing page and in onboarding */
PF.miniDemo = (host, { loop = true, onDone } = {}) => {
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
  const finish = () => { floors = target.floors; render(); time.textContent = '2m 41s'; cap.textContent = 'Drawn in 2m 41s'; host.classList.add('done'); if (onDone) onDone(); };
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

/* sketch to plan: a looping animation of the AI import, used on the landing page. Sample data only. */
PF.aiDemo = host => {
  const uid = 'ai' + Math.random().toString(36).slice(2, 6), VB = '-0.7 -0.7 7.6 9.6';
  const f = PF.semiPlan().floors[0];
  f.walls = f.walls.filter(w => !w.id.startsWith('x')); f.fixtures = []; f.labels = f.labels.filter(l => l.name !== 'Garage'); f.openings = f.openings.filter(o => f.walls.some(w => w.id === o.wall));
  const hand = "font-family:'Segoe Print','Bradley Hand','Comic Sans MS',cursive;fill:#2B3A67";
  const notes = [['Kitchen / diner', 2.2, 1.9, 0.3], ['Reception', 1.8, 5.5, 0.3], ['Hall', 5.3, 6.1, 0.24], ['WC', 5.4, 4.1, 0.24], ['5.9m', 3, -0.35, 0.26], ['8.1m', -0.45, 4.3, 0.26, 'rotate'], ['3.2', 6.3, 1.7, 0.24], ['4.8 x 3.6', 1.7, 6.2, 0.24]];
  const pills = [{ x: 3.0, y: 2.7, a: '5.90 × 3.20m', at: 7.4 }, { x: 1.8, y: 6.5, a: '4.80 × 3.60m', at: 8.2 }];
  host.innerHTML = '<div class="demo-top"><span class="timer-badge num">' + PF.icon('clock', 14) + '<span class="t">0s</span></span><span class="demo-cap">Photo of a hand-drawn sketch</span><button type="button" class="btn ghost small replay">' + PF.icon('rotate', 14) + 'Replay</button></div>'
    + '<div class="ai-stage"><figure class="ai-paper"><svg class="ai-sketch" viewBox="' + VB + '" role="img" aria-label="A hand-drawn sketch of a ground floor with handwritten measurements"><defs><filter id="wob-' + uid + '" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.07" numOctaves="2" seed="3"/><feDisplacementMap in="SourceGraphic" scale="0.09"/></filter></defs><g filter="url(#wob-' + uid + ')" fill="none" stroke="#2B3A67" stroke-linecap="round">'
    + f.walls.map((w, i) => '<line class="sk" data-i="' + i + '" pathLength="1" x1="' + w.x1 + '" y1="' + w.y1 + '" x2="' + w.x2 + '" y2="' + w.y2 + '" stroke-width="' + (w.t > 0.2 ? 0.07 : 0.04) + '"/>').join('') + '</g>'
    + '<g class="sk-txt" filter="url(#wob-' + uid + ')">' + notes.map(n => '<text x="' + n[1] + '" y="' + n[2] + '" font-size="' + n[3] + '" text-anchor="middle" style="' + hand + '"' + (n[4] ? ' transform="rotate(-90 ' + n[1] + ' ' + n[2] + ')"' : '') + '>' + n[0] + '</text>').join('') + '</g></svg><i class="ai-scan"></i><figcaption>Hand-drawn sketch</figcaption></figure>'
    + '<div class="ai-arrow" aria-hidden="true">→</div>'
    + '<figure class="ai-result"><svg class="ai-plan" viewBox="' + VB + '" role="img" aria-label="The same ground floor as a clean editable floor plan, with two measurements marked in amber for checking"><defs><clipPath id="clip-' + uid + '"><rect class="clip" x="-0.7" y="-0.7" width="0" height="9.6"/></clipPath></defs><g clip-path="url(#clip-' + uid + ')">' + PF.floorSVG(f, { px: 0.018, style: PF.EDITOR_STYLE }) + '</g>'
    + pills.map((p, i) => '<g class="pill" data-i="' + i + '" opacity="0" transform="translate(' + p.x + ' ' + p.y + ')"><rect x="-0.85" y="-0.19" width="1.7" height="0.38" rx="0.19" fill="var(--highlight-soft)" stroke="var(--highlight)" stroke-width="0.03"/><text y="0.09" text-anchor="middle" font-size="0.24" font-weight="600" fill="var(--highlight-ink)" style="font-family:\'JetBrains Mono\',monospace">' + p.a + '</text></g>').join('')
    + '</svg><figcaption>Editable floor plan</figcaption></figure></div>';
  const $q = s => host.querySelector(s), $$q = s => [...host.querySelectorAll(s)];
  const cap = $q('.demo-cap'), time = $q('.t'), scan = $q('.ai-scan'), clip = $q('.clip'), lines = $$q('.sk'), txt = $q('.sk-txt'), pill = $$q('.pill');
  const END = 9.6, c01 = v => Math.max(0, Math.min(1, v));
  const caps = [[0, 'Photo of a hand-drawn sketch'], [2.4, 'Reading walls, doors and measurements'], [5.3, 'Plan built. Two measurements need a check'], [7.4, 'You confirm them. Everything stays editable'], [9.2, 'Photo to editable plan in 14 seconds']];
  let t0 = 0, raf = null, vis = false, timer = null;
  const draw = t => {
    lines.forEach((l, i) => { l.style.strokeDasharray = 1; l.style.strokeDashoffset = 1 - c01((t - i * 0.12) / 0.5); });
    txt.style.opacity = c01((t - 1.3) / 0.6);
    const p = c01((t - 2.4) / 2.6);
    scan.style.opacity = p > 0 && p < 1 ? 1 : 0; scan.style.left = (p * 100) + '%';
    clip.setAttribute('width', (p * 7.6).toFixed(3));
    pill.forEach((g, i) => { const on = c01((t - 5.3 - i * 0.2) / 0.4), ok = t >= pills[i].at, r = g.querySelector('rect'), tx = g.querySelector('text'); g.setAttribute('opacity', on); r.setAttribute('fill', ok ? 'var(--accent)' : 'var(--highlight-soft)'); r.setAttribute('stroke', ok ? 'var(--accent)' : 'var(--highlight)'); tx.setAttribute('fill', ok ? 'var(--on-accent)' : 'var(--highlight-ink)'); tx.textContent = (ok ? '✓ ' : '') + pills[i].a; });
    cap.textContent = caps.filter(c => t >= c[0]).pop()[1];
    time.textContent = Math.round(Math.min(t, 9.2) / 9.2 * 14) + 's';
    host.classList.toggle('done', t >= 9.2);
  };
  const frame = now => {
    const t = (now - t0) / 1000;
    draw(Math.min(t, END));
    if (t >= END) { raf = null; if (vis) timer = setTimeout(start, 6000); return; }
    raf = requestAnimationFrame(frame);
  };
  function start() { clearTimeout(timer); if (raf) cancelAnimationFrame(raf); t0 = performance.now(); raf = requestAnimationFrame(frame); }
  const stop = () => { clearTimeout(timer); if (raf) cancelAnimationFrame(raf); raf = null; };
  $q('.replay').addEventListener('click', start);
  if (PF.reducedMotion()) { draw(END); return; }
  draw(0);
  const io = new IntersectionObserver(es => { vis = es[0].isIntersecting; if (vis) start(); else stop(); }, { threshold: 0.35 });
  io.observe(host);
  PF.cleanup.push(() => { stop(); io.disconnect(); });
};

const faq = [
  ['What do I get for free?', 'You can draw one complete plan without paying or entering a card. You can view, export and share it. Once you finish it by exporting or sharing, it is locked, and you need a subscription to edit it or to draw more plans.'],
  ['Do prices include VAT?', 'No. Prices are shown excluding VAT, which is added at the standard UK rate of 20%. Every payment produces a VAT invoice you can download.'],
  ['How accurate are the plans?', 'They are as accurate as the measurements you enter or capture. Type exact lengths from your laser measure for the best result. Plans carry a disclaimer that they are for illustrative purposes and measurements are approximate.'],
  ['Which area basis do you use?', 'Gross internal area (GIA) by default, with IPMS 3B as an option. The basis is labelled on screen and on exports. You can leave out areas under 1.5m headroom and garages or outbuildings. Check which basis your instruction requires.'],
  ['What happens to our data?', 'Your plans belong to you. You can export or delete them at any time, and we act as your data processor under UK GDPR. LiDAR scans are processed on your device. Hosting region and subprocessors: [to be confirmed before launch].'],
  ['Is there a limit on plans?', 'Solo, Business and Enterprise all include unlimited plans, subject to a fair-use policy that stops reselling of accounts and automated bulk generation. AI imports have a monthly allowance.']
];

PF.route('landing', root => {
  root.innerHTML = site(`
    <section class="hero">
      <div><h1>Portal-ready floor plans in minutes. One flat price. Unlimited plans. No credits.</h1>
        <p class="lead">For UK estate and letting agents, assessors and property photographers. Draw, brand and send a plan to Rightmove, Zoopla or OnTheMarket the same day.</p>
        <div class="row"><button type="button" class="btn primary lg" data-act="go" data-arg="signup">Draw your first plan free</button><button type="button" class="btn lg" data-act="go" data-arg="pricing">See pricing</button></div>
        <p class="muted">No card needed. Your first plan is free. Subscriptions start at £49.99 a month, excluding VAT.</p></div>
      <div class="hero-demo"><div class="demo-card" id="heroDemo"></div><button type="button" class="next-hint" id="nextAI" data-act="scrollTo" data-arg="aiHero" hidden>Next: sketch to plan with AI<span aria-hidden="true"> ↓</span></button></div>
    </section>
    <section class="ai-hero" id="aiHero" aria-labelledby="aiTitle">
      <div class="demo-card" id="aiDemo"></div>
      <div class="ai-copy"><span class="eyebrow">AI import</span><h2 id="aiTitle">From a hand-drawn sketch to a floor plan in seconds</h2>
        <p class="lead">Photograph a sketch, an old plan or a brochure floor plan. PlanFlow reads the walls, doors and measurements and builds a plan you can edit straight away.</p>
        <ul class="ticks">${['Ready in about 15 seconds, not an evening of redrawing', 'Anything we are unsure of is marked in amber, so you check it before it goes out', 'Every wall, door and room stays editable, with areas and branding applied'].map(x => `<li>${PF.icon('check', 18)}<span>${x}</span></li>`).join('')}</ul>
        <div class="row"><button type="button" class="btn primary lg" data-act="go" data-arg="signup">Try AI import free</button><button type="button" class="btn lg" data-act="go" data-arg="pricing">See pricing</button></div>
        <p class="muted small">Your first plan is free, and it can start from a sketch. Prototype: the animation uses sample data.</p></div>
    </section>
    <ul class="strip" aria-label="What makes PlanFlow different">${['No credits', 'No plan caps', 'No 24-hour redraw wait', 'Cancel in two clicks'].map(x => `<li>${PF.icon('check')}${x}</li>`).join('')}</ul>
    <section class="band three">
      <div><h2>Measure, type, done</h2><p>Type 4.25 and press Enter. Walls snap square, corners join and rooms name themselves. Areas update as you go.</p></div>
      <div><h2>Your brand on every plan</h2><p>Logo, colours, wall style and disclaimer are applied on export, so nothing needs redoing in another tool.</p></div>
      <div><h2>Sketch to plan in seconds</h2><p>Photograph a hand-drawn sketch or an old plan, check the dimensions we were unsure of, and edit straight away.</p></div>
    </section>
    <section class="band"><h2>What agents say</h2><div class="three">${[1, 2, 3].map(n => `<figure class="placeholder"><blockquote>Customer quote ${n}, to be collected from early users</blockquote><figcaption>Name, role, agency</figcaption></figure>`).join('')}</div>
      <div class="logos">${['Agency logo', 'Agency logo', 'Agency logo', 'Agency logo'].map(l => `<span class="placeholder">${l}</span>`).join('')}</div></section>
    <section class="band narrow"><h2>Questions</h2>${faq.map(f => `<details><summary>${f[0]}</summary><p>${f[1]}</p></details>`).join('')}</section>
    <section class="band cta"><h2>Draw your first plan today</h2><button type="button" class="btn primary lg" data-act="go" data-arg="signup">Draw a plan free</button></section>`);
  PF.miniDemo($('#heroDemo'), { onDone: () => { const n = $('#nextAI'); if (n) n.hidden = false; } });
  PF.aiDemo($('#aiDemo'));
});
PF.actions.scrollTo = id => { const n = document.getElementById(id); if (n) n.scrollIntoView({ behavior: PF.reducedMotion() ? 'auto' : 'smooth', block: 'start' }); };

const TIERS = [
  { id: 'ppp', name: 'Pay per plan', price: 11.99, unit: 'per plan', blurb: 'No subscription.', items: ['One branded export per plan, re-export as often as you like', '1 brand', 'PNG, PDF and SVG'], cta: 'Buy a plan' },
  { id: 'solo', name: 'Solo', price: 49.99, blurb: 'For one person drawing their own plans.', items: ['Unlimited plans', '1 user', '1 brand', '30 AI imports a month', 'iPhone and iPad LiDAR capture', 'PNG, PDF and SVG export'] },
  { id: 'business', name: 'Business', price: 79.99, popular: true, blurb: 'For a branch or small team.', items: ['Unlimited plans', 'Up to 10 users', '1 brand', '100 AI imports a month', 'iPhone and iPad LiDAR capture', 'PNG, PDF and SVG export'] },
  { id: 'enterprise', name: 'Enterprise', price: 149.99, blurb: 'For groups, assessors and photographers.', items: ['Unlimited plans', 'Unlimited users', '250 AI imports a month', 'Unlimited client brands (white-label)', 'Client portal', 'DXF and bulk export', 'Single sign-on (SSO)'] }
];
PF.TIERS = TIERS;
let annual = false;
PF.route('pricing', root => {
  root.innerHTML = site(`
    <section class="band center"><h1>One flat price. No credits.</h1><p class="lead">Your first plan is free to draw, with no card. Subscribe when you want to edit it again or draw more. All prices exclude VAT. Cancel any time, no contract.</p>
      <div class="seg" role="group" aria-label="Billing period"><button type="button" data-bill="m">Monthly</button><button type="button" data-bill="y">Annual, 2 months free</button></div></section>
    <section class="tiers" id="tiers"></section>
    <section class="band narrow small-print"><h2>Small print</h2><p><strong>Fair use.</strong> Unlimited plans are for the normal work of your business. They do not cover sharing one account with other companies, reselling access, or generating plans automatically. If usage looks outside this, we will talk to you before changing anything, and we will never add charges without your agreement.</p><p>Prices exclude VAT at 20%. Cancel any time, no contract. Cancelling keeps your plans available to download until the end of the period you have paid for.</p></section>`);
  const render = () => {
    $$('[data-bill]').forEach(b => b.setAttribute('aria-pressed', (b.dataset.bill === 'y') === annual));
    $('#tiers').innerHTML = TIERS.map(t => {
      const sub = t.price && t.id !== 'ppp';
      const big = sub && annual ? PF.money(Math.round(t.price * 1000) / 100) : PF.money(t.price);
      const per = t.unit || (annual ? 'a year' : 'a month');
      const note = sub ? (annual ? `Works out at ${PF.money(Math.round(t.price * 1000 / 12) / 100)} a month. ${PF.money(Math.round(t.price * 1200) / 100)} inc. VAT` : `${PF.money(Math.round(t.price * 120) / 100)} a month inc. VAT`) : `${PF.money(Math.round(t.price * 120) / 100)} inc. VAT`;
      return `<article class="price-card ${t.popular ? 'popular' : ''}">${t.popular ? '<span class="ribbon">Most popular</span>' : ''}<h2>${t.name}</h2><p class="muted">${t.blurb}</p><p class="price"><span class="num">${big}</span> <small>${per}</small></p><p class="muted small">${note}</p><ul>${t.items.map(i => `<li>${PF.icon('check', 16)}<span>${i}</span></li>`).join('')}</ul><button type="button" class="btn ${t.popular ? 'primary' : ''}" data-act="choose" data-arg="${t.id}">${t.cta || 'Choose ' + t.name}</button></article>`;
    }).join('');
  };
  $('#main').addEventListener('click', e => { const b = e.target.closest('[data-bill]'); if (b) { annual = b.dataset.bill === 'y'; render(); } });
  render();
});
PF.actions.choose = id => {
    PF.state.account.tier = id === 'ppp' ? 'solo' : id; PF.save(); PF.go('signup');
};

/* ---------- sign-up and onboarding ---------- */
const stepper = n => `<ol class="stepper" aria-label="Step ${n} of 3">${['Sign up', 'Your brand', 'First plan'].map((s, i) => `<li ${i + 1 === n ? 'aria-current="step"' : ''} class="${i + 1 < n ? 'done' : ''}"><span>${i + 1 < n ? PF.icon('check', 14) : i + 1}</span>${s}</li>`).join('')}</ol>`;
const onboard = (n, inner) => `<header class="site-head"><a href="#landing" class="plain">${PF.logo()}</a><div class="spacer"></div>${PF.themeButton()}</header><main id="main" class="onboard">${stepper(n)}${inner}</main>`;
const freeNote = 'Your first plan is free. When you finish it by exporting or sharing, it locks until you subscribe. Nothing is charged without your say-so.';

PF.route('signup', root => {
  root.innerHTML = onboard(1, `<div class="card auth"><h1>Draw your first plan free</h1><p class="muted">No card required.</p>
    <button type="button" class="btn lg wide" data-act="sso" data-arg="Google">Continue with Google</button>
    <button type="button" class="btn lg wide" data-act="sso" data-arg="Microsoft">Continue with Microsoft</button>
    <div class="or">or</div>
    <form id="su" novalidate><label class="field"><span>Work email</span><input id="email" type="email" autocomplete="off" value="sarah@willenandco.example"></label><p class="err" id="emailErr" role="alert" hidden>Enter an email address such as name@agency.co.uk</p><button type="submit" class="btn primary lg wide">Continue with email</button></form>
    <p class="notice">${PF.icon('lock', 16)}<span>${freeNote}</span></p></div>`);
  $('#su').addEventListener('submit', e => {
    e.preventDefault();
    const v = $('#email').value.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) { $('#emailErr').hidden = false; $('#email').setAttribute('aria-invalid', 'true'); $('#email').focus(); return; }
    PF.startFree(v); PF.go('onboarding');
  });
});
PF.actions.sso = p => { PF.startFree(); PF.save(); PF.toast('Prototype: signed in with ' + p); PF.go('onboarding'); };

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
/* free plan rules: an unsubscribed account may start one plan; it locks once finished (exported or shared) */
PF.startFree = email => { const a = PF.state.account; if (email) a.email = email; a.subscribed = false; a.freeUsed = false; PF.state.plans.forEach(p => { delete p.free; delete p.finished; }); PF.save(); };
PF.freePlan = () => PF.state.plans.find(p => p.free);
PF.planLocked = p => !PF.state.account.subscribed && !(p && p.free && !p.finished);
PF.canStart = () => PF.state.account.subscribed || !PF.state.account.freeUsed;
PF.gate = () => { if (PF.canStart()) return true; PF.subscribe('You have used your free plan. Subscribe to draw more plans.'); return false; };
PF.freeStatus = () => {
  const a = PF.state.account, fp = PF.freePlan();
  if (a.subscribed) return '';
  if (!a.freeUsed) return 'Your first plan is free to draw. When you finish it by exporting or sharing, it locks until you subscribe.';
  if (fp && !fp.finished) return 'Your free plan is open for editing. Exporting or sharing it finishes it, and after that you need a subscription to edit it.';
  return 'Your free plan is finished and locked. Subscribe to edit it or to draw more plans.';
};
PF.finishGate = (ids, proceed) => {
  const a = PF.state.account, open = a.subscribed ? [] : ids.map(id => PF.state.plans.find(p => p.id === id)).filter(p => p && p.free && !p.finished);
  if (!open.length) { proceed(); return; }
  const m = PF.modal({ title: 'Finish your free plan?', body: '<p>Finishing locks this plan. You can still view, export and share it, but you need a subscription to edit it again.</p><p class="muted">If you still want to change something, keep editing first.</p>', foot: '<button type="button" class="btn" id="fgKeep">Keep editing</button><button type="button" class="btn" id="fgSub">Subscribe instead</button><button type="button" class="btn primary" id="fgGo">Finish and continue</button>' });
  $('#fgKeep', m).addEventListener('click', () => PF.closeModal());
  $('#fgSub', m).addEventListener('click', () => { PF.closeModal(); PF.subscribe(); });
  $('#fgGo', m).addEventListener('click', () => { open.forEach(p => { p.finished = true; }); PF.save(); PF.closeModal(); if (/^(editor|view3d)$/.test(PF.current)) PF.render(); proceed(); });
};
PF.subscribe = msg => {
  const a = PF.state.account, pick = a.tier === 'ppp' || !TIERS.some(t => t.id === a.tier) ? 'solo' : a.tier;
  const m = PF.modal({ title: 'Subscribe to PlanFlow', body: `<p>${esc(msg || 'Choose a plan. Every plan has unlimited plans and no credits.')}</p><form id="subf">${TIERS.filter(t => t.id !== 'ppp').map(t => `<label class="radio"><input type="radio" name="sp" value="${t.id}" ${t.id === pick ? 'checked' : ''}><span><strong>${t.name}</strong> ${PF.money(t.price)} a month ex VAT<br><span class="muted small">${t.id === 'solo' ? '1 user' : t.id === 'business' ? 'Up to 10 users' : 'Unlimited users, client brands, DXF and bulk export'}</span></span></label>`).join('')}</form><p class="muted small">Cancel any time in two clicks. Prototype: no payment is taken.</p>`, foot: '<button type="button" class="btn" data-close>Not now</button><button type="button" class="btn primary" id="subGo">Subscribe</button>' });
  $('#subGo', m).addEventListener('click', () => {
    const v = (m.querySelector('input[name=sp]:checked') || {}).value || pick;
    a.tier = v; a.subscribed = true; a.cancelled = false; PF.save(); PF.closeModal(); PF.toast('Subscribed to ' + TIERS.find(t => t.id === v).name + '. Every plan is editable'); PF.render();
  });
};
PF.actions.subscribe = () => PF.subscribe();
PF.newPlan = extra => {
  const free = !PF.state.account.subscribed;
  if (free) PF.state.account.freeUsed = true;
  const p = Object.assign({ free: free || undefined, id: PF.uid('p'), address: 'New plan', status: 'Draft', kit: PF.state.kits[0].id, edited: '2026-12-14', archived: false, party: null, compass: null, floors: [PF.emptyFloor('ground', 'Ground'), PF.emptyFloor('first', 'First')] }, extra);
  if (!free) delete p.free;
  PF.state.plans.unshift(p); PF.state.current = p.id; PF.save();
  return p;
};
PF.actions.guided = () => { if (!PF.gate()) return; PF.newPlan(); PF.pendingDemo = true; PF.go('editor'); };
PF.actions.scratch = () => { if (!PF.gate()) return; PF.newPlan(); PF.go('editor'); };
PF.actions.duplicatePast = () => {
  if (!PF.gate()) return;
  const list = PF.state.plans.filter(p => !p.archived);
  const m = PF.modal({ title: 'Duplicate a past plan', body: `<form id="dup"><label class="field"><span>Plan to copy</span><select id="dupFrom">${list.map(p => `<option value="${p.id}">${esc(p.address)}</option>`).join('')}</select></label><label class="field"><span>New address</span><input id="dupAddr" value="Flat 5, 22 Station Approach, Bletchley MK2"></label><p class="muted">Useful for flats in the same block: copy one layout and change what differs.</p></form>`, foot: '<button type="submit" form="dup" class="btn primary">Duplicate and edit</button>' });
  const sel = $('#dupFrom', m), flat = list.find(p => p.id === 'p2'); if (flat) sel.value = flat.id;
  $('#dup', m).addEventListener('submit', e => {
    e.preventDefault();
    const src = list.find(p => p.id === sel.value);
    const copy = Object.assign(PF.clone(src), { id: PF.uid('p'), address: $('#dupAddr', m).value.trim() || src.address + ' (copy)', status: 'Draft', edited: '2026-12-14', comments: [], share: null });
    delete copy.finished; if (!PF.state.account.subscribed) { copy.free = true; PF.state.account.freeUsed = true; } else delete copy.free; PF.state.plans.unshift(copy); PF.state.current = copy.id; PF.save(); PF.closeModal(); PF.go('editor');
  });
};

/* ---------- application shell ---------- */
PF.shell = (active, inner) => {
  const a = PF.state.account;
  const nav = [['dashboard', 'Plans', 'grid'], ['import', 'AI import', 'upload'], ['scan', 'LiDAR scan', 'scan'], ['brand-kits', 'Brand kits', 'brush'], ['billing', 'Team and billing', 'users']];
  return `<div class="app"><aside class="side"><a href="#landing" class="plain">${PF.logo()}</a>
    <nav aria-label="App">${nav.map(n => `<a href="#${n[0]}" ${n[0] === active ? 'aria-current="page"' : ''}>${PF.icon(n[2])}<span>${n[1]}</span></a>`).join('')}</nav>
    <div class="usage">${a.subscribed ? `<strong>Unlimited plans</strong><span>No credits</span><span class="muted"><b class="num">${PF.aiLeft()}</b> of <span class="num">${PF.aiAllowance()}</span> AI imports left this month</span>` : `<strong>Free plan</strong><span class="muted">${!PF.state.account.freeUsed ? 'One plan included, no card' : PF.freePlan() && !PF.freePlan().finished ? 'Your free plan is in progress' : 'Your free plan is used'}</span><button type="button" class="btn small primary" data-act="subscribe">Subscribe</button>`}
      <label class="field"><span>Demo status</span><select data-sub id="subSel"><option value="1" ${a.subscribed ? 'selected' : ''}>Subscribed</option><option value="0" ${a.subscribed ? '' : 'selected'}>Free account, not subscribed</option></select></label>
      <label class="field"><span>Demo plan</span><select data-tier id="tierSel">${['solo', 'business', 'enterprise'].map(t => `<option value="${t}" ${a.tier === t ? 'selected' : ''}>${TIERS.find(x => x.id === t).name}</option>`).join('')}</select></label></div>
    ${PF.themeButton()}</aside><main id="main" class="content">${inner}</main></div>`;
};
PF.aiAllowance = () => ({ solo: 30, business: 100, enterprise: 250 })[PF.state.account.tier] || 30;
PF.userLimit = () => ({ solo: 1, business: 10, enterprise: Infinity })[PF.state.account.tier] || 1;
PF.aiLeft = () => Math.max(0, PF.aiAllowance() - PF.state.account.aiUsed);
document.addEventListener('change', e => { if (e.target.matches('[data-sub]')) { if (e.target.value === '0') PF.startFree(); else { PF.state.account.subscribed = true; PF.save(); } PF.render(); return; } if (e.target.matches('[data-tier]')) { PF.state.account.tier = e.target.value; PF.save(); PF.render(); } });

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
  const producer = PF.state.account.tier === 'enterprise';
  root.innerHTML = PF.shell('dashboard', `
    <header class="page-head"><h1>Plans</h1><div class="spacer"></div>
      <div class="splitbtn"><button type="button" class="btn primary" data-act="scratch">${PF.icon('plus')}New plan</button><button type="button" class="btn primary" id="newMore" aria-haspopup="menu" aria-expanded="false" aria-label="More ways to start a plan">${PF.icon('chevron')}</button>
        <div class="menu" id="newMenu" role="menu" hidden>
          <button type="button" role="menuitem" data-act="scratch">${PF.icon('wall')}<span>Draw from scratch<small>Blank canvas with snapping</small></span></button>
          <button type="button" role="menuitem" data-act="go" data-arg="import">${PF.icon('upload')}<span>Import sketch or photo (AI)<small>Editable plan in seconds</small></span></button>
          <button type="button" role="menuitem" data-act="go" data-arg="scan">${PF.icon('scan')}<span>Scan with iPhone or iPad<small>LiDAR, room by room</small></span></button>
          <button type="button" role="menuitem" data-act="duplicatePast">${PF.icon('copy')}<span>Duplicate a past plan<small>Flats in the same block</small></span></button></div></div></header>
    ${PF.state.account.subscribed ? '' : '<p class="notice">' + PF.icon('lock', 16) + '<span>' + PF.freeStatus() + ' <button type="button" class="link" data-act="subscribe">Subscribe</button></span></p>'}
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
    if (filt.view === 'grid') box.innerHTML = `<div class="plan-grid">${plans.map(p => { const i = info(p); return `<article class="plan-card ${picked.has(p.id) ? 'on' : ''}">${chk(p)}<button type="button" class="thumb" data-open="${p.id}" aria-label="Open ${esc(p.address)}">${PF.thumbSVG(p)}</button><div class="meta"><h2>${esc(p.address)}</h2><p>${pill(p.status)}${PF.planLocked(p) ? '<span class="pill s-draft">Locked</span>' : ''}<span class="muted">${i.n} floor${i.n === 1 ? '' : 's'}</span></p><p class="num">${i.a} <span class="muted">${i.f}</span></p><p>${tag(p.kit)}</p><p class="muted small">Edited ${PF.date(p.edited)}</p></div></article>`; }).join('')}</div>`;
    else box.innerHTML = `<div class="table-wrap"><table class="data"><thead><tr><th><span class="sr">Select</span></th><th>Address</th><th>Status</th><th>Floors</th><th>Total area</th><th>Brand</th><th>Edited</th></tr></thead><tbody>${plans.map(p => { const i = info(p); return `<tr><td>${chk(p)}</td><td><button type="button" class="link" data-open="${p.id}">${esc(p.address)}</button></td><td>${pill(p.status)}${PF.planLocked(p) ? '<span class="pill s-draft">Locked</span>' : ''}</td><td class="num">${i.n}</td><td class="num">${i.a}<br><span class="muted">${i.f}</span></td><td>${tag(p.kit)}</td><td>${PF.date(p.edited)}</td></tr>`; }).join('')}</tbody></table></div>`;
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
