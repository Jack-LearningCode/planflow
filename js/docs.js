'use strict';
/* Design system, handoff annotations and device previews. */
(function () {
const $ = PF.$, esc = PF.esc;

PF.EDITOR_NOTES = [
  ['Snapping order.', 'Endpoint, midpoint, angle lock (90° and 45°, plus parallel and perpendicular to angled walls), on wall, x/y alignment, 50mm grid. Tolerance 11 screen px.'],
  ['Feedback.', 'Guides are amber dashed lines. A new endpoint or midpoint snap fires one 450ms ring pulse (off with reduced motion).'],
  ['Typed input.', 'While drawing, digits build a buffer. Wall: Enter commits that length along the pointer direction. Room: "3.6 x 4.2" then Enter sizes it.'],
  ['Dimension editing.', 'Selecting a room shows two amber chips. Editing one moves the right or bottom wall line and stretches joined walls. Rejected if a room would vanish.'],
  ['Room detection.', 'Walls are split at junctions, faces are traced, and each face is inset by half the wall thickness. Names stick to a point inside the face.'],
  ['Areas.', 'GIA is the outline inset to the inner face of external walls. IPMS 3B adds half the shared wall. Headroom and outbuilding switches apply live.'],
  ['History.', 'One undo step per committed action, never per pointer move. Autosave runs on every commit.'],
  ['Checks.', 'Unclosed walls, overlaps, unlabelled rooms and a missing compass are warnings. They never block export.']
];

const sample = () => ({ poly: [], area: 15.12, box: { w: 4.2, h: 3.6, x: 0, y: 0 }, c: { x: 2.1, y: 1.8 }, name: 'Bedroom 1' });
const docsShell = (title, inner) => `<header class="site-head"><a href="#landing" class="plain">${PF.logo()}</a><nav aria-label="Documentation"><a href="#system">Design system</a><a href="#handoff">Handoff</a><a href="#devices">Device previews</a></nav><div class="spacer"></div>${PF.themeButton()}<a class="btn" href="#dashboard">Open app</a></header><main id="main" class="doc"><h1>${title}</h1>${inner}</main>`;

PF.route('system', root => {
  const colours = [['canvas', 'App background'], ['surface', 'Cards, panels'], ['surface-2', 'Hover, inset'], ['line', 'Dividers'], ['ink', 'Text'], ['ink-2', 'Secondary text'], ['ink-3', 'Muted text'], ['accent', 'Actions, focus'], ['accent-soft', 'Selected chrome'], ['highlight', 'Snapping and selection'], ['highlight-ink', 'Amber as text'], ['danger', 'Destructive'], ['success', 'Confirmed']];
  const css = getComputedStyle(document.documentElement);
  const icons = [['select', 'Select V'], ['wall', 'Wall W'], ['room', 'Room R'], ['door', 'Door D'], ['window', 'Window N'], ['stairs', 'Stairs S'], ['opening', 'Opening O'], ['text', 'Text T'], ['measure', 'Measure M'], ['sofa', 'Fixtures F']];
  const comp = (name, body) => `<div class="spec"><h3>${name}</h3><div class="spec-body">${body}</div></div>`;
  root.innerHTML = docsShell('Design system', `
    <p class="lead">Calm, precise, fast. Tokens live in <code>css/tokens.css</code>. Toggle the theme to see the dark values.</p>
    <h2>Colour</h2><div class="swatches">${colours.map(([t, use]) => `<div><i style="background:var(--${t})"></i><strong>--${t}</strong><span class="num">${css.getPropertyValue('--' + t).trim()}</span><small>${use}</small></div>`).join('')}</div>
    <h2>Type</h2><p class="muted">Inter for the interface, JetBrains Mono for every measurement.</p>
    <div class="types">${[[48, 'Display'], [32, 'Page title'], [24, 'Section'], [20, 'Card title'], [16, 'Body'], [14, 'Controls'], [13, 'Secondary'], [12, 'Caption']].map(([s, n]) => `<div><span class="muted num">${s}px</span><span style="font-size:${s / 16}rem;font-weight:${s >= 20 ? 600 : 400}">${n}</span></div>`).join('')}<div><span class="muted num">mono</span><span class="num">4.20m x 3.60m (13'9" x 11'10")</span></div></div>
    <h2>Spacing and shape</h2><div class="spacing">${[4, 8, 16, 24, 32, 48, 64].map(v => `<div><i style="width:${v}px;height:${v}px"></i><span class="num">${v}</span></div>`).join('')}</div><p class="muted">8px grid with a 4px half step. Radius 12px for cards, 8px for controls. 1px dividers. Controls are 36px high, 44px on touch screens.</p>
    <h2>Components</h2><div class="specs">
      ${comp('Buttons', '<button type="button" class="btn primary">Primary</button><button type="button" class="btn">Secondary</button><button type="button" class="btn ghost">Ghost</button><button type="button" class="btn danger">Destructive</button><button type="button" class="btn" disabled>Disabled</button>')}
      ${comp('Inputs', '<label class="field"><span>Label</span><input value="14 Willen Road"></label><label class="field"><span>With error</span><input aria-invalid="true" value="sarah@"><small class="err">Enter a full email address</small></label><label class="field"><span>Select</span><select><option>Reception Room</option></select></label>')}
      ${comp('Toggles', '<label class="switch"><input type="checkbox" checked><span></span>On</label><label class="switch"><input type="checkbox"><span></span>Off</label><div class="seg"><button type="button" aria-pressed="true">GIA</button><button type="button" aria-pressed="false">IPMS 3B</button></div>')}
      ${comp('Tool icons', `<div class="iconrow">${icons.map(([i, n]) => `<span>${PF.icon(i, 22)}<small>${n}</small></span>`).join('')}</div>`)}
      ${comp('Dimension label', '<span class="dimchip static">4.20m</span><input class="dimchip static editing" value="4.20" aria-label="Editing a dimension"><p class="muted">Amber border marks it as editable. Enter commits, Esc cancels.</p>')}
      ${comp('Room label', `<svg viewBox="0 0 4.2 2.2" class="roomlabel" role="img" aria-label="Room label for Bedroom 1">${PF.labelSVG(Object.assign(sample(), { box: { w: 4.2, h: 2.2 }, c: { x: 2.1, y: 1.1 } }), 0, { px: 0.016, style: PF.EDITOR_STYLE, areas: true })}</svg><p class="muted">Name, metric, imperial. Scales down to fit small rooms.</p>`)}
      ${comp('Area summary card', `<div class="area-card boxed"><h3>Total area <span class="tag">GIA</span></h3><div class="big num">88.4 m²<small>951 sq ft</small></div><table class="areas"><tr><th scope="row">Ground</th><td class="num">45.3 m²</td><td class="num muted">488 sq ft</td></tr><tr><th scope="row">First</th><td class="num">43.1 m²</td><td class="num muted">464 sq ft</td></tr></table></div>`)}
      ${comp('Pricing card', '<article class="price-card popular"><span class="ribbon">Most popular</span><h2>Business</h2><p class="price"><span class="num">£79.99</span> <small>a month</small></p><p class="muted small">Unlimited plans. Prices exclude VAT.</p><button type="button" class="btn primary">Start free trial</button></article>')}
      ${comp('Modal and toast', '<button type="button" class="btn" data-act="demoModal">Open a modal</button><button type="button" class="btn" data-act="demoToast">Show a toast</button>')}
      ${comp('Empty state', `<div class="empty small">${PF.icon('search', 28)}<h3>No plans match</h3><p>Try another address, or clear the filters.</p></div>`)}
      ${comp('Error states', `<p class="notice warn">${PF.icon('warn', 16)}<span>You are offline. Changes are saved on this device and will sync when you reconnect.</span></p><p class="notice warn">${PF.icon('warn', 16)}<span>Confidence too low to build a plan. Try a sharper photo.</span></p>`)}
    </div>`);
});
PF.actions.demoModal = () => PF.modal({ title: 'Modal title', body: '<p>Focus is trapped inside, Escape closes, and focus returns to the button that opened it.</p>', foot: '<button type="button" class="btn primary" data-act="closeModal">Done</button>' });
PF.actions.closeModal = () => PF.closeModal();
PF.actions.demoToast = () => PF.toast('2 plans archived', { label: 'Undo', run: () => PF.toast('Restored') });

PF.route('handoff', root => {
  const rows = (head, list) => `<div class="table-wrap"><table class="data"><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${list.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  root.innerHTML = docsShell('Editor handoff', `
    <p class="lead">What the prototype does, for whoever builds the product. The same text, with the data model and open questions, is in <code>HANDOFF.md</code>.</p>
    <h2>Interaction rules</h2><ol class="notes-list">${PF.EDITOR_NOTES.map(n => `<li><strong>${n[0]}</strong> ${n[1]}</li>`).join('')}</ol>
    <h2>Pointer and touch</h2>${rows(['Gesture', 'Select tool', 'Drawing tools'], [['Click or tap', 'Select', 'Place point or item'], ['Drag', 'Move wall, door, furniture; pan on empty space', 'Draw wall or room'], ['Wheel or pinch', 'Zoom at pointer', 'Zoom at pointer'], ['Middle drag', 'Pan', 'Pan'], ['Right click', 'Context menu', 'Context menu'], ['Double click', 'None', 'End wall chain']])}
    <h2>Keyboard</h2>${rows(['Key', 'Action'], [['V W R D N S O T M F', 'Choose tool'], ['Digits then Enter', 'Exact length or room size'], ['Shift', 'Force angle lock'], ['Esc', 'Cancel, then return to Select'], ['Delete', 'Remove selection'], ['Ctrl+Z, Ctrl+Y, Ctrl+D', 'Undo, redo, duplicate'], ['Arrows', 'Nudge selection 50mm (Shift 250mm), or pan'], ['+ − 0', 'Zoom in, out, fit'], ['?', 'Shortcut list']])}
    <h2>States to build</h2>${rows(['State', 'Behaviour'], [['Empty floor', 'Card offering Draw a room, guided draw, or copy outer walls from below'], ['Offline', 'Status bar and banner; keep editing, queue changes'], ['AI low confidence', 'Amber values to confirm; warn before accepting unconfirmed'], ['AI unreadable', 'Explain why, give three fixes, do not count the import'], ['No search results', 'Clear filters'], ['Plan with no walls', 'Export disabled with a reason']])}
    <p><a class="btn primary" href="#editor">Open the editor and switch on Handoff notes</a></p>`);
});

PF.route('devices', root => {
  const frame = (w, h, src, title) => `<figure><figcaption>${title}, ${w} × ${h}</figcaption><div class="frame" style="width:${w * 0.6}px;height:${h * 0.6}px"><iframe title="${esc(title)}" src="index.html#${src}" style="width:${w}px;height:${h}px"></iframe></div></figure>`;
  root.innerHTML = docsShell('Device previews', `<p class="muted">The same screens at tablet and phone widths. Each frame is live.</p><div class="frames">${frame(390, 844, 'dashboard', 'Dashboard, mobile')}${frame(390, 844, 'scan', 'Scan flow, mobile')}${frame(1024, 768, 'dashboard', 'Dashboard, iPad')}${frame(1024, 768, 'editor', 'Editor, iPad')}</div>`);
});
})();
