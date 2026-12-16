'use strict';
(function () {
PF.load({
  plans: PF.plansDefault(), current: 'p1', kits: PF.kitsDefault(), clients: PF.clientsDefault(), units: 'metric', snapping: true,
  areaOpts: { basis: 'GIA', headroom: true, garage: false }, theme: null,
  account: { email: 'sarah@willenandco.example', tier: 'business', subscribed: true, freeUsed: false, cancelled: false, aiUsed: 6, reminders: { renew: true, invoice: true } },
  users: [{ name: 'Tom Reeves', email: 'tom@willenandco.example', role: 'Admin' }, { name: 'Sarah Mitchell', email: 'sarah@willenandco.example', role: 'Editor' }, { name: 'Dev Patel', email: 'dev@planproducer.example', role: 'Editor' }]
});
{ const old = { starter: 'solo', office: 'business', producer: 'enterprise', ent: 'enterprise' }; const t = PF.state.account.tier; if (old[t]) { PF.state.account.tier = old[t]; PF.save(); } if (PF.state.account.subscribed === undefined) { PF.state.account.subscribed = true; PF.state.account.freeUsed = false; PF.save(); } }
if (PF.state.theme) document.documentElement.setAttribute('data-theme', PF.state.theme);

/* prototype map: jump to any screen or start one of the five flows */
const SCREENS = [['landing', '1. Landing page'], ['pricing', '2. Pricing'], ['signup', '3. Sign-up'], ['onboarding', '3. Onboarding: brand'], ['firstplan', '3. Onboarding: first plan'], ['dashboard', '4. Dashboard'], ['editor', '5. Plan editor'], ['import', '6. AI import'], ['scan', '7. LiDAR scan'], ['view3d', '8. 3D view'], ['brand-kits', '9. Brand kits'], ['export', '10. Export'], ['share-view', '11. Share and approval'], ['billing', '12. Team and billing'], ['system', 'Design system'], ['handoff', 'Editor handoff'], ['devices', 'Tablet and mobile']];
const FLOWS = [['A', 'Landing to dashboard'], ['B', 'Draw a 3-bed semi, 3D, export, share'], ['C', 'AI import and confirm'], ['D', 'Enterprise: client brands and bulk export'], ['E', 'Invoices and cancel']];
const openPlan = () => { PF.state.current = (PF.state.plans.find(p => p.id === 'p1') || PF.state.plans[0]).id; PF.save(); };
PF.actions.screen = id => {
  PF.closeModal(true);
  if (id === 'export') { openPlan(); PF.go('dashboard'); setTimeout(() => PF.openExport([PF.state.current]), 60); return; }
  if (['editor', 'view3d', 'share-view'].includes(id)) openPlan();
  PF.go(id);
};
PF.actions.flow = f => {
  PF.closeModal(true);
  if (f === 'A') PF.go('landing');
  if (f === 'B') { PF.state.account.tier = 'business'; PF.startFree(); PF.go('dashboard'); setTimeout(() => PF.toast('Flow B: open New plan, then Draw from scratch, then Watch a 3-bed semi being drawn', { label: 'Start it for me', run: () => PF.actions.guided() }), 60); }
  if (f === 'C') { PF.state.account.tier = 'business'; PF.state.account.subscribed = true; PF.save(); PF.go('import'); }
  if (f === 'D') { PF.state.account.tier = 'enterprise'; PF.state.account.subscribed = true; PF.save(); PF.go('dashboard'); setTimeout(() => PF.toast('Flow D: pick a client, select 5 plans, set a brand kit, then Export'), 60); }
  if (f === 'E') { PF.state.account.cancelled = false; PF.state.account.subscribed = true; PF.save(); PF.go('billing'); }
};
PF.actions.map = () => PF.modal({
  title: 'Prototype map', wide: true,
  body: `<h3>Flows</h3><div class="map">${FLOWS.map(f => `<button type="button" class="choice" data-act="flow" data-arg="${f[0]}"><b>${f[0]}</b>${f[1]}</button>`).join('')}</div><h3>Screens</h3><div class="map">${SCREENS.map(s => `<button type="button" class="choice" data-act="screen" data-arg="${s[0]}">${s[1]}</button>`).join('')}</div>`,
  foot: '<button type="button" class="btn ghost" data-act="resetProto">Reset sample data</button>'
});
PF.actions.resetProto = () => PF.reset();
PF.proto = () => {
  if (window.self !== window.top && PF.$('.frames')) return;
  if (!PF.$('.map-btn')) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'map-btn'; b.dataset.act = 'map';
    b.innerHTML = PF.icon('map', 16) + '<span>Prototype map</span>';
    document.body.appendChild(b);
  }
  PF.$('.map-btn').classList.toggle('in-editor', PF.current === 'editor' || PF.current === 'view3d');
};

PF.$('#skip').addEventListener('click', e => { e.preventDefault(); const m = PF.$('#main'); if (m) { m.setAttribute('tabindex', '-1'); m.focus(); } });
window.addEventListener('hashchange', PF.render);
PF.render();
})();
