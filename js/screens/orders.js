/* Orders group: Purchase orders, Receiving, Outbound, Returns, Order status, Customer portal */
(function () {
  const CMIS = window.CMIS;
  const { html, U, UI, Q, A, S } = CMIS;
  const { useState } = React;
  const tr = (x) => CMIS.tr(x), L = (x) => CMIS.label(x);

  const PO_KIND = { 'Awaiting approval': 'warn', Open: 'info', Backordered: 'warn', Complete: 'ok', Void: 'neutral', Stale: 'bad' };

  /* ════════════════ PURCHASE ORDERS ════════════════ */
  function Purchasing({ param }) {
    const site = Q.siteId();
    const [open, setOpen] = useState(param || null);
    const [edit, setEdit] = useState(null);
    const rows = S.db.pos.filter((p) => p.site === site);
    return html`
      <div class="grid g4">${['Open', 'Backordered', 'Stale', 'Complete'].map((s) => html`<${UI.Stat} label=${s} value=${rows.filter((p) => p.status === s).length} color=${s === 'Stale' && rows.some((p) => p.status === 'Stale') ? 'oklch(0.46 0.16 25)' : null} />`)}</div>
      <${UI.DataTable} id="pos" rows=${rows} onRow=${(p) => setOpen(p.id)} selected=${open} exportName="Purchase orders" tools=${Q.can('po') && html`<${UI.Btn} kind="primary" icon="ph-plus" onClick=${() => setEdit('new')}>New PO<//>`} cols=${[
        { key: 'id', label: 'PO', render: (p) => html`<b>${p.id}</b>` },
        { key: 'vendor', label: 'Vendor', text: (p) => Q.vendor(p.vendor).name, filter: 'select' },
        { key: 'erp', label: 'ERP reference', opt: true },
        { key: 'ordered', label: 'Ordered' }, { key: 'due', label: 'Due' },
        { key: 'lines', label: 'Lines', text: (p) => p.lines.map((l) => `${U.qty(l.ord)} × ${l.item}`).join(', ') },
        { key: 'val', label: 'Value', align: 'right', text: (p) => U.money0(U.sum(p.lines, (l) => l.ord * l.cost)), sortVal: (p) => U.sum(p.lines, (l) => l.ord * l.cost) },
        { key: 'rec', label: 'Received', align: 'right', text: (p) => Math.round((U.sum(p.lines, (l) => l.rec) / Math.max(1, U.sum(p.lines, (l) => l.ord))) * 100) + '%' },
        { key: 'source', label: 'Source', filter: 'select', hide: true },
        { key: 'status', label: 'Status', filter: 'select', render: (p) => html`<${UI.Tag} kind=${PO_KIND[p.status]}>${p.status}<//>` },
      ]} />
      ${open && html`<${PODrawer} id=${open} onClose=${() => setOpen(null)} onEdit=${() => setEdit(open)} />`}
      ${edit && html`<${POForm} id=${edit === 'new' ? null : edit} onClose=${(id) => { setEdit(null); if (id) setOpen(id); }} />`}
    `;
  }
  function POForm({ id, onClose }) {
    const site = Q.siteId();
    const isNew = !id;
    const [f, setF] = useState(isNew ? { site, vendor: '', wh: Q.whs(site)[0].id, ordered: CMIS.TODAY, due: U.addDays(CMIS.TODAY, 5), dept: '', notes: '', lines: [{ item: '', ord: '', cost: '', uom: '', bin: '', rec: 0 }] } : U.clone(S.db.pos.find((p) => p.id === id)));
    const set = (k) => (v) => setF({ ...f, [k]: v });
    const upd = (i, p) => { const n = [...f.lines]; n[i] = { ...n[i], ...p }; setF({ ...f, lines: n }); };
    const v = S.db.vendors.find((x) => x.id === f.vendor);
    return html`<${UI.Dialog} xwide title=${isNew ? 'New purchase order' : 'Edit ' + id} sub=${Q.modOn('poToPo') || Q.modOn('poToSo') ? `Saved POs are queued to ${Q.site().erp} (${Q.modOn('poToSo') ? 'PO → SO' : 'PO → PO'})` : 'ERP integration off for this site'} onClose=${() => onClose()} actions=${html`<${UI.Btn} onClick=${() => onClose()}>Cancel<//><${UI.Btn} kind="primary" onClick=${() => { if (!f.vendor) return CMIS.toast('Choose a vendor', 'bad'); const r = UI.act(A.savePO(f, isNew), (x) => (isNew ? `${x.po.id} created` : 'PO saved')); if (r.ok) onClose(r.po.id); }}>${isNew ? 'Create PO' : 'Save'}<//>`}>
      <div class="form-grid">
        <${UI.Field} label="Vendor" req><${UI.Select} value=${f.vendor} placeholder="Choose…" onChange=${(x) => setF({ ...f, vendor: x, due: U.addDays(f.ordered, (S.db.vendors.find((y) => y.id === x) || {}).lead || 5) })} options=${S.db.vendors.filter((x) => x.active).map((x) => ({ v: x.id, l: x.name }))} /><//>
        <${UI.Field} label="Ship to warehouse"><${UI.Select} value=${f.wh} onChange=${set('wh')} options=${Q.whs(site).map((w) => ({ v: w.id, l: w.id }))} /><//>
        <${UI.Field} label="Order date"><${UI.Input} type="date" value=${f.ordered} onChange=${set('ordered')} /><//>
        <${UI.Field} label="Due" hint=${v ? `Vendor lead time ${v.lead} days` : ''}><${UI.Input} type="date" value=${f.due} onChange=${set('due')} /><//>
        ${Q.modOn('departments') && html`<${UI.Field} label="Department"><${UI.Select} value=${f.dept} placeholder="—" onChange=${set('dept')} options=${Q.site().depts} /><//>`}
      </div>
      <table class="table"><thead><tr><th>Item</th><th>Qty</th><th>UOM</th><th>Unit cost</th><th>For bin</th><th class="right">Extended</th><th></th></tr></thead><tbody>
        ${f.lines.map((l, i) => { const it = Q.item(l.item); return html`<tr><td style=${{ minWidth: '240px' }}><${UI.Select} value=${l.item} placeholder="Item…" disabled=${l.rec > 0} onChange=${(x) => { const t = Q.item(x); upd(i, { item: x, cost: t.cost, uom: t.uom, bin: Q.approvedBins(x)[0] || '' }); }} options=${UI.itemOpts((x) => !f.vendor || x.vendors.some((y) => y.v === f.vendor))} /></td>
          <td><input class="input w num" type="number" step="0.0001" style=${{ width: '100px' }} value=${l.ord} onInput=${(e) => upd(i, { ord: e.target.value })} /></td><td>${it ? it.uom : ''}</td>
          <td><input class="input w num" type="number" step="0.01" style=${{ width: '100px', borderColor: l.item && !(+l.cost > 0) ? 'oklch(0.46 0.16 25)' : undefined }} value=${l.cost} onInput=${(e) => upd(i, { cost: e.target.value })} /></td>
          <td><select class="input w" value=${l.bin} onChange=${(e) => upd(i, { bin: e.target.value })}><option value="">—</option>${Q.bins(site, f.wh).filter((b) => !Q.binHeld(site, b.code)).map((b) => html`<option value=${b.code}>${b.code}</option>`)}</select></td>
          <td class="right num">${U.money((+l.ord || 0) * (+l.cost || 0))}</td><td>${f.lines.length > 1 && !(l.rec > 0) && html`<${UI.Btn} small kind="ghost" icon="ph-trash" onClick=${() => setF({ ...f, lines: f.lines.filter((_, j) => j !== i) })} />`}</td></tr>`; })}
      </tbody><tfoot><tr><td colspan="5">Total</td><td class="right num">${U.money(U.sum(f.lines, (l) => (+l.ord || 0) * (+l.cost || 0)))}</td><td></td></tr></tfoot></table>
      <div class="row"><${UI.Btn} small icon="ph-plus" onClick=${() => setF({ ...f, lines: [...f.lines, { item: '', ord: '', cost: '', uom: '', bin: '', rec: 0 }] })}>Add line<//><span class="muted small">Only items this vendor supplies are listed.</span></div>
      <${UI.Field} label="Notes"><${UI.Text} value=${f.notes} onChange=${set('notes')} /><//>
    <//>`;
  }
  function PODrawer({ id, onClose, onEdit }) {
    const p = S.db.pos.find((x) => x.id === id);
    const [act, setAct] = useState(null);
    const [rec, setRec] = useState(false);
    if (!p) return null;
    const receipts = S.db.txns.filter((t) => t.ref === id && (t.type === 'Receipt' || t.type === 'Receipt · damaged'));
    const canApprove = p.status === 'Awaiting approval' && Q.can('approvePO', p.site);
    const [rej, setRej] = useState(false);
    const canRec = ['Open', 'Backordered', 'Stale'].includes(p.status) && Q.can('receive');
    return html`<${UI.Drawer} wide title=${'Purchase order ' + p.id} sub=${`${Q.vendor(p.vendor).name} · ${p.erp} · ordered ${p.ordered} · due ${p.due}`} onClose=${onClose} tags=${html`<${UI.Tag} kind=${PO_KIND[p.status]}>${p.status}<//>${p.source && html`<${UI.Tag} kind="neutral">${p.source}<//>`}`}
      actions=${html`${canRec && html`<${UI.Btn} kind="primary" icon="ph-tray-arrow-down" onClick=${() => setRec(true)}>Receive<//>`}${Q.can('po') && ['Open', 'Partial', 'Stale'].includes(p.status) && html`<${UI.Menu} label="More"><button onClick=${onEdit}><${UI.Icon} n="ph-pencil-simple" s=${16} />Edit PO</button><button onClick=${() => setAct('Stale')}><${UI.Icon} n="ph-clock" s=${16} />Mark stale</button><button onClick=${() => setAct('Complete')}><${UI.Icon} n="ph-check" s=${16} />Close short (complete)</button><button onClick=${() => setAct('Void')}><${UI.Icon} n="ph-x-circle" s=${16} />Void</button><//>`}`}>
      ${p.status === 'Awaiting approval' && html`<${UI.Callout} keep kind="warn">Over the site's PO approval limit (${U.money0(Q.settings(p.site).poApproval)}). Not sent to ${Q.site(p.site).erp} until a supervisor approves.${canApprove ? html` <div class="row" style=${{ marginTop: '6px' }}><${UI.Btn} small kind="primary" onClick=${() => UI.act(A.decidePO(p.id, true), 'PO approved · sent to the ERP')}>Approve<//><${UI.Btn} small onClick=${() => setRej(true)}>Reject<//></div>` : ''}<//>`}
      ${['Open', 'Backordered'].includes(p.status) && p.erp && p.erp !== '—' && html`<div class="small muted">Fees and charges are added to this order in ${Q.site(p.site).erp} only. Items still to come stay on this PO as Backordered — no split order.</div>`}
      ${p.approvedBy && html`<div class="small muted">${p.status === 'Void' ? 'Rejected' : 'Approved'} by ${p.approvedBy} · ${p.approvedAt}</div>`}
      ${p.notes && html`<${UI.Callout} keep kind=${p.status === 'Stale' ? 'warn' : 'info'}>${p.notes}<//>`}
      <table class="table"><thead><tr><th>Item</th><th class="right">Ordered</th><th class="right">Received</th><th class="right">Open</th><th class="right">Unit cost</th><th>For bin</th></tr></thead><tbody>${p.lines.map((l) => html`<tr><td><${UI.ItemCell} id=${l.item} /></td><td class="right num">${U.qty(l.ord)}</td><td class="right num">${U.qty(l.rec)}${l.dmg ? html`<div class="small" style=${{ color: 'oklch(0.46 0.16 25)' }}>${U.qty(l.dmg)} damaged</div>` : ''}</td><td class="right num">${U.qty(Math.max(0, l.ord - l.rec))}</td><td class="right num" style=${{ color: l.cost > 0 ? null : 'oklch(0.46 0.16 25)' }}>${U.money(l.cost)}</td><td>${l.bins && l.bins.length > 1 ? l.bins.map((b) => `${b.bin} × ${U.qty(b.qty)}`).join(', ') : l.bin || '—'}</td></tr>`)}</tbody>
        <tfoot><tr><td>Total</td><td class="right num">${U.qty(U.sum(p.lines, (l) => l.ord))}</td><td class="right num">${U.qty(U.sum(p.lines, (l) => l.rec))}</td><td></td><td class="right num">${U.money(U.sum(p.lines, (l) => l.ord * l.cost))}</td><td></td></tr></tfoot></table>
      <${UI.Section} title="Receipts">${receipts.map((t) => html`<div class="row small"><span class="num muted">${t.ts}</span><b>${t.item}</b><span>${U.qty(t.qty)} → ${t.to}</span><span class="muted">lot ${t.lot}</span><span class="muted">${t.user}</span></div>`)}${!receipts.length && html`<span class="muted">Nothing received yet.</span>`}${(p.packingSlips || []).length > 0 && html`<span class="muted small">Packing slips: ${p.packingSlips.join(', ')}</span>`}<//>
      ${act && html`<${UI.Confirm} title=${`${act === 'Void' ? 'Void' : act === 'Stale' ? 'Mark stale' : 'Close'} ${p.id}`} body=${act === 'Void' ? 'Only POs with nothing received can be voided. The ERP is notified.' : act === 'Stale' ? 'Stale POs stay open for receiving but are flagged for follow-up with the vendor.' : 'Open quantities are cancelled; received lines stay.'} reason okLabel="Confirm" danger=${act === 'Void'} onOk=${(r) => UI.act(A.setPOStatus(id, act, r), 'PO ' + act.toLowerCase())} onClose=${() => setAct(null)} />`}
      ${rec && html`<${CMIS.ReceiveForm} po=${p} onClose=${() => setRec(false)} />`}
      ${rej && html`<${UI.Confirm} title=${'Reject ' + p.id} reason reasonLabel="Comment (kept on the PO)" okLabel="Reject" onOk=${(r) => UI.act(A.decidePO(p.id, false, r), 'PO rejected')} onClose=${() => setRej(false)} />`}
    <//>`;
  }
  CMIS.PODrawer = PODrawer;
  CMIS.screen('purchasing', { title: 'Purchase orders', icon: 'ph-receipt', kicker: 'Orders', desc: 'Create and track purchase orders: open, partial, complete, void and stale — mirrored to the ERP.', render: Purchasing });

  /* ════════════════ RECEIVING ════════════════ */
  function Receiving() {
    const site = Q.siteId();
    const [tab, setTab] = useState('due');
    const [rec, setRec] = useState(null);
    const [put, setPut] = useState(false);
    const open = S.db.pos.filter((p) => p.site === site && ['Open', 'Backordered', 'Stale'].includes(p.status));
    const tos = S.db.transfers.filter((t) => t.toSite === site && t.status === 'In transit');
    const staged = Q.invAt(site).filter((r) => (Q.bin(site, r.bin) || {}).type === 'Receiving staging');
    const receipts = S.db.txns.filter((t) => t.site === site && ['Receipt', 'Receipt · damaged', 'Transfer in'].includes(t.type));
    const set = Q.settings();
    return html`
      <div class="row"><${UI.Tag} kind="info">Receive into: ${set.receiveTo}<//><${UI.Tag} kind="info">Bin item control: set per bin<//>${Q.costsOn(site) ? html`<${UI.Tag} kind="info">$0 cost: ${set.zeroCost}<//>` : html`<${UI.Tag} kind="neutral">Costs not kept at this site<//>`}<span class="spacer"></span>${Q.can('receive') && html`<${UI.Btn} icon="ph-arrow-square-in" onClick=${() => setPut(true)}>Put away${staged.length ? ` (${staged.length})` : ''}<//><${UI.Btn} icon="ph-tray-arrow-down" onClick=${() => setRec('nopo')}>Receive without PO<//>`}</div>
      <${UI.Tabs} value=${tab} onChange=${setTab} tabs=${[{ k: 'due', l: 'Purchase orders to receive', icon: 'ph-receipt', n: open.length }, { k: 'to', l: 'Incoming transfers', icon: 'ph-truck', n: tos.length }, { k: 'hist', l: 'Receipts', icon: 'ph-list', n: receipts.length }]} />
      ${tab === 'due' && html`<${UI.DataTable} id="rcv" rows=${open} exportName="POs to receive" cols=${[
        { key: 'id', label: 'PO', render: (p) => html`<b>${p.id}</b>` }, { key: 'vendor', label: 'Vendor', text: (p) => Q.vendor(p.vendor).name, filter: 'select' }, { key: 'erp', label: 'ERP reference' },
        { key: 'due', label: 'Due', render: (p) => html`<span class="nw">${p.due}</span>${U.days(p.due, CMIS.TODAY) > 0 && html` <${UI.Tag} kind="bad">${U.days(p.due, CMIS.TODAY)} d late<//>`}` },
        { key: 'lines', label: 'Open lines', text: (p) => p.lines.filter((l) => l.rec < l.ord).map((l) => `${U.qty(l.ord - l.rec)} × ${l.item}`).join(', ') },
        { key: 'status', label: 'Status', filter: 'select', render: (p) => html`<${UI.Tag} kind=${PO_KIND[p.status]}>${p.status}<//>` },
        { key: 'a', label: '', sort: false, render: (p) => Q.can('receive') && html`<${UI.Btn} small kind="primary" onClick=${() => setRec(p.id)}>Receive<//>` },
      ]} />`}
      ${tab === 'to' && html`<${UI.DataTable} id="rcv-to" rows=${tos} exportName="Incoming transfers" cols=${[
        { key: 'id', label: 'Transfer', render: (t) => html`<b>${t.id}</b>` }, { key: 'fromWh', label: 'From' }, { key: 'carrier', label: 'Carrier' }, { key: 'lines', label: 'Lines', text: (t) => t.lines.map((l) => `${U.qty(l.qty)} × ${l.item} → ${l.toBin}`).join(', ') },
        { key: 'a', label: '', sort: false, render: (t) => Q.can('receive') && html`<${UI.Btn} small kind="primary" onClick=${() => UI.act(A.receiveTO(t.id), 'Transfer received · new system lots created')}>Receive<//>` },
      ]} />`}
      ${tab === 'hist' && html`<${UI.DataTable} id="rcv-hist" rows=${receipts} exportName="Receipts" cols=${[
        { key: 'ts', label: 'Received' }, { key: 'ref', label: 'PO / reference', filter: 'select' },
        { key: 'vendor', label: 'Vendor', filter: 'select', text: (t) => { const p = S.db.pos.find((x) => x.id === t.ref); return p ? Q.vendor(p.vendor).name : t.type === 'Transfer in' ? 'Transfer' : 'No PO'; } },
        { key: 'item', label: 'Item', filter: 'select', render: (t) => html`<${UI.ItemCell} id=${t.item} />` }, { key: 'lot', label: 'System lot' },
        { key: 'mfr', label: 'Mfr lot', text: (t) => (Q.lot(t.lot) || {}).mfrLot, opt: true },
        { key: 'to', label: 'Bin' }, { key: 'dept', label: 'Department', filter: 'select', text: (t) => (Q.bin(site, t.to) || {}).dept || '' },
        { key: 'qty', label: 'Qty', align: 'right', text: (t) => U.qty(t.qty) },
        { key: 'val', label: 'Value', align: 'right', text: (t) => U.money(t.qty * ((Q.lot(t.lot) || {}).cost || 0)) },
        { key: 'user', label: 'Received by', filter: 'select' },
      ]} footer=${(c, rows) => (c.key === 'val' ? U.money(U.sum(rows, (t) => t.qty * ((Q.lot(t.lot) || {}).cost || 0))) : c.key === 'qty' ? U.qty(U.sum(rows, (t) => t.qty)) : '')} />`}
      ${rec && html`<${CMIS.ReceiveForm} po=${rec === 'nopo' ? null : S.db.pos.find((p) => p.id === rec)} onClose=${() => setRec(null)} />`}
      ${put && html`<${CMIS.PutawayDialog} onClose=${() => setPut(false)} />`}
    `;
  }
  CMIS.screen('receiving', { title: 'Receiving', icon: 'ph-tray-arrow-down', kicker: 'Orders', desc: 'Receive POs and transfers by scanning manufacturer labels. Every receipt creates a system lot; staging and putaway follow the site rule.', render: Receiving });

  /* ════════════════ OUTBOUND ════════════════ */
  const ST = { draft: ['Draft', 'neutral'], pending_s1: ['Waiting · Tier 1', 'warn'], pending_s2: ['Waiting · Tier 2', 'warn'], released: ['Released', 'info'], picking: ['Picking', 'info'], shipped: ['Shipped', 'ok'], cancelled: ['Cancelled', 'neutral'] };
  CMIS.ORDER_ST = ST;
  function Outbound({ param }) {
    const site = Q.siteId();
    const [open, setOpen] = useState(param || null);
    const [add, setAdd] = useState(false);
    const rows = S.db.orders.filter((o) => o.site === site);
    return html`
      <${UI.DataTable} id="orders" rows=${rows} onRow=${(o) => setOpen(o.id)} selected=${open} exportName="Outbound orders" tools=${(Q.can('requisition') || Q.can('orderOnBehalf')) && html`<${UI.Btn} kind="primary" icon="ph-plus" onClick=${() => setAdd(true)}>New order<//>`} cols=${[
        { key: 'id', label: 'Order', render: (o) => html`<b>${o.id}</b>` }, { key: 'type', label: 'Type', filter: 'select' },
        { key: 'dept', label: 'Department', filter: 'select' }, { key: 'cc', label: 'Cost center' }, { key: 'requester', label: 'Requester' },
        { key: 'need', label: 'Needed by' }, { key: 'val', label: 'Value', align: 'right', text: (o) => U.money0(Q.orderValue(o)), sortVal: (o) => Q.orderValue(o) },
        { key: 'status', label: 'Status', filter: 'select', text: (o) => ST[o.status][0], render: (o) => html`<${UI.Tag} kind=${ST[o.status][1]}>${ST[o.status][0]}<//>` },
      ]} />
      ${open && html`<${OrderDrawer} id=${open} onClose=${() => setOpen(null)} />`}
      ${add && html`<${NewOrder} onClose=${(id) => { setAdd(false); if (id) setOpen(id); }} />`}
    `;
  }
  function NewOrder({ onClose, kiosk }) {
    const site = Q.siteId();
    const u = Q.user();
    const custUsers = S.db.users.filter((x) => ['Requester', 'Customer Kiosk', 'Supervisor · Tier 1', 'Supervisor · Tier 2'].includes(Q.roleAt(x, site)));
    const [onBehalf, setOnBehalf] = useState('');
    const who = onBehalf ? S.db.users.find((x) => x.name === onBehalf) : u;
    const [dept, setDept] = useState(Q.site().depts[0]);
    const [cc, setCc] = useState((who.cc || {})[site] || '');
    const [need, setNeed] = useState(U.addDays(CMIS.TODAY, 2));
    const [lines, setLines] = useState([{ item: '', qty: '' }]);
    const upd = (i, p) => { const n = [...lines]; n[i] = { ...n[i], ...p }; setLines(n); };
    const val = U.sum(lines, (l) => (+l.qty || 0) * Q.price(l.item));
    const save = (submit) => { const r = A.saveOrder({ site, dept, cc, need, lines, onBehalf: onBehalf || null, type: Q.can('ship') ? 'Sales order' : 'Requisition', submit }); if (UI.act(r, submit ? 'Order submitted' : 'Draft saved').ok) onClose((r.order || {}).id); };
    return html`<${UI.Dialog} xwide title="New order" sub=${Q.modOn('approvals') ? `Approval: Tier 1, and Tier 2 above ${U.money0(Q.settings().tier2)}` : 'Released on submit'} onClose=${() => onClose()} actions=${html`<${UI.Btn} onClick=${() => onClose()}>Cancel<//><${UI.Btn} onClick=${() => save(false)}>Save draft<//><${UI.Btn} kind="primary" onClick=${() => save(true)}>Submit<//>`}>
      <div class="form-grid">
        ${Q.can('orderOnBehalf') && html`<${UI.Field} label="Order on behalf of" hint="Chemico staff entering an order for a customer user"><${UI.Select} value=${onBehalf} placeholder="Myself" onChange=${(v) => { setOnBehalf(v); const w = S.db.users.find((x) => x.name === v); setCc(((w || u).cc || {})[site] || ''); }} options=${custUsers.map((x) => x.name)} /><//>`}
        <${UI.Field} label="Department"><${UI.Select} value=${dept} onChange=${setDept} options=${Q.site().depts} /><//>
        <${UI.Field} label="Cost center" hint="From the person’s profile — kept on the order"><${UI.Select} value=${cc} placeholder="—" onChange=${setCc} options=${Q.cc().map((c) => ({ v: c.code, l: c.code + ' · ' + c.name }))} /><//>
        <${UI.Field} label="Needed by"><${UI.Input} type="date" value=${need} onChange=${setNeed} /><//>
      </div>
      <table class="table"><thead><tr><th>Item</th><th class="right">Available</th><th>Qty</th><th class="right">Unit</th><th class="right">Extended</th><th></th></tr></thead><tbody>
        ${lines.map((l, i) => html`<tr><td style=${{ minWidth: '280px' }}><${UI.Select} value=${l.item} placeholder="Item or customer part…" onChange=${(v) => upd(i, { item: v })} options=${CMIS.catalogFor(site, dept).map((it) => ({ v: it.id, l: `${it.id} · ${it.name}${(it.aliases.find((a) => a.site === site) || {}).part ? ' · ' + it.aliases.find((a) => a.site === site).part : ''}` }))} /></td>
          <td class="right num">${l.item ? U.qty(Q.available(site, l.item)) : ''}</td><td><input class="input w num" type="number" step="0.0001" style=${{ width: '100px' }} value=${l.qty} onInput=${(e) => upd(i, { qty: e.target.value })} /></td>
          <td class="right num">${l.item ? U.money(Q.price(l.item)) : ''}</td><td class="right num">${U.money((+l.qty || 0) * Q.price(l.item))}</td><td>${lines.length > 1 && html`<${UI.Btn} small kind="ghost" icon="ph-trash" onClick=${() => setLines(lines.filter((_, j) => j !== i))} />`}</td></tr>`)}
      </tbody><tfoot><tr><td colspan="4">Total</td><td class="right num">${U.money(val)}</td><td></td></tr></tfoot></table>
      ${lines.filter((l) => l.item && Q.orderLimit(site, l.item)).map((l) => { const lim = Q.orderLimit(site, l.item); const msg = +l.qty > 0 ? Q.limitCheck(site, l.item, +l.qty) : ''; return html`<${UI.Callout} keep kind=${msg ? 'bad' : 'info'}>${msg || `${l.item}: limit ${lim.perOrder ? lim.perOrder + ' per order' : ''}${lim.perOrder && lim.perPeriod ? ' · ' : ''}${lim.perPeriod ? `${lim.perPeriod} per ${lim.days} days (${U.qty(Q.orderedInPeriod(site, l.item, lim.days))} ordered so far)` : ''}`}<//>`; })}
      <${UI.PopNotes} items=${lines.map((l) => l.item)} />
      <div class="row"><${UI.Btn} small icon="ph-plus" onClick=${() => setLines([...lines, { item: '', qty: '' }])}>Add line<//>${Q.modOn('approvals') && val > Q.settings().tier2 && html`<${UI.Tag} kind="warn">Over ${U.money0(Q.settings().tier2)} — needs Tier 2<//>`}</div>
    <//>`;
  }
  function OrderDrawer({ id, onClose }) {
    const o = S.db.orders.find((x) => x.id === id);
    const [rej, setRej] = useState(false);
    const [ret, setRet] = useState(false);
    if (!o) return null;
    const site = o.site;
    const val = Q.orderValue(o);
    const hk = { sub: [tr('Submitted'), 'ph-paper-plane-tilt'], s1: [tr('Supervisor 1 approved'), 'ph-seal-check'], s2: [tr('Supervisor 2 approved'), 'ph-seal-check'], rel: [tr('Released to warehouse'), 'ph-check'], rej: [tr('Rejected and returned'), 'ph-x'], pick: [CMIS.plain() ? tr('Pick list created') : 'Pick list created (FEFO)', 'ph-list-checks'], ship: [tr('Shipped'), 'ph-truck'], cancel: [tr('Cancelled'), 'ph-x'] };
    const ev = o.hist.map((h) => ({ title: hk[h.k][0], sub: `${h.who} · ${h.when}`, note: h.comment, icon: hk[h.k][1], state: h.k === 'rej' || h.k === 'cancel' ? 'bad' : 'done' }));
    if (o.status === 'pending_s1') ev.push({ title: tr('Waiting on Supervisor 1'), sub: Q.user(Q.settings(site).t1).name, icon: 'ph-hourglass', state: 'wait' });
    if (o.status === 'pending_s2') ev.push({ title: tr('Waiting on Supervisor 2'), sub: `${Q.user(Q.settings(site).t2).name} · over ${U.money0(Q.settings(site).tier2)}`, icon: 'ph-hourglass', state: 'wait' });
    const isMine = o.requester === Q.user().name || o.enteredBy === Q.user().name;
    const acts = [];
    if (o.status === 'draft' && (isMine || Q.can('orderOnBehalf'))) acts.push(html`<${UI.Btn} kind="primary" onClick=${() => UI.act(A.orderAct(id, 'submit'), 'Submitted')}>Submit<//>`);
    if (o.status === 'pending_s1' && Q.can('t1')) acts.push(html`<${UI.Btn} onClick=${() => setRej(true)}>Reject<//>`, html`<${UI.Btn} kind="primary" onClick=${() => UI.act(A.orderAct(id, 't1'), (r) => (r.order.status === 'pending_s2' ? 'Approved · sent to Tier 2' : 'Approved and released'))}>Approve · Tier 1<//>`);
    if (o.status === 'pending_s2' && Q.can('t2')) acts.push(html`<${UI.Btn} onClick=${() => setRej(true)}>Reject<//>`, html`<${UI.Btn} kind="primary" onClick=${() => UI.act(A.orderAct(id, 't2'), 'Approved and released')}>Approve · Tier 2<//>`);
    if (o.status === 'released' && Q.can('ship')) acts.push(html`<${UI.Btn} kind="primary" icon="ph-list-checks" onClick=${() => UI.act(A.orderAct(id, 'pick'), 'Pick list created')}>Start picking<//>`);
    if (o.status === 'picking' && Q.can('ship')) acts.push(html`<${UI.Btn} kind="primary" icon="ph-truck" onClick=${() => UI.act(A.orderAct(id, 'ship'), 'Shipment confirmed · stock issued')}>Confirm shipment<//>`);
    if (o.status === 'shipped' && Q.can('returns') && CMIS.screenOpen('returns')) acts.push(html`<${UI.Btn} icon="ph-arrow-u-down-left" onClick=${() => setRet(true)}>Return<//>`);
    if (['draft', 'pending_s1', 'pending_s2', 'released'].includes(o.status) && (isMine || Q.can('ship'))) acts.push(html`<${UI.Btn} kind="ghost" onClick=${() => UI.act(A.orderAct(id, 'cancel'), 'Cancelled')}>Cancel order<//>`);
    const waitingOn = o.status === 'pending_s1' && !Q.can('t1') ? 'Supervisor 1' : o.status === 'pending_s2' && !Q.can('t2') ? 'Supervisor 2' : null;
    return html`<${UI.Drawer} wide title=${(S.nav.lang === 'es' ? 'Pedido ' : 'Order ') + o.id} sub=${`${tr(o.type)} · ${o.dept} · ${o.cc || '—'} · ${tr('Requester')}: ${o.requester}${o.enteredBy ? ' (' + o.enteredBy + ')' : ''} · ${tr('Needed by')} ${o.need}`} onClose=${onClose} tags=${html`<${UI.Tag} kind=${ST[o.status][1]}>${ST[o.status][0]}<//><${UI.Tag} kind="neutral">${U.money0(val)}<//>`}>
      <table class="table"><thead><tr><th>${tr('Item')}</th><th class="right">${tr('Qty')}</th><th>${L('UOM')}</th><th class="right">${L('Available')}</th><th class="right">${tr('Unit price')}</th><th class="right">${tr('Extended')}</th><th class="right">${tr('Picked')}</th></tr></thead><tbody>${o.lines.map((l) => html`<tr><td><${UI.ItemCell} id=${l.item} /></td><td class="right num">${U.qty(l.qty)}</td><td>${Q.item(l.item).uom}</td><td class="right num">${U.qty(Q.available(site, l.item))}</td><td class="right num">${U.money(Q.price(l.item))}</td><td class="right num">${U.money(l.qty * Q.price(l.item))}</td><td class="right num">${U.qty(l.picked || 0)}</td></tr>`)}</tbody>
        <tfoot><tr><td colspan="5">${tr('Order value')}</td><td class="right num">${U.money(val)}</td><td></td></tr></tfoot></table>
      ${o.picks && o.status === 'picking' && html`<${UI.Section} title="Pick list" kicker="First expiry, first out. Held and expired stock is never picked."><table class="table"><thead><tr><th>Item</th><th>Bin</th><th>Lot</th><th>Expires</th><th class="right">Pick</th></tr></thead><tbody>${o.picks.flatMap((pl) => [...pl.picks.map((p) => html`<tr><td>${pl.item}</td><td><b>${p.bin}</b></td><td>${p.lot}</td><td class="num">${Q.expOf(Q.lot(p.lot)) || '—'}</td><td class="right num">${U.qty(p.qty)}</td></tr>`), pl.short > 0 && html`<tr><td>${pl.item}</td><td colspan="4"><${UI.Tag} kind="bad">Short ${U.qty(pl.short)} — backorder<//></td></tr>`])}</tbody></table><div><${UI.Btn} small icon="ph-printer" onClick=${() => UI.exportRows('pdf', `Pick list ${o.id}`, [{ key: 'item', label: 'Item' }, { key: 'bin', label: 'Bin' }, { key: 'lot', label: 'Lot' }, { key: 'qty', label: 'Qty' }], o.picks.flatMap((pl) => pl.picks.map((p) => ({ item: pl.item, bin: p.bin, lot: p.lot, qty: U.qty(p.qty) }))), `Pick list ${o.id} · ${o.dept}`)}>Print pick list<//></div><//>`}
      <${UI.Section} title="Approval timeline"><${UI.Timeline} events=${ev.length ? ev : [{ title: tr('Draft — not submitted yet'), icon: 'ph-file', state: 'wait' }]} /><//>
      ${waitingOn && html`<${UI.Callout} keep kind="info">${S.nav.lang === 'es' ? `En espera de ${waitingOn}. Su rol no puede decidir este paso.` : `Waiting on ${waitingOn}. Your role can’t decide this step.`}<//>`}
      <div class="row end">${acts}</div>
      ${rej && html`<${UI.Confirm} title=${'Reject ' + o.id} reason reasonLabel="Comment (required, sent to the requester)" okLabel="Reject and return" onOk=${(c) => UI.act(A.orderAct(id, 'reject', c), 'Returned to requester')} onClose=${() => setRej(false)} />`}
      ${ret && html`<${NewReturn} order=${o} onClose=${() => setRet(false)} />`}
    <//>`;
  }
  CMIS.OrderDrawer = OrderDrawer;
  CMIS.screen('outbound', { title: 'Outbound orders', icon: 'ph-truck', kicker: 'Orders', desc: 'Customer orders through approval, FEFO picking and shipping, with cost center kept on every order.', render: Outbound });

  /* ════════════════ RETURNS ════════════════ */
  function Returns() {
    const site = Q.siteId();
    const [pick, setPick] = useState(null);
    const rows = S.db.returns.filter((r) => r.site === site);
    const shipped = S.db.orders.filter((o) => o.site === site && o.status === 'shipped');
    return html`
      <${UI.Section} title="Returns" actions=${Q.can('returns') && html`<${UI.Select} value="" placeholder="Return from a shipped order…" onChange=${(v) => setPick(v)} options=${shipped.map((o) => ({ v: o.id, l: `${o.id} · ${o.dept} · ${o.created.slice(0, 10)}` }))} style=${{ minWidth: '320px' }} />`}>
        <${UI.DataTable} id="returns" rows=${rows} empty="No returns yet." exportName="Returns" cols=${[
          { key: 'id', label: 'Return', render: (r) => html`<b>${r.id}</b>` }, { key: 'order', label: 'Order' }, { key: 'lines', label: 'Lines', text: (r) => r.lines.map((l) => `${U.qty(l.qty)} × ${l.item}`).join(', ') },
          { key: 'reason', label: 'Reason' }, { key: 'disposition', label: 'Disposition', filter: 'select' }, { key: 'bin', label: 'Into' }, { key: 'when', label: 'When' }, { key: 'by', label: 'By' },
        ]} />
      <//>
      ${pick && html`<${NewReturn} order=${S.db.orders.find((o) => o.id === pick)} onClose=${() => setPick(null)} />`}
    `;
  }
  function NewReturn({ order, onClose }) {
    const site = order.site;
    const [q, setQ] = useState({});
    const [reason, setReason] = useState('');
    const [disp, setDisp] = useState('Quarantine');
    const [bin, setBin] = useState('');
    return html`<${UI.Dialog} wide title=${'Return from ' + order.id} sub="Returned stock goes back to its shipped lot. Quarantine is the safe default until inspected." onClose=${onClose} actions=${html`<${UI.Btn} onClick=${onClose}>Cancel<//><${UI.Btn} kind="primary" onClick=${() => { if (UI.act(A.createReturn({ orderId: order.id, lines: order.lines.map((l) => ({ item: l.item, qty: q[l.item] || 0 })), reason, disposition: disp, bin }), (r) => `${r.id} posted`).ok) onClose(); }}>Post return<//>`}>
      <table class="table"><thead><tr><th>Item</th><th class="right">Shipped</th><th>Return qty</th></tr></thead><tbody>${order.lines.map((l) => html`<tr><td><${UI.ItemCell} id=${l.item} /></td><td class="right num">${U.qty(l.picked || l.qty)}</td><td><input class="input w num" type="number" step="0.0001" max=${l.picked || l.qty} style=${{ width: '110px' }} value=${q[l.item] || ''} onInput=${(e) => setQ({ ...q, [l.item]: Math.min(+e.target.value, l.picked || l.qty) })} /></td></tr>`)}</tbody></table>
      <div class="form-grid"><${UI.Field} label="Disposition"><${UI.Seg} name="disp" value=${disp} onChange=${setDisp} options=${['Quarantine', 'Restock', 'Discard']} /><//>${disp === 'Restock' && html`<${UI.Field} label="Restock into bin"><${UI.Select} value=${bin} placeholder="Choose…" onChange=${setBin} options=${UI.binOpts(site, (b) => !Q.binHeld(site, b.code))} /><//>`}</div>
      <${UI.Field} label="Reason" req><${UI.Text} value=${reason} onChange=${setReason} placeholder="e.g. Wrong item ordered, unopened" /><//>
    <//>`;
  }
  CMIS.screen('returns', { title: 'Returns', icon: 'ph-arrow-u-down-left', kicker: 'Orders', desc: 'Customer returns from shipped orders: quarantine, restock or discard, back to the original lot.', render: Returns });

  /* ════════════════ ORDER STATUS (customer view of ERP POs) ════════════════ */
  function Status() {
    const site = Q.siteId();
    const [tab, setTab] = useState('Open');
    const rows = S.db.pos.filter((p) => p.site === site).flatMap((p) => p.lines.map((l, i) => ({ id: p.id + i, po: p.id, dept: p.dept || '—', vendor: Q.vendor(p.vendor).name, ordered: p.ordered, due: p.due, item: l.item, ord: l.ord, rec: l.rec, status: p.status, received: p.received }))).filter((r) => tab === 'All' || (tab === 'Open' ? ['Open', 'Partial', 'Stale'].includes(r.status) : ['Complete', 'Void'].includes(r.status)));
    return html`
      <${UI.Callout} kind="info">${S.nav.lang === 'es' ? `En vivo desde ${Q.site().erp}. Los clientes consultan aquí en lugar de esperar correos.` : `Live from ${Q.site().erp}. Customers check here instead of waiting for e-mails.`}<//>
      <${UI.Tabs} value=${tab} onChange=${setTab} tabs=${['Open', 'Closed', 'All'].map((k) => ({ k, l: k === 'Open' ? 'Open ' : k }))} />
      <${UI.DataTable} id="status" rows=${rows} exportName="Order status" empty="No orders match these filters." cols=${[
        { key: 'dept', label: 'Department', filter: 'select' }, { key: 'po', label: 'PO', render: (r) => html`<b>${r.po}</b>` }, { key: 'item', label: 'Item', render: (r) => html`<${UI.ItemCell} id=${r.item} />` },
        { key: 'vendor', label: 'Vendor', filter: 'select' }, { key: 'ordered', label: 'Ordered' }, { key: 'due', label: 'Due' },
        { key: 'ord', label: 'Qty', align: 'right', text: (r) => U.qty(r.ord) }, { key: 'rec', label: 'Received', align: 'right', text: (r) => U.qty(r.rec) },
        { key: 'status', label: 'Status', filter: 'select', render: (r) => html`<${UI.Tag} kind=${PO_KIND[r.status]}>${r.status}<//>` },
      ]} />
    `;
  }
  CMIS.screen('status', { title: 'Order status', icon: 'ph-list-magnifying-glass', kicker: 'Orders', desc: 'Every purchase order for this facility, open or closed, live from the ERP.', render: Status });

  /* ════════════════ CUSTOMER PORTAL ════════════════ */
  CMIS.catalogFor = (site, dept) => {
    const cat = ((S.db.catalog || {})[site] || {})[dept];
    const stocked = S.db.items.filter((i) => i.status === 'Active' && (S.db.inv.some((r) => r.site === site && r.item === i.id) || i.aliases.some((a) => a.site === site)));
    return cat ? stocked.filter((i) => cat.includes(i.id)) : stocked;
  };
  function Portal() {
    const site = Q.siteId();
    const u = Q.user();
    const role = Q.roleAt();
    const [tab, setTab] = useState('order');
    const [dept, setDept] = useState((Q.site().depts.find((d) => Q.ccName(site, (u.cc || {})[site]) === d)) || Q.site().depts[0]);
    const [cart, setCart] = useState({});
    const [q, setQ] = useState('');
    const [open, setOpen] = useState(null);
    const cat = CMIS.catalogFor(site, dept).filter((i) => !q || (i.id + i.name + i.aliases.map((a) => a.part).join(' ')).toLowerCase().includes(q.toLowerCase()));
    const lines = Object.entries(cart).filter(([, v]) => v > 0);
    const total = U.sum(lines, ([k, v]) => v * Q.price(k));
    const mine = S.db.orders.filter((o) => o.site === site && (o.requester === u.name || role !== 'Customer Kiosk' && role !== 'Requester' || o.dept === dept));
    const submit = () => { const r = A.saveOrder({ site, dept, cc: (u.cc || {})[site] || '', lines: lines.map(([item, qty]) => ({ item, qty })), submit: true }); if (UI.act(r, (x) => `${x.order.id} submitted${x.order.status === 'released' ? ' and released' : ' for approval'}`).ok) { setCart({}); setTab('history'); } };
    const canAdmin = Q.can('configure') || Q.can('manageSiteUsers');
    return html`
      <div class="row"><span class="muted">${tr('Ordering for')}</span><${UI.Select} value=${dept} onChange=${(v) => { setDept(v); setCart({}); }} options=${Q.site().depts} style=${{ width: 'auto' }} /><span class="muted">· ${tr('cost center')} ${(u.cc || {})[site] || '—'}</span></div>
      <${UI.Tabs} value=${tab} onChange=${setTab} tabs=${[{ k: 'order', l: S.nav.lang === 'es' ? 'Order items' : 'Order', icon: 'ph-storefront' }, { k: 'history', l: 'My orders', icon: 'ph-clock-counter-clockwise', n: mine.length }, ...(canAdmin ? [{ k: 'access', l: 'Catalog & access', icon: 'ph-gear' }] : [])]} />
      ${tab === 'order' && html`<div class="grid" style=${{ gridTemplateColumns: 'minmax(0,1fr) 360px', alignItems: 'start' }}>
        <div class="stack">
          <div class="dt-search" style=${{ maxWidth: '420px' }}><${UI.Icon} n="ph-magnifying-glass" s=${17} /><input placeholder=${tr('Search item or your part number')} value=${q} onInput=${(e) => setQ(e.target.value)} /></div>
          <div class="grid g3">${cat.map((it) => { const a = it.aliases.find((x) => x.site === site); const av = Q.available(site, it.id); return html`<div class="panel tight">
            <span class="kicker" style=${{ fontSize: '11px' }}>${a ? a.part : it.id}</span><b>${a ? a.desc : it.name}</b><span class="muted small">${it.id} · ${it.container} ${it.size}</span>
            <div class="row"><span class="num">${U.money(it.price)} / ${it.uom}</span><span class="spacer"></span><${UI.Tag} kind=${av > 0 ? 'ok' : 'warn'}>${av > 0 ? tr('In stock') : tr('Backorder')}<//></div>
            ${Q.orderLimit(site, it.id) && html`<span class="small limit-note" style=${{ color: 'oklch(0.42 0.12 60)' }}>${Q.limitText(site, it.id)}</span>`}
            <div class="row nowrap"><${UI.Btn} small icon="ph-minus" disabled=${!cart[it.id]} onClick=${() => setCart({ ...cart, [it.id]: Math.max(0, (cart[it.id] || 0) - 1) })} /><span class="num" style=${{ minWidth: '30px', textAlign: 'center', fontWeight: 700 }}>${cart[it.id] || 0}</span><${UI.Btn} small kind="primary" icon="ph-plus" onClick=${() => setCart({ ...cart, [it.id]: (cart[it.id] || 0) + 1 })} /></div>
          </div>`; })}${!cat.length && html`<${UI.Empty}>${S.nav.lang === 'es' ? 'No hay artículos en el catálogo de ' + dept : 'No items in the ' + dept + ' catalog.'}<//>`}</div>
        </div>
        <${UI.Panel} title="Requisition" style=${{ position: 'sticky', top: '90px' }}>
          ${lines.map(([k, v]) => html`<div class="row nowrap"><span style=${{ flex: 1 }}>${k} · ${Q.itemName(k)}</span><span class="num">${v} × ${U.money(Q.price(k))}</span><${UI.Btn} small kind="ghost" icon="ph-x" onClick=${() => setCart({ ...cart, [k]: 0 })} /></div>`)}
          ${!lines.length && html`<span class="muted">${tr('Tap + on an item to add it.')}</span>`}
          ${lines.map(([k, v]) => Q.limitCheck(site, k, v)).filter(Boolean).map((m) => html`<div class="callout bad limit-bad"><${UI.Icon} n="ph-warning" /><div>${m}</div></div>`)}
          <${UI.PopNotes} items=${lines.map(([k]) => k)} />
          <div class="row"><b>${tr('Total')}</b><span class="spacer"></span><b class="num">${U.money(total)}</b></div>
          ${Q.modOn('approvals') && html`<span class="muted small">${total > Q.settings().tier2 ? (S.nav.lang === 'es' ? `Más de ${U.money0(Q.settings().tier2)}: Supervisor 1 y luego Supervisor 2` : `Over ${U.money0(Q.settings().tier2)}: Supervisor 1 then Supervisor 2`) : tr('Goes to Supervisor 1 for approval')}</span>`}
          <${UI.Btn} kind="primary" disabled=${!lines.length || !Q.can('requisition')} onClick=${submit}>Submit requisition<//>
        <//>
      </div>`}
      ${tab === 'history' && html`<${UI.DataTable} id="portal-hist" rows=${mine} onRow=${(o) => setOpen(o.id)} exportName="My orders" cols=${[
        { key: 'id', label: 'Order', render: (o) => html`<b>${o.id}</b>` }, { key: 'created', label: 'Created' }, { key: 'dept', label: 'Department', filter: 'select' },
        { key: 'lines', label: 'Items', text: (o) => o.lines.map((l) => `${U.qty(l.qty)} × ${l.item}`).join(', ') }, { key: 'val', label: 'Value', align: 'right', text: (o) => U.money0(Q.orderValue(o)) },
        { key: 'status', label: 'Status', filter: 'select', text: (o) => ST[o.status][0], render: (o) => html`<${UI.Tag} kind=${ST[o.status][1]}>${ST[o.status][0]}<//>` },
        { key: 'a', label: '', sort: false, render: (o) => Q.can('requisition') && html`<${UI.Btn} small icon="ph-arrow-clockwise" onClick=${() => UI.act(A.reorderFrom(o.id), (r) => `Reordered as draft ${r.order.id} — review and submit`)}>Reorder<//>` },
      ]} />`}
      ${tab === 'access' && html`<${CatalogAdmin} />`}
      ${open && html`<${OrderDrawer} id=${open} onClose=${() => setOpen(null)} />`}
    `;
  }
  function CatalogAdmin() {
    const site = Q.siteId();
    const depts = Q.site().depts;
    const items = S.db.items.filter((i) => i.status === 'Active' && (S.db.inv.some((r) => r.site === site && r.item === i.id) || i.aliases.some((a) => a.site === site)));
    const cur = (d) => ((S.db.catalog || {})[site] || {})[d] || items.map((i) => i.id);
    const toggle = (d, id) => {
      S.db.catalog = S.db.catalog || {};
      S.db.catalog[site] = S.db.catalog[site] || {};
      const c = cur(d);
      S.db.catalog[site][d] = c.includes(id) ? c.filter((x) => x !== id) : [...c, id];
      A.audit('Config change', d, `Portal catalog: ${id} ${c.includes(id) ? 'removed' : 'added'}`);
      CMIS.commit();
    };
    const reportRoles = ['Customer Kiosk', 'Requester', 'Report Viewer'];
    return html`
      <${UI.Section} title="Approved items per department" kicker="What each department can order in the portal and kiosk">
        <div class="dt-wrap"><table class="table"><thead><tr><th>Item</th>${depts.map((d) => html`<th style=${{ textAlign: 'center' }}>${d}</th>`)}</tr></thead><tbody>${items.map((it) => html`<tr><td><${UI.ItemCell} id=${it.id} /></td>${depts.map((d) => html`<td style=${{ textAlign: 'center' }}><input type="checkbox" checked=${cur(d).includes(it.id)} onChange=${() => toggle(d, it.id)} aria-label=${`${it.id} for ${d}`} /></td>`)}</tr>`)}</tbody></table></div>
      <//>
      <${UI.Section} title="Reports customer roles can open">
        <div class="row">${reportRoles.map((r) => html`<${UI.Check} checked=${Q.role(r) && Q.role(r).perms.includes('m:reports')} onChange=${() => UI.act(A.togglePerm(r, 'm:reports'), 'Report access updated')} label=${r} />`)}</div>
      <//>`;
  }
  CMIS.screen('portal', { title: 'Customer portal', icon: 'ph-storefront', kicker: 'Orders', desc: 'What customer and kiosk users see: order from their department catalog, track and reorder past requisitions.', render: Portal });
})();
