/* Reports group: Reports (standard, custom, schedules), Analytics, Coolant analysis, Audit log */
(function () {
  const CMIS = window.CMIS;
  const { html, U, UI, Q, A, S } = CMIS;
  const { useState } = React;

  /* Report definitions: each returns { cols, rows } for the current site */
  const site = () => Q.siteId();
  const itemCol = { key: 'item', label: 'Item' }, descCol = { key: 'desc', label: 'Description' };
  const inPeriod = (ts, days) => U.days(ts.slice(0, 10), CMIS.TODAY) <= days;
  const DAYS = { 'Last 7 days': 7, 'Last 30 days': 30, 'Last 90 days': 90, 'Quarter to date': 5, 'Year to date': 278 };
  const REPORTS = [
    { k: 'onhand', dayOne: true, name: 'Product on hand', grp: 'Inventory', d: 'On hand, available, on PO and min/max by item and warehouse', run: () => { const rows = []; Q.whs().forEach((w) => S.db.items.forEach((it) => { const oh = Q.onHand(site(), it.id, w.id); if (oh) rows.push({ item: it.id, desc: it.name, wh: w.id, uom: it.uom, oh: U.qty(oh), av: U.qty(Q.available(site(), it.id, w.id)), po: U.qty(Q.onPO(site(), it.id)), mm: Q.whMM(w.id, it.id).join(' / ') }); })); return { cols: [itemCol, descCol, { key: 'wh', label: 'Warehouse' }, { key: 'uom', label: 'UOM' }, { key: 'oh', label: 'On hand' }, { key: 'av', label: 'Available' }, { key: 'po', label: 'On PO' }, { key: 'mm', label: 'Min / max' }], rows }; } },
    { k: 'binlot', dayOne: true, name: 'Product by lot', grp: 'Inventory', d: 'Every bin, lot, expiry and quantity', run: () => ({ cols: [{ key: 'bin', label: 'Bin' }, { key: 'dept', label: 'Department' }, itemCol, { key: 'lot', label: 'System lot' }, { key: 'mfr', label: 'Mfr lot' }, { key: 'exp', label: 'Expires' }, { key: 'qty', label: 'Qty' }], rows: Q.invAt().map((r) => ({ bin: r.bin, dept: (Q.bin(site(), r.bin) || {}).dept || '', item: r.item, lot: r.lot, mfr: (Q.lot(r.lot) || {}).mfrLot, exp: Q.expOf(Q.lot(r.lot)) || '', qty: U.qty(r.qty) })) }) },
    { k: 'expiring', name: 'Expiring lots (≤ 30 days)', grp: 'Lots', d: 'Lots expiring in the next 30 days, soonest first', run: () => ({ cols: [{ key: 'lot', label: 'System lot' }, { key: 'mfr', label: 'Mfr lot' }, itemCol, { key: 'exp', label: 'Expires' }, { key: 'days', label: 'Days left' }, { key: 'qty', label: 'On hand' }], rows: S.db.lots.filter((l) => l.site === site() && Q.onHandLot(l.sys) > 0 && Q.expOf(l) && U.days(CMIS.TODAY, Q.expOf(l)) >= 0 && U.days(CMIS.TODAY, Q.expOf(l)) <= 30).sort((a, b) => U.cmp(Q.expOf(a), Q.expOf(b))).map((l) => ({ lot: l.sys, mfr: l.mfrLot, item: l.item, exp: Q.expOf(l), days: U.days(CMIS.TODAY, Q.expOf(l)), qty: U.qty(Q.onHandLot(l.sys)) })) }) },
    { k: 'expired', name: 'Expired and on hold', grp: 'Lots', d: 'Expired lots and lots on hold, with value', run: () => ({ cols: [{ key: 'lot', label: 'System lot' }, itemCol, { key: 'bin', label: 'Bin' }, { key: 'why', label: 'Status' }, { key: 'qty', label: 'Qty' }, { key: 'val', label: 'Value' }], rows: Q.invAt().filter((r) => { const l = Q.lot(r.lot); return l && (l.hold || (Q.expOf(l) && U.days(CMIS.TODAY, Q.expOf(l)) < 0)); }).map((r) => { const l = Q.lot(r.lot); return { lot: r.lot, item: r.item, bin: r.bin, why: l.hold ? 'Hold: ' + l.hold : 'Expired ' + Q.expOf(l), qty: U.qty(r.qty), val: U.money(r.qty * l.cost) }; }) }) },
    { k: 'belowmin', name: 'Below minimum', grp: 'Inventory', d: 'Available + on PO + in transit under min', run: () => { const rows = []; Q.whs().forEach((w) => S.db.items.forEach((it) => { if (Q.belowMin(site(), w.id, it.id)) rows.push({ item: it.id, desc: it.name, wh: w.id, av: U.qty(Q.available(site(), it.id, w.id)), po: U.qty(Q.onPO(site(), it.id)), mm: Q.whMM(w.id, it.id).join(' / '), vendor: Q.vendor(Q.primaryVendor(it.id)).name }); })); return { cols: [itemCol, descCol, { key: 'wh', label: 'Warehouse' }, { key: 'av', label: 'Available' }, { key: 'po', label: 'On PO' }, { key: 'mm', label: 'Min / max' }, { key: 'vendor', label: 'Primary vendor' }], rows }; } },
    { k: 'usage', dayOne: true, name: 'Customer usage', grp: 'Usage', d: 'Issues, shipments and count usage by department', period: true, run: (p = 30) => { const tx = S.db.txns.filter((t) => t.site === site() && ['Issue', 'Ship', 'Count usage'].includes(t.type) && inPeriod(t.ts, p) && t.status !== 'Reversed'); const g = U.groupBy(tx, (t) => (t.type === 'Ship' ? (S.db.orders.find((o) => o.id === t.ref) || {}).dept : t.to) + '|' + t.item); return { cols: [{ key: 'dept', label: 'Department' }, { key: 'cc', label: 'Cost center' }, itemCol, descCol, { key: 'qty', label: 'Qty used' }, { key: 'val', label: 'Value' }], rows: Object.entries(g).map(([k, ts]) => { const [dept, item] = k.split('|'); const q = -U.sum(ts, (t) => t.qty); return { dept, cc: ts[0].cc || (Q.cc().find((c) => c.name === dept) || {}).code || '', item, desc: Q.itemName(item), qty: U.qty(q), val: U.money(q * (Q.item(item) || {}).cost) }; }) }; } },
    { k: 'txns', name: 'Transaction history', grp: 'Usage', d: 'Every movement in the period', period: true, run: (p = 30) => ({ cols: [{ key: 'ts', label: 'Time' }, { key: 'type', label: 'Type' }, itemCol, { key: 'lot', label: 'Lot' }, { key: 'from', label: 'From' }, { key: 'to', label: 'To' }, { key: 'qty', label: 'Qty' }, { key: 'user', label: 'User' }, { key: 'reason', label: 'Reason' }], rows: S.db.txns.filter((t) => t.site === site() && inPeriod(t.ts, p)).map((t) => ({ ...t, qty: U.qty(t.qty) })) }) },
    { k: 'receiving', name: 'Receiving report', grp: 'Purchasing', d: 'Receipts by vendor, item, date and department', period: true, run: (p = 30) => ({ cols: [{ key: 'ts', label: 'Received' }, { key: 'ref', label: 'PO' }, { key: 'vendor', label: 'Vendor' }, itemCol, { key: 'lot', label: 'System lot' }, { key: 'mfr', label: 'Mfr lot' }, { key: 'dept', label: 'Department' }, { key: 'qty', label: 'Qty' }, { key: 'val', label: 'Value' }, { key: 'user', label: 'Received by' }], rows: S.db.txns.filter((t) => t.site === site() && t.type === 'Receipt' && inPeriod(t.ts, p)).map((t) => { const po = S.db.pos.find((x) => x.id === t.ref); const l = Q.lot(t.lot) || {}; return { ts: t.ts, ref: t.ref || '—', vendor: po ? Q.vendor(po.vendor).name : '—', item: t.item, lot: t.lot, mfr: l.mfrLot, dept: (Q.bin(site(), t.to) || {}).dept || '', qty: U.qty(t.qty), val: U.money(t.qty * (l.cost || 0)), user: t.user }; }) }) },
    { k: 'adjust', name: 'Adjustments and overrides', grp: 'Control', d: 'Adjustments, count adjustments and approved-bin overrides', period: true, run: (p = 90) => ({ cols: [{ key: 'ts', label: 'Time' }, { key: 'type', label: 'Type' }, { key: 'ref', label: 'Item / bin' }, { key: 'detail', label: 'What' }, { key: 'reason', label: 'Reason' }, { key: 'user', label: 'User' }], rows: [...S.db.txns.filter((t) => t.site === site() && ['Adjustment', 'Count adjust', 'Reversal'].includes(t.type) && inPeriod(t.ts, p)).map((t) => ({ ts: t.ts, type: t.type, ref: t.item, detail: `${U.qty(t.qty)} in ${t.qty < 0 ? t.from : t.to}`, reason: t.reason, user: t.user })), ...S.db.audit.filter((a) => a.site === site() && a.type === 'Override' && inPeriod(a.ts, p)).map((a) => ({ ts: a.ts, type: 'Override', ref: a.ref, detail: a.detail, reason: a.reason, user: a.user }))].sort((a, b) => U.cmp(b.ts, a.ts)) }) },
    { k: 'accuracy', name: 'Cycle count accuracy', grp: 'Control', d: 'Lines counted, matches and variances by count', run: () => ({ cols: [{ key: 'cc', label: 'Count' }, { key: 'target', label: 'Target' }, { key: 'lines', label: 'Lines' }, { key: 'match', label: 'Matched' }, { key: 'acc', label: 'Accuracy' }, { key: 'net', label: 'Net variance' }], rows: S.db.counts.filter((c) => c.site === site() && S.db.countLines.some((l) => l.cc === c.id)).map((c) => { const ls = S.db.countLines.filter((l) => l.cc === c.id); const m = ls.filter((l) => l.cnt === l.exp).length; return { cc: c.id, target: c.target, lines: ls.length, match: m, acc: Math.round((m / ls.length) * 100) + '%', net: U.qty(U.sum(ls, (l) => l.cnt - l.exp)) }; }) }) },
    { k: 'openpo', name: 'Open purchase orders', grp: 'Purchasing', d: 'Open, backordered and stale POs with what is still due', run: () => ({ cols: [{ key: 'po', label: 'PO' }, { key: 'vendor', label: 'Vendor' }, itemCol, { key: 'due', label: 'Due' }, { key: 'open', label: 'Open qty' }, { key: 'status', label: 'Status' }], rows: S.db.pos.filter((p) => p.site === site() && ['Open', 'Partial', 'Stale'].includes(p.status)).flatMap((p) => p.lines.filter((l) => l.rec < l.ord).map((l) => ({ po: p.id, vendor: Q.vendor(p.vendor).name, item: l.item, due: p.due, open: U.qty(l.ord - l.rec), status: p.status }))) }) },
    { k: 'orders', name: 'Outbound orders and approvals', grp: 'Orders', d: 'Orders with status, value and approval steps', run: () => ({ cols: [{ key: 'id', label: 'Order' }, { key: 'dept', label: 'Department' }, { key: 'cc', label: 'Cost center' }, { key: 'req', label: 'Requester' }, { key: 'val', label: 'Value' }, { key: 'status', label: 'Status' }, { key: 'appr', label: 'Approvals' }], rows: S.db.orders.filter((o) => o.site === site()).map((o) => ({ id: o.id, dept: o.dept, cc: o.cc, req: o.requester, val: U.money0(Q.orderValue(o)), status: CMIS.ORDER_ST[o.status][0], appr: o.hist.filter((h) => ['s1', 's2'].includes(h.k)).map((h) => `${h.k === 's1' ? 'T1' : 'T2'} ${h.who}`).join(' · ') })) }) },
    { k: 'valuation', name: 'Inventory valuation', grp: 'Inventory', d: 'Value at lot cost by category and item', run: () => { const g = U.groupBy(Q.invAt(), (r) => r.item); return { cols: [{ key: 'cat', label: 'Category' }, itemCol, descCol, { key: 'qty', label: 'Qty' }, { key: 'val', label: 'Value' }], rows: Object.entries(g).map(([item, rs]) => ({ cat: Q.item(item).cat, item, desc: Q.itemName(item), qty: U.qty(U.sum(rs, (r) => r.qty)), val: U.money(U.sum(rs, (r) => r.qty * ((Q.lot(r.lot) || {}).cost || 0))) })) }; } },
    { k: 'hazmat', name: 'Hazmat inventory', grp: 'Compliance', d: 'Stock by hazard class, UN number and storage', run: () => ({ cols: [{ key: 'cls', label: 'Hazard class' }, { key: 'un', label: 'UN' }, itemCol, descCol, { key: 'bin', label: 'Bin' }, { key: 'type', label: 'Bin type' }, { key: 'qty', label: 'Qty' }, { key: 'sds', label: 'SDS' }], rows: Q.invAt().filter((r) => Q.item(r.item).haz.cls !== 'None').map((r) => { const it = Q.item(r.item); return { cls: it.haz.cls, un: it.haz.un, item: it.id, desc: it.name, bin: r.bin, type: (Q.bin(site(), r.bin) || {}).type, qty: U.qty(r.qty) + ' ' + it.uom, sds: `${it.haz.sds} · ${it.haz.sdsDate}` }; }) }) },
    { k: 'slow', name: 'Slow moving / days on hand', grp: 'Inventory', d: 'Days of stock at the 30-day usage rate', run: () => ({ cols: [itemCol, descCol, { key: 'oh', label: 'On hand' }, { key: 'use', label: 'Used · 30 d' }, { key: 'doh', label: 'Days on hand' }], rows: S.db.items.filter((it) => Q.onHand(site(), it.id) > 0).map((it) => { const u = Q.usage(site(), it.id); return { item: it.id, desc: it.name, oh: U.qty(Q.onHand(site(), it.id)), use: U.qty(u), doh: u ? Math.round((Q.onHand(site(), it.id) / u) * 30) : '∞' }; }).sort((a, b) => (b.doh === '∞' ? 1e9 : b.doh) - (a.doh === '∞' ? 1e9 : a.doh)) }) },
    { k: 'trace', name: 'Lot traceability', grp: 'Lots', d: 'Where every lot of an item went: receipt to usage', run: () => ({ cols: [{ key: 'lot', label: 'System lot' }, { key: 'mfr', label: 'Mfr lot' }, itemCol, { key: 'ts', label: 'Time' }, { key: 'type', label: 'Type' }, { key: 'from', label: 'From' }, { key: 'to', label: 'To' }, { key: 'qty', label: 'Qty' }], rows: S.db.txns.filter((t) => t.site === site()).map((t) => ({ lot: t.lot, mfr: (Q.lot(t.lot) || {}).mfrLot, item: t.item, ts: t.ts, type: t.type, from: t.from, to: t.to, qty: U.qty(t.qty) })).sort((a, b) => U.cmp(a.lot, b.lot) || U.cmp(a.ts, b.ts)) }) },
  ];
  CMIS.REPORTS = REPORTS;

  function ReportView({ r, period, onClose, onSchedule }) {
    const res = r.run(DAYS[period] || 30);
    return html`<${UI.Dialog} xwide title=${r.name} sub=${`${Q.site().name}${r.period ? ' · ' + period : ''} · ${res.rows.length} rows · run ${U.now()}`} onClose=${onClose} actions=${html`${Q.can('schedule') && html`<${UI.Btn} icon="ph-calendar-plus" onClick=${onSchedule}>Schedule<//>`}<${UI.Btn} icon="ph-file-csv" onClick=${() => UI.exportRows('csv', r.name, res.cols, res.rows, r.name)}>CSV<//><${UI.Btn} icon="ph-file-pdf" onClick=${() => UI.exportRows('pdf', r.name, res.cols, res.rows, r.name)}>PDF<//><${UI.Btn} kind="primary" icon="ph-file-xls" onClick=${() => UI.exportRows('xlsx', r.name, res.cols, res.rows, r.name)}>Excel<//>`}>
      <${UI.DataTable} id=${'rep-' + r.k} rows=${res.rows} cols=${res.cols} exportName=${r.name} pageSize=${15} dense />
    <//>`;
  }

  function Reports() {
    const [tab, setTab] = useState('std');
    const [run, setRun] = useState(null);
    const [period, setPeriod] = useState('Last 30 days');
    const [sched, setSched] = useState(null);
    const sid = Q.siteId();
    const schedules = S.db.schedules.filter((s) => s.site === sid);
    const saved = S.db.savedReports.filter((r) => r.site === sid);
    // Customers outside ULA see the day-one set only (Chemico, 10 Dec): Product on hand, Product by lot, Customer usage
    const LIST = Q.roleAt() === 'Report Viewer' ? REPORTS.filter((r) => r.dayOne) : REPORTS;
    const grps = U.groupBy(LIST, (r) => r.grp);
    return html`
      <${UI.Tabs} value=${tab} onChange=${setTab} tabs=${[{ k: 'std', l: 'Standard reports', icon: 'ph-file-text', n: LIST.length }, { k: 'custom', l: 'Custom report builder', icon: 'ph-wrench', n: saved.length }, { k: 'sched', l: 'Scheduled reports', icon: 'ph-calendar', n: schedules.length }, { k: 'erp', l: 'ERP reports', icon: 'ph-database' }]} />
      ${tab === 'std' && html`
        <div class="row"><span class="muted">Period for period-based reports</span><${UI.Select} value=${period} onChange=${setPeriod} options=${Object.keys(DAYS)} style=${{ width: 'auto' }} /></div>
        ${Object.entries(grps).map(([g, rs]) => html`<${UI.Section} title=${g}><div class="grid g3">${rs.map((r) => html`<div class="panel tight"><div class="row"><b>${r.name}</b>${r.dayOne && html`<${UI.Tag} kind="ok">Day one<//>`}</div><span class="muted small" style=${{ flex: 1 }}>${r.d}</span><div class="row"><${UI.Btn} small kind="primary" icon="ph-play" onClick=${() => setRun(r)}>Run<//><${UI.Btn} small icon="ph-file-xls" onClick=${() => { const x = r.run(DAYS[period]); UI.exportRows('xlsx', r.name, x.cols, x.rows, r.name); }}>Excel<//><${UI.Btn} small icon="ph-file-pdf" onClick=${() => { const x = r.run(DAYS[period]); UI.exportRows('pdf', r.name, x.cols, x.rows, r.name); }}>PDF<//></div></div>`)}</div><//>`)}`}
      ${tab === 'custom' && (Q.modOn('customReports') ? html`<${Builder} />` : html`<${UI.Callout} keep kind="info">The custom report builder is off for this site. ${Q.can('m:config') ? html`Turn it on in <a href="#" onClick=${(e) => { e.preventDefault(); A.go('config'); }}>Site configuration</a>.` : 'Ask a Chemico admin to turn it on.'}<//>`)}
      ${tab === 'sched' && html`<${UI.Section} actions=${Q.can('schedule') && html`<${UI.Btn} kind="primary" icon="ph-plus" onClick=${() => setSched({})}>New schedule<//>`}>
        <${UI.Callout} kind="info">Scheduled reports are e-mailed as Excel or PDF (simulated — they arrive in the Inbox here). Alerts are set under Inbox & alerts.<//>
        <${UI.DataTable} id="sched" rows=${schedules} exportName="Scheduled reports" cols=${[
          { key: 'report', label: 'Report' }, { key: 'freq', label: 'When' }, { key: 'format', label: 'Format' }, { key: 'to', label: 'Recipients' }, { key: 'last', label: 'Last sent' }, { key: 'next', label: 'Next' },
          { key: 'active', label: 'On', text: (s) => (s.active ? 'On' : 'Off'), render: (s) => html`<${UI.Switch} on=${s.active} disabled=${!Q.can('schedule')} onClick=${() => A.toggleSchedule(s.id)} />` },
          { key: 'a', label: '', sort: false, render: (s) => Q.can('schedule') && html`<${UI.Btn} small onClick=${() => { A.runScheduleNow(s.id); CMIS.toast('Sent now (simulated) · copy in the Inbox'); }}>Send now<//>` },
        ]} />
      <//>`}
      ${tab === 'erp' && html`<${UI.Section} kicker=${'Reports that stay in ' + Q.site().erp + ' — opened from here'}><div class="grid g3">${['Sales by customer', 'Open AR by customer', 'Purchase history by vendor', 'GL activity · inventory accounts', 'Item price list'].map((n) => html`<div class="panel tight"><b>${n}</b><span class="muted small">${Q.site().erp}</span><${UI.Btn} small icon="ph-arrow-square-out" onClick=${() => CMIS.toast(`Opens in ${Q.site().erp} (simulated)`, 'warn')}>Open in ${Q.site().erp}<//></div>`)}</div><//>`}
      ${run && html`<${ReportView} r=${run} period=${period} onClose=${() => setRun(null)} onSchedule=${() => { setSched({ report: run.name }); setRun(null); }} />`}
      ${sched && html`<${NewSchedule} preset=${sched} onClose=${() => setSched(null)} />`}
    `;
  }
  function NewSchedule({ preset, onClose }) {
    const [f, setF] = useState({ report: preset.report || REPORTS[2].name, freq: 'Weekly · Monday 06:00', format: 'PDF', to: Q.user().email });
    const set = (k) => (v) => setF({ ...f, [k]: v });
    return html`<${UI.Dialog} title="Schedule a report" onClose=${onClose} actions=${html`<${UI.Btn} onClick=${onClose}>Cancel<//><${UI.Btn} kind="primary" onClick=${() => { if (UI.act(A.saveSchedule({ ...f }), 'Schedule saved').ok) onClose(); }}>Save schedule<//>`}>
      <${UI.Field} label="Report"><${UI.Select} value=${f.report} onChange=${set('report')} options=${[...REPORTS.map((r) => r.name), ...S.db.savedReports.filter((r) => r.site === Q.siteId()).map((r) => r.name)]} /><//>
      <div class="form-grid"><${UI.Field} label="When"><${UI.Select} value=${f.freq} onChange=${set('freq')} options=${['Daily · 06:00', 'Weekly · Monday 06:00', 'Weekly · Friday 15:00', 'Monthly · 1st 06:00']} /><//><${UI.Field} label="Format"><${UI.Seg} name="fmt" value=${f.format} onChange=${set('format')} options=${['PDF', 'Excel', 'CSV']} /><//></div>
      <${UI.Field} label="Recipients" hint="Separate addresses with commas" req><${UI.Input} value=${f.to} onChange=${set('to')} /><//>
    <//>`;
  }
  const FIELDS = {
    usage: { label: 'Usage (issues, shipments, count usage)', fields: ['Date', 'Item', 'Description', 'Department', 'Cost center', 'Lot', 'Qty used', 'Value', 'User'] },
    stock: { label: 'Stock on hand', fields: ['Item', 'Description', 'Category', 'Warehouse', 'Bin', 'Department', 'Lot', 'Mfr lot', 'Expires', 'Qty', 'Value'] },
    receipts: { label: 'Receipts', fields: ['Date', 'PO', 'Vendor', 'Item', 'Description', 'Lot', 'Mfr lot', 'Qty', 'Value', 'Received by'] },
  };
  function buildRows(base, dept, days) {
    const sid = Q.siteId();
    if (base === 'stock') return Q.invAt().map((r) => { const l = Q.lot(r.lot) || {}; const b = Q.bin(sid, r.bin) || {}; const it = Q.item(r.item); return { Item: r.item, Description: it.name, Category: it.cat, Warehouse: b.wh, Bin: r.bin, Department: b.dept || '', Lot: r.lot, 'Mfr lot': l.mfrLot, Expires: Q.expOf(l), Qty: U.qty(r.qty), Value: U.money(r.qty * (l.cost || 0)) }; }).filter((r) => dept === 'All' || r.Department === dept);
    if (base === 'receipts') return S.db.txns.filter((t) => t.site === sid && t.type === 'Receipt' && inPeriod(t.ts, days)).map((t) => { const po = S.db.pos.find((p) => p.id === t.ref); const l = Q.lot(t.lot) || {}; return { Date: t.ts, PO: t.ref, Vendor: po ? Q.vendor(po.vendor).name : '—', Item: t.item, Description: Q.itemName(t.item), Lot: t.lot, 'Mfr lot': l.mfrLot, Qty: U.qty(t.qty), Value: U.money(t.qty * (l.cost || 0)), 'Received by': t.user, Department: (Q.bin(sid, t.to) || {}).dept || '' }; }).filter((r) => dept === 'All' || r.Department === dept);
    return S.db.txns.filter((t) => t.site === sid && ['Issue', 'Ship', 'Count usage'].includes(t.type) && inPeriod(t.ts, days)).map((t) => { const d = t.type === 'Ship' ? (S.db.orders.find((o) => o.id === t.ref) || {}).dept : t.to; return { Date: t.ts, Item: t.item, Description: Q.itemName(t.item), Department: d, 'Cost center': t.cc || '', Lot: t.lot, 'Qty used': U.qty(-t.qty), Value: U.money(-t.qty * (Q.item(t.item) || {}).cost), User: t.user }; }).filter((r) => dept === 'All' || r.Department === dept);
  }
  function Builder() {
    const [base, setBase] = useState('usage');
    const [fields, setFields] = useState(FIELDS.usage.fields.slice(0, 6));
    const [name, setName] = useState('');
    const [dept, setDept] = useState('All');
    const [period, setPeriod] = useState('Last 30 days');
    const rows = buildRows(base, dept, DAYS[period]);
    const cols = fields.map((f) => ({ key: f, label: f }));
    const saved = S.db.savedReports.filter((r) => r.site === Q.siteId());
    return html`<div class="grid" style=${{ gridTemplateColumns: '340px minmax(0,1fr)', alignItems: 'start' }}>
      <${UI.Panel} title="Build">
        <${UI.Field} label="Data"><${UI.Select} value=${base} onChange=${(v) => { setBase(v); setFields(FIELDS[v].fields.slice(0, 6)); }} options=${Object.entries(FIELDS).map(([k, v]) => ({ v: k, l: v.label }))} /><//>
        <${UI.Field} label="Fields — click to add or remove"><div class="row" style=${{ gap: '6px' }}>${FIELDS[base].fields.map((f) => html`<button class=${'tag ' + (fields.includes(f) ? 'tag-accent' : 'tag-neutral')} style=${{ border: 'none', cursor: 'pointer' }} onClick=${() => setFields(fields.includes(f) ? fields.filter((x) => x !== f) : [...fields, f])}>${fields.includes(f) ? '✓ ' : '+ '}${f}</button>`)}</div><//>
        <${UI.Field} label="Department"><${UI.Select} value=${dept} onChange=${setDept} options=${['All', ...Q.site().depts]} /><//>
        ${base !== 'stock' && html`<${UI.Field} label="Period"><${UI.Select} value=${period} onChange=${setPeriod} options=${Object.keys(DAYS)} /><//>`}
        <${UI.Field} label="Report name"><${UI.Input} value=${name} onChange=${setName} placeholder="e.g. Paint usage by cost center" /><//>
        <div class="row"><${UI.Btn} kind="primary" disabled=${!name.trim() || !Q.can('customReports')} onClick=${() => UI.act(A.saveReport({ name: name.trim(), base, fields, dept, period, shared: 'Only me' }), 'Custom report saved')}>Save<//><${UI.Btn} icon="ph-file-xls" onClick=${() => UI.exportRows('xlsx', name || 'Custom report', cols, rows, name || 'Custom report')}>Excel<//><${UI.Btn} icon="ph-file-pdf" onClick=${() => UI.exportRows('pdf', name || 'Custom report', cols, rows, name || 'Custom report')}>PDF<//></div>
        ${saved.length > 0 && html`<h5 style=${{ margin: '10px 0 0' }}>Saved custom reports</h5>${saved.map((r) => html`<button class="btn btn-ghost" style=${{ justifyContent: 'flex-start' }} onClick=${() => { setBase(r.base); setFields(r.fields.filter((f) => FIELDS[r.base].fields.includes(f))); setDept(FIELDS[r.base] && r.dept !== 'All' && Q.site().depts.includes(r.dept) ? r.dept : 'All'); setPeriod(r.period); setName(r.name); }}><${UI.Icon} n="ph-file-text" s=${16} />${r.name}<span class="muted small" style=${{ marginLeft: 'auto' }}>${r.owner}</span></button>`)}`}
      <//>
      <${UI.Section} title="Preview" kicker=${`${rows.length} rows`}><${UI.DataTable} id="builder" rows=${rows} cols=${cols} exportName=${name || 'Custom report'} pageSize=${12} dense /><//>
    </div>`;
  }
  CMIS.screen('reports', { title: 'Reports', icon: 'ph-file-text', kicker: 'Reports', desc: 'Standard reports for every site, a builder for custom ones, schedules, and Excel / PDF / CSV export.', render: Reports });

  /* ════════════════ ANALYTICS ════════════════ */
  function Bars({ data, unit = '', color = 'var(--color-accent)', fmt = (v) => v }) {
    const max = Math.max(1, ...data.map((d) => d.v));
    return html`<div class="stack" style=${{ gap: '8px' }}>${data.map((d) => html`<div style=${{ display: 'grid', gridTemplateColumns: 'minmax(90px, 40%) 1fr 76px', gap: '10px', alignItems: 'center', fontSize: '14px' }}><span style=${{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title=${d.l}>${d.l}</span><div class="bar" style=${{ height: '16px', borderRadius: '3px' }}><i style=${{ width: (d.v / max) * 100 + '%', background: d.c || color }}></i></div><span class="num right">${fmt(d.v)}${unit}</span></div>`)}${!data.length && html`<span class="muted">No data for this site.</span>`}</div>`;
  }
  function Trend({ series }) {
    const W = 440, H = 200, P = 34;
    const max = Math.max(1, ...series.map((s) => s.v));
    const x = (i) => P + (i * (W - P * 2)) / Math.max(1, series.length - 1);
    const y = (v) => H - P - (v / max) * (H - P * 2);
    const path = series.map((s, i) => `${i ? 'L' : 'M'}${x(i)},${y(s.v)}`).join(' ');
    return html`<svg viewBox=${`0 0 ${W} ${H}`} style=${{ width: '100%', height: 'auto' }} role="img" aria-label="Weekly usage trend">
      ${[0, 0.5, 1].map((f) => html`<line x1=${P} x2=${W - P} y1=${y(max * f)} y2=${y(max * f)} stroke="var(--color-neutral-200)" /><text x=${4} y=${y(max * f) + 4} font-size="12" fill="var(--color-neutral-700)">${Math.round(max * f)}</text>`)}
      <path d=${path} fill="none" stroke="var(--color-accent)" stroke-width="2.5" />
      ${series.map((s, i) => html`<circle cx=${x(i)} cy=${y(s.v)} r="3.5" fill="var(--color-accent)"><title>${s.l}: ${s.v}</title></circle><text x=${x(i)} y=${H - 8} font-size="11" text-anchor="middle" fill="var(--color-neutral-700)">${s.l}</text>`)}
    </svg>`;
  }
  function Analytics() {
    const sid = Q.siteId();
    const usageTx = S.db.txns.filter((t) => t.site === sid && ['Issue', 'Ship', 'Count usage'].includes(t.type));
    const deptVal = Object.entries(U.groupBy(usageTx, (t) => (t.type === 'Ship' ? (S.db.orders.find((o) => o.id === t.ref) || {}).dept : t.to) || '—')).map(([l, ts]) => ({ l, v: Math.round(-U.sum(ts, (t) => t.qty * (Q.item(t.item) || {}).cost)) }));
    // fall back to modelled 30-day usage where history is thin
    const modelDept = Q.site().depts.map((d, i) => ({ l: d, v: Math.round(U.sum(S.db.items, (it) => Q.usage(sid, it.id) * it.cost) / Q.site().depts.length * [1.3, 0.8, 1, 0.9][i % 4]) }));
    const deptData = (deptVal.length >= 2 ? deptVal : modelDept).sort((a, b) => b.v - a.v);
    const catVal = Object.entries(U.groupBy(Q.invAt(), (r) => Q.item(r.item).cat)).map(([l, rs]) => ({ l, v: Math.round(U.sum(rs, (r) => r.qty * ((Q.lot(r.lot) || {}).cost || 0))) })).sort((a, b) => b.v - a.v);
    const buckets = [['Expired', -1e9, -1, 'oklch(0.46 0.16 25)'], ['0–30 days', 0, 30, 'oklch(0.70 0.15 65)'], ['31–90 days', 31, 90, 'oklch(0.80 0.10 85)'], ['91–180 days', 91, 180, 'var(--color-accent-400)'], ['> 180 days', 181, 1e9, 'var(--color-accent)']].map(([l, a, b, c]) => ({ l, c, v: Math.round(U.sum(Q.invAt().filter((r) => { const e = Q.expOf(Q.lot(r.lot)); if (!e) return false; const d = U.days(CMIS.TODAY, e); return d >= a && d <= b; }), (r) => r.qty * ((Q.lot(r.lot) || {}).cost || 0))) }));
    const top = S.db.items.map((it) => ({ l: `${it.id} · ${it.name}`, v: U.r4(Q.usage(sid, it.id) * it.cost) })).sort((a, b) => b.v - a.v).slice(0, 8);
    const base = U.sum(S.db.items, (it) => Q.usage(sid, it.id) * it.cost) / 4;
    const weeks = Array.from({ length: 11 }, (_, i) => ({ l: 'W' + (30 + i), v: Math.round(base * (0.8 + ((i * 37) % 9) / 20)) }));
    return html`
      <div class="grid g4">
        <${UI.Stat} label="Stock value" value=${U.money0(U.sum(Q.invAt(), (r) => r.qty * ((Q.lot(r.lot) || {}).cost || 0)))} />
        <${UI.Stat} label="Usage · 30 days" value=${U.money0(U.sum(S.db.items, (it) => Q.usage(sid, it.id) * it.cost))} />
        <${UI.Stat} label="Turns (annualised)" value=${(() => { const v = U.sum(Q.invAt(), (r) => r.qty * ((Q.lot(r.lot) || {}).cost || 0)); return v ? ((U.sum(S.db.items, (it) => Q.usage(sid, it.id) * it.cost) * 12) / v).toFixed(1) : '—'; })()} />
        <${UI.Stat} label="Expired value" value=${U.money0(buckets[0].v)} color=${buckets[0].v ? 'oklch(0.46 0.16 25)' : null} />
      </div>
      <div class="grid g2">
        <${UI.Panel} title="Usage by department · last 30 days" actions=${html`<${UI.Btn} small icon="ph-chart-bar" onClick=${() => CMIS.toast('Opens the Power BI workspace (simulated)', 'warn')}>Open in Power BI<//>`}><${Bars} data=${deptData} fmt=${(v) => U.money0(v)} /><//>
        <${UI.Panel} title="Usage trend · last 11 weeks"><${Trend} series=${weeks} /><span class="muted small">Modelled from 30-day usage for the demo; production reads posted usage.</span><//>
        <${UI.Panel} title="Stock value by category"><${Bars} data=${catVal} fmt=${(v) => U.money0(v)} /><//>
        <${UI.Panel} title="Stock value by time to expiry"><${Bars} data=${buckets} fmt=${(v) => U.money0(v)} /><//>
        <${UI.Panel} title="Top items by usage value"><${Bars} data=${top} fmt=${(v) => U.money0(v)} /><//>
        <${UI.Panel} title="Power BI"><div class="empty" style=${{ background: 'var(--color-surface)', borderRadius: 'var(--radius-md)' }}><${UI.Icon} n="ph-chart-pie-slice" s=${40} /><span>Embedded Power BI report area. In production the client’s Power BI workspace renders here, filtered to ${Q.site().short}.</span></div><//>
      </div>
    `;
  }
  CMIS.screen('analytics', { title: 'Analytics', icon: 'ph-chart-bar', kicker: 'Reports', desc: 'Charts for usage, stock value, expiry exposure and top items, with a Power BI area.', render: Analytics });

  /* ════════════════ COOLANT ANALYSIS (the prototype's CMIS analysis module, unchanged) ════════════════ */
  function Coolant() {
    const [h, setH] = useState(980);
    return html`
      <${UI.Callout} keep kind="info">The coolant data capture module (CMIS analysis) from the prototype, unchanged: daily rounds, assignments, bug & pH, washers, mix tank, dust & mist, Leadec log and reports. <a href="modules/coolant-analysis.html" target="_blank">Open full screen</a>.<//>
      <div class="row"><span class="muted small">Frame height</span><${UI.Seg} name="ch" value=${h} onChange=${setH} options=${[{ v: 760, l: 'S' }, { v: 980, l: 'M' }, { v: 1400, l: 'L' }]} /></div>
      <iframe src="modules/coolant-analysis.html" title="Coolant analysis" style=${{ width: '100%', height: h + 'px', border: '1px solid var(--color-neutral-300)', borderRadius: 'var(--radius-md)', background: '#FFFFFF' }}></iframe>
    `;
  }
  CMIS.screen('coolant', { title: 'Coolant analysis', icon: 'ph-drop', kicker: 'Reports', desc: 'Coolant data capture for the TMMAL plant: daily rounds, bug and pH, washers, mix tank, dust and mist checks, with reports.', render: Coolant });

  /* ════════════════ AUDIT LOG ════════════════ */
  function Audit() {
    const sid = Q.siteId();
    const rows = S.db.audit.filter((a) => a.site === sid || Q.can('manageUsers') && a.site === 'all');
    const cols = [{ key: 'ts', label: 'Time' }, { key: 'user', label: 'User', filter: 'select' }, { key: 'type', label: 'Type', filter: 'select' }, { key: 'ref', label: 'Reference' }, { key: 'detail', label: 'What changed' }, { key: 'reason', label: 'Reason' }];
    return html`
      ${!Q.can('exportAudit') && html`<${UI.Callout} keep kind="info">Your role can read the audit log. Exporting it needs the “Export audit log” permission.<//>`}
      <${UI.DataTable} id="audit" noExport=${!Q.can('exportAudit')} rows=${rows} exportName=${'Audit log ' + Q.site().short} pageSize=${30} placeholder="Search user, reference, reason" cols=${cols} />
      <span class="muted small">The audit log cannot be edited or switched off from the app. Each entry keeps who, when, what and why.</span>
    `;
  }
  CMIS.screen('audit', { title: 'Audit log', icon: 'ph-scroll', kicker: 'Reports', desc: 'Every movement, lot change, override, approval and config change — with user, time and reason.', render: Audit });
})();
