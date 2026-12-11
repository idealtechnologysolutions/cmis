/* Inventory work: Quick actions, Transactions (unpost/void), Warehouse transfers, Cycle counts, Needs review */
(function () {
  const CMIS = window.CMIS;
  const { html, U, UI, Q, A, S } = CMIS;
  const { useState } = React;

  const REASONS = ['Damaged', 'Count correction', 'Customer usage', 'Found stock', 'Downpack', 'Spill / leak', 'Sample / QC', 'Customer use not recorded', 'Other'];

  /* ── shared: pick a stock row ──────────────────────────────────── */
  function StockPick({ site, item, setItem, src, setSrc, usableOnly, itemFilter }) {
    const opts = item ? Q.invAt(site).filter((r) => r.item === item && (!usableOnly || Q.rowAvail(r))).sort((a, b) => U.cmp(Q.expOf(Q.lot(a.lot)) || '9', Q.expOf(Q.lot(b.lot)) || '9')).map((r) => ({ v: r.bin + '|' + r.lot, l: `${r.bin} · ${UI.lotLabel(r.lot)} · ${U.qty(r.qty)} on hand${Q.rowAvail(r) ? '' : ' · not available'}` })) : [];
    return html`<div class="form-grid">
      <${UI.Field} label="Item" req><${UI.Select} value=${item} placeholder="Choose item…" onChange=${(v) => { setItem(v); setSrc(''); }} options=${UI.itemOpts((i) => Q.invAt(site).some((r) => r.item === i.id) && (!itemFilter || itemFilter(i)))} /><//>
      <${UI.Field} label="From bin · lot" req span2 hint="Sorted first-expiry-first-out"><${UI.Select} value=${src} placeholder=${item ? 'Choose stock…' : 'Choose an item first'} onChange=${setSrc} options=${opts} /><//>
    </div><${UI.PopNotes} items=${[item]} />`;
  }

  /* ── Move bin to bin (and putaway) ─────────────────────────────── */
  function MoveDialog({ onClose, preset = {}, type = 'Transfer' }) {
    const site = Q.siteId();
    const [item, setItem] = useState(preset.item || '');
    const [src, setSrc] = useState(preset.src || '');
    const [to, setTo] = useState('');
    const [qty, setQty] = useState(preset.qty || '');
    const [ovr, setOvr] = useState('');
    const [need, setNeed] = useState(null);
    const [from, lot] = src.split('|');
    const have = src ? A.stockIn(site, item, from, lot) : 0;
    const approved = item ? Q.isApproved(site, item, to || '__') : true;
    const submit = () => {
      const r = A.move({ site, item, lot, from, to, qty, type, override: ovr });
      if (r.needOverride || r.blocked) return setNeed(r);
      if (UI.act(r, `${type === 'Putaway' ? 'Put away' : 'Moved'} ${U.qty(qty)} ${item} → ${to}`).ok) onClose();
    };
    return html`<${UI.Dialog} wide title=${type === 'Putaway' ? 'Put away' : 'Move bin to bin'} sub=${Q.modOn('ulaControls') ? 'Approved-bin rules apply' : ''} onClose=${onClose} actions=${html`<${UI.Btn} onClick=${onClose}>Cancel<//><${UI.Btn} kind="primary" disabled=${!Q.can('transfer') && !Q.can('receive')} onClick=${submit}>${type === 'Putaway' ? 'Put away' : 'Move'}<//>`}>
      <${StockPick} site=${site} item=${item} setItem=${setItem} src=${src} setSrc=${setSrc} />
      <div class="form-grid">
        <${UI.Field} label="To bin" req><${UI.Select} value=${to} placeholder="Choose…" onChange=${(v) => { setTo(v); setNeed(null); }} options=${UI.binOpts(site, (b) => b.code !== from)} /><//>
        <${UI.Field} label="Quantity" req hint=${src ? `${U.qty(have)} in ${from} · up to 4 decimals` : ''}><${UI.Num} value=${qty} onChange=${setQty} /><//>
      </div>
      ${item && to && !approved && html`<${UI.Callout} kind=${Q.binControl(site, to) === 'Restricted' ? 'bad' : 'warn'}>${to} is not an approved bin for ${item}. Approved: ${Q.approvedBins(item).join(', ') || 'none'}. ${Q.binControl(site, to) === 'Restricted' ? 'This bin is Restricted — choose an approved bin.' : 'This bin is set to Warning — you can go ahead with a reason; it is logged.'}<//>`}
      ${item && to && !approved && Q.binControl(site, to) !== 'Restricted' && html`<${UI.Field} label="Override reason (logged with your name and time)" req err=${need && need.needOverride ? 'Required' : ''}><${UI.Input} value=${ovr} onChange=${setOvr} /><//>`}
    <//>`;
  }
  function IssueDialog({ onClose }) {
    const site = Q.siteId();
    const [item, setItem] = useState('');
    const [src, setSrc] = useState('');
    const [qty, setQty] = useState('');
    const [dept, setDept] = useState(Q.site().depts[0] || '');
    const [cc, setCc] = useState('');
    const [from, lot] = src.split('|');
    return html`<${UI.Dialog} wide title="Issue to department" sub="Usage charged to a department and cost center" onClose=${onClose} actions=${html`<${UI.Btn} onClick=${onClose}>Cancel<//><${UI.Btn} kind="primary" onClick=${() => { if (UI.act(A.issue({ site, item, lot, bin: from, qty, dept, cc }), `Issued ${U.qty(qty)} ${item} to ${dept}`).ok) onClose(); }}>Issue<//>`}>
      <${StockPick} site=${site} item=${item} setItem=${setItem} src=${src} setSrc=${setSrc} usableOnly />
      <div class="form-grid">
        <${UI.Field} label="Quantity" req><${UI.Num} value=${qty} onChange=${setQty} /><//>
        <${UI.Field} label="Department"><${UI.Select} value=${dept} onChange=${setDept} options=${Q.site().depts} /><//>
        <${UI.Field} label="Cost center"><${UI.Select} value=${cc} placeholder="—" onChange=${setCc} options=${Q.cc().map((c) => ({ v: c.code, l: c.code + ' · ' + c.name }))} /><//>
      </div>
    <//>`;
  }
  function AdjustDialog({ onClose }) {
    const site = Q.siteId();
    const [item, setItem] = useState('');
    const [src, setSrc] = useState('');
    const [delta, setDelta] = useState('');
    const [reason, setReason] = useState('');
    const [note, setNote] = useState('');
    const [from, lot] = src.split('|');
    const set = Q.settings();
    const it = Q.item(item);
    return html`<${UI.Dialog} wide title="Post adjustment" sub=${`Changes over ${set.adjustLimit} units need a supervisor. Every adjustment is audited.`} onClose=${onClose} actions=${html`<${UI.Btn} onClick=${onClose}>Cancel<//><${UI.Btn} kind="primary" disabled=${!Q.can('adjust')} onClick=${() => { if (UI.act(A.adjust({ site, item, lot, bin: from, delta, reason, note }), 'Adjustment posted').ok) onClose(); }}>Post adjustment<//>`}>
      ${!Q.can('adjust') && html`<${UI.Callout} kind="bad">Your role (${Q.roleAt()}) cannot post adjustments.<//>`}
      <${StockPick} site=${site} item=${item} setItem=${setItem} src=${src} setSrc=${setSrc} />
      <div class="form-grid">
        <${UI.Field} label=${'Change (+ / −) in ' + (it ? it.uom : 'standard UOM')} req hint="Stored in the standard UOM — no case-quantity mix-ups"><${UI.Num} value=${delta} onChange=${setDelta} placeholder="-1 or 2.5" /><//>
        <${UI.Field} label="Reason code" req><${UI.Select} value=${reason} placeholder="Choose…" onChange=${setReason} options=${REASONS} /><//>
      </div>
      <${UI.Field} label="Note"><${UI.Text} value=${note} onChange=${setNote} /><//>
    <//>`;
  }

  /* ── Receive form (used by Receiving and Quick actions) ────────── */
  CMIS.ReceiveForm = function ReceiveForm({ po, onClose }) {
    const site = Q.siteId();
    const set = Q.settings();
    const toStaging = set.receiveTo !== 'Final bin';
    const init = po ? po.lines.map((l, idx) => ({ idx, item: l.item, ordered: l.ord, rec: l.rec, split: l.bins && l.bins.length > 1 ? l.bins.map((b) => `${b.bin} × ${U.qty(b.qty)}`).join(', ') : '', qty: U.r4(Math.max(0, l.ord - l.rec)), uom: Q.item(l.item).uom, mfrLot: '', mfrExp: '', custExp: '', mfg: '', bin: l.bin, override: '', serials: [], cost: l.cost })).filter((l) => l.qty > 0) : [{ idx: null, item: '', qty: '', uom: '', mfrLot: '', mfrExp: '', custExp: '', mfg: '', bin: '', override: '', serials: [], cost: '' }];
    const [lines, setLines] = useState(init);
    const [slip, setSlip] = useState('');
    const [scan, setScan] = useState('');
    const [vendor, setVendor] = useState('');
    const upd = (i, patch) => { const n = [...lines]; n[i] = { ...n[i], ...patch }; setLines(n); };
    const onScan = () => {
      const p = U.parseLabel(scan);
      if (!p) return CMIS.toast('Label not recognised — expected ItemCode~MfrLot~ExpDate', 'bad');
      let i = lines.findIndex((l) => l.item === p.item && !l.mfrLot);
      if (i < 0 && !po) { i = lines.findIndex((l) => !l.item); if (i < 0) { lines.push({ idx: null, item: '', qty: '', uom: '', mfrLot: '', mfrExp: '', custExp: '', bin: '', override: '', serials: [], cost: '' }); i = lines.length - 1; } }
      if (i < 0) return CMIS.toast(`${p.item} is not on this PO`, 'bad');
      const it = Q.item(p.item);
      if (!it) return CMIS.toast('Unknown item ' + p.item, 'bad');
      upd(i, { item: p.item, mfrLot: p.lot, mfrExp: p.exp, uom: lines[i].uom || it.uom, cost: lines[i].cost || it.cost, bin: lines[i].bin || Q.approvedBins(p.item)[0] || '' });
      setScan('');
      CMIS.toast(`Label read: ${p.item} · lot ${p.lot}${p.exp ? ' · exp ' + p.exp : ''}`);
    };
    const save = () => {
      const r = A.receive({ site, poId: po ? po.id : null, packingSlip: slip || (vendor ? 'No PO · ' + Q.vendor(vendor).name : ''), lines: lines.map((l) => ({ ...l, wh: po ? po.wh : null, serials: (l.serialText || '').split(/[\s,]+/).filter(Boolean) })) });
      if (UI.act(r, (x) => `Received ${x.out.length} line(s) · new system lots ${x.out.map((o) => o.lot.sys).join(', ')}`).ok) onClose(r);
    };
    return html`<${UI.Dialog} xwide title=${po ? `Receive ${po.id}` : 'Receive without a PO'} sub=${po ? `${Q.vendor(po.vendor).name} · ${po.erp}` : 'For stock that arrives without a purchase order (vendor samples, transfers from outside CMIS).'} onClose=${() => onClose()} actions=${html`<${UI.Btn} onClick=${() => onClose()}>Cancel<//><${UI.Btn} kind="primary" disabled=${!Q.can('receive')} onClick=${save}>Post receipt<//>`}>
      <div class="form-grid">
        <${UI.Field} label="Scan manufacturer label" hint="Format ItemCode~MfrLot~ExpDate fills the line"><input class="input w mono" value=${scan} placeholder="CH-1003~L2610-044~2027-10-01" onInput=${(e) => setScan(e.target.value)} onKeyDown=${(e) => e.key === 'Enter' && onScan()} /><//>
        <div class="field"><label> </label><${UI.Btn} icon="ph-barcode" onClick=${onScan}>Read label<//></div>
        <${UI.Field} label="Packing slip #"><${UI.Input} value=${slip} onChange=${setSlip} /><//>
        ${!po && html`<${UI.Field} label="Vendor (optional)"><${UI.Select} value=${vendor} placeholder="—" onChange=${setVendor} options=${S.db.vendors.map((v) => ({ v: v.id, l: v.name }))} /><//>`}
      </div>
      ${toStaging && html`<${UI.Callout} keep kind="info">Site rule: receive into staging, then put away. Lines post to the staging bin.<//>`}
      <${UI.PopNotes} items=${lines.map((l) => l.item)} />
      ${po && lines.some((l) => (+l.qty || 0) + (+l.dmg || 0) > U.r4(l.ordered - l.rec)) && html`<div class="callout warn over-receipt"><${UI.Icon} n="ph-warning" /><div>You are receiving more than is open on this PO (${lines.filter((l) => (+l.qty || 0) + (+l.dmg || 0) > U.r4(l.ordered - l.rec)).map((l) => l.item).join(', ')}). Check the packing slip; the over-receipt is logged when you post.</div></div>`}
      <div class="dt-wrap"><table class="table" style=${{ fontSize: '13px' }}>
        <thead><tr><th>Item</th>${po && html`<th class="right">Open</th>`}<th>${set.damagedAtReceipt ? 'Qty good' : 'Qty'}</th>${set.damagedAtReceipt && html`<th>Damaged</th>`}<th>UOM</th><th>Mfr lot</th><th>Mfr expiry</th><th>Cust expiry</th><th>Into bin</th>${Q.costsOn(site) && html`<th>Unit cost</th>`}<th></th></tr></thead>
        <tbody>${lines.map((l, i) => { const it = Q.item(l.item); const bad = it && l.bin && !Q.isApproved(site, l.item, l.bin) && !toStaging; return html`
          <tr><td style=${{ minWidth: '190px' }}>${po ? html`<${UI.ItemCell} id=${l.item} />${l.split ? html`<div class="small muted">For bins: ${l.split}</div>` : ''}` : html`<${UI.Select} value=${l.item} placeholder="Item…" onChange=${(v) => upd(i, { item: v, uom: Q.item(v).uom, cost: Q.item(v).cost, bin: Q.approvedBins(v)[0] || '' })} options=${UI.itemOpts((x) => !x.kit)} />`}</td>
            ${po && html`<td class="right num">${U.qty(l.ordered - l.rec)}</td>`}
            <td><input class="input w num" type="number" step="0.0001" style=${{ width: '90px' }} value=${l.qty} onInput=${(e) => upd(i, { qty: e.target.value })} /></td>
            ${set.damagedAtReceipt && html`<td><input class="input w num dmg-qty" type="number" step="0.0001" min="0" style=${{ width: '80px' }} value=${l.dmg || ''} placeholder="0" onInput=${(e) => upd(i, { dmg: e.target.value })} />
              ${+l.dmg > 0 && html`<select class="input w dmg-reason" style=${{ marginTop: '4px', width: '130px' }} value=${l.dmgReason || ''} onChange=${(e) => upd(i, { dmgReason: e.target.value })}><option value="">Reason…</option>${['Dented / crushed', 'Leaking', 'Broken seal', 'Label missing', 'Wet / contaminated', 'Temperature excursion'].map((r) => html`<option>${r}</option>`)}</select>`}</td>`}
            <td><select class="input w" style=${{ width: '90px' }} value=${l.uom} onChange=${(e) => upd(i, { uom: e.target.value })}>${(it ? it.uoms : []).map((u) => html`<option value=${u.code}>${u.code}${u.conv !== 1 ? ' (' + u.conv + ')' : ''}</option>`)}</select></td>
            <td><input class="input w" style=${{ width: '120px', borderColor: it && it.lotReq && !l.mfrLot ? 'oklch(0.46 0.16 25)' : undefined }} value=${l.mfrLot} placeholder=${it && !it.lotReq ? 'optional' : 'required'} onInput=${(e) => upd(i, { mfrLot: e.target.value })} /></td>
            <td><input class="input w" type="date" style=${{ width: "140px" }} value=${l.mfrExp} onInput=${(e) => upd(i, { mfrExp: e.target.value })} /></td>
            <td><input class="input w" type="date" style=${{ width: "140px" }} value=${l.custExp} onInput=${(e) => upd(i, { custExp: e.target.value })} /></td>
            <td style=${{ minWidth: '140px' }}><select class="input w" value=${toStaging ? '' : l.bin} disabled=${toStaging} onChange=${(e) => upd(i, { bin: e.target.value })}>${toStaging ? html`<option>Staging</option>` : html`<option value="">Bin…</option>${Q.bins(site, po ? po.wh : null).filter((b) => !Q.binHeld(site, b.code) && Q.binCan(site, b.code, 'receive')).map((b) => html`<option value=${b.code}>${b.code}${l.item && Q.modOn('ulaControls') && !Q.isApproved(site, l.item, b.code) ? ' · not approved' : ''}</option>`)}`}</select>
              ${bad && (Q.binControl(site, l.bin) === 'Restricted' ? html`<div class="small" style=${{ color: 'oklch(0.46 0.16 25)' }}>Blocked</div>` : html`<input class="input w" style=${{ marginTop: '4px' }} placeholder="Override reason" value=${l.override} onInput=${(e) => upd(i, { override: e.target.value })} />`)}</td>
            ${Q.costsOn(site) && html`<td><input class="input w num" type="number" step="0.01" style=${{ width: '90px', borderColor: !(+l.cost > 0) ? 'oklch(0.46 0.16 25)' : undefined }} value=${l.cost} onInput=${(e) => upd(i, { cost: e.target.value })} /></td>`}
            <td>${!po && lines.length > 1 && html`<${UI.Btn} small kind="ghost" icon="ph-trash" onClick=${() => setLines(lines.filter((_, j) => j !== i))} />`}</td>
          </tr>
          ${it && it.serial && html`<tr><td colspan="11"><input class="input w mono" placeholder=${`Scan ${Math.round(+l.qty || 0)} serial number(s), separated by spaces`} value=${l.serialText || ''} onInput=${(e) => upd(i, { serialText: e.target.value })} /></td></tr>`}`; })}</tbody>
      </table></div>
      ${!po && html`<div><${UI.Btn} small icon="ph-plus" onClick=${() => setLines([...lines, { idx: null, item: '', qty: '', uom: '', mfrLot: '', mfrExp: '', custExp: '', bin: '', override: '', serials: [], cost: '' }])}>Add line<//></div>`}
      <span class="muted small">Each line creates a new system lot. Receiving more than is open asks you to check the packing slip and is logged.</span>
    <//>`;
  };

  function PutawayDialog({ onClose }) {
    const site = Q.siteId();
    const staged = Q.invAt(site).filter((r) => (Q.bin(site, r.bin) || {}).type === 'Receiving staging');
    const [to, setTo] = useState({});
    const [ovr, setOvr] = useState({});
    return html`<${UI.Dialog} xwide title="Put away from staging" sub="Move received stock to its final bin" onClose=${onClose} actions=${html`<${UI.Btn} onClick=${onClose}>Close<//>`}>
      ${!staged.length && html`<${UI.Empty} icon="ph-check-circle">Nothing waiting in staging.<//>`}
      ${staged.length > 0 && html`<table class="table"><thead><tr><th>Item</th><th>Lot</th><th>Staging</th><th class="right">Qty</th><th>To bin</th><th></th></tr></thead><tbody>
        ${staged.map((r) => { const k = r.bin + r.lot; const dest = to[k] || Q.approvedBins(r.item)[0] || ''; const okBin = Q.isApproved(site, r.item, dest); return html`<tr><td><${UI.ItemCell} id=${r.item} /></td><td>${UI.lotLabel(r.lot)}</td><td>${r.bin}</td><td class="right num">${U.qty(r.qty)}</td>
          <td><select class="input w" value=${dest} onChange=${(e) => setTo({ ...to, [k]: e.target.value })}><option value="">Bin…</option>${Q.bins(site, Q.bin(site, r.bin).wh).filter((b) => !Q.binHeld(site, b.code) && b.type !== 'Receiving staging').map((b) => html`<option value=${b.code}>${b.code}${Q.modOn('ulaControls') && !Q.isApproved(site, r.item, b.code) ? ' · not approved' : ''}</option>`)}</select>
            ${dest && !okBin && Q.binControl(site, dest) !== 'Restricted' && html`<input class="input w" style=${{ marginTop: '4px' }} placeholder="Override reason" value=${ovr[k] || ''} onInput=${(e) => setOvr({ ...ovr, [k]: e.target.value })} />`}</td>
          <td><${UI.Btn} small kind="primary" disabled=${!dest} onClick=${() => UI.act(A.move({ site, item: r.item, lot: r.lot, from: r.bin, to: dest, qty: r.qty, type: 'Putaway', override: ovr[k] }), `Put away ${U.qty(r.qty)} ${r.item} → ${dest}`)}>Put away<//></td></tr>`; })}
      </tbody></table>`}
    <//>`;
  }
  function LabelLookup({ onClose }) {
    const site = Q.siteId();
    const [s, setS] = useState('');
    const p = U.parseLabel(s);
    const bin = s.startsWith('B~') ? Q.bin(site, s.split('~')[2]) : null;
    const lots = p ? S.db.lots.filter((l) => l.site === site && l.item === p.item && l.mfrLot === p.lot) : [];
    return html`<${UI.Dialog} wide title="Scan a label" sub="Lot labels (ItemCode~MfrLot~ExpDate) and bin labels (B~Warehouse~Bin)" onClose=${onClose}>
      <input class="input w mono" autoFocus placeholder="Scan or type a label" value=${s} onInput=${(e) => setS(e.target.value)} />
      <div class="row">${['CH-1003~L2604-150~2027-04-10', 'CH-1002~L2601-033~2029-01-15', 'B~ULA-MAIN~A-03-04'].map((x) => html`<button class="label-sim" style=${{ width: 'auto' }} onClick=${() => setS(x)}><${UI.Icon} n="ph-barcode" />${x}</button>`)}</div>
      ${p && html`<${UI.Section} title=${`${p.item} · mfr lot ${p.lot}`} kicker=${p.exp ? 'Label expiry ' + p.exp : ''}>${lots.length ? lots.map((l) => html`<div class="row"><b>${l.sys}</b><span class="muted">${U.qty(Q.onHandLot(l.sys))} on hand · expires ${Q.expOf(l)}</span><${UI.Tag} chip=${Q.lotStatus(l)} /><${UI.Btn} small kind="ghost" onClick=${() => { onClose(); A.go('lots', l.sys); }}>Open lot<//></div>`) : html`<span class="muted">No lot at ${Q.site().short} with this manufacturer lot — receive it first.</span>`}<//>`}
      ${bin && html`<${UI.Section} title=${'Bin ' + bin.code} kicker=${bin.type}>${Q.invAt(site).filter((r) => r.bin === bin.code).map((r) => html`<div class="row"><b>${r.item}</b><span class="muted">${UI.lotLabel(r.lot)} · ${U.qty(r.qty)}</span></div>`)}<div><${UI.Btn} small kind="ghost" onClick=${() => { onClose(); A.go('bins', bin.code); }}>Open bin<//></div><//>`}
    <//>`;
  }

  /* ════════════════ QUICK ACTIONS ════════════════ */
  function Quick() {
    const [dlg, setDlg] = useState(null);
    const site = Q.siteId();
    const staged = Q.invAt(site).filter((r) => (Q.bin(site, r.bin) || {}).type === 'Receiving staging').length;
    const tiles = [
      { k: 'receive', icon: 'ph-tray-arrow-down', t: 'Receive without PO', d: 'Scan the label, post a new system lot', perm: 'receive' },
      { k: 'putaway', icon: 'ph-arrow-square-in', t: 'Put away', d: staged ? `${staged} row(s) waiting in staging` : 'Nothing in staging', perm: 'receive' },
      { k: 'move', icon: 'ph-arrows-left-right', t: 'Move bin to bin', d: 'Approved-bin rules apply', perm: 'transfer' },
      { k: 'issue', icon: 'ph-hand-arrow-up', t: 'Issue to department', d: 'Usage by department and cost center', perm: 'transfer' },
      { k: 'adjust', icon: 'ph-plus-minus', t: 'Adjust', d: 'Reason code, note and audit', perm: 'adjust' },
      { k: 'scan', icon: 'ph-barcode', t: 'Scan a label', d: 'Find a lot or bin from its barcode' },
      { k: 'transfer', icon: 'ph-truck', t: 'Warehouse transfer', d: 'Send stock to another warehouse', perm: 'transfer', go: 'transfers' },
      { k: 'count', icon: 'ph-clipboard-text', t: 'Count a cabinet', d: 'Blind count, variances to approval', go: 'counts' },
      { k: 'discard', icon: 'ph-trash', t: 'Expired & discard', d: 'Isolate, recertify or discard', perm: 'discard', go: 'expired' },
    ].filter((t) => (!t.perm || Q.can(t.perm)) && (!t.go || CMIS.screenOpen(t.go)));
    return html`
      <div class="grid g3">${tiles.map((t) => html`<button class="metric" style=${{ gap: '8px' }} onClick=${() => (t.go ? A.go(t.go) : setDlg(t.k))}><${UI.Icon} n=${t.icon} s=${34} c="var(--color-accent)" /><span style=${{ fontSize: '19px', fontWeight: 700 }}>${t.t}</span><span class="muted small">${t.d}</span></button>`)}</div>
      <${UI.Callout} kind="info">The same actions are on the scanner for floor work. FlowTrac’s many “quick” screens are combined here into one place.<//>
      ${dlg === 'receive' && html`<${CMIS.ReceiveForm} onClose=${() => setDlg(null)} />`}
      ${dlg === 'putaway' && html`<${PutawayDialog} onClose=${() => setDlg(null)} />`}
      ${dlg === 'move' && html`<${MoveDialog} onClose=${() => setDlg(null)} />`}
      ${dlg === 'issue' && html`<${IssueDialog} onClose=${() => setDlg(null)} />`}
      ${dlg === 'adjust' && html`<${AdjustDialog} onClose=${() => setDlg(null)} />`}
      ${dlg === 'scan' && html`<${LabelLookup} onClose=${() => setDlg(null)} />`}
    `;
  }
  CMIS.screen('quick', { title: 'Quick actions', icon: 'ph-lightning', kicker: 'Inventory', desc: 'Receive, put away, move, issue and adjust in one place, with fewer clicks.', render: Quick });
  CMIS.PutawayDialog = PutawayDialog;
  CMIS.MoveDialog = MoveDialog;

  /* ════════════════ TRANSACTIONS ════════════════ */
  function Transactions() {
    const site = Q.siteId();
    const [open, setOpen] = useState(null);
    const rows = S.db.txns.filter((t) => t.site === site);
    return html`
      <${UI.DataTable} id="txns" rows=${rows} onRow=${(t) => setOpen(t.id)} selected=${open} exportName="Transactions" placeholder="Search item, lot, bin, user, reference"
        tools=${Q.can('transfer') && html`<${UI.Btn} icon="ph-arrows-left-right" onClick=${() => setOpen('__move')}>Move<//>${Q.can('adjust') && html`<${UI.Btn} icon="ph-plus-minus" onClick=${() => setOpen('__adj')}>Adjust<//>`}`}
        cols=${[
          { key: 'ts', label: 'Time' },
          { key: 'id', label: 'Txn', hide: true },
          { key: 'type', label: 'Type', filter: 'select' },
          { key: 'item', label: 'Item', render: (t) => html`<${UI.ItemCell} id=${t.item} />` },
          { key: 'lot', label: 'Lot' },
          { key: 'from', label: 'From' }, { key: 'to', label: 'To' },
          { key: 'qty', label: 'Qty', align: 'right', text: (t) => U.qty(t.qty), sortVal: (t) => t.qty },
          { key: 'user', label: 'User', filter: 'select' },
          { key: 'src', label: 'Source', filter: 'select', opt: true },
          { key: 'reason', label: 'Reason', hide: true },
          { key: 'notes', label: 'Notes', text: (t) => (t.notes || []).length || '', render: (t) => (t.notes || []).length ? html`<span class="row nowrap"><${UI.Icon} n="ph-note" s=${16} />${t.notes.length}</span>` : '' },
          { key: 'status', label: 'Status', filter: 'select', render: (t) => html`<${UI.Tag} kind=${t.status === 'Posted' ? 'ok' : t.status === 'Reversed' ? 'neutral' : 'warn'}>${t.status}<//>` },
        ]} />
      ${open === '__move' && html`<${MoveDialog} onClose=${() => setOpen(null)} />`}
      ${open === '__adj' && html`<${AdjustDialog} onClose=${() => setOpen(null)} />`}
      ${open && !open.startsWith('__') && html`<${TxnDrawer} id=${open} onClose=${() => setOpen(null)} />`}
    `;
  }
  function TxnDrawer({ id, onClose }) {
    const t = S.db.txns.find((x) => x.id === id);
    const [note, setNote] = useState('');
    const [file, setFile] = useState('');
    const [unpost, setUnpost] = useState(false);
    if (!t) return null;
    const req = S.db.unpostReqs.find((r) => r.txn === id);
    const rev = S.db.txns.find((x) => x.type === 'Reversal' && x.ref === id);
    const reversible = t.status === 'Posted' && !['Reversal', 'Ship', 'Count usage', 'Transfer out', 'Transfer in', 'Kit build', 'Kit consume', 'Part out', 'Downpack', 'Discard'].includes(t.type);
    return html`<${UI.Drawer} title=${`${t.type} · ${t.id}`} sub=${`${t.ts} · ${t.user} · ${t.src}`} onClose=${onClose} tags=${html`<${UI.Tag} kind=${t.status === 'Posted' ? 'ok' : 'neutral'}>${t.status}<//>`}
      actions=${Q.can('unpost') && reversible && !(req && req.status === 'Pending') && html`<${UI.Btn} icon="ph-arrow-u-up-left" onClick=${() => setUnpost(true)}>Request unpost<//>`}>
      <${UI.KV} rows=${[['Item', `${t.item} · ${Q.itemName(t.item)}`], ['Lot', UI.lotLabel(t.lot)], ['From → to', `${t.from} → ${t.to}`], ['Quantity', `${U.qty(t.qty)} ${(Q.item(t.item) || {}).uom || ''}`], ['Reason', t.reason], ['Reference', t.ref], t.cc && ['Cost center', t.cc], ['Posted', t.ts + ' (original date — never changed)']]} />
      ${req && html`<${UI.Callout} kind=${req.status === 'Pending' ? 'warn' : req.status === 'Approved' ? 'ok' : 'bad'}>Unpost ${req.status.toLowerCase()} · requested by ${req.by} on ${req.when}: “${req.reason}”${req.decidedBy ? ` · decided by ${req.decidedBy}` : ''}<//>`}
      ${rev && html`<${UI.Callout} keep kind="info">Reversed by ${rev.id} on ${rev.ts}.<//>`}
      <${UI.Section} title="Notes and attachments">
        ${(t.notes || []).map((n) => html`<div class="panel tight flat"><div class="row"><b>${n.who}</b><span class="muted small">${n.when}</span></div><span>${n.text}</span>${n.file && html`<span class="row small"><${UI.Icon} n="ph-paperclip" s=${16} />${n.file}</span>`}</div>`)}
        <${UI.Field} label="Add a note — kept with the transaction and in the audit log"><${UI.Text} value=${note} onChange=${setNote} /><//>
        <div class="row"><label class="btn btn-secondary"><${UI.Icon} n="ph-paperclip" s=${18} />Attach photo or document<input type="file" style=${{ display: 'none' }} onChange=${(e) => setFile(e.target.files[0] ? e.target.files[0].name : '')} /></label>${file && html`<span class="small">${file}</span>`}<span class="spacer"></span><${UI.Btn} kind="primary" disabled=${!note.trim()} onClick=${() => { A.addNote(id, note.trim(), file); setNote(''); setFile(''); CMIS.toast('Note saved'); }}>Save note<//></div>
      <//>
      ${unpost && html`<${UI.Confirm} title=${'Request unpost of ' + t.id} body=${html`A supervisor approves it, then a <b>reversal is posted today</b>. The original stays in history with its date — nothing is back-dated.`} reason okLabel="Send request" onOk=${(r) => UI.act(A.requestUnpost(id, r), (x) => (x.pending ? 'Unpost request sent to the supervisor' : 'Reversal posted'))} onClose=${() => setUnpost(false)} />`}
    <//>`;
  }
  CMIS.screen('transactions', { title: 'Transactions', icon: 'ph-arrows-left-right', kicker: 'Inventory', desc: 'Every stock movement, with notes and attachments. Mistakes are fixed by an approved reversal — never by editing or back-dating.', render: Transactions });

  /* ════════════════ WAREHOUSE TRANSFERS ════════════════ */
  function Transfers() {
    const site = Q.siteId();
    const [open, setOpen] = useState(null);
    const [add, setAdd] = useState(false);
    const rows = S.db.transfers.filter((t) => t.fromSite === site || t.toSite === site);
    const st = { Draft: 'neutral', 'In transit': 'warn', Received: 'ok' };
    const [tab, setTab] = useState('list');
    const [pre, setPre] = useState(null);
    const needs = Q.transferNeeds(site);
    return html`
      <${UI.Tabs} value=${tab} onChange=${setTab} tabs=${[{ k: 'list', l: 'Transfer orders', icon: 'ph-truck', n: rows.length }, { k: 'needs', l: 'Suggested transfers', icon: 'ph-lightbulb', n: needs.length }]} />
      ${tab === 'needs' && html`<${UI.Callout} keep kind="info">A warehouse is below its minimum while another holds stock above its maximum. Suggested qty = the smaller of the surplus and what brings the short warehouse back to its maximum. Only within a site or from Chemico's own hub stock — consigned stock never moves between customers.<//>
        <${UI.DataTable} id="to-needs" rows=${needs} rowKey=${(n) => n.item + n.fromWh + n.toWh} exportName="Suggested transfers" cols=${[
          { key: 'item', label: 'Item', render: (n) => html`<${UI.ItemCell} id=${n.item} />` },
          { key: 'toWh', label: 'Short warehouse', text: (n) => `${n.toWh} · ${Q.site(n.toSite).short}` },
          { key: 'have', label: 'Available / min / max', align: 'right', text: (n) => `${U.qty(n.have)} / ${U.qty(n.min)} / ${U.qty(n.max)}` },
          { key: 'fromWh', label: 'Surplus at', text: (n) => `${n.fromWh} · ${Q.site(n.fromSite).short}` },
          { key: 'surplus', label: 'Above max', align: 'right', text: (n) => U.qty(n.surplus) },
          { key: 'qty', label: 'Suggested', align: 'right', render: (n) => html`<b>${U.qty(n.qty)}</b>` },
          { key: 'a', label: '', sort: false, render: (n) => n.fromSite === site ? (Q.can('transfer') && html`<${UI.Btn} small kind="primary" onClick=${() => setPre({ fromWh: n.fromWh, toWh: n.toWh, lines: [{ item: n.item, qty: String(n.qty), toBin: '' }] })}>Create transfer<//>`) : html`<span class="muted small">Ask ${Q.site(n.fromSite).short} to ship</span>` },
        ]} />`}
      ${pre && html`<${NewTransfer} init=${pre} onClose=${() => { setPre(null); setTab('list'); }} />`}
      ${tab === 'list' && html`<${UI.DataTable} id="tos" rows=${rows} onRow=${(t) => setOpen(t.id)} selected=${open} exportName="Transfer orders" tools=${Q.can('transfer') && html`<${UI.Btn} kind="primary" icon="ph-plus" onClick=${() => setAdd(true)}>New transfer<//>`} cols=${[
        { key: 'id', label: 'Transfer', render: (t) => html`<b>${t.id}</b>` },
        { key: 'dir', label: 'Direction', filter: 'select', text: (t) => (t.fromSite === site && t.toSite === site ? 'Within site' : t.fromSite === site ? 'Outgoing' : 'Incoming') },
        { key: 'from', label: 'From', text: (t) => t.fromWh }, { key: 'to', label: 'To', text: (t) => t.toWh },
        { key: 'lines', label: 'Lines', text: (t) => t.lines.map((l) => `${U.qty(l.qty)} × ${l.item}`).join(', ') },
        { key: 'created', label: 'Created' }, { key: 'carrier', label: 'Carrier' },
        { key: 'status', label: 'Status', filter: 'select', render: (t) => html`<${UI.Tag} kind=${st[t.status]}>${t.status}<//>` },
      ]} />
      `}
      ${add && html`<${NewTransfer} onClose=${() => setAdd(false)} />`}
      ${open && html`<${TODrawer} id=${open} onClose=${() => setOpen(null)} />`}
    `;
  }
  function NewTransfer({ onClose, init }) {
    const site = Q.siteId();
    const [fromWh, setFromWh] = useState((init && init.fromWh) || Q.whs(site)[0].id);
    const [toWh, setToWh] = useState((init && init.toWh) || '');
    const [carrier, setCarrier] = useState('');
    const [lines, setLines] = useState((init && init.lines) || [{ item: '', qty: '', toBin: '' }]);
    const toW = S.db.warehouses.find((w) => w.id === toWh);
    const upd = (i, p) => { const n = [...lines]; n[i] = { ...n[i], ...p }; setLines(n); };
    return html`<${UI.Dialog} xwide title="New warehouse transfer" sub="Stock leaves the source when shipped, is in transit until received, and the receiving site gets its own system lot carrying the same manufacturer lot." onClose=${onClose} actions=${html`<${UI.Btn} onClick=${onClose}>Cancel<//><${UI.Btn} kind="primary" onClick=${() => { if (!toW) return CMIS.toast('Choose the destination', 'bad'); if (UI.act(A.saveTO({ fromSite: site, fromWh, toSite: toW.site, toWh, carrier: carrier || (toW.site === site ? 'Internal' : ''), lines }), (r) => `${r.to.id} created as draft`).ok) onClose(); }}>Create transfer<//>`}>
      <div class="form-grid">
        <${UI.Field} label="From warehouse"><${UI.Select} value=${fromWh} onChange=${setFromWh} options=${Q.whs(site).map((w) => ({ v: w.id, l: w.id + ' · ' + w.name }))} /><//>
        <${UI.Field} label="To warehouse" req><${UI.Select} value=${toWh} placeholder="Choose…" onChange=${(v) => { setToWh(v); setLines(lines.map((l) => ({ ...l, toBin: '' }))); }} options=${S.db.warehouses.filter((w) => w.id !== fromWh).map((w) => ({ v: w.id, l: `${w.id} · ${w.name} (${Q.site(w.site).short})` }))} /><//>
        <${UI.Field} label="Carrier / tracking"><${UI.Input} value=${carrier} onChange=${setCarrier} /><//>
      </div>
      <table class="table"><thead><tr><th>Item</th><th class="right">Available at source</th><th>Qty</th><th>Into bin at destination</th><th></th></tr></thead><tbody>
        ${lines.map((l, i) => html`<tr><td style=${{ minWidth: '240px' }}><${UI.Select} value=${l.item} placeholder="Item…" onChange=${(v) => upd(i, { item: v })} options=${UI.itemOpts((x) => Q.available(site, x.id, fromWh) > 0)} /></td><td class="right num">${l.item ? U.qty(Q.available(site, l.item, fromWh)) : ''}</td>
          <td><input class="input w num" type="number" step="0.0001" style=${{ width: '100px' }} value=${l.qty} onInput=${(e) => upd(i, { qty: e.target.value })} /></td>
          <td><select class="input w" value=${l.toBin} disabled=${!toW} onChange=${(e) => upd(i, { toBin: e.target.value })}><option value="">Bin…</option>${toW && Q.bins(toW.site, toWh).filter((b) => !Q.binHeld(toW.site, b.code)).map((b) => html`<option value=${b.code}>${b.code} · ${b.type}</option>`)}</select></td>
          <td>${lines.length > 1 && html`<${UI.Btn} small kind="ghost" icon="ph-trash" onClick=${() => setLines(lines.filter((_, j) => j !== i))} />`}</td></tr>`)}
      </tbody></table>
      <div><${UI.Btn} small icon="ph-plus" onClick=${() => setLines([...lines, { item: '', qty: '', toBin: '' }])}>Add line<//></div>
    <//>`;
  }
  function TODrawer({ id, onClose }) {
    const site = Q.siteId();
    const t = S.db.transfers.find((x) => x.id === id);
    const canShip = t.status === 'Draft' && t.fromSite === site && Q.can('transfer');
    const canRec = t.status === 'In transit' && t.toSite === site && Q.can('receive');
    return html`<${UI.Drawer} title=${'Transfer ' + t.id} sub=${`${t.fromWh} → ${t.toWh} · ${t.carrier || '—'}`} onClose=${onClose} tags=${html`<${UI.Tag} kind=${{ Draft: 'neutral', 'In transit': 'warn', Received: 'ok' }[t.status]}>${t.status}<//>`}
      actions=${html`${canShip && html`<${UI.Btn} kind="primary" icon="ph-truck" onClick=${() => UI.act(A.shipTO(id), 'Shipped · stock in transit')}>Ship<//>`}${canRec && html`<${UI.Btn} kind="primary" icon="ph-tray-arrow-down" onClick=${() => UI.act(A.receiveTO(id), 'Received')}>Receive<//>`}`}>
      ${t.status === 'In transit' && t.toSite !== site && html`<${UI.Callout} keep kind="info">Waiting for ${Q.site(t.toSite).short} to receive it.<//>`}
      <table class="table"><thead><tr><th>Item</th><th class="right">Qty</th><th>Picked (FEFO)</th><th>Into bin</th><th class="right">Received</th></tr></thead><tbody>${t.lines.map((l) => html`<tr><td><${UI.ItemCell} id=${l.item} /></td><td class="right num">${U.qty(l.qty)}</td><td class="small">${(l.picks || (l.lot ? [{ bin: '—', lot: l.lot, qty: l.qty }] : [])).map((p) => `${p.bin} · ${p.lot} · ${U.qty(p.qty)}`).join('; ') || '—'}</td><td>${l.toBin}</td><td class="right num">${U.qty(l.rec || 0)}</td></tr>`)}</tbody></table>
      <${UI.Timeline} events=${t.hist.map((h) => ({ title: h.k, sub: `${h.who} · ${h.when}`, icon: { Created: 'ph-file', Shipped: 'ph-truck', Received: 'ph-check' }[h.k] }))} />
    <//>`;
  }
  CMIS.screen('transfers', { title: 'Warehouse transfers', icon: 'ph-truck', kicker: 'Inventory', desc: 'Transfer orders between warehouses and sites: create, ship (FEFO), track in transit, receive.', render: Transfers });

  /* ════════════════ CYCLE COUNTS ════════════════ */
  function Counts() {
    const site = Q.siteId();
    const [sel, setSel] = useState(null);
    const [add, setAdd] = useState(false);
    const [enter, setEnter] = useState(null);
    const counts = S.db.counts.filter((c) => c.site === site);
    const c = counts.find((x) => x.id === sel) || counts.find((x) => x.status !== 'Scheduled') || counts[0];
    const lines = c ? S.db.countLines.filter((l) => l.cc === c.id) : [];
    const thr = Q.settings().variance;
    const usageMode = Q.modOn('countUsage');
    const cabOf = (b) => { const p = b.code.split('-'); return p.length >= 3 ? p[0] + '-' + p[1] : b.site === 'gm' ? b.code : p[0]; };
    const cbins = Q.bins(site).filter((b) => !['Quarantine / inspection', 'Expired / waste staging', 'Receiving staging'].includes(b.type));
    const cabinets = [...new Set(cbins.map(cabOf))];
    const stMap = { match: ['Match', 'ok'], auto: ['Posted', 'info'], blocked: ['Not posted · item not approved for this Restricted bin', 'bad'], pending: ['Needs approval', 'warn'], approved: ['Approved', 'ok'], recount: ['Recount', 'bad'], usage: ['Usage posted', 'm'] };
    return html`
      ${usageMode && html`<${UI.Callout} kind="info">Count-based usage is on: a shortfall at count posts as usage to the cabinet’s department and cost center.<//>`}
      <${UI.Section} title="Counts" actions=${Q.can('m:counts') && html`<${UI.Btn} kind="primary" icon="ph-plus" onClick=${() => setAdd(true)}>New count<//>`}>
        <${UI.DataTable} id="counts" rows=${counts} onRow=${(x) => setSel(x.id)} selected=${c && c.id} exportName="Cycle counts" cols=${[
          { key: 'id', label: 'Count', render: (x) => html`<b>${x.id}</b>` }, { key: 'scope', label: 'Scope', filter: 'select' }, { key: 'target', label: 'Target' }, { key: 'freq', label: 'Frequency' }, { key: 'due', label: 'Due' }, { key: 'who', label: 'Counter' },
          { key: 'status', label: 'Status', filter: 'select', render: (x) => html`<${UI.Tag} kind=${{ Scheduled: 'neutral', Counted: 'warn', Closed: 'ok', Recount: 'bad' }[x.status] || 'neutral'}>${x.status}<//>` },
          { key: 'go', label: '', sort: false, render: (x) => ['Scheduled', 'Recount'].includes(x.status) && html`<${UI.Btn} small onClick=${() => setEnter(x.id)}>Enter count<//>` },
        ]} />
      <//>
      ${c && html`<${UI.Section} title=${`Results · ${c.id}`} kicker=${`${c.target} · counted ${c.counted || '—'} · variance threshold ${thr}%`}>
        ${!lines.length ? html`<p class="muted">Not counted yet. It appears on the assigned scanner on ${c.due}${Q.can('m:counts') ? ', or enter it here.' : '.'}</p>` : html`
        ${!Q.can('approveVar') && lines.some((l) => l.status === 'pending') && html`<${UI.Callout} kind="warn">Your role can’t approve count variances. A Site Supervisor approves them in Approvals.<//>`}
        <table class="table"><thead><tr><th>Bin</th><th>Item</th><th>Lot</th><th class="right">Expected</th><th class="right">Counted</th><th class="right">Variance</th><th>Status</th><th></th></tr></thead>
        <tbody>${lines.map((l) => html`<tr><td>${l.bin}</td><td><${UI.ItemCell} id=${l.item} /></td><td class="num">${l.lot}</td><td class="right num">${U.qty(l.exp)}</td><td class="right num">${U.qty(l.cnt)}</td><td class="right num">${l.cnt === l.exp ? '—' : `${l.cnt > l.exp ? '+' : ''}${U.qty(l.cnt - l.exp)}${l.exp ? ` (${Math.round(((l.cnt - l.exp) / l.exp) * 100)}%)` : ''}`}</td><td><${UI.Tag} kind=${stMap[l.status][1]}>${stMap[l.status][0]}<//></td>
          <td>${l.status === 'pending' && Q.can('approveVar') && html`<div class="row nowrap"><${UI.Btn} small kind="primary" onClick=${() => UI.act(A.decideCountLine(l.id, true), 'Approved · stock adjusted')}>Approve<//><${UI.Btn} small onClick=${() => UI.act(A.decideCountLine(l.id, false), 'Sent for recount')}>Recount<//></div>`}</td></tr>`)}</tbody></table>`}
      <//>`}
      <${UI.Section} title="Cabinets · last counted" kicker="Cabinet-first counting: pick the cabinet, then count every bin in it">
        <div class="grid g4">${cabinets.map((cab) => { const bins = cbins.filter((b) => cabOf(b) === cab); const dates = bins.map((b) => S.db.lastCount[site + '|' + b.code]).filter(Boolean).sort(); const last = dates[0]; const age = last ? U.days(last, CMIS.TODAY) : null; return html`<div class="panel tight"><div class="row"><b>${cab}</b><span class="spacer"></span><${UI.Tag} kind=${age == null ? 'bad' : age > 30 ? 'warn' : 'ok'}>${age == null ? 'Never' : age + ' d ago'}<//></div><span class="muted small">${bins.length} bins${bins[0] && bins[0].dept ? ' · ' + bins[0].dept : ''} · oldest count ${last || '—'}</span>${Q.can('m:counts') && html`<${UI.Btn} small kind="ghost" onClick=${() => { const r = A.createCount({ site, scope: 'Cabinet', target: cab, bins: bins.map((b) => b.code), freq: 'One-off', due: CMIS.TODAY, who: Q.user().name }); if (r.ok) setEnter(r.id); }}>Count now →<//>`}</div>`; })}</div>
      <//>
      ${add && html`<${NewCount} onClose=${() => setAdd(false)} />`}
      ${enter && html`<${EnterCount} id=${enter} onClose=${() => { setSel(enter); setEnter(null); }} />`}
    `;
  }
  function NewCount({ onClose }) {
    const site = Q.siteId();
    const [scope, setScope] = useState('Cabinet');
    const [area, setArea] = useState('');
    const [bins, setBins] = useState([]);
    const [items, setItems] = useState([]);
    const [freq, setFreq] = useState('Weekly');
    const [due, setDue] = useState(U.addDays(CMIS.TODAY, 1));
    const [who, setWho] = useState(Q.user().name);
    const cabOf = (b) => { const p = b.code.split('-'); return p.length >= 3 ? p[0] + '-' + p[1] : b.site === 'gm' ? b.code : p[0]; };
    const areas = [...new Set(Q.bins(site).filter((b) => !Q.binHeld(site, b.code) && b.type !== 'Receiving staging').map(cabOf))];
    const people = S.db.users.filter((u) => Q.can('m:counts', site, u)).map((u) => u.name);
    return html`<${UI.Dialog} wide title="New cycle count" onClose=${onClose} actions=${html`<${UI.Btn} onClick=${onClose}>Cancel<//><${UI.Btn} kind="primary" onClick=${() => {
      const b = scope === 'Cabinet' ? Q.bins(site).filter((x) => cabOf(x) === area).map((x) => x.code) : scope === 'Bins' ? bins : [];
      const target = scope === 'Cabinet' ? area : scope === 'Bins' ? bins.join(', ') : items.join(', ');
      if (UI.act(A.createCount({ site, scope, target, bins: b, items: scope === 'Item' ? items : [], freq, due, who }), (r) => `${r.id} scheduled`).ok) onClose();
    }}>Schedule<//>`}>
      <${UI.Field} label="What to count"><${UI.Seg} name="scope" value=${scope} onChange=${setScope} options=${['Cabinet', 'Bins', 'Item']} /><//>
      ${scope === 'Cabinet' && html`<${UI.Field} label="Cabinet / zone"><${UI.Select} value=${area} placeholder="Choose…" onChange=${setArea} options=${areas} /><//>`}
      ${scope === 'Bins' && html`<${UI.Field} label="Bins" hint="Hold Ctrl / Cmd to pick several"><select class="input w" multiple size="8" onChange=${(e) => setBins([...e.target.selectedOptions].map((o) => o.value))}>${Q.bins(site).map((b) => html`<option value=${b.code}>${b.code} · ${b.type}</option>`)}</select><//>`}
      ${scope === 'Item' && html`<${UI.Field} label="Items" hint="Hold Ctrl / Cmd to pick several"><select class="input w" multiple size="8" onChange=${(e) => setItems([...e.target.selectedOptions].map((o) => o.value))}>${UI.itemOpts((i) => Q.onHand(site, i.id) > 0).map((o) => html`<option value=${o.v}>${o.l}</option>`)}</select><//>`}
      <div class="form-grid"><${UI.Field} label="Frequency"><${UI.Select} value=${freq} onChange=${setFreq} options=${['One-off', 'Weekly', 'Monthly', 'Quarterly']} /><//><${UI.Field} label="Due"><${UI.Input} type="date" value=${due} onChange=${setDue} /><//><${UI.Field} label="Counter"><${UI.Select} value=${who} onChange=${setWho} options=${[...people, 'Unassigned']} /><//></div>
    <//>`;
  }
  function EnterCount({ id, onClose }) {
    const c = S.db.counts.find((x) => x.id === id);
    const rows = Q.countRows(c);
    const [cnt, setCnt] = useState({});
    const [extra, setExtra] = useState([]);
    const key = (r) => r.bin + '|' + r.item + '|' + r.lot;
    const done = rows.every((r) => cnt[key(r)] !== undefined && cnt[key(r)] !== '');
    return html`<${UI.Dialog} xwide title=${`Count ${c.id} · ${c.target}`} sub="Blind count — expected quantities stay hidden until you save." onClose=${onClose} actions=${html`<${UI.Btn} onClick=${onClose}>Cancel<//><${UI.Btn} kind="primary" disabled=${!done} onClick=${() => { const lines = [...rows.map((r) => ({ bin: r.bin, item: r.item, lot: r.lot, cnt: +cnt[key(r)] })), ...extra.filter((x) => x.item && x.lot && x.cnt !== '').map((x) => ({ ...x, cnt: +x.cnt }))]; if (UI.act(A.recordCount(id, lines), (r) => (r.pend ? `${r.pend} variance(s) sent for approval` : 'Count saved · no variance over the threshold')).ok) onClose(); }}>Save count<//>`}>
      <table class="table"><thead><tr><th>Bin</th><th>Item</th><th>Lot</th><th>Counted (${'std UOM'})</th></tr></thead><tbody>
        ${rows.map((r) => html`<tr><td><b>${r.bin}</b></td><td><${UI.ItemCell} id=${r.item} /></td><td>${UI.lotLabel(r.lot)}</td><td><input class="input w num" type="number" step="0.0001" style=${{ width: '120px' }} value=${cnt[key(r)] ?? ''} onInput=${(e) => setCnt({ ...cnt, [key(r)]: e.target.value })} /></td></tr>`)}
        ${!rows.length && html`<tr><td colspan="4" class="muted">No stock expected in these bins.</td></tr>`}
      </tbody></table>
      <span class="muted small">Found something not listed? Add it — it posts as found stock.</span>
      ${extra.map((x, i) => html`<div class="row"><select class="input w" style=${{ width: '140px' }} value=${x.bin} onChange=${(e) => { const n = [...extra]; n[i] = { ...x, bin: e.target.value }; setExtra(n); }}>${(c.bins.length ? c.bins : Q.bins(c.site).map((b) => b.code)).map((b) => html`<option>${b}</option>`)}</select>
        <select class="input w" style=${{ width: '260px' }} value=${x.item} onChange=${(e) => { const n = [...extra]; n[i] = { ...x, item: e.target.value, lot: '' }; setExtra(n); }}><option value="">Item…</option>${UI.itemOpts().map((o) => html`<option value=${o.v}>${o.l}</option>`)}</select>
        <select class="input w" style=${{ width: '220px' }} value=${x.lot} onChange=${(e) => { const n = [...extra]; n[i] = { ...x, lot: e.target.value }; setExtra(n); }}><option value="">Lot…</option>${S.db.lots.filter((l) => l.site === c.site && l.item === x.item).map((l) => html`<option value=${l.sys}>${l.sys} · ${l.mfrLot}</option>`)}</select>
        <input class="input w num" type="number" step="0.0001" style=${{ width: '100px' }} value=${x.cnt} onInput=${(e) => { const n = [...extra]; n[i] = { ...x, cnt: e.target.value }; setExtra(n); }} /></div>`)}
      <div><${UI.Btn} small icon="ph-plus" onClick=${() => setExtra([...extra, { bin: c.bins[0] || '', item: '', lot: '', cnt: '' }])}>Add found item<//></div>
    <//>`;
  }
  CMIS.screen('counts', { title: 'Cycle counts', icon: 'ph-clipboard-text', kicker: 'Inventory', desc: 'Scheduled counts by cabinet, bin or item, done blind. Variances over the threshold wait for approval.', render: Counts });

  /* ════════════════ NEEDS REVIEW ════════════════ */
  function Review() {
    const site = Q.siteId();
    const [fix, setFix] = useState(null);
    const rows = S.db.reviews.filter((r) => r.site === site);
    return html`
      <${UI.Callout} kind="info">Scanner records the server could not post. Nothing is dropped silently: correct and post, send back to the device, or void.<//>
      <${UI.DataTable} id="review" rows=${rows} exportName="Needs review" cols=${[
        { key: 'id', label: 'Record', render: (r) => html`<b>${r.id}</b>` }, { key: 'type', label: 'Type', filter: 'select' },
        { key: 'what', label: 'What', text: (r) => `${r.item} · ${U.qty(r.qty)} · ${r.from} → ${r.to}` },
        { key: 'issue', label: 'What went wrong' }, { key: 'user', label: 'User' }, { key: 'scan', label: 'Scanned' }, { key: 'sync', label: 'Synced' },
        { key: 'status', label: 'Status', filter: 'select', render: (r) => html`<${UI.Tag} kind=${r.status === 'open' ? 'bad' : 'neutral'}>${r.status === 'open' ? 'Needs review' : r.status + ' · ' + (r.by || '')}<//>` },
        { key: 'a', label: '', sort: false, render: (r) => r.status === 'open' && html`<div class="row nowrap"><${UI.Btn} small kind="primary" onClick=${() => setFix(r)}>Correct and post<//><${UI.Btn} small onClick=${() => UI.act(A.resolveReview(r.id, 'return'), 'Returned to device')}>Return<//><${UI.Btn} small kind="ghost" onClick=${() => UI.act(A.resolveReview(r.id, 'void'), 'Voided')}>Void<//></div>` },
      ]} />
      ${fix && html`<${FixReview} r=${fix} onClose=${() => setFix(null)} />`}
    `;
  }
  function FixReview({ r, onClose }) {
    const site = Q.siteId();
    const [qty, setQty] = useState(Math.min(r.qty, A.stockIn(site, r.item, r.from, r.lot)) || r.qty);
    const [src, setSrc] = useState(r.from + '|' + r.lot);
    const [bin, lot] = src.split('|');
    return html`<${UI.Dialog} title=${'Correct ' + r.id} sub=${r.issue} onClose=${onClose} actions=${html`<${UI.Btn} onClick=${onClose}>Cancel<//><${UI.Btn} kind="primary" onClick=${() => { if (UI.act(A.resolveReview(r.id, 'post', { qty, bin, lot }), 'Corrected and posted').ok) onClose(); }}>Post<//>`}>
      <${UI.KV} rows=${[['Type', r.type], ['Item', `${r.item} · ${Q.itemName(r.item)}`], ['Scanned', `${r.scan} on ${r.device}`]]} />
      <${UI.Field} label="From bin · lot"><${UI.Select} value=${src} onChange=${setSrc} options=${UI.stockOpts(site, r.item).filter((o) => r.type !== 'Issue' || Q.rowAvail({ site, bin: o.v.split('|')[0], lot: o.v.split('|')[1] }))} /><//>
      <${UI.Field} label="Quantity"><${UI.Num} value=${qty} onChange=${setQty} /><//>
    <//>`;
  }
  CMIS.screen('review', { title: 'Needs review', icon: 'ph-warning', kicker: 'Orders', desc: 'Scanner records the server could not post. Nothing is dropped silently.', render: Review });
})();
