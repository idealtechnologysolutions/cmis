/* Inventory group: Inventory, Point in time, Min/max & reorder, Expired & holds */
(function () {
  const CMIS = window.CMIS;
  const { html, U, UI, Q, A, S } = CMIS;
  const { useState, useMemo } = React;

  /* ════════════════ INVENTORY ════════════════ */
  function Inventory() {
    const site = Q.siteId();
    const [tab, setTab] = useState(S.nav.scr.invTab || 'item');
    const [item, setItem] = useState(null);
    const [lot, setLot] = useState(null);
    const go = (t) => { S.nav.scr.invTab = t; setTab(t); };
    const inv = Q.invAt(site);
    const byItem = [];
    Q.whs(site).forEach((w) => S.db.items.forEach((it) => {
      const oh = Q.onHand(site, it.id, w.id);
      if (!oh && !(w.id === Q.whs(site)[0].id && (Q.onPO(site, it.id) || Q.belowMin(site, w.id, it.id) && inv.some((r) => r.item === it.id)))) return;
      byItem.push({ id: w.id + it.id, it, wh: w.id });
    }));
    const deptOn = Q.modOn('departments');
    const byDept = deptOn ? Object.values(U.groupBy(inv.filter((r) => (Q.bin(site, r.bin) || {}).dept), (r) => (Q.bin(site, r.bin) || {}).dept + '|' + r.item)).map((rs) => ({ id: rs[0].bin + rs[0].item, dept: Q.bin(site, rs[0].bin).dept, cc: Q.bin(site, rs[0].bin).cc, item: rs[0].item, qty: U.sum(rs, (r) => r.qty), val: U.sum(rs, (r) => r.qty * ((Q.lot(r.lot) || {}).cost || 0)), bins: [...new Set(rs.map((r) => r.bin))].join(', ') })) : [];
    const stChip = (r) => (Q.binHeld(site, r.bin) ? U.chip('Hold bin', 'm') : Q.lotStatus(Q.lot(r.lot)));
    return html`
      <${UI.Tabs} value=${tab} onChange=${go} tabs=${[{ k: 'item', l: 'By item', icon: 'ph-package' }, { k: 'bin', l: 'By bin', icon: 'ph-archive' }, { k: 'lot', l: 'By lot', icon: 'ph-stack' }, ...(deptOn ? [{ k: 'dept', l: 'By department', icon: 'ph-buildings' }] : [])]} />
      ${tab === 'item' && html`<${UI.DataTable} id="inv-item" rows=${byItem} onRow=${(r) => setItem(r.it.id)} exportName="Stock by item" footer=${(c, rows) => (c.key === 'oh' ? U.qty(U.sum(rows, (r) => Q.onHand(site, r.it.id, r.wh))) : c.key === 'val' ? U.money0(U.sum(rows, (r) => Q.onHand(site, r.it.id, r.wh) * r.it.cost)) : '')} cols=${[
        { key: 'item', label: 'Item', text: (r) => r.it.id, render: (r) => html`<${UI.ItemCell} id=${r.it.id} />` },
        { key: 'wh', label: 'Warehouse', filter: 'select' },
        { key: 'cat', label: 'Category', text: (r) => r.it.cat, filter: 'select', hide: true },
        { key: 'oh', label: 'On hand', align: 'right', text: (r) => U.qty(Q.onHand(site, r.it.id, r.wh)), sortVal: (r) => Q.onHand(site, r.it.id, r.wh) },
        { key: 'av', label: 'Available', align: 'right', text: (r) => U.qty(Q.available(site, r.it.id, r.wh)), sortVal: (r) => Q.available(site, r.it.id, r.wh) },
        { key: 'pk', label: 'Picked', align: 'right', text: (r) => U.qty(Q.picked(site, r.it.id)), opt: true },
        { key: 'op', label: 'On open pick', align: 'right', text: (r) => U.qty(Q.onPick(site, r.it.id)) },
        { key: 'po', label: 'On PO', align: 'right', text: (r) => U.qty(Q.onPO(site, r.it.id)) },
        { key: 'tr', label: 'In transit', align: 'right', text: (r) => U.qty(Q.inTransit(site, r.it.id)), hide: true },
        { key: 'mm', label: 'Min / max', text: (r) => Q.whMM(r.wh, r.it.id).join(' / ') },
        { key: 'val', label: 'Value', align: 'right', text: (r) => U.money0(Q.onHand(site, r.it.id, r.wh) * r.it.cost), sortVal: (r) => Q.onHand(site, r.it.id, r.wh) * r.it.cost, hide: true },
        { key: 'st', label: 'Status', filter: 'select', text: (r) => (Q.belowMin(site, r.wh, r.it.id) ? 'Below min' : Q.onHand(site, r.it.id, r.wh) > Q.whMM(r.wh, r.it.id)[1] ? 'Over max' : 'OK'), render: (r) => { const s = Q.belowMin(site, r.wh, r.it.id) ? ['Below min', 'bad'] : Q.onHand(site, r.it.id, r.wh) > Q.whMM(r.wh, r.it.id)[1] ? ['Over max', 'warn'] : ['OK', 'ok']; return html`<${UI.Tag} kind=${s[1]}>${s[0]}<//>`; } },
      ]} />`}
      ${tab === 'bin' && html`<${UI.DataTable} id="inv-bin" rows=${inv} rowKey=${(r) => r.bin + r.lot + r.item} onRow=${(r) => setLot(r.lot)} exportName="Stock by bin" footer=${(c, rows) => (c.key === 'qty' ? U.qty(U.sum(rows, (r) => r.qty)) : '')} cols=${[
        { key: 'bin', label: 'Bin' },
        { key: 'wh', label: 'Warehouse', text: (r) => (Q.bin(site, r.bin) || {}).wh, filter: 'select' },
        { key: 'dept', label: 'Department', text: (r) => (Q.bin(site, r.bin) || {}).dept || '', filter: 'select' },
        { key: 'item', label: 'Item', render: (r) => html`<${UI.ItemCell} id=${r.item} />`, filter: 'select' },
        { key: 'lot', label: 'Lot', render: (r) => html`<${UI.LotCell} sys=${r.lot} />` },
        { key: 'exp', label: 'Expires', text: (r) => Q.expOf(Q.lot(r.lot)) || '—' },
        { key: 'qty', label: 'Qty', align: 'right', text: (r) => U.qty(r.qty), sortVal: (r) => r.qty },
        { key: 'st', label: 'Status', filter: 'select', text: (r) => stChip(r).label, render: (r) => html`<${UI.Tag} chip=${stChip(r)} />` },
      ]} />`}
      ${tab === 'lot' && html`<${UI.DataTable} id="inv-lot" rows=${Object.values(U.groupBy(inv, (r) => r.lot)).map((rs) => ({ id: rs[0].lot, lot: rs[0].lot, item: rs[0].item, bins: rs.map((r) => r.bin).join(', '), qty: U.sum(rs, (r) => r.qty) }))} onRow=${(r) => setLot(r.lot)} exportName="Stock by lot" cols=${[
        { key: 'lot', label: 'System lot', render: (r) => html`<${UI.LotCell} sys=${r.lot} />` },
        { key: 'item', label: 'Item', render: (r) => html`<${UI.ItemCell} id=${r.item} />`, filter: 'select' },
        { key: 'bins', label: 'Bins' },
        { key: 'exp', label: 'Expires', text: (r) => Q.expOf(Q.lot(r.lot)) || '—' },
        { key: 'qty', label: 'Qty', align: 'right', text: (r) => U.qty(r.qty), sortVal: (r) => r.qty },
        { key: 'st', label: 'Status', filter: 'select', text: (r) => Q.lotStatus(Q.lot(r.lot)).label, render: (r) => html`<${UI.Tag} chip=${Q.lotStatus(Q.lot(r.lot))} />` },
      ]} />`}
      ${tab === 'dept' && html`<${UI.DataTable} id="inv-dept" rows=${byDept} exportName="Stock by department" footer=${(c, rows) => (c.key === 'val' ? U.money0(U.sum(rows, (r) => r.val)) : '')} cols=${[
        { key: 'dept', label: 'Department', filter: 'select' }, { key: 'cc', label: 'Cost center' },
        { key: 'item', label: 'Item', render: (r) => html`<${UI.ItemCell} id=${r.item} />` }, { key: 'bins', label: 'Bins' },
        { key: 'qty', label: 'Qty', align: 'right', text: (r) => U.qty(r.qty) }, { key: 'val', label: 'Value', align: 'right', text: (r) => U.money0(r.val), sortVal: (r) => r.val },
      ]} />`}
      ${item && CMIS.ItemDrawer && html`<${CMIS.ItemDrawer} id=${item} onClose=${() => setItem(null)} onEdit=${() => A.go('items', item)} />`}
      ${lot && CMIS.LotDrawer && html`<${CMIS.LotDrawer} sys=${lot} onClose=${() => setLot(null)} />`}
    `;
  }
  CMIS.screen('inventory', { title: 'Inventory', icon: 'ph-warehouse', kicker: 'Inventory', desc: 'Stock by item, bin, lot and department: on hand, available, picked, on open pick, on PO and in transit.', render: Inventory });

  /* ════════════════ POINT IN TIME ════════════════ */
  const TZ = { ula: 'America/Chicago', chi: 'America/Chihuahua', mxl: 'America/Tijuana', slp: 'America/Mexico_City', std: 'America/Chicago', boe: 'America/Chicago', gm: 'America/Chicago' };
  function PIT() {
    const site = Q.siteId();
    const [d, setD] = useState('2026-10-01');
    const [t, setT] = useState('17:00');
    const [run, setRun] = useState(null);
    const doRun = () => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !/^\d{2}:\d{2}$/.test(t)) return CMIS.toast('Enter a date and a time (HH:MM, 24-hour)', 'bad');
      const when = `${d} ${t}`;
      if (when > U.now()) return CMIS.toast('Choose a moment in the past', 'bad');
      setRun({ when, rows: Q.pointInTime(site, when) });
    };
    const now = Q.invAt(site);
    return html`
      <${UI.Panel}>
        <div class="row top">
          <${UI.Field} label="Date"><${UI.Input} type="date" value=${d} onChange=${setD} /><//>
          <${UI.Field} label="Time (24-hour, site time)" hint=${TZ[site]}><${UI.Input} type="time" value=${t} onChange=${setT} /><//>
          <div class="field"><label> </label><${UI.Btn} kind="primary" icon="ph-clock-counter-clockwise" onClick=${doRun}>Show stock at this moment<//></div>
        </div>
        <span class="muted small">Rebuilt from today’s stock by undoing every posted transaction after the chosen minute. Times are compared in the site’s own time zone (FlowTrac mixed AM/PM and time zones).</span>
      <//>
      ${run && html`<${UI.Section} title=${`Stock at ${Q.site().short} on ${run.when}`} kicker=${`${run.rows.length} rows · ${U.qty(U.sum(run.rows, (r) => r.qty))} units`}>
        <${UI.DataTable} id="pit" rows=${run.rows} rowKey=${(r) => r.item + r.bin + r.lot} exportName=${'Point in time ' + run.when} footer=${(c, rows) => (c.key === 'qty' ? U.qty(U.sum(rows, (r) => r.qty)) : c.key === 'now' ? U.qty(U.sum(rows, (r) => U.sum(now.filter((x) => x.item === r.item && x.bin === r.bin && x.lot === r.lot), (x) => x.qty))) : '')} cols=${[
          { key: 'item', label: 'Item', render: (r) => html`<${UI.ItemCell} id=${r.item} />`, filter: 'select' }, { key: 'bin', label: 'Bin' }, { key: 'lot', label: 'Lot' },
          { key: 'qty', label: 'Qty then', align: 'right', text: (r) => U.qty(r.qty), sortVal: (r) => r.qty },
          { key: 'now', label: 'Qty now', align: 'right', text: (r) => U.qty(U.sum(now.filter((x) => x.item === r.item && x.bin === r.bin && x.lot === r.lot), (x) => x.qty)) },
          { key: 'chg', label: 'Change since', align: 'right', text: (r) => { const n = U.sum(now.filter((x) => x.item === r.item && x.bin === r.bin && x.lot === r.lot), (x) => x.qty); const c = U.r4(n - r.qty); return c ? (c > 0 ? '+' : '') + U.qty(c) : '—'; } },
        ]} />
      <//>`}
    `;
  }
  CMIS.screen('pit', { title: 'Point in time', icon: 'ph-clock-counter-clockwise', kicker: 'Inventory', desc: 'What was in stock at any past date and time — for audits and month-end.', render: PIT });

  /* ════════════════ MIN/MAX & REORDER ════════════════ */
  function Reorder() {
    const site = Q.siteId();
    const [tab, setTab] = useState('reorder');
    const [all, setAll] = useState(false);
    const [qty, setQty] = useState({});
    const [ven, setVen] = useState({});
    const [mm, setMm] = useState({});
    const ula = Q.modOn('ulaControls');
    const rows = [];
    Q.whs(site).forEach((w) => S.db.items.filter((i) => i.status === 'Active').forEach((it) => {
      const [mn, mx] = Q.whMM(w.id, it.id);
      const av = Q.available(site, it.id, w.id), po = Q.onPO(site, it.id), tr = Q.inTransit(site, it.id), out = Q.outbound(site, it.id);
      const below = Q.belowMin(site, w.id, it.id);
      if (!below && !all) return;
      if (!S.db.inv.some((r) => r.site === site && r.item === it.id) && !below) return;
      const sug = Math.max(0, U.r4(mx - (av + po + tr - out)));
      rows.push({ id: w.id + '|' + it.id, wh: w.id, it, mn, mx, av, po, tr, out, sug, below, src: 'Warehouse' });
    }));
    // ULA: bins under their own min — order keeps the bin on the PO line
    if (ula) Q.bins(site).filter((b) => Q.binMM(site, b.code)).forEach((b) => {
      const [mn, mx] = Q.binMM(site, b.code);
      const items = Object.entries(S.db.approved).filter(([, v]) => v.includes(b.code)).map(([k]) => k);
      items.forEach((itId) => {
        const oh = U.sum(Q.invAt(site).filter((r) => r.bin === b.code && r.item === itId), (r) => r.qty);
        if (oh >= mn && !all) return;
        const it = Q.item(itId);
        rows.push({ id: 'BIN|' + b.code + '|' + itId, wh: b.wh, bin: b.code, it, mn, mx, av: oh, po: 0, tr: 0, out: 0, sug: Math.max(0, U.r4(mx - oh)), below: oh < mn, src: 'Bin ' + b.code });
      });
    });
    const pastDue = S.db.pos.filter((p) => p.site === site && ['Open', 'Backordered'].includes(p.status) && p.due < CMIS.TODAY);
    const val = (r) => (qty[r.id] != null ? qty[r.id] : r.sug);
    const vendorOf = (r) => ven[r.id] || Q.primaryVendor(r.it.id) || '';
    const chosen = rows.filter((r) => +val(r) > 0 && vendorOf(r));
    const byVendor = U.groupBy(chosen, vendorOf);
    const create = () => {
      if (!chosen.length) return CMIS.toast('Nothing to order', 'bad');
      const made = [];
      for (const [v, rs] of Object.entries(byVendor)) {
        const merged = [];
        rs.forEach((r) => { const bin = r.bin || Q.approvedBins(r.it.id)[0] || ''; const m = merged.find((x) => x.item === r.it.id); if (m) { m.ord = U.r4(m.ord + +val(r)); m.bins.push({ bin, qty: +val(r) }); } else merged.push({ item: r.it.id, ord: +val(r), cost: r.it.cost, uom: r.it.uom, bin, bins: [{ bin, qty: +val(r) }] }); });
        merged.forEach((m) => { if (m.bins.length < 2) delete m.bins; });
        const res = A.savePO({ site, vendor: v, wh: rs[0].wh, ordered: CMIS.TODAY, due: U.addDays(CMIS.TODAY, Q.vendor(v).lead || 5), source: 'Reorder', lines: merged }, true);
        if (!res.ok) return CMIS.toast(res.msg, 'bad');
        made.push(res.po.id);
      }
      CMIS.toast(`Created ${made.join(', ')} · one PO per vendor`);
      setQty({});
    };
    const mmRows = [];
    Q.whs(site).forEach((w) => S.db.items.filter((i) => i.status === 'Active').forEach((it) => mmRows.push({ id: w.id + '|' + it.id, wh: w.id, it })));
    return html`
      <${UI.Tabs} value=${tab} onChange=${setTab} tabs=${[{ k: 'reorder', l: 'Reorder', icon: 'ph-shopping-cart', n: rows.filter((r) => r.below).length }, { k: 'mm', l: 'Min / max maintenance', icon: 'ph-sliders-horizontal' }]} />
      ${tab === 'reorder' && html`
        <${UI.Callout} kind="info">An item is below minimum when <b>available + on PO + in transit − outbound still to pick</b> is under min — the same rule on every screen and report. Suggested quantity refills to max.<//>
        ${pastDue.length > 0 && html`<div class="callout warn past-due"><${UI.Icon} n="ph-warning" /><div>${pastDue.length} open PO${pastDue.length === 1 ? ' is' : 's are'} past due (${pastDue.map((p) => p.id).join(', ')}) and still count in On PO. Check they will arrive, or void them, before reordering. <a href="#" onClick=${(e) => { e.preventDefault(); A.go('purchasing'); }}>Review in Purchase orders</a></div></div>`}
        <${UI.DataTable} id="reorder" rows=${rows} empty="Nothing to reorder. Items appear here when available stock plus open POs drops below min." exportName="Reorder suggestions"
          tools=${html`<${UI.Check} checked=${all} onChange=${setAll} label="Show items above min" />${Q.can('po') && html`<${UI.Btn} kind="primary" icon="ph-receipt" disabled=${!chosen.length} onClick=${create}>Create ${Object.keys(byVendor).length || ''} PO${Object.keys(byVendor).length === 1 ? '' : 's'}<//>`}`}
          cols=${[
            { key: 'item', label: 'Item', text: (r) => r.it.id, render: (r) => html`<${UI.ItemCell} id=${r.it.id} />` },
            { key: 'src', label: 'Level', filter: 'select' },
            { key: 'wh', label: 'Warehouse', filter: 'select', hide: Q.whs(site).length < 2 },
            { key: 'av', label: 'Available', align: 'right', text: (r) => U.qty(r.av) },
            { key: 'op', label: 'On open pick', align: 'right', text: (r) => U.qty(Q.onPick(site, r.it.id)), opt: true },
            { key: 'po', label: 'On PO', align: 'right', text: (r) => U.qty(r.po) },
            { key: 'out', label: 'Outbound (to pick)', align: 'right', text: (r) => U.qty(r.out || 0) },
            { key: 'use', label: 'Used · 30 d', align: 'right', text: (r) => U.qty(Q.usage(site, r.it.id)) },
            { key: 'doh', label: 'Days on hand', align: 'right', opt: true, text: (r) => { const u = Q.usage(site, r.it.id); return u ? Math.round((r.av / u) * 30) : '—'; } },
            { key: 'mm', label: 'Min / max', text: (r) => `${r.mn} / ${r.mx}` },
            { key: 'vendor', label: 'Vendor', sort: false, text: (r) => Q.vendor(vendorOf(r)).name, render: (r) => r.it.vendors.length ? html`<select class="input w" style=${{ minWidth: '170px' }} value=${vendorOf(r)} onChange=${(e) => setVen({ ...ven, [r.id]: e.target.value })}>${r.it.vendors.map((v) => html`<option value=${v.v}>${Q.vendor(v.v).name}${v.primary ? ' (primary)' : ''}</option>`)}</select>` : html`<span class="muted small">${Q.modOn('kits') ? (r.it.kit ? 'Build kit' : 'Repack') : 'No vendor set'}</span>` },
            { key: 'q', label: 'Order qty', sort: false, text: (r) => val(r), render: (r) => html`<input class="input w num" type="number" step="0.0001" style=${{ width: '100px' }} value=${val(r)} disabled=${!Q.can('po') || !r.it.vendors.length} onInput=${(e) => setQty({ ...qty, [r.id]: e.target.value })} />` },
          ]} />
        ${chosen.length > 0 && html`<div class="grid g3">${Object.entries(byVendor).map(([v, rs]) => html`<div class="panel tight"><b>${Q.vendor(v).name}</b><span class="muted small">${rs.length} line(s) · ${U.money0(U.sum(rs, (r) => val(r) * r.it.cost))} · lead ${Q.vendor(v).lead} days</span></div>`)}</div>`}
      `}
      ${tab === 'mm' && html`<${UI.DataTable} id="mm" rows=${mmRows} exportName="Min max" tools=${Q.can('mmEdit') && html`<${UI.Btn} kind="primary" disabled=${!Object.keys(mm).length} onClick=${() => { for (const [k, [a, b]] of Object.entries(mm)) { const [w, i] = k.split('|'); const r = A.setWhMM(w, i, a, b); if (!r.ok) return CMIS.toast(`${i}: ${r.msg}`, 'bad'); } setMm({}); CMIS.toast('Min / max saved'); }}>Save changes<//>`} cols=${[
        { key: 'item', label: 'Item', text: (r) => r.it.id, render: (r) => html`<${UI.ItemCell} id=${r.it.id} />` },
        { key: 'wh', label: 'Warehouse', filter: 'select' },
        { key: 'use', label: 'Used · 30 d', align: 'right', text: (r) => U.qty(Q.usage(site, r.it.id)) },
        { key: 'lead', label: 'Lead time', align: 'right', text: (r) => (Q.vendor(Q.primaryVendor(r.it.id)).lead || '—') + ' d' },
        { key: 'sugg', label: 'Suggested min / max', text: (r) => { const u = Q.usage(site, r.it.id) / 30, l = Q.vendor(Q.primaryVendor(r.it.id)).lead || 5; return `${Math.ceil(u * (l + 7))} / ${Math.ceil(u * (l + 30))}`; } },
        { key: 'min', label: 'Min', sort: false, text: (r) => Q.whMM(r.wh, r.it.id)[0], render: (r) => html`<input class="input w num" type="number" style=${{ width: '90px' }} disabled=${!Q.can('mmEdit')} value=${(mm[r.id] || Q.whMM(r.wh, r.it.id))[0]} onInput=${(e) => setMm({ ...mm, [r.id]: [e.target.value, (mm[r.id] || Q.whMM(r.wh, r.it.id))[1]] })} />` },
        { key: 'max', label: 'Max', sort: false, text: (r) => Q.whMM(r.wh, r.it.id)[1], render: (r) => html`<input class="input w num" type="number" style=${{ width: '90px' }} disabled=${!Q.can('mmEdit')} value=${(mm[r.id] || Q.whMM(r.wh, r.it.id))[1]} onInput=${(e) => setMm({ ...mm, [r.id]: [(mm[r.id] || Q.whMM(r.wh, r.it.id))[0], e.target.value] })} />` },
      ]} />`}
    `;
  }
  CMIS.screen('reorder', { title: 'Min/max & reorder', icon: 'ph-shopping-cart', kicker: 'Inventory', desc: 'Items below minimum with recent usage, grouped by vendor. One purchase order per vendor; bin-level orders keep their bin.', render: Reorder });

  /* ════════════════ EXPIRED & HOLDS ════════════════ */
  function Expired() {
    const site = Q.siteId();
    const [tab, setTab] = useState('expired');
    const [sel, setSel] = useState([]);
    const [dlg, setDlg] = useState(null);
    const inv = Q.invAt(site);
    const isExp = (r) => { const e = Q.expOf(Q.lot(r.lot)); return e && U.days(CMIS.TODAY, e) < 0; };
    const binType = (r) => (Q.bin(site, r.bin) || {}).type;
    const expiredOut = inv.filter((r) => isExp(r) && !Q.binHeld(site, r.bin));
    const staged = inv.filter((r) => binType(r) === 'Expired / waste staging');
    const quarantine = inv.filter((r) => binType(r) === 'Quarantine / inspection' || (Q.lot(r.lot) || {}).hold);
    const soon = inv.filter((r) => { const e = Q.expOf(Q.lot(r.lot)); const d = e && U.days(CMIS.TODAY, e); return e && d >= 0 && d <= Q.settings().expiryWarn; });
    const key = (r) => r.bin + '|' + r.lot + '|' + r.item;
    const cols = [
      { key: 'item', label: 'Item', render: (r) => html`<${UI.ItemCell} id=${r.item} />`, filter: 'select' },
      { key: 'lot', label: 'Lot', render: (r) => html`<${UI.LotCell} sys=${r.lot} />` },
      { key: 'serial', label: 'Serials', text: (r) => ((Q.lot(r.lot) || {}).serials || []).filter((s) => s.bin === r.bin && s.status === 'In stock').map((s) => s.sn).join(', ') },
      { key: 'bin', label: 'Bin' },
      { key: 'exp', label: 'Expires', text: (r) => Q.expOf(Q.lot(r.lot)) || '—' },
      { key: 'qty', label: 'Qty', align: 'right', text: (r) => U.qty(r.qty) },
      { key: 'val', label: 'Value', align: 'right', text: (r) => U.money(r.qty * ((Q.lot(r.lot) || {}).cost || 0)) },
      { key: 'st', label: 'Status', render: (r) => html`<${UI.Tag} chip=${Q.lotStatus(Q.lot(r.lot))} />`, text: (r) => Q.lotStatus(Q.lot(r.lot)).label },
    ];
    const rowsSel = (list) => list.filter((r) => sel.includes(key(r)));
    const can = Q.can('discard');
    return html`
      <${UI.Tabs} value=${tab} onChange=${(t) => { setTab(t); setSel([]); }} tabs=${[{ k: 'expired', l: 'Expired, not isolated', icon: 'ph-warning', n: expiredOut.length }, { k: 'staged', l: 'In expired staging', icon: 'ph-trash', n: staged.length }, { k: 'q', l: 'Quarantine & holds', icon: 'ph-lock', n: quarantine.length }, { k: 'soon', l: 'Expiring soon', icon: 'ph-hourglass', n: soon.length }]} />
      ${tab === 'expired' && html`
        <${UI.Callout} kind=${expiredOut.length ? 'bad' : 'ok'}>${expiredOut.length ? `${expiredOut.length} stock row(s) are past expiry but still in pickable bins. They are already excluded from Available; move them to expired staging to keep them off the shelf.` : 'No expired stock outside the expired staging bins.'}<//>
        <${UI.DataTable} id="exp-out" rows=${expiredOut} rowKey=${key} cols=${cols} exportName="Expired stock" tools=${can && expiredOut.length > 0 && html`<${UI.Btn} kind="primary" icon="ph-arrow-square-in" onClick=${() => UI.act(A.isolateExpired(site), (r) => `${r.n} row(s) moved to expired staging`)}>Move all to expired staging<//>`} />`}
      ${tab === 'staged' && html`
        <${UI.Callout} kind="info">Stock leaves expired staging only by <b>recertification</b> (a passed retest and a new expiry) or by <b>discard</b>. Serial-tracked items are included.<//>
        <${UI.DataTable} id="exp-st" rows=${staged} rowKey=${key} cols=${cols} selectable sel=${sel} onSel=${setSel} exportName="Expired staging"
          tools=${can && html`<${UI.Btn} icon="ph-certificate" disabled=${rowsSel(staged).length !== 1} onClick=${() => setDlg({ t: 'recert', r: rowsSel(staged)[0] })}>Recertify<//><${UI.Btn} kind="primary" icon="ph-trash" disabled=${!rowsSel(staged).length} onClick=${() => setDlg({ t: 'discard', rows: rowsSel(staged) })}>Discard ${rowsSel(staged).length || ''}<//>`} />`}
      ${tab === 'q' && html`
        <${UI.DataTable} id="exp-q" rows=${quarantine} rowKey=${key} selectable sel=${sel} onSel=${setSel} exportName="Quarantine and holds" cols=${[...cols, { key: 'why', label: 'Hold reason', text: (r) => (Q.lot(r.lot) || {}).hold || (binType(r) === 'Quarantine / inspection' ? 'In quarantine bin' : '') }]}
          tools=${can && html`<${UI.Btn} icon="ph-lock-open" disabled=${rowsSel(quarantine).length !== 1} onClick=${() => setDlg({ t: 'release', r: rowsSel(quarantine)[0] })}>Release<//><${UI.Btn} kind="primary" icon="ph-trash" disabled=${!rowsSel(quarantine).length} onClick=${() => setDlg({ t: 'discard', rows: rowsSel(quarantine) })}>Discard<//>`} />`}
      ${tab === 'soon' && html`<${UI.DataTable} id="exp-soon" rows=${soon} rowKey=${key} cols=${cols} exportName="Expiring soon" initialSort=${{ k: 'exp', d: 'asc' }} />`}
      ${dlg && dlg.t === 'discard' && html`<${Discard} rows=${dlg.rows} onClose=${() => { setDlg(null); setSel([]); }} />`}
      ${dlg && dlg.t === 'recert' && html`<${Recertify} r=${dlg.r} onClose=${() => { setDlg(null); setSel([]); }} />`}
      ${dlg && dlg.t === 'release' && html`<${Release} r=${dlg.r} onClose=${() => { setDlg(null); setSel([]); }} />`}
    `;
  }
  function Discard({ rows, onClose }) {
    const [reason, setReason] = useState('Expired');
    const [method, setMethod] = useState('Hazardous waste · manifest');
    const [ref, setRef] = useState('');
    return html`<${UI.Dialog} wide title=${`Discard ${rows.length} row(s)`} sub="Posts a Discard transaction for the full quantity in each row and closes their serials." onClose=${onClose} actions=${html`<${UI.Btn} onClick=${onClose}>Cancel<//><${UI.Btn} kind="primary" style=${{ background: 'oklch(0.46 0.16 25)' }} onClick=${() => { if (UI.act(A.discard({ rows, reason: reason + (ref ? ' · ' + ref : ''), method }), (r) => `${r.n} row(s) discarded`).ok) onClose(); }}>Discard<//>`}>
      <table class="table"><thead><tr><th>Item</th><th>Lot</th><th>Bin</th><th class="right">Qty</th><th class="right">Value</th></tr></thead><tbody>${rows.map((r) => html`<tr><td>${r.item}</td><td>${r.lot}</td><td>${r.bin}</td><td class="right num">${U.qty(r.qty)}</td><td class="right num">${U.money(r.qty * ((Q.lot(r.lot) || {}).cost || 0))}</td></tr>`)}</tbody></table>
      <div class="form-grid"><${UI.Field} label="Reason"><${UI.Select} value=${reason} onChange=${setReason} options=${['Expired', 'Failed retest', 'Damaged', 'Contaminated', 'Customer request']} /><//><${UI.Field} label="Disposal method"><${UI.Select} value=${method} onChange=${setMethod} options=${['Hazardous waste · manifest', 'Non-hazardous waste', 'Return to vendor', 'Recycle']} /><//><${UI.Field} label="Manifest / reference"><${UI.Input} value=${ref} onChange=${setRef} placeholder="e.g. HW-2026-0412" /><//></div>
    <//>`;
  }
  function Recertify({ r, onClose }) {
    const site = Q.siteId();
    const l = Q.lot(r.lot);
    const [f, setF] = useState({ newExp: U.addMonths(CMIS.TODAY, 6), test: CMIS.TODAY, result: 'Pass', reason: '', toBin: Q.approvedBins(r.item)[0] || '' });
    const set = (k) => (v) => setF({ ...f, [k]: v });
    return html`<${UI.Dialog} title=${'Recertify ' + r.lot} sub=${`${r.item} · expired ${Q.expOf(l)}`} onClose=${onClose} actions=${html`<${UI.Btn} onClick=${onClose}>Cancel<//><${UI.Btn} kind="primary" onClick=${() => { if (UI.act(A.recertify({ sys: r.lot, ...f }), 'Lot recertified and moved back to stock').ok) onClose(); }}>Recertify<//>`}>
      <div class="form-grid"><${UI.Field} label="Retest date"><${UI.Input} type="date" value=${f.test} onChange=${set('test')} /><//><${UI.Field} label="Result"><${UI.Select} value=${f.result} onChange=${set('result')} options=${['Pass', 'Fail']} /><//><${UI.Field} label="New expiry" req><${UI.Input} type="date" value=${f.newExp} onChange=${set('newExp')} /><//><${UI.Field} label="Move back to bin"><${UI.Select} value=${f.toBin} onChange=${set('toBin')} options=${UI.binOpts(site, (b) => !Q.binHeld(site, b.code))} /><//></div>
      <${UI.Field} label="Reason / certificate" req><${UI.Text} value=${f.reason} onChange=${set('reason')} placeholder="e.g. Retest per spec PS-114, CoA 8812" /><//>
    <//>`;
  }
  function Release({ r, onClose }) {
    const site = Q.siteId();
    const l = Q.lot(r.lot);
    const [to, setTo] = useState(Q.approvedBins(r.item)[0] || '');
    const [reason, setReason] = useState('');
    return html`<${UI.Dialog} title=${'Release ' + r.lot} sub=${`${r.item} · ${U.qty(r.qty)} in ${r.bin}`} onClose=${onClose} actions=${html`<${UI.Btn} onClick=${onClose}>Cancel<//><${UI.Btn} kind="primary" onClick=${() => {
      if (!reason) return CMIS.toast('A reason is required', 'bad');
      if (l.hold) { const h = A.setHold(r.lot, reason); if (!h.ok) return CMIS.toast(h.msg, 'bad'); }
      if (Q.binHeld(site, r.bin)) { const m = A.move({ site, item: r.item, lot: r.lot, from: r.bin, to, qty: r.qty, type: 'Release', override: reason }); if (!m.ok) return CMIS.toast(m.msg, 'bad'); }
      CMIS.toast('Released to stock'); onClose();
    }}>Release<//>`}>
      ${l.hold && html`<${UI.Callout} kind="warn">Lot hold: ${l.hold}. Releasing clears the hold for the whole lot.<//>`}
      ${Q.binHeld(site, r.bin) && html`<${UI.Field} label="Move to bin"><${UI.Select} value=${to} placeholder="Choose…" onChange=${setTo} options=${UI.binOpts(site, (b) => !Q.binHeld(site, b.code))} /><//>`}
      <${UI.Field} label="Reason" req><${UI.Text} value=${reason} onChange=${setReason} placeholder="e.g. Inspection passed, NCR-2291 closed" /><//>
    <//>`;
  }
  CMIS.screen('expired', { title: 'Expired & holds', icon: 'ph-hourglass-medium', kicker: 'Inventory', desc: 'Isolate expired stock, recertify or discard it, and manage quarantine and lot holds.', render: Expired });
})();
