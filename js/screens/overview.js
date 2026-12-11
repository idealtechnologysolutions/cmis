/* Overview: Dashboard, Inbox & alerts, Approvals */
(function () {
  const CMIS = window.CMIS;
  const { html, U, UI, Q, A, S } = CMIS;
  const { useState } = React;

  /* ── Dashboard (home work queue) ─────────────────────────────────── */
  function Dashboard() {
    const site = Q.siteId(), db = S.db;
    const inv = Q.invAt(site);
    const lotsAt = db.lots.filter((l) => l.site === site && Q.onHandLot(l.sys) > 0);
    const expiring = lotsAt.filter((l) => { const e = Q.expOf(l); return e && U.days(CMIS.TODAY, e) <= 30; }).sort((a, b) => U.cmp(Q.expOf(a), Q.expOf(b)));
    const below = [];
    Q.whs(site).forEach((w) => db.items.forEach((it) => { if (Q.belowMin(site, w.id, it.id) && Q.onHand(site, it.id) + Q.onPO(site, it.id) >= 0 && db.inv.some((r) => r.site === site && r.item === it.id)) below.push({ wh: w.id, it }); }));
    const appr = CMIS.pendingApprovals();
    const reviews = db.reviews.filter((r) => r.site === site && r.status === 'open');
    const openPO = db.pos.filter((p) => p.site === site && ['Open', 'Backordered'].includes(p.status));
    const value = U.sum(inv, (r) => r.qty * ((Q.lot(r.lot) || {}).cost || 0));
    const metrics = [
      ...(Q.costsOn(site) ? [{ label: 'Stock value', value: U.money0(value), cta: 'Inventory', go: 'inventory', col: 'var(--color-text)' }] : [{ label: 'Open purchase orders', value: openPO.length, cta: 'Purchase orders', go: 'purchasing', col: 'var(--color-text)' }]),
      { label: 'Expired or expiring ≤ 30 d', value: expiring.length, cta: 'Expired & holds', go: 'expired', col: expiring.length ? 'oklch(0.40 0.09 65)' : 'var(--color-text)' },
      { label: 'Below minimum', value: below.length, cta: 'Reorder', go: 'reorder', col: below.length ? 'oklch(0.46 0.16 25)' : 'var(--color-text)' },
      { label: 'Waiting on you', value: appr.length + (Q.can('m:review') ? reviews.length : 0), cta: 'Approvals', go: 'approvals', col: 'var(--color-accent)' },
      { label: 'Open receipts', value: openPO.length, cta: 'Receiving', go: 'receiving', col: 'var(--color-text)' },
    ].filter((m) => CMIS.screenOpen(m.go));
    const mods = db.mods.filter((m) => Q.modOn(m.k)).map((m) => m.short);
    const recent = db.txns.filter((t) => t.site === site).slice(0, 7);
    const u = Q.user();
    const [dismiss, setDismiss] = useState(!!S.nav.scr.welcomed);
    const [cust, setCust] = useState(false);
    const prefs = (S.db.dashPrefs || {})[u.id] || { metrics: true, mods: true, expiring: true, waiting: true, recent: true, below: true };
    const CUST = html`<${UI.Menu} small align="right" label=${html`<${UI.Icon} n="ph-squares-four" s=${16} />Customize`}>
        ${[['metrics', 'Key numbers'], ['mods', 'Modules on'], ['expiring', 'Expiring lots'], ['waiting', 'Waiting on someone'], ['recent', 'Recent activity'], ['below', 'Below minimum']].map(([k2, l]) => html`<label><input type="checkbox" checked=${prefs[k2] !== false} onChange=${() => togglePref(k2)} />${l}</label>`)}
        <hr /><span class="muted small" style=${{ padding: '4px 10px' }}>Saved for you on every device</span>
      <//>`;
    const togglePref = (k) => { S.db.dashPrefs = { ...(S.db.dashPrefs || {}), [u.id]: { ...prefs, [k]: !prefs[k] } }; CMIS.commit(); };
    return html`
      ${!dismiss && html`<div class="panel" style=${{ flexDirection: 'row', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
        <span class="avatar soft" style=${{ width: '48px', height: '48px' }}>${U.initials(u.name)}</span>
        <div class="stack" style=${{ gap: '4px', flex: 1, minWidth: '240px' }}><span style=${{ fontSize: '24px', fontWeight: 600, lineHeight: 1.2 }}>Good morning, ${u.name.split(' ')[0]}</span><span class="muted">You are ${Q.roleAt()} at ${Q.site().name}. ${appr.length ? `${appr.length} decision(s) wait on you.` : 'Nothing waits on you right now.'}</span></div>
        <button class="btn btn-ghost btn-icon" aria-label="Dismiss" onClick=${() => { S.nav.scr.welcomed = true; setDismiss(true); }}><${UI.Icon} n="ph-x" s=${18} /></button>
      </div>`}
      ${prefs.metrics !== false && html`<div class="grid g4">${metrics.map((m) => html`<button class="metric" onClick=${() => A.go(m.go)}><span class="kicker">${m.label}</span><span class="v num" style=${{ color: m.col }}>${m.value}</span><span class="cta">${m.cta} →</span></button>`)}</div>`}
      ${prefs.mods !== false && html`<div class="row"><span class="muted small">Modules on for this site:</span>${mods.map((t) => html`<span class="tag tag-accent">${t}</span>`)}${Q.can('m:config') && html`<${UI.Btn} kind="ghost" small onClick=${() => A.go('config')}>Configure<//>`}<span class="spacer"></span>${CUST}</div>`}
      ${prefs.mods === false && html`<div class="row end">${CUST}</div>`}
      <div class="grid g2" style=${{ gap: '40px' }}>
        ${prefs.expiring !== false && html`<${UI.Section} title="Expiring and expired lots" actions=${html`<${UI.Btn} kind="ghost" small onClick=${() => A.go('expired')}>Open →<//>`}>
          <table class="table"><thead><tr><th>Lot</th><th>Item</th><th class="right">Qty</th><th>Expires</th><th>Status</th></tr></thead>
            <tbody>${expiring.slice(0, 6).map((l) => html`<tr class="click" onClick=${() => A.go('lots', l.sys)}><td class="num">${l.sys}<div class="muted small">mfr ${l.mfrLot}</div></td><td>${l.item}<div class="muted small">${Q.itemName(l.item)}</div></td><td class="right num">${U.qty(Q.onHandLot(l.sys))}</td><td class="num">${Q.expOf(l)}</td><td><${UI.Tag} chip=${Q.lotStatus(l)} /></td></tr>`)}
            ${!expiring.length && html`<tr><td colspan="5" class="muted">No lots expire in the next 30 days.</td></tr>`}</tbody></table>
        <//>`}
        ${(prefs.waiting !== false || prefs.recent !== false) && html`<${UI.Section} title=${prefs.waiting !== false ? 'Waiting on someone' : 'Recent activity'}>
          ${prefs.waiting !== false && html`
          ${appr.slice(0, 5).map((p) => {
            const t = p.o ? { icon: 'ph-seal-check', title: `${p.o.id} · ${p.o.dept}`, sub: `${p.type} · ${U.money0(Q.orderValue(p.o))} · ${p.o.requester}`, st: U.chip('Your decision', 'warn') } : p.l ? { icon: 'ph-clipboard-text', title: `${p.l.cc} · ${p.l.bin} · ${p.l.item}`, sub: `Count variance: expected ${U.qty(p.l.exp)}, counted ${U.qty(p.l.cnt)}`, st: U.chip('Approve', 'warn') } : p.p ? { icon: 'ph-receipt', title: `${p.p.id} · ${Q.vendor(p.p.vendor).name}`, sub: `PO over the approval limit · ${U.money0(U.sum(p.p.lines, (l) => l.ord * l.cost))}`, st: U.chip('Approve', 'warn') } : { icon: 'ph-arrow-u-up-left', title: `Unpost ${p.r.txn}`, sub: p.r.reason, st: U.chip('Approve', 'warn') };
            return html`<button class="row nowrap top" style=${{ background: 'none', border: 'none', padding: '8px 0', cursor: 'pointer', textAlign: 'left', color: 'var(--color-text)' }} onClick=${() => A.go('approvals')}>
              <${UI.Icon} n=${t.icon} c="var(--color-accent-700)" /><span class="stack" style=${{ gap: 0, flex: 1 }}><span style=${{ fontWeight: 600 }}>${t.title}</span><span class="muted small">${t.sub}</span></span><${UI.Tag} chip=${t.st} /></button>`;
          })}
          ${Q.can('m:review') && reviews.map((r) => html`<button class="row nowrap top" style=${{ background: 'none', border: 'none', padding: '8px 0', cursor: 'pointer', textAlign: 'left', color: 'var(--color-text)' }} onClick=${() => A.go('review')}><${UI.Icon} n="ph-warning" c="var(--color-accent-700)" /><span class="stack" style=${{ gap: 0, flex: 1 }}><span style=${{ fontWeight: 600 }}>${r.id} · ${r.type} ${r.item}</span><span class="muted small">${r.issue}</span></span><${UI.Tag} kind="bad">Needs review<//></button>`)}
          ${!appr.length && !reviews.length && html`<p class="muted" style=${{ margin: 0 }}>Nothing waiting. Approvals and failed scans will appear here.</p>`}`}
          ${prefs.recent !== false && html`${prefs.waiting !== false && html`<h4 style=${{ margin: '20px 0 0' }}>Recent activity</h4>`}
          ${recent.map((t) => html`<div style=${{ display: 'grid', gridTemplateColumns: '110px 1fr', gap: '12px', fontSize: '14px', padding: '4px 0' }}><span class="muted num">${t.ts.slice(5)}</span><span><b>${t.type}</b> · ${t.item} · ${U.qty(t.qty)} · ${t.from} → ${t.to} <span class="muted">· ${t.user}</span></span></div>`)}`}
        <//>`}
      </div>
      ${prefs.below !== false && below.length > 0 && html`<${UI.Section} title="Below minimum" kicker="Available + on PO + in transit is under min — one rule everywhere" actions=${CMIS.screenOpen('reorder') && html`<${UI.Btn} kind="ghost" small onClick=${() => A.go('reorder')}>Reorder →<//>`}>
        <div class="grid g3">${below.slice(0, 6).map(({ wh, it }) => { const [mn, mx] = Q.whMM(wh, it.id); const av = Q.available(site, it.id, wh); return html`<div class="panel tight"><div class="row"><b>${it.id}</b><span class="muted small">${wh}</span></div><span class="small">${it.name}</span><${UI.Bar} pct=${(av / mx) * 100} color="oklch(0.46 0.16 25)" /><span class="muted small">Available ${U.qty(av)} · on PO ${U.qty(Q.onPO(site, it.id))} · min ${mn} / max ${mx}</span></div>`; })}</div>
      <//>`}
    `;
  }
  CMIS.screen('dashboard', { title: 'Dashboard', icon: 'ph-squares-four', kicker: 'Overview', desc: 'What needs attention at this site today.', render: Dashboard });

  /* ── Inbox & alerts ──────────────────────────────────────────────── */
  function Inbox() {
    const site = Q.siteId();
    const [tab, setTab] = useState('inbox');
    const [add, setAdd] = useState(false);
    const list = CMIS.myInbox();
    const alerts = S.db.alerts.filter((a) => a.site === site);
    const kindIcon = { alert: 'ph-bell-ringing', approval: 'ph-seal-check', review: 'ph-warning', report: 'ph-file-text' };
    return html`
      <${UI.Tabs} value=${tab} onChange=${setTab} tabs=${[{ k: 'inbox', l: 'Inbox', icon: 'ph-tray', n: list.filter((n) => !n.read).length }, { k: 'alerts', l: 'Alert rules', icon: 'ph-bell-simple-ringing', n: alerts.length }]} />
      ${tab === 'inbox' && html`<${UI.Section} actions=${html`<${UI.Btn} small onClick=${() => A.markAllRead(site)} icon="ph-checks">Mark all read<//>`}>
        <${UI.Callout} kind="info">In-app messages for your role at ${Q.site().short}. E-mail copies are sent by the notification setting in Site configuration (simulated in this prototype).<//>
        <div class="panel" style=${{ padding: 0, gap: 0 }}>
          ${list.map((n) => html`<div class="row nowrap top" style=${{ padding: '14px 18px', borderBottom: '1px solid var(--color-neutral-200)', background: n.read ? '#FFFFFF' : 'var(--color-accent-100)' }}>
            <${UI.Icon} n=${kindIcon[n.kind] || 'ph-bell'} s=${22} c="var(--color-accent-700)" />
            <div class="stack" style=${{ gap: '2px', flex: 1 }}><span style=${{ fontWeight: n.read ? 400 : 700 }}>${n.title}</span><span class="muted small">${n.body} · ${n.ts} · to ${n.to}</span></div>
            ${n.link && html`<${UI.Btn} small kind="ghost" onClick=${() => { A.markRead(n.id); A.go(n.link); }}>Open<//>`}
            ${!n.read && html`<${UI.Btn} small kind="ghost" icon="ph-check" title="Mark read" onClick=${() => A.markRead(n.id)} />`}
          </div>`)}
          ${!list.length && html`<${UI.Empty} icon="ph-tray">No messages for your role here.<//>`}
        </div>
      <//>`}
      ${tab === 'alerts' && html`<${UI.Section} actions=${Q.can('schedule') && html`<${UI.Btn} kind="ghost" icon="ph-play" onClick=${() => UI.act(A.runAlerts(site), (r) => `Rules checked · ${r.n} notification(s) sent`)}>Check rules now<//><${UI.Btn} kind="primary" icon="ph-plus" onClick=${() => setAdd(true)}>New alert<//>`}>
        <${UI.DataTable} id="alerts" rows=${alerts} exportName="Alert rules" cols=${[
          { key: 'name', label: 'Alert', render: (a) => html`<b>${a.name}</b>` },
          { key: 'rule', label: 'Rule', text: (a) => ({ expiry: `Lot expires within ${a.value} days`, belowMin: 'Warehouse stock below min', variance: `Count variance over ${a.value}%` }[a.rule]) },
          { key: 'to', label: 'Sent to', filter: 'select' },
          { key: 'channel', label: 'Channel' },
          { key: 'active', label: 'On', text: (a) => (a.active ? 'On' : 'Off'), render: (a) => html`<${UI.Switch} on=${a.active} disabled=${!Q.can('schedule')} onClick=${() => A.toggleAlert(a.id)} />` },
        ]} />
      <//>`}
      ${add && html`<${NewAlert} onClose=${() => setAdd(false)} />`}
    `;
  }
  function NewAlert({ onClose }) {
    const [f, setF] = useState({ name: '', rule: 'expiry', value: 30, to: 'Site Supervisor', channel: 'Email + in-app' });
    const set = (k) => (v) => setF({ ...f, [k]: v });
    return html`<${UI.Dialog} title="New alert rule" onClose=${onClose} actions=${html`<${UI.Btn} onClick=${onClose}>Cancel<//><${UI.Btn} kind="primary" onClick=${() => { if (UI.act(A.saveAlert({ ...f, value: +f.value }), 'Alert rule saved').ok) onClose(); }}>Save rule<//>`}>
      <${UI.Field} label="Name" req><${UI.Input} value=${f.name} onChange=${set('name')} placeholder="e.g. Sealant expiring soon" /><//>
      <div class="form-grid">
        <${UI.Field} label="When"><${UI.Select} value=${f.rule} onChange=${set('rule')} options=${[{ v: 'expiry', l: 'A lot expires within N days' }, { v: 'belowMin', l: 'Stock drops below min' }, { v: 'variance', l: 'Count variance over N %' }]} /><//>
        ${f.rule !== 'belowMin' && html`<${UI.Field} label=${f.rule === 'expiry' ? 'Days' : 'Percent'}><${UI.Num} step="1" value=${f.value} onChange=${set('value')} /><//>`}
        <${UI.Field} label="Send to role"><${UI.Select} value=${f.to} onChange=${set('to')} options=${S.db.roles.map((r) => r.name)} /><//>
        <${UI.Field} label="Channel"><${UI.Select} value=${f.channel} onChange=${set('channel')} options=${['Email + in-app', 'In-app', 'Email']} /><//>
      </div>
    <//>`;
  }
  CMIS.screen('inbox', { title: 'Inbox & alerts', icon: 'ph-bell', kicker: 'Overview', desc: 'Messages for your role, and the alert rules that create them.', render: Inbox });

  /* ── Approvals ───────────────────────────────────────────────────── */
  function Approvals() {
    const site = Q.siteId(), db = S.db;
    const items = CMIS.pendingApprovals();
    const [open, setOpen] = useState(null);
    const [rej, setRej] = useState(null);
    const orders = items.filter((x) => x.o);
    const counts = items.filter((x) => x.l);
    const unposts = items.filter((x) => x.r);
    const pos = items.filter((x) => x.p);
    const [poRej, setPoRej] = useState(null);
    const [poOpen, setPoOpen] = useState(null);
    const set = Q.settings();
    return html`
      ${!items.length && html`<${UI.Empty} icon="ph-seal-check">Inbox clear. New requests arrive here and by ${set.notify.toLowerCase()}.<//>`}
      ${orders.length > 0 && html`<${UI.Section} title="Outbound orders" kicker=${`Tier 2 needed above ${U.money0(set.tier2)}`}>
        <${UI.DataTable} id="appr-orders" rows=${orders.map((x) => x.o)} onRow=${(o) => setOpen(o.id)} exportName="Orders waiting for approval" cols=${[
          { key: 'id', label: 'Order', render: (o) => html`<b>${o.id}</b>` },
          { key: 'dept', label: 'Department', filter: 'select' },
          { key: 'cc', label: 'Cost center' },
          { key: 'requester', label: 'Requester' },
          { key: 'val', label: 'Value', align: 'right', text: (o) => U.money0(Q.orderValue(o)), sortVal: (o) => Q.orderValue(o) },
          { key: 'step', label: 'Step', text: (o) => (o.status === 'pending_s1' ? 'Supervisor 1' : 'Supervisor 2') },
          { key: 'since', label: 'Since', text: (o) => (o.hist[o.hist.length - 1] || {}).when || o.created },
          { key: 'go', label: '', sort: false, render: (o) => html`<${UI.Btn} small kind="primary" onClick=${() => setOpen(o.id)}>Review<//>` },
        ]} />
      <//>`}
      ${pos.length > 0 && html`<${UI.Section} title="Purchase orders over the approval limit" kicker=${`POs above ${U.money0(set.poApproval)} wait here before they reach ${Q.site().erp}`}>
        <${UI.DataTable} id="appr-pos" rows=${pos.map((x) => x.p)} onRow=${(p) => setPoOpen(p.id)} exportName="POs waiting for approval" cols=${[
          { key: 'id', label: 'PO', render: (p) => html`<b>${p.id}</b>` },
          { key: 'vendor', label: 'Vendor', text: (p) => Q.vendor(p.vendor).name },
          { key: 'lines', label: 'Lines', text: (p) => p.lines.map((l) => `${U.qty(l.ord)} × ${l.item}`).join(', ') },
          { key: 'val', label: 'Value', align: 'right', text: (p) => U.money0(U.sum(p.lines, (l) => l.ord * l.cost)), sortVal: (p) => U.sum(p.lines, (l) => l.ord * l.cost) },
          { key: 'ordered', label: 'Created' },
          { key: 'a', label: '', sort: false, render: (p) => html`<div class="row nowrap"><${UI.Btn} small kind="primary" onClick=${(e) => { e.stopPropagation(); UI.act(A.decidePO(p.id, true), 'PO approved · sent to the ERP'); }}>Approve<//><${UI.Btn} small onClick=${(e) => { e.stopPropagation(); setPoRej(p.id); }}>Reject<//></div>` },
        ]} />
      <//>`}
      ${counts.length > 0 && html`<${UI.Section} title="Count variances over the threshold" kicker=${`Over ${set.variance}% needs a supervisor`}>
        <${UI.DataTable} id="appr-counts" rows=${counts.map((x) => x.l)} exportName="Count variances" cols=${[
          { key: 'cc', label: 'Count' }, { key: 'bin', label: 'Bin' }, { key: 'item', label: 'Item', render: (l) => html`<${UI.ItemCell} id=${l.item} />` }, { key: 'lot', label: 'Lot' },
          { key: 'exp', label: 'Expected', align: 'right', text: (l) => U.qty(l.exp) }, { key: 'cnt', label: 'Counted', align: 'right', text: (l) => U.qty(l.cnt) },
          { key: 'var', label: 'Variance', align: 'right', text: (l) => `${l.cnt - l.exp > 0 ? '+' : ''}${U.qty(l.cnt - l.exp)} (${l.exp ? Math.round(((l.cnt - l.exp) / l.exp) * 100) : 100}%)` },
          { key: 'a', label: '', sort: false, render: (l) => html`<div class="row nowrap"><${UI.Btn} small kind="primary" onClick=${() => UI.act(A.decideCountLine(l.id, true), 'Variance approved · stock adjusted')}>Approve<//><${UI.Btn} small onClick=${() => UI.act(A.decideCountLine(l.id, false), 'Sent back for recount')}>Recount<//></div>` },
        ]} />
      <//>`}
      ${unposts.length > 0 && html`<${UI.Section} title="Unpost / void requests" kicker="Approving posts a reversal dated today. The original transaction keeps its date.">
        <${UI.DataTable} id="appr-unpost" rows=${unposts.map((x) => x.r)} exportName="Unpost requests" cols=${[
          { key: 'txn', label: 'Transaction', render: (r) => { const t = db.txns.find((x) => x.id === r.txn) || {}; return html`<div class="stack" style=${{ gap: 0 }}><b>${r.txn} · ${t.type}</b><span class="muted small">${t.ts} · ${t.item} · ${U.qty(t.qty)} · ${t.from} → ${t.to}</span></div>`; } },
          { key: 'reason', label: 'Reason' }, { key: 'by', label: 'Requested by' }, { key: 'when', label: 'When' },
          { key: 'a', label: '', sort: false, render: (r) => html`<div class="row nowrap"><${UI.Btn} small kind="primary" onClick=${() => UI.act(A.decideUnpost(r.id, true), 'Reversal posted')}>Approve<//><${UI.Btn} small onClick=${() => setRej(r.id)}>Reject<//></div>` },
        ]} />
      <//>`}
      ${open && CMIS.OrderDrawer && html`<${CMIS.OrderDrawer} id=${open} onClose=${() => setOpen(null)} />`}
      ${poOpen && CMIS.PODrawer && html`<${CMIS.PODrawer} id=${poOpen} onClose=${() => setPoOpen(null)} />`}
      ${poRej && html`<${UI.Confirm} title=${'Reject ' + poRej} reason reasonLabel="Comment (kept on the PO)" okLabel="Reject" onOk=${(r) => UI.act(A.decidePO(poRej, false, r), 'PO rejected')} onClose=${() => setPoRej(null)} />`}
      ${rej && html`<${UI.Confirm} title="Reject unpost request" reason reasonLabel="Comment (sent to the requester)" okLabel="Reject" onOk=${(r) => UI.act(A.decideUnpost(rej, false, r), 'Request rejected')} onClose=${() => setRej(null)} />`}
    `;
  }
  CMIS.screen('approvals', { title: 'Approvals', icon: 'ph-seal-check', kicker: 'Overview', desc: 'Decisions waiting on you at this site: orders, purchase orders over the limit, count variances and unpost requests.', render: Approvals });
})();
