/* Items group: Items (incl. Sprint 1 item maintenance), Kits & repack, Bins, Lots */
(function () {
  const CMIS = window.CMIS;
  const { html, U, UI, Q, A, S } = CMIS;
  const { useState } = React;

  /* ════════════════ ITEMS ════════════════ */
  function Items({ param }) {
    const site = Q.siteId();
    const [open, setOpen] = useState(param && Q.item(param) ? param : null);
    const [edit, setEdit] = useState(null);
    const rows = S.db.items;
    const held = (S.db.erpHolds || []).filter((h) => h.status === 'Held');
    return html`
      ${held.length > 0 && Q.roleAt() === 'Chemico Admin' && html`<${UI.Callout} keep kind="warn">${held.length} Standard UOM change(s) from the ERP are held and not applied (${held.map((h) => `${h.item || h.code}: ${h.from} → ${h.to}`).join(', ')}). <a href="#" onClick=${(e) => { e.preventDefault(); A.go('integrations'); }}>Review in Integrations</a><//>`}
      <${UI.DataTable} id="items" rows=${rows} onRow=${(r) => setOpen(r.id)} selected=${open} exportName="Item master" placeholder="Search code, description, customer part, barcode, MPN"
        tools=${html`${Q.can('m:imports') && html`<${UI.Btn} icon="ph-upload-simple" onClick=${() => A.go('imports')}>Import<//>`}${Q.can('itemEdit') && html`<${UI.Btn} kind="primary" icon="ph-plus" onClick=${() => setEdit('new')}>New item<//>`}`}
        cols=${[
          { key: 'id', label: 'Item', render: (r) => html`<b>${r.id}</b>` },
          { key: 'name', label: 'Description' },
          { key: 'alias', label: 'Customer part', text: (r) => (r.aliases.find((a) => a.site === site) || {}).part || '' },
          { key: 'prog', label: 'Program', text: () => Q.programOf(site).name, hide: true },
          { key: 'cat', label: 'Category', filter: 'select' },
          { key: 'uom', label: 'Std UOM' },
          { key: 'erp', label: 'ERP item', text: (r) => `${r.erpSys} · ${r.erpCode}`, filter: 'select', hide: true },
          { key: 'container', label: 'Container', text: (r) => `${r.container} ${r.size}`, hide: true },
          { key: 'haz', label: 'Hazard', text: (r) => r.haz.cls, filter: 'select' },
          { key: 'track', label: 'Tracking', text: (r) => (r.kit ? 'Kit' : r.serial ? 'Lot + serial' : r.lotReq ? 'Lot' : 'System lot only') , opt: true },
          { key: 'exp', label: 'Expires', text: (r) => (r.expReq ? 'Yes' : 'No'), hide: true },
          { key: 'oh', label: 'On hand here', align: 'right', text: (r) => U.qty(Q.onHand(site, r.id)), sortVal: (r) => Q.onHand(site, r.id) },
          { key: 'av', label: 'Available', align: 'right', text: (r) => U.qty(Q.available(site, r.id)), sortVal: (r) => Q.available(site, r.id) },
          { key: 'status', label: 'Status', filter: 'select', render: (r) => html`<${UI.Tag} kind=${r.status === 'Active' ? 'ok' : 'neutral'}>${r.status}<//>` },
        ]} />
      ${open && html`<${ItemDrawer} id=${open} onClose=${() => setOpen(null)} onEdit=${() => setEdit(open)} />`}
      ${edit && html`<${ItemForm} id=${edit === 'new' ? null : edit} onClose=${(id) => { setEdit(null); if (id) setOpen(id); }} />`}
    `;
  }

  function ItemForm({ id, onClose }) {
    const isNew = !id;
    const base = isNew ? { id: '', name: '', uom: 'EA', erpSys: Q.site().erp, erpCode: '', mfr: '', mpn: '', barcode: '', container: '', size: '', haz: { cls: 'None', un: '—', signal: '—', sds: '', sdsDate: '' }, shelf: 12, cost: '', price: '', cat: '', storage: 'Shelf', expRule: 'Earlier of the two', status: 'Active', lotReq: true, expReq: true, serial: false, trackBy: 'Lot & quantity', ownership: 'Stock', ownedBy: '', alts: [], notes: [], limits: {}, kit: false, comps: [], aliases: [], vendors: [], uoms: [], fn: {} } : U.clone(Q.item(id));
    if (!base.trackBy) base.trackBy = base.serial ? 'Serial' : base.lotReq ? 'Lot & quantity' : 'Quantity only';
    const [f, setF] = useState(base);
    const [err, setErr] = useState('');
    const set = (k) => (v) => setF({ ...f, [k]: v });
    const hasTx = !isNew && S.db.txns.some((t) => t.item === id);
    const cats = [...new Set(S.db.items.map((i) => i.cat))];
    const erpRec = Q.erpItem(f.erpSys, f.erpCode);
    const pickErp = (code) => { const r = Q.erpItem(f.erpSys, code); setF(r && isNew ? { ...f, erpCode: code, uom: r.uom, name: f.name || r.desc, container: f.container || r.container, size: f.size || r.size, cost: f.cost || r.cost || '' } : { ...f, erpCode: code }); };
    const save = () => {
      if (!f.id.trim() || !f.name.trim()) return setErr('Customer item code and description are required');
      if (!(+f.cost > 0)) return setErr('Unit cost must be above $0 — $0 lots break ERP posting');
      if (f.ownership === 'Account owned' && !f.ownedBy) return setErr('Choose the customer that owns this item');
      if (f.expRule === 'Receipt date + N days' && !(+f.expDays > 0)) return setErr('Enter N days for the receipt-date expiry rule');
      const it = { ...f, id: f.id.trim(), cost: +f.cost, price: +f.price || 0, shelf: +f.shelf || 0, serial: f.trackBy === 'Serial', alts: (f.altText != null ? f.altText.split(',') : f.alts || []).map((x) => x.trim()).filter(Boolean) };
      delete it.altText;
      if (it.ownership !== 'Account owned') it.ownedBy = '';
      if (isNew) { it.uoms = [{ code: it.uom, name: it.uom, conv: 1 }]; it.fn = { pick: it.uom, receive: it.uom, count: it.uom, issue: it.uom }; }
      const r = A.saveItem(it, isNew);
      if (!r.ok) return setErr(r.msg);
      CMIS.toast(isNew ? `Item ${it.id} created · standard UOM added to its UOM list` : 'Item saved');
      onClose(it.id);
    };
    return html`<${UI.Dialog} xwide title=${isNew ? 'New item' : 'Edit ' + id} sub="A CMIS item links to exactly one ERP item. All quantities are stored in the ERP standard UOM." onClose=${() => onClose()} actions=${html`<${UI.Btn} onClick=${() => onClose()}>Cancel<//><${UI.Btn} kind="primary" onClick=${save}>${isNew ? 'Create item' : 'Save changes'}<//>`}>
      ${err && html`<${UI.Callout} kind="bad">${err}<//>`}
      <h5 style=${{ margin: 0 }}>1 · ERP item</h5>
      <div class="form-grid">
        <${UI.Field} label="ERP">${hasTx ? html`<${UI.Input} value=${f.erpSys} disabled=${true} />` : html`<${UI.Seg} name="erp" value=${f.erpSys} onChange=${(v) => setF({ ...f, erpSys: v, erpCode: '' })} options=${['Sage', 'P21']} />`}<//>
        <${UI.Field} label="ERP item code" req hint=${hasTx ? 'Link locked for everyone — this item has transactions. Only the Sage → P21 cutover can change it.' : 'Choose from the ERP item master (type to search)'}><input class="input w" list="erp-master" value=${f.erpCode} disabled=${hasTx} placeholder=${f.erpSys === 'Sage' ? 'CH2001' : 'CH-2101'} onInput=${(e) => pickErp(e.target.value)} /><datalist id="erp-master">${Q.erpItems(f.erpSys).filter((x) => x.code === f.erpCode || !S.db.items.some((i) => i.erpSys === x.sys && i.erpCode === x.code)).map((x) => html`<option value=${x.code}>${x.desc} · ${x.uom}</option>`)}</datalist><//>
        <${UI.Field} label="Standard UOM" req hint="From the ERP item"><${UI.Input} value=${f.uom} disabled=${!isNew} onChange=${set('uom')} /><//>
        <${UI.Field} label="Unit cost (USD)" req><${UI.Num} step="0.01" value=${f.cost} onChange=${set('cost')} /><//>
        <${UI.Field} label="Sell price (USD)"><${UI.Num} step="0.01" value=${f.price} onChange=${set('price')} /><//>
      </div>
      ${f.erpCode && (erpRec ? html`<div class="panel tight flat erp-rec"><${UI.KV} rows=${[['ERP description', erpRec.desc], ['Standard UOM', erpRec.uom], ['Container', `${erpRec.container || '—'} ${erpRec.size || ''}`], ['ERP cost', U.money(erpRec.cost)]]} /><span class="muted small">Read-only. Pulled from ${f.erpSys}.</span></div>` : html`<${UI.Callout} keep kind="warn">Not found in ${f.erpSys}. Try ${Q.erpUnlinked(f.erpSys).slice(0, 3).map((x) => x.code).join(', ')}.<//>`)}
      <h5 style=${{ margin: '8px 0 0' }}>2 · Customer item</h5>
      <div class="form-grid">
        <${UI.Field} label="Customer item code" req><${UI.Input} value=${f.id} disabled=${!isNew} onChange=${set('id')} placeholder="CH-1020" /><//>
        <${UI.Field} label="Description" req span2><${UI.Input} value=${f.name} onChange=${set('name')} /><//>
        <${UI.Field} label="Category"><input class="input w" list="cats" value=${f.cat} onInput=${(e) => set('cat')(e.target.value)} /><datalist id="cats">${cats.map((c) => html`<option value=${c} />`)}</datalist><//>
        <${UI.Field} label="Status"><${UI.Seg} name="st" value=${f.status} onChange=${set('status')} options=${['Active', 'Inactive']} /><//>
        <${UI.Field} label="Stock type" hint="Account owned = the customer owns the stock; Chemico manages it"><${UI.Seg} name="own" value=${f.ownership} onChange=${set('ownership')} options=${['Stock', 'Account owned']} /><//>
        ${f.ownership === 'Account owned' && html`<${UI.Field} label="Owned by" req><${UI.Select} value=${f.ownedBy} placeholder="Choose customer…" onChange=${set('ownedBy')} options=${S.db.customers.map((c) => ({ v: c.id, l: c.name }))} /><//>`}
        <${UI.Field} label="Alternate part numbers" span2 hint="Interchangeable numbers (other manufacturers). Comma-separated. Search and scan find the item by any of them."><${UI.Input} value=${f.altText != null ? f.altText : (f.alts || []).join(', ')} onChange=${set('altText')} placeholder="PR1776B2-6OZ, PPG-PR1776-6" /><//>
      </div>
      <h5 style=${{ margin: '8px 0 0' }}>Packaging and identification</h5>
      <div class="form-grid">
        <${UI.Field} label="Manufacturer"><${UI.Input} value=${f.mfr} onChange=${set('mfr')} /><//>
        <${UI.Field} label="Manufacturer part #"><${UI.Input} value=${f.mpn} onChange=${set('mpn')} /><//>
        <${UI.Field} label="Barcode / UPC"><${UI.Input} value=${f.barcode} onChange=${set('barcode')} /><//>
        <${UI.Field} label="Container description"><${UI.Input} value=${f.container} onChange=${set('container')} placeholder="Metal can, drum, cartridge" /><//>
        <${UI.Field} label="Container size"><${UI.Input} value=${f.size} onChange=${set('size')} placeholder="1 gal, 55 gal, 6 oz" /><//>
        <${UI.Field} label="Storage requirement"><${UI.Select} value=${f.storage} onChange=${set('storage')} options=${['Shelf', 'Flammable cabinet', 'Aerosol cage', 'Cold storage 2–8 °C', 'Freezer −40 °C', 'Floor']} /><//>
      </div>
      <h5 style=${{ margin: '8px 0 0' }}>Lot and expiration</h5>
      <div class="form-grid">
        <${UI.Field} label="Track by" span2 hint=${hasTx ? 'Locked — this item has transactions. Changing it would break lot history.' : 'How each unit is identified in stock'}>${hasTx ? html`<${UI.Input} value=${f.trackBy} disabled=${true} />` : html`<${UI.Seg} name="trk" value=${f.trackBy} onChange=${(v) => setF({ ...f, trackBy: v, serial: v === 'Serial', lotReq: v === 'Quantity only' ? false : f.lotReq })} options=${['Quantity only', 'Lot & quantity', 'Serial']} />`}<//>
      </div>
      <div class="row" style=${{ gap: '24px' }}>
        <${UI.Check} checked=${f.lotReq} disabled=${f.trackBy === 'Quantity only'} onChange=${set('lotReq')} label="Manufacturer lot required at receipt" />
        <${UI.Check} checked=${f.expReq} onChange=${set('expReq')} label="Expiration required" />
      </div>
      <div class="form-grid">
        <${UI.Field} label="Expiry used for status and FEFO"><${UI.Select} value=${f.expRule} onChange=${set('expRule')} options=${['Earlier of the two', 'Customer expiration', 'Manufacturer expiration', 'Receipt date + N days', 'Entered at receipt', 'None']} /><//>
        ${f.expRule === 'Receipt date + N days' && html`<${UI.Field} label="N days" req><${UI.Num} step="1" value=${f.expDays || ''} onChange=${set('expDays')} /><//>`}
        <${UI.Field} label="Shelf life (months)"><${UI.Num} step="1" value=${f.shelf} onChange=${set('shelf')} /><//>
      </div>
      <${UI.Callout} kind="info">A system lot is always created on receipt, even when the manufacturer lot is not required.<//>
    <//>`;
  }

  function ItemDrawer({ id, onClose, onEdit }) {
    const it = Q.item(id);
    const site = Q.siteId();
    const [tab, setTab] = useState('overview');
    if (!it) return null;
    const tabs = [
      { k: 'overview', l: 'Overview' }, { k: 'uom', l: 'UOMs' }, { k: 'vendors', l: 'Vendors' }, { k: 'aliases', l: 'Customer parts', n: it.aliases.length },
      { k: 'notes', l: 'Notes', n: (it.notes || []).length }, { k: 'limits', l: 'Order limits', n: Object.keys(it.limits || {}).length }, { k: 'haz', l: 'Hazmat & SDS' }, { k: 'storage', l: 'Storage & min/max' }, { k: 'activity', l: 'Stock & activity' },
      ...(it.kit ? [{ k: 'kit', l: 'Components' }] : []),
    ];
    return html`<${UI.Drawer} wide title=${`${it.id} · ${it.name}`} sub=${`${it.erpSys} item ${it.erpCode} · ${it.container} ${it.size} · std UOM ${it.uom}`} onClose=${onClose}
      tags=${html`<${UI.Tag} kind=${it.status === 'Active' ? 'ok' : 'neutral'}>${it.status}<//><${UI.Tag} kind="info">${it.cat}<//>${it.haz.cls !== 'None' && html`<${UI.Tag} kind="warn">${it.haz.cls}<//>`}${it.kit && html`<${UI.Tag} kind="m">Kit<//>`}${it.serial && html`<${UI.Tag} kind="m">Serialized<//>`}`}
      actions=${Q.can('itemEdit') && html`<${UI.Btn} icon="ph-pencil-simple" onClick=${onEdit}>Edit<//>`}>
      <${UI.Tabs} tabs=${tabs} value=${tab} onChange=${setTab} />
      ${tab === 'overview' && html`<div class="grid g3">
          <${UI.Stat} label="On hand · ${Q.site().short}" value=${U.qty(Q.onHand(site, id))} sub=${it.uom} />
          <${UI.Stat} label="Available" value=${U.qty(Q.available(site, id))} sub="Excludes holds and expired" />
          <${UI.Stat} label="On PO / on open pick" value=${`${U.qty(Q.onPO(site, id))} / ${U.qty(Q.onPick(site, id))}`} />
        </div>
        <${UI.KV} rows=${[['Manufacturer', it.mfr], ['Manufacturer part #', it.mpn], ['Barcode', it.barcode], ['Container', `${it.container} · ${it.size}`], ['Storage', it.storage], ['Track by', it.trackBy || (it.serial ? 'Serial' : 'Lot & quantity')], ['Lot tracking', it.lotReq ? 'Manufacturer lot required' : 'System lot only'], ['Stock type', it.ownership === 'Account owned' ? `Account owned · ${(S.db.customers.find((c) => c.id === it.ownedBy) || { name: it.ownedBy }).name}` : 'Chemico stock'], ['Alternate part #', (it.alts || []).join(', ') || '—'], ['Expiration', it.expReq ? `Required · status uses ${it.expRule.toLowerCase()}` : 'Not tracked'], ['Shelf life', it.shelf ? it.shelf + ' months' : '—'], ['Unit cost / price', `${U.money(it.cost)} / ${U.money(it.price)}`], ['Primary vendor', Q.vendor(Q.primaryVendor(id)).name], it.packOf && ['Repack of', `${it.packOf.item} · 1 ${Q.item(it.packOf.item).uom} = ${it.packOf.factor} ${it.uom}`]]} />`}
      ${tab === 'uom' && html`<${UomTab} it=${it} />`}
      ${tab === 'vendors' && html`<${VendorTab} it=${it} />`}
      ${tab === 'aliases' && html`<${AliasTab} it=${it} />`}
      ${tab === 'notes' && html`<${NotesTab} it=${it} />`}
      ${tab === 'limits' && html`<${LimitsTab} it=${it} />`}
      ${tab === 'haz' && html`<${HazTab} it=${it} />`}
      ${tab === 'storage' && html`<${StorageTab} it=${it} />`}
      ${tab === 'activity' && html`<${ActivityTab} it=${it} />`}
      ${tab === 'kit' && html`<${UI.Section} title="Kit bill of materials" kicker="Kit expiry = earliest component expiry"><table class="table"><thead><tr><th>Component</th><th class="right">Qty per kit</th><th class="right">Available here</th><th class="right">Kits possible</th></tr></thead><tbody>${it.comps.map((c) => html`<tr><td><${UI.ItemCell} id=${c.item} /></td><td class="right num">${c.qty}</td><td class="right num">${U.qty(Q.available(site, c.item))}</td><td class="right num">${Math.floor(Q.available(site, c.item) / c.qty)}</td></tr>`)}</tbody></table><//>`}
    <//>`;
  }

  function UomTab({ it }) {
    const [rows, setRows] = useState(U.clone(it.uoms));
    const [fn, setFn] = useState({ ...it.fn, count: (it.fn || {}).pick || (it.fn || {}).count });
    const [up, setUp] = useState('');
    const isAdm = Q.roleAt() === 'Chemico Admin';
    const can = Q.can('itemEdit');
    const save = () => {
      if (rows.some((r) => !r.code || !(+r.conv > 0))) return CMIS.toast('Every UOM needs a code and a conversion above 0', 'bad');
      const x = U.clone(it); x.uoms = rows.map((r) => ({ ...r, conv: +r.conv })); x.fn = fn;
      UI.act(A.saveItem(x), 'UOMs saved · history is never changed');
    };
    return html`<${UI.Section} title="UOM list" kicker=${`Every UOM converts back to the standard UOM (${it.uom})`} actions=${can && html`<${UI.Btn} small icon="ph-plus" onClick=${() => setRows([...rows, { code: '', name: '', conv: '' }])}>Add UOM<//><${UI.Btn} small kind="primary" onClick=${save}>Save<//>`}>
      <table class="table"><thead><tr><th>UOM</th><th>Name</th><th class="right">= ${it.uom}</th><th></th></tr></thead>
        <tbody>${rows.map((r, i) => html`<tr><td><${UI.Input} value=${r.code} disabled=${!can || r.code === it.uom} onChange=${(v) => { const n = [...rows]; n[i] = { ...r, code: v.toUpperCase() }; setRows(n); }} style=${{ width: '100px' }} /></td><td><${UI.Input} value=${r.name} disabled=${!can} onChange=${(v) => { const n = [...rows]; n[i] = { ...r, name: v }; setRows(n); }} /></td><td class="right"><${UI.Num} value=${r.conv} disabled=${!can || r.code === it.uom} onChange=${(v) => { const n = [...rows]; n[i] = { ...r, conv: v }; setRows(n); }} style=${{ width: '120px' }} /></td><td>${r.code !== it.uom && can && html`<${UI.Btn} small kind="ghost" icon="ph-trash" onClick=${() => setRows(rows.filter((_, j) => j !== i))} />`}</td></tr>`)}</tbody></table>
      <h5 style=${{ margin: '10px 0 0' }}>UOM used by each function</h5>
      <div class="form-grid">${[['receive', 'Receive'], ['pick', 'Pick and count'], ['issue', 'Issue']].map(([k, l]) => html`<${UI.Field} label=${l} hint=${k === 'pick' ? 'Count and Pick share one UOM (Chemico confirmed)' : ''}><${UI.Select} value=${fn[k] || it.uom} disabled=${!can} onChange=${(v) => setFn(k === 'pick' ? { ...fn, pick: v, count: v } : { ...fn, [k]: v })} options=${rows.map((r) => r.code).filter(Boolean)} /><//>`)}</div>
      ${isAdm ? html`<div class="panel tight flat"><div class="row"><b>Upload UOMs</b><span class="muted small">Admins only · one row per UOM: code, name, conversion to ${it.uom} (up to 4 decimals)</span></div><${UI.Text} value=${up} onChange=${setUp} placeholder=${'CS, Case of 12, 12\nDR, Drum, 55.0000'} /><div class="row end"><${UI.Btn} small icon="ph-upload-simple" onClick=${() => { const r = A.uploadUoms(it.id, up); if (UI.act(r, (x) => `${x.n} UOM row(s) uploaded`).ok) { setUp(''); setRows(U.clone(Q.item(it.id).uoms)); } }}>Upload<//></div></div>` : html`<span class="muted small">Upload of UOMs is for Chemico Admins only; set UOMs by hand here.</span>`}
      <${UI.Callout} kind="info">A pick recorded in ${fn.pick || it.uom} is stored as ${it.uom}. Example: 2 ${rows[1] ? rows[1].code : it.uom} = ${rows[1] ? U.qty(2 * rows[1].conv) : 2} ${it.uom}.<//>
    <//>`;
  }
  function VendorTab({ it }) {
    const [rows, setRows] = useState(U.clone(it.vendors));
    const can = false; // On hold · Sprint 7 (Chemico): preview only until P21 vendor handling is clear
    const save = () => { const x = U.clone(it); x.vendors = rows.filter((r) => r.v); if (x.vendors.length && !x.vendors.some((r) => r.primary)) x.vendors[0].primary = true; UI.act(A.saveItem(x), 'Vendors saved'); };
    return html`<${UI.Section} title="Allowed vendors" kicker="Primary vendor comes from the ERP. Orders can go to any allowed vendor." actions=${can && html`<${UI.Btn} small icon="ph-plus" onClick=${() => setRows([...rows, { v: '', primary: !rows.length, uom: it.uom }])}>Add vendor<//><${UI.Btn} small kind="primary" onClick=${save}>Save<//>`}>
      <table class="table"><thead><tr><th>Vendor</th><th>Role</th><th>Order UOM</th><th>Lead time</th><th></th></tr></thead>
      <tbody>${rows.map((r, i) => html`<tr><td><${UI.Select} value=${r.v} disabled=${!can} placeholder="Choose…" onChange=${(v) => { const n = [...rows]; n[i] = { ...r, v }; setRows(n); }} options=${S.db.vendors.map((v) => ({ v: v.id, l: v.name }))} /></td>
        <td><label class="radio"><input type="radio" name="prim" checked=${r.primary} disabled=${!can} onChange=${() => setRows(rows.map((x, j) => ({ ...x, primary: j === i })))} /><span class="dot"></span>${r.primary ? 'Primary' : 'Alternate'}</label></td>
        <td><${UI.Select} value=${r.uom} disabled=${!can} onChange=${(v) => { const n = [...rows]; n[i] = { ...r, uom: v }; setRows(n); }} options=${it.uoms.map((u) => u.code)} /></td><td class="num">${(S.db.vendors.find((v) => v.id === r.v) || {}).lead || '—'} days</td>
        <td>${can && html`<${UI.Btn} small kind="ghost" icon="ph-trash" onClick=${() => setRows(rows.filter((_, j) => j !== i))} />`}</td></tr>`)}</tbody></table>
      ${!rows.length && html`<p class="muted">No vendors — ${it.kit ? 'kits are built in-house' : it.packOf ? 'repacked in-house' : 'add one'}.</p>`}
      <${UI.Callout} keep kind="warn"><b>On hold · Sprint 7.</b> Preview only. Chemico is holding allowed vendors until it is clearer how P21 handles vendors; it moves to Vendor maintenance (Sprint 7). The primary vendor comes from the ERP.<//>
      <${UI.Callout} kind="info">Sage has one receive UOM per item, so the primary vendor’s UOM must match it today. P21 allows one per vendor per item.<//>
    <//>`;
  }
  function NotesTab({ it }) {
    const [f, setF] = useState({ text: '', popup: true, file: '' });
    const can = Q.can('itemEdit');
    const notes = it.notes || [];
    return html`<${UI.Section} title="Item notes" kicker="Pop-up notes show on receiving, moves, issues and orders for this item">
      ${notes.map((n, i) => html`<div class="panel tight" style=${{ marginBottom: '8px' }}><div class="row"><b>${n.popup ? 'Pop-up note' : 'Note'}</b>${n.popup && html`<${UI.Tag} kind="warn">Pops up<//>`}<span class="spacer"></span><span class="muted small">${n.by} · ${n.at}</span>${can && html`<${UI.Btn} small kind="ghost" icon="ph-trash" onClick=${() => UI.act(A.removeItemNote(it.id, i), 'Note removed')} />`}</div><div>${n.text}</div>${n.file && html`<div class="small muted"><i class="ph ph-paperclip"></i> ${n.file}</div>`}</div>`)}
      ${!notes.length && html`<div class="muted">No notes yet.</div>`}
      ${can && html`<div class="panel tight flat"><div class="form-grid">
        <${UI.Field} label="Note" req span2><${UI.Text} value=${f.text} onChange=${(v) => setF({ ...f, text: v })} placeholder="Handling instruction, customer requirement…" /><//>
        <${UI.Field} label="Attached file name" hint="Prototype keeps the name only"><${UI.Input} value=${f.file} onChange=${(v) => setF({ ...f, file: v })} placeholder="SDS-1002 rev 7.pdf" /><//>
      </div><div class="row"><${UI.Check} checked=${f.popup} onChange=${(v) => setF({ ...f, popup: v })} label="Pop up when this item is used" /><span class="spacer"></span><${UI.Btn} kind="primary" icon="ph-plus" onClick=${() => { if (UI.act(A.addItemNote(it.id, f), 'Note added').ok) setF({ text: '', popup: true, file: '' }); }}>Add note<//></div></div>`}
    <//>`;
  }
  function LimitsTab({ it }) {
    const can = Q.can('itemEdit');
    const [f, setF] = useState({ site: Q.siteId(), perOrder: '', perPeriod: '', days: 30 });
    const lim = it.limits || {};
    return html`<${UI.Section} title="Customer order limits" kicker="The most a site's users may order of this item — per order and per rolling period">
      <table class="table"><thead><tr><th>Site</th><th class="right">Max per order</th><th class="right">Max per period</th><th class="right">Period (days)</th><th class="right">Ordered in period</th><th></th></tr></thead><tbody>
      ${Object.entries(lim).map(([s, l]) => html`<tr><td>${Q.site(s).short}</td><td class="right num">${l.perOrder || '—'}</td><td class="right num">${l.perPeriod || '—'}</td><td class="right num">${l.days}</td><td class="right num">${U.qty(Q.orderedInPeriod(s, it.id, l.days))} ${it.uom}</td><td>${can && html`<${UI.Btn} small kind="ghost" icon="ph-trash" onClick=${() => UI.act(A.setOrderLimit(it.id, s, null), 'Limit removed')} />`}</td></tr>`)}
      ${!Object.keys(lim).length && html`<tr><td colspan="6" class="muted">No limits — users can order any quantity.</td></tr>`}</tbody></table>
      ${can && html`<div class="panel tight flat"><div class="form-grid">
        <${UI.Field} label="Site"><${UI.Select} value=${f.site} onChange=${(v) => setF({ ...f, site: v })} options=${S.db.sites.map((s) => ({ v: s.id, l: s.short }))} /><//>
        <${UI.Field} label=${'Max per order (' + it.uom + ')'}><${UI.Num} step="1" value=${f.perOrder} onChange=${(v) => setF({ ...f, perOrder: v })} /><//>
        <${UI.Field} label=${'Max per period (' + it.uom + ')'}><${UI.Num} step="1" value=${f.perPeriod} onChange=${(v) => setF({ ...f, perPeriod: v })} /><//>
        <${UI.Field} label="Period (days)"><${UI.Num} step="1" value=${f.days} onChange=${(v) => setF({ ...f, days: v })} /><//>
      </div><div class="row end"><${UI.Btn} kind="primary" icon="ph-floppy-disk" onClick=${() => UI.act(A.setOrderLimit(it.id, f.site, f), 'Limit saved')}>Save limit<//></div></div>`}
    <//>`;
  }
  function AliasTab({ it }) {
    const [f, setF] = useState({ site: Q.siteId(), part: '', desc: '', uom: it.uom, dept: '' });
    const can = Q.can('itemEdit');
    const add = () => { if (!f.part) return CMIS.toast('Enter the customer part number', 'bad'); if (S.db.items.some((x) => x.aliases.some((a) => Q.programOf(a.site).id === Q.programOf(f.site).id && a.part === f.part))) return CMIS.toast(`That customer item code is already used in program ${Q.programOf(f.site).name}`, 'bad'); const x = U.clone(it); x.aliases.push({ ...f }); UI.act(A.saveItem(x), 'Customer part added · searchable and scannable'); setF({ ...f, part: '', desc: '' }); };
    return html`<${UI.Section} title="Customer part numbers" kicker="Customers search, scan and order by their own part numbers · a code is unique within its program">
      <table class="table"><thead><tr><th>Program · site</th><th>Customer part #</th><th>Customer description</th><th>UOM</th><th>Default department</th><th></th></tr></thead>
      <tbody>${it.aliases.map((a, i) => html`<tr><td>${Q.programOf(a.site).name} · ${Q.site(a.site).short}</td><td class="mono">${a.part}</td><td>${a.desc}</td><td>${a.uom}</td><td>${a.dept || '—'}</td><td>${can && html`<${UI.Btn} small kind="ghost" icon="ph-trash" onClick=${() => { const x = U.clone(it); x.aliases.splice(i, 1); UI.act(A.saveItem(x), 'Removed'); }} />`}</td></tr>`)}
      ${!it.aliases.length && html`<tr><td colspan="6" class="muted">No customer part numbers yet.</td></tr>`}</tbody></table>
      ${can && html`<div class="panel tight flat"><div class="form-grid">
        <${UI.Field} label="Site"><${UI.Select} value=${f.site} onChange=${(v) => setF({ ...f, site: v })} options=${S.db.sites.map((s) => ({ v: s.id, l: s.short }))} /><//>
        <${UI.Field} label="Customer part #" req><${UI.Input} value=${f.part} onChange=${(v) => setF({ ...f, part: v })} placeholder=${Q.site(f.site).cp + '…'} /><//>
        <${UI.Field} label="Customer description"><${UI.Input} value=${f.desc} onChange=${(v) => setF({ ...f, desc: v })} /><//>
        <${UI.Field} label="Default department"><${UI.Select} value=${f.dept} placeholder="—" onChange=${(v) => setF({ ...f, dept: v })} options=${Q.site(f.site).depts} /><//>
      </div><div class="row end"><${UI.Btn} kind="primary" icon="ph-plus" onClick=${add}>Add customer part<//></div></div>`}
    <//>`;
  }
  function HazTab({ it }) {
    const [h, setH] = useState({ ...it.haz });
    const can = Q.can('itemEdit');
    const sphera = Q.modOn('sphera');
    return html`<${UI.Section} title="Hazmat and safety data" actions=${html`${sphera && html`<${UI.Btn} small icon="ph-cloud-arrow-down" onClick=${() => { const x = U.clone(it); x.haz = { ...h, sdsDate: CMIS.TODAY, sds: (h.sds || 'SDS-' + it.id.slice(3)).replace(/rev \d+/, (m) => 'rev ' + (+m.split(' ')[1] + 1)) }; setH(x.haz); A.saveItem(x); A.audit('Sphera', it.id, 'SDS and hazmat pulled from Sphera (simulated)'); CMIS.toast('Pulled latest SDS from Sphera (simulated)'); }}>Pull from Sphera<//>`}${can && html`<${UI.Btn} small kind="primary" onClick=${() => { const x = U.clone(it); x.haz = h; UI.act(A.saveItem(x), 'Hazmat data saved'); }}>Save<//>`}`}>
      ${!sphera && html`<${UI.Callout} kind="info">Sphera is off for ${Q.site().short}. Hazmat fields are kept by hand here; switch the Sphera module on in Site configuration to sync them.<//>`}
      <div class="form-grid">
        <${UI.Field} label="Hazard class"><${UI.Select} value=${h.cls} disabled=${!can} onChange=${(v) => setH({ ...h, cls: v })} options=${['None', 'Irritant', 'Flammable · Class 3', 'Flammable solid', 'Aerosol · Div 2.1', 'Corrosive · Class 8', 'Oxidizer · Class 5.1']} /><//>
        <${UI.Field} label="UN number"><${UI.Input} value=${h.un} disabled=${!can} onChange=${(v) => setH({ ...h, un: v })} /><//>
        <${UI.Field} label="Signal word"><${UI.Select} value=${h.signal} disabled=${!can} onChange=${(v) => setH({ ...h, signal: v })} options=${['—', 'Warning', 'Danger']} /><//>
        <${UI.Field} label="SDS reference"><${UI.Input} value=${h.sds} disabled=${!can} onChange=${(v) => setH({ ...h, sds: v })} /><//>
        <${UI.Field} label="SDS revision date"><${UI.Input} type="date" value=${h.sdsDate} disabled=${!can} onChange=${(v) => setH({ ...h, sdsDate: v })} /><//>
      </div>
      ${h.sdsDate && U.days(h.sdsDate, CMIS.TODAY) > 3 * 365 && html`<${UI.Callout} kind="warn">SDS is more than 3 years old — request a current revision.<//>`}
      <div class="row"><${UI.Btn} icon="ph-file-pdf" onClick=${() => UI.exportRows('pdf', `${it.id} SDS cover sheet`, [{ key: 'k', label: 'Field' }, { key: 'v', label: 'Value' }], [{ k: 'Item', v: `${it.id} ${it.name}` }, { k: 'Manufacturer', v: `${it.mfr} ${it.mpn}` }, { k: 'Hazard class', v: h.cls }, { k: 'UN', v: h.un }, { k: 'Signal word', v: h.signal }, { k: 'SDS', v: `${h.sds} · ${h.sdsDate}` }, { k: 'Storage', v: it.storage }], `SDS cover sheet · ${it.id}`)}>SDS cover sheet (PDF)<//></div>
    <//>`;
  }
  function StorageTab({ it }) {
    const site = Q.siteId();
    const ula = Q.modOn('ulaControls');
    const [appr, setAppr] = useState([...Q.approvedBins(it.id)]);
    const [add, setAdd] = useState('');
    const [mm, setMm] = useState(Object.fromEntries(Q.whs().map((w) => [w.id, [...Q.whMM(w.id, it.id)]])));
    const can = Q.can('mmEdit');
    return html`
      <${UI.Section} title="Warehouse min / max" kicker="Reorder uses available + on PO + in transit against min" actions=${can && html`<${UI.Btn} small kind="primary" onClick=${() => { for (const [w, [a, b]] of Object.entries(mm)) { const r = A.setWhMM(w, it.id, a, b); if (!r.ok) return CMIS.toast(r.msg, 'bad'); } CMIS.toast('Min / max saved'); }}>Save<//>`}>
        <table class="table"><thead><tr><th>Warehouse</th><th class="right">Available</th><th class="right">On PO</th><th class="right">Used · 30 d</th><th>Min</th><th>Max</th></tr></thead>
        <tbody>${Q.whs().map((w) => html`<tr><td>${w.id}<div class="muted small">${w.name}</div></td><td class="right num">${U.qty(Q.available(site, it.id, w.id))}</td><td class="right num">${U.qty(Q.onPO(site, it.id))}</td><td class="right num">${U.qty(Q.usage(site, it.id))}</td>
          <td><${UI.Num} step="1" disabled=${!can} value=${mm[w.id][0]} onChange=${(v) => setMm({ ...mm, [w.id]: [v, mm[w.id][1]] })} style=${{ width: '90px' }} /></td><td><${UI.Num} step="1" disabled=${!can} value=${mm[w.id][1]} onChange=${(v) => setMm({ ...mm, [w.id]: [mm[w.id][0], v] })} style=${{ width: '90px' }} /></td></tr>`)}</tbody></table>
      <//>
      ${ula ? html`<${UI.Section} title="Approved bins" kicker="ULA control. Receiving, putaway and every bin-to-bin move check this list — on the web and offline on the scanner." actions=${Q.can('binEdit') && html`<${UI.Btn} small kind="primary" onClick=${() => UI.act(A.setApproved(it.id, appr) || { ok: true }, 'Approved bins saved')}>Save<//>`}>
        <div class="row">${appr.map((b) => html`<span class="chipf">${b}${Q.can('binEdit') && html`<button onClick=${() => setAppr(appr.filter((x) => x !== b))} aria-label="Remove"><${UI.Icon} n="ph-x" s=${12} /></button>`}</span>`)}${!appr.length && html`<span class="muted">No approved bins — every move into a bin will need an override.</span>`}</div>
        ${Q.can('binEdit') && html`<div class="row"><${UI.Select} value=${add} placeholder="Add bin…" onChange=${setAdd} options=${UI.binOpts(site, (b) => !appr.includes(b.code) && !['Quarantine / inspection', 'Expired / waste staging', 'Receiving staging'].includes(b.type))} style=${{ maxWidth: '360px' }} /><${UI.Btn} icon="ph-plus" disabled=${!add} onClick=${() => { setAppr([...appr, add]); setAdd(''); }}>Add<//></div>`}
        <span class="muted small">Each bin sets its own item control: <b>Restricted</b> bins take approved items only; <b>Warning</b> bins accept others with a logged reason; <b>Free</b> bins take anything.</span>
      <//>` : html`<${UI.Callout} keep kind="info">Approved bins are a ULA control. Switch “ULA controls” on in Site configuration to use them at ${Q.site().short}.<//>`}`;
  }
  function ActivityTab({ it }) {
    const site = Q.siteId();
    const rows = Q.invAt(site).filter((r) => r.item === it.id);
    const tx = S.db.txns.filter((t) => t.site === site && t.item === it.id);
    return html`
      <${UI.Section} title="Where it is">
        <table class="table"><thead><tr><th>Bin</th><th>Lot</th><th>Expires</th><th class="right">Qty</th><th>Status</th></tr></thead>
        <tbody>${rows.map((r) => { const l = Q.lot(r.lot); return html`<tr class="click" onClick=${() => A.go('lots', r.lot)}><td>${r.bin}${Q.binHeld(site, r.bin) && html` <${UI.Tag} kind="m">Hold bin<//>`}</td><td><${UI.LotCell} sys=${r.lot} /></td><td class="num">${Q.expOf(l) || '—'}</td><td class="right num">${U.qty(r.qty)}</td><td><${UI.Tag} chip=${Q.lotStatus(l)} /></td></tr>`; })}
        ${!rows.length && html`<tr><td colspan="5" class="muted">No stock at ${Q.site().short}.</td></tr>`}</tbody></table>
      <//>
      <${UI.Section} title="Product activity" kicker="Every transaction for this item here">
        <${UI.DataTable} id=${'pa-' + it.id} rows=${tx} pageSize=${10} exportName=${it.id + ' activity'} cols=${[{ key: 'ts', label: 'Time' }, { key: 'type', label: 'Type', filter: 'select' }, { key: 'lot', label: 'Lot' }, { key: 'from', label: 'From' }, { key: 'to', label: 'To' }, { key: 'qty', label: 'Qty', align: 'right', text: (t) => U.qty(t.qty), sortVal: (t) => t.qty }, { key: 'user', label: 'User' }, { key: 'status', label: 'Status' }]} />
      <//>`;
  }
  CMIS.screen('items', { title: 'Items', icon: 'ph-package', kicker: 'Items', desc: 'Item master shared by all sites: ERP link, UOMs, vendors, customer part numbers, hazmat and storage. (Includes Sprint 1 item maintenance.)', render: Items });
  CMIS.ItemDrawer = ItemDrawer;

  /* ════════════════ KITS & REPACK ════════════════ */
  function Kits() {
    const site = Q.siteId();
    const [tab, setTab] = useState('kits');
    const [dlg, setDlg] = useState(null);
    const kits = S.db.items.filter((i) => i.kit);
    const packs = S.db.items.filter((i) => i.packOf);
    const hist = S.db.txns.filter((t) => t.site === site && ['Kit build', 'Kit consume', 'Part out', 'Downpack'].includes(t.type));
    const canDo = Q.can('kitBuild');
    return html`
      <${UI.Tabs} value=${tab} onChange=${setTab} tabs=${[{ k: 'kits', l: 'Kits', icon: 'ph-package', n: kits.length }, { k: 'repack', l: 'Downpacking', icon: 'ph-arrows-split', n: packs.length }, { k: 'hist', l: 'History', icon: 'ph-clock-counter-clockwise', n: hist.length }]} />
      ${tab === 'kits' && html`<div class="grid g2">${kits.map((k) => { const can = Math.min(...k.comps.map((c) => Math.floor(Q.available(site, c.item) / c.qty))); return html`
        <${UI.Panel} title=${`${k.id} · ${k.name}`} actions=${canDo && html`<${UI.Btn} small onClick=${() => setDlg({ t: 'part', k })} disabled=${!Q.onHand(site, k.id)}>Part out<//><${UI.Btn} small kind="primary" onClick=${() => setDlg({ t: 'build', k })} disabled=${!can}>Build<//>`}>
          <div class="grid g3"><${UI.Stat} label="Kits on hand" value=${U.qty(Q.onHand(site, k.id))} /><${UI.Stat} label="Can build now" value=${can} sub="From available components" /></div>
          <table class="table"><thead><tr><th>Component</th><th class="right">Per kit</th><th class="right">Available</th></tr></thead><tbody>${k.comps.map((c) => html`<tr><td><${UI.ItemCell} id=${c.item} /></td><td class="right num">${c.qty}</td><td class="right num">${U.qty(Q.available(site, c.item))}</td></tr>`)}</tbody></table>
          <span class="muted small">Building consumes components FEFO and gives the kit lot the earliest component expiry.</span>
        <//>`; })}</div>`}
      ${tab === 'repack' && html`<div class="grid g2">${packs.map((c) => { const p = Q.item(c.packOf.item); return html`
        <${UI.Panel} title=${`${c.id} · ${c.name}`} actions=${canDo && html`<${UI.Btn} small kind="primary" onClick=${() => setDlg({ t: 'down', c })} disabled=${!Q.available(site, p.id)}>Downpack<//>`}>
          <${UI.KV} rows=${[['Repacked from', `${p.id} · ${p.name}`], ['Conversion', `1 ${p.uom} → ${c.packOf.factor} × ${c.size} ${c.uom}`], ['Parent available', `${U.qty(Q.available(site, p.id))} ${p.uom}`], ['Repacked on hand', `${U.qty(Q.onHand(site, c.id))} ${c.uom}`]]} />
          <span class="muted small">The new lot keeps the manufacturer lot and expiry of the parent lot, and links back to it.</span>
        <//>`; })}</div>`}
      ${tab === 'hist' && html`<${UI.DataTable} id="kit-hist" rows=${hist} exportName="Kit and repack history" cols=${[{ key: 'ts', label: 'Time' }, { key: 'type', label: 'Type', filter: 'select' }, { key: 'item', label: 'Item', render: (t) => html`<${UI.ItemCell} id=${t.item} />` }, { key: 'lot', label: 'Lot' }, { key: 'from', label: 'From' }, { key: 'to', label: 'To' }, { key: 'qty', label: 'Qty', align: 'right', text: (t) => U.qty(t.qty) }, { key: 'user', label: 'User' }]} />`}
      ${dlg && dlg.t === 'build' && html`<${BuildKit} k=${dlg.k} onClose=${() => setDlg(null)} />`}
      ${dlg && dlg.t === 'part' && html`<${PartOut} k=${dlg.k} onClose=${() => setDlg(null)} />`}
      ${dlg && dlg.t === 'down' && html`<${Downpack} c=${dlg.c} onClose=${() => setDlg(null)} />`}
    `;
  }
  function BuildKit({ k, onClose }) {
    const site = Q.siteId();
    const [qty, setQty] = useState(1);
    const [bin, setBin] = useState(Q.approvedBins(k.id)[0] || '');
    const plan = k.comps.map((c) => ({ ...c, ...A.allocate(site, c.item, c.qty * (+qty || 0)) }));
    return html`<${UI.Dialog} wide title=${'Build ' + k.id} onClose=${onClose} actions=${html`<${UI.Btn} onClick=${onClose}>Cancel<//><${UI.Btn} kind="primary" onClick=${() => { if (UI.act(A.buildKit({ site, kit: k.id, qty, bin }), (r) => `Built ${qty} kit(s) · lot ${r.lot.sys}`).ok) onClose(); }}>Build kits<//>`}>
      <div class="form-grid"><${UI.Field} label="Kits to build" req><${UI.Num} step="1" min="1" value=${qty} onChange=${setQty} /><//><${UI.Field} label="Into bin" req><${UI.Select} value=${bin} placeholder="Choose…" onChange=${setBin} options=${UI.binOpts(site, (b) => !Q.binHeld(site, b.code))} /><//></div>
      <h5 style=${{ margin: 0 }}>Components picked (FEFO)</h5>
      <table class="table"><thead><tr><th>Component</th><th>From bin</th><th>Lot</th><th class="right">Qty</th></tr></thead><tbody>
        ${plan.flatMap((p) => [...p.picks.map((pk) => html`<tr><td>${p.item}</td><td>${pk.bin}</td><td>${UI.lotLabel(pk.lot)}</td><td class="right num">${U.qty(pk.qty)}</td></tr>`), p.short > 0 && html`<tr><td>${p.item}</td><td colspan="3"><${UI.Tag} kind="bad">Short ${U.qty(p.short)}<//></td></tr>`])}
      </tbody></table>
    <//>`;
  }
  function PartOut({ k, onClose }) {
    const site = Q.siteId();
    const rows = Q.invAt(site).filter((r) => r.item === k.id);
    const [src, setSrc] = useState(rows[0] ? rows[0].bin + '|' + rows[0].lot : '');
    const [qty, setQty] = useState(1);
    const [to, setTo] = useState('');
    const [from, lot] = src.split('|');
    return html`<${UI.Dialog} title=${'Part out ' + k.id} sub="Break kits back into their components" onClose=${onClose} actions=${html`<${UI.Btn} onClick=${onClose}>Cancel<//><${UI.Btn} kind="primary" onClick=${() => { if (UI.act(A.partOut({ site, kit: k.id, lot, from, qty, toBin: to }), 'Kits broken into components').ok) onClose(); }}>Part out<//>`}>
      <${UI.Field} label="Kits from"><${UI.Select} value=${src} onChange=${setSrc} options=${UI.stockOpts(site, k.id)} /><//>
      <div class="form-grid"><${UI.Field} label="How many kits"><${UI.Num} step="1" value=${qty} onChange=${setQty} /><//><${UI.Field} label="Components into bin" req><${UI.Select} value=${to} placeholder="Choose…" onChange=${setTo} options=${UI.binOpts(site, (b) => !Q.binHeld(site, b.code))} /><//></div>
      <span class="muted small">Returns ${k.comps.map((c) => `${c.qty * (+qty || 0)} × ${c.item}`).join(', ')} to their original lots.</span>
    <//>`;
  }
  function Downpack({ c, onClose }) {
    const site = Q.siteId();
    const p = Q.item(c.packOf.item);
    const rows = Q.invAt(site).filter((r) => r.item === p.id && Q.rowAvail(r));
    const [src, setSrc] = useState(rows[0] ? rows[0].bin + '|' + rows[0].lot : '');
    const [qty, setQty] = useState(1);
    const [to, setTo] = useState('');
    const [from, lot] = src.split('|');
    return html`<${UI.Dialog} title=${'Downpack into ' + c.id} sub=${`${p.id} → ${c.id}`} onClose=${onClose} actions=${html`<${UI.Btn} onClick=${onClose}>Cancel<//><${UI.Btn} kind="primary" onClick=${() => { if (UI.act(A.downpack({ site, child: c.id, lot, from, parentQty: qty, toBin: to }), (r) => `Repacked · new lot ${r.lot.sys}`).ok) onClose(); }}>Downpack<//>`}>
      <${UI.Field} label=${'Parent stock (' + p.uom + ')'}><${UI.Select} value=${src} onChange=${setSrc} options=${UI.stockOpts(site, p.id).filter((o) => rows.some((r) => r.bin + '|' + r.lot === o.v))} /><//>
      <div class="form-grid"><${UI.Field} label=${'Quantity of ' + p.uom} hint=${`Makes ${U.qty((+qty || 0) * c.packOf.factor)} ${c.uom}`}><${UI.Num} value=${qty} onChange=${setQty} /><//><${UI.Field} label="Into bin" req><${UI.Select} value=${to} placeholder="Choose…" onChange=${setTo} options=${UI.binOpts(site, (b) => !Q.binHeld(site, b.code))} /><//></div>
    <//>`;
  }
  CMIS.screen('kits', { title: 'Kits & repack', icon: 'ph-cube', kicker: 'Items', desc: 'Build kits from components, part them out, and downpack bulk containers into smaller units — lots and expiry carried through.', render: Kits });

  /* ════════════════ BINS ════════════════ */
  const TYPE_RULES = { 'Flammable cabinet': 'Class 3 liquids · max 60 gal per cabinet', Shelf: 'Non-hazardous and sealed goods', 'Aerosol cage': 'Aerosols only · Div 2.1', 'Cold storage': '2–8 °C · temperature logged', Freezer: '−40 °C · frozen sealants', Floor: 'Drums and pails', 'Quarantine / inspection': 'On hold — not available to pick, order or transfer for use. Release needs a reason and is audited.', 'Expired / waste staging': 'On hold — leaves only by recertification (new expiry) or discard.', 'Receiving staging': 'Received, not yet put away. Counts as available; moved to its final bin with a putaway.' };
  CMIS.TYPE_RULES = TYPE_RULES;
  function Bins({ param }) {
    const site = Q.siteId();
    const [tab, setTab] = useState('bins');
    const [open, setOpen] = useState(param || null);
    const [edit, setEdit] = useState(null);
    const [print, setPrint] = useState(null);
    const bins = Q.bins(site);
    const tags = Q.modOn('binTags');
    const ula = Q.modOn('ulaControls');
    const under = ula ? bins.filter((b) => Q.binMM(site, b.code)).map((b) => { const oh = U.sum(Q.invAt(site).filter((r) => r.bin === b.code), (r) => r.qty); const [mn, mx] = Q.binMM(site, b.code); return { b, oh, mn, mx }; }).filter((x) => x.oh < x.mn) : [];
    return html`
      <${UI.Tabs} value=${tab} onChange=${setTab} tabs=${[{ k: 'bins', l: 'Bins', icon: 'ph-archive', n: bins.length }, ...(ula ? [{ k: 'under', l: 'Bins under minimum', icon: 'ph-arrow-down', n: under.length }] : []), { k: 'types', l: 'Bin types & rules', icon: 'ph-list-checks' }]} />
      ${tab === 'bins' && html`<${UI.DataTable} id="bins" rows=${bins} rowKey=${(b) => b.code} onRow=${(b) => setOpen(b.code)} selected=${open} exportName="Bins" placeholder="Search bin, barcode, department"
        tools=${html`<${UI.Btn} icon="ph-printer" onClick=${() => setPrint(bins)}>Print labels<//>${Q.can('binEdit') && html`<${UI.Btn} kind="primary" icon="ph-plus" onClick=${() => setEdit('new')}>New bin<//>`}`}
        cols=${[
          { key: 'code', label: 'Bin', render: (b) => html`<b>${b.code}</b>` },
          { key: 'wh', label: 'Warehouse', filter: 'select' },
          { key: 'area', label: 'Area' , opt: true }, { key: 'section', label: 'Section' , opt: true }, { key: 'level', label: 'Level' , opt: true },
          { key: 'type', label: 'Type', filter: 'select' },
          { key: 'control', label: 'Item control', text: (b) => Q.binControl(site, b.code), filter: 'select' },
          { key: 'dept', label: 'Department', filter: 'select', text: (b) => b.dept || '' },
          { key: 'cc', label: 'Cost center', text: (b) => b.cc || '', hide: !ula && !tags },
          ...(tags ? [{ key: 'pou', label: 'Point of use', text: (b) => b.tags.pou || '' }, { key: 'rfid', label: 'RFID tag', text: (b) => b.tags.rfid || '', hide: true }] : []),
          { key: 'hold', label: 'Holds', text: (b) => (Q.binHeld(site, b.code) ? 'Hold' : '') , render: (b) => Q.binHeld(site, b.code) && html`<${UI.Tag} kind="m">Hold<//>` },
          { key: 'oh', label: 'On hand', align: 'right', text: (b) => U.qty(U.sum(Q.invAt(site).filter((r) => r.bin === b.code), (r) => r.qty)), sortVal: (b) => U.sum(Q.invAt(site).filter((r) => r.bin === b.code), (r) => r.qty) },
          ...(ula ? [{ key: 'mm', label: 'Min / max', text: (b) => (Q.binMM(site, b.code) || []).join(' / ') }] : []),
          { key: 'last', label: 'Last counted', text: (b) => S.db.lastCount[site + '|' + b.code] || '—', opt: true },
          { key: 'barcode', label: 'Barcode', hide: true },
        ]} />`}
      ${tab === 'under' && html`<${UI.Section} kicker="Suggested quantity refills to max">
        <table class="table"><thead><tr><th>Bin</th><th>Department</th><th>Items</th><th class="right">On hand</th><th>Min / max</th><th class="right">Suggested</th></tr></thead>
        <tbody>${under.map((x) => html`<tr><td><b>${x.b.code}</b></td><td>${x.b.dept}</td><td>${[...new Set(Q.invAt(site).filter((r) => r.bin === x.b.code).map((r) => r.item))].join(', ') || Object.entries(S.db.approved).filter(([, v]) => v.includes(x.b.code)).map(([k]) => k).join(', ') || '—'}</td><td class="right num">${U.qty(x.oh)}</td><td>${x.mn} / ${x.mx}</td><td class="right num"><b>${U.qty(x.mx - x.oh)}</b></td></tr>`)}
        ${!under.length && html`<tr><td colspan="6" class="muted">Every bin is at or above its minimum.</td></tr>`}</tbody></table>
        ${under.length > 0 && Q.can('po') && html`<div class="row"><${UI.Btn} kind="primary" icon="ph-shopping-cart" onClick=${() => A.go('reorder')}>Reorder these (keeps the bin on each PO line)<//></div>`}
      <//>`}
      ${tab === 'types' && html`<${UI.Callout} keep kind="info">Each bin type says what its stock counts as. Changing a flag recalculates on-hand and available for every bin of that type, at every site.<//>
        <div class="dt-wrap"><table class="table" id="bintype-flags"><thead><tr><th>Bin type</th><th>Rule</th><th class="right">Bins here</th><th>Counts as on hand</th><th>Available to pick</th><th>Can move out</th><th>Can receive into</th></tr></thead><tbody>
        ${Object.entries(TYPE_RULES).map(([t, r]) => { const fl = Q.binFlags(t); const can = Q.can('binEdit'); return html`<tr data-type=${t}><td><b>${t}</b></td><td class="small">${r}</td><td class="right num">${bins.filter((b) => b.type === t).length}</td>
          ${['onHand', 'avail', 'transfer', 'receive'].map((k) => html`<td><${UI.Switch} on=${fl[k]} disabled=${!can} title=${k} onClick=${() => UI.act(A.setBinFlag(t, k, !fl[k]), `${t}: rule updated`)} /></td>`)}</tr>`; })}
        </tbody></table></div>`}
      ${open && Q.bin(site, open) && html`<${BinDrawer} code=${open} onClose=${() => setOpen(null)} onEdit=${() => setEdit(open)} onPrint=${() => setPrint([Q.bin(site, open)])} />`}
      ${edit && html`<${BinForm} code=${edit === 'new' ? null : edit} onClose=${() => setEdit(null)} />`}
      ${print && html`<${CMIS.LabelSheet} kind="bin" rows=${print} onClose=${() => setPrint(null)} />`}
    `;
  }
  function BinDrawer({ code, onClose, onEdit, onPrint }) {
    const site = Q.siteId();
    const b = Q.bin(site, code);
    const rows = Q.invAt(site).filter((r) => r.bin === code);
    const allowed = Object.entries(S.db.approved).filter(([, v]) => v.includes(code)).map(([k]) => k);
    return html`<${UI.Drawer} title=${'Bin ' + code} sub=${`${b.wh} · ${b.type}${b.dept ? ' · ' + b.dept : ''}`} onClose=${onClose} tags=${Q.binHeld(site, code) && html`<${UI.Tag} kind="m">Hold bin<//>`}
      actions=${html`<${UI.Btn} icon="ph-printer" onClick=${onPrint}>Label<//>${Q.can('binEdit') && html`<${UI.Btn} icon="ph-pencil-simple" onClick=${onEdit}>Edit<//>`}`}>
      <${UI.KV} rows=${[['Location', `Area ${b.area} · section ${b.section || '—'} · level ${b.level || '—'}${b.pos ? ' · position ' + b.pos : ''}`], ['Barcode', html`<span class="mono">${b.barcode}</span>`], ['Rule', TYPE_RULES[b.type] || '—'], ['Item control', { Free: 'Free for all', Restricted: 'Restricted · approved items only', Warning: 'Warning · others allowed with a reason, logged' }[Q.binControl(b.site, b.code)]], ['Department / cost center', `${b.dept || '—'} · ${b.cc || '—'}`], ['Last counted', S.db.lastCount[site + '|' + code] || 'Never'], Q.modOn('ulaControls') && ['Approved items', allowed.join(', ') || 'None'], Q.binMM(site, code) && ['Bin min / max', Q.binMM(site, code).join(' / ')], ...(Object.keys(b.tags || {}).length ? Object.entries(b.tags).map(([k, v]) => [{ pou: 'Point of use', shop: 'Shop', rfid: 'RFID tag', temp: 'Temperature' }[k] || k, v]) : [])]} />
      <${UI.Section} title="Contents">
        <table class="table"><thead><tr><th>Item</th><th>Lot</th><th>Expires</th><th class="right">Qty</th></tr></thead><tbody>${rows.map((r) => html`<tr><td><${UI.ItemCell} id=${r.item} /></td><td><${UI.LotCell} sys=${r.lot} /></td><td class="num">${Q.expOf(Q.lot(r.lot)) || '—'}</td><td class="right num">${U.qty(r.qty)}</td></tr>`)}${!rows.length && html`<tr><td colspan="4" class="muted">Empty.</td></tr>`}</tbody></table>
      <//>
    <//>`;
  }
  function BinForm({ code, onClose }) {
    const site = Q.siteId();
    const isNew = !code;
    const [f, setF] = useState(isNew ? { site, wh: Q.whs()[0].id, code: '', area: '', section: '', level: '', pos: '', type: 'Shelf', dept: '', cc: '', tags: {}, active: true, control: '' } : { control: '', ...U.clone(Q.bin(site, code)) });
    const set = (k) => (v) => setF({ ...f, [k]: v });
    const gen = () => [f.area, f.section, f.level, f.pos].filter(Boolean).join('-');
    return html`<${UI.Dialog} wide title=${isNew ? 'New bin' : 'Edit bin ' + code} onClose=${onClose} actions=${html`<${UI.Btn} onClick=${onClose}>Cancel<//><${UI.Btn} kind="primary" onClick=${() => { const b = { ...f, code: f.code || gen() }; if (!b.code) return CMIS.toast('Enter area / section / level or a bin code', 'bad'); if (UI.act(A.saveBin(b, isNew), 'Bin saved').ok) onClose(); }}>Save bin<//>`}>
      <div class="form-grid">
        <${UI.Field} label="Warehouse"><${UI.Select} value=${f.wh} disabled=${!isNew} onChange=${set('wh')} options=${Q.whs().map((w) => ({ v: w.id, l: w.id + ' · ' + w.name }))} /><//>
        <${UI.Field} label="Area" req><${UI.Input} value=${f.area} disabled=${!isNew} onChange=${set('area')} placeholder="A" /><//>
        <${UI.Field} label="Section"><${UI.Input} value=${f.section} disabled=${!isNew} onChange=${set('section')} placeholder="01" /><//>
        <${UI.Field} label="Level"><${UI.Input} value=${f.level} disabled=${!isNew} onChange=${set('level')} placeholder="01" /><//>
        <${UI.Field} label="Position"><${UI.Input} value=${f.pos} disabled=${!isNew} onChange=${set('pos')} /><//>
        <${UI.Field} label="Bin code" hint=${'Built from the parts: ' + (gen() || '—')}><${UI.Input} value=${f.code} disabled=${!isNew} onChange=${set('code')} placeholder=${gen()} /><//>
        <${UI.Field} label="Bin type"><${UI.Select} value=${f.type} onChange=${set('type')} options=${Object.keys(TYPE_RULES)} /><//>
        <${UI.Field} label="Department"><${UI.Select} value=${f.dept} placeholder="—" onChange=${set('dept')} options=${Q.site().depts} /><//>
        <${UI.Field} label="Cost center"><${UI.Select} value=${f.cc} placeholder="—" onChange=${set('cc')} options=${Q.cc().map((c) => ({ v: c.code, l: c.code + ' · ' + c.name }))} /><//>
        <${UI.Field} label="Item control" hint="Which items may enter this bin — receipts, moves, transfers and count-ups"><${UI.Select} value=${f.control || Q.binControl(site, f.code || '__new__')} onChange=${set('control')} options=${[{ v: 'Free', l: 'Free for all' }, { v: 'Restricted', l: 'Restricted · approved items only' }, { v: 'Warning', l: 'Warning · others allowed with a reason, logged' }]} /><//>
      </div>
      <span class="muted small">${TYPE_RULES[f.type]}</span>
      ${Q.modOn('binTags') && html`<h5 style=${{ margin: 0 }}>Bin tags · point of use</h5><div class="form-grid">
        ${[['pou', 'Point of use'], ['shop', 'Shop'], ['rfid', 'RFID tag'], ['temp', 'Temperature']].map(([k, l]) => html`<${UI.Field} label=${l}><${UI.Input} value=${f.tags[k] || ''} onChange=${(v) => setF({ ...f, tags: { ...f.tags, [k]: v } })} /><//>`)}
      </div>`}
    <//>`;
  }
  CMIS.screen('bins', { title: 'Bins', icon: 'ph-archive', kicker: 'Items', desc: 'Storage locations by area, section and level, with barcodes, types, departments and point-of-use tags.', render: Bins });

  /* ════════════════ LOTS ════════════════ */
  function Lots({ param }) {
    const site = Q.siteId();
    const [open, setOpen] = useState(param && Q.lot(param) ? param : null);
    const [onlyStock, setOnlyStock] = useState(true);
    const [fields, setFields] = useState(false);
    const lots = S.db.lots.filter((l) => l.site === site && (!onlyStock || Q.onHandLot(l.sys) > 0));
    return html`
      <${UI.DataTable} id="lots" rows=${lots} rowKey=${(l) => l.sys} onRow=${(l) => setOpen(l.sys)} selected=${open} exportName="Lots" placeholder="Search system lot, manufacturer lot, item"
        tools=${html`<${UI.Check} checked=${onlyStock} onChange=${setOnlyStock} label="Only lots with stock" />${Q.can('lotEdit') && html`<${UI.Btn} icon="ph-sliders" onClick=${() => setFields(true)}>Lot fields<//>`}`}
        cols=${[
          { key: 'sys', label: 'System lot', render: (l) => html`<b class="num">${l.sys}</b>` },
          { key: 'mfrLot', label: 'Mfr lot' },
          { key: 'item', label: 'Item', filter: 'select', render: (l) => html`<${UI.ItemCell} id=${l.item} />` },
          { key: 'recv', label: 'Received' , opt: true },
          { key: 'dis', label: 'Days in system', align: 'right', text: (l) => U.days(l.recv, CMIS.TODAY), sortVal: (l) => U.days(l.recv, CMIS.TODAY) },
          { key: 'mfg', label: 'Manufactured', hide: true },
          { key: 'mfrExp', label: 'Mfr expiry' },
          { key: 'custExp', label: 'Customer expiry', text: (l) => l.custExp || '—' },
          { key: 'dte', label: 'Days to expiry', align: 'right', text: (l) => { const d = U.days(CMIS.TODAY, Q.expOf(l)); return d == null ? '—' : d; }, sortVal: (l) => U.days(CMIS.TODAY, Q.expOf(l)) ?? 99999 },
          { key: 'test', label: 'Test', text: (l) => (l.test ? `${l.test} · ${l.result}` : l.result), hide: true },
          { key: 'owner', label: 'Ownership', filter: 'select', opt: true },
          { key: 'cost', label: 'Unit cost', align: 'right', text: (l) => U.money(l.cost), hide: true },
          { key: 'oh', label: 'On hand', align: 'right', text: (l) => U.qty(Q.onHandLot(l.sys)), sortVal: (l) => Q.onHandLot(l.sys) },
          { key: 'st', label: 'Status', text: (l) => Q.lotStatus(l).label, filter: 'select', render: (l) => html`<${UI.Tag} chip=${Q.lotStatus(l)} />` },
        ]} />
      ${open && html`<${LotDrawer} sys=${open} onClose=${() => setOpen(null)} />`}
      ${fields && html`<${LotFields} onClose=${() => setFields(false)} />`}
    `;
  }
  function LotFields({ onClose }) {
    const [name, setName] = useState('');
    return html`<${UI.Dialog} title="Lot expansion fields" sub="Extra fields every lot carries (all sites)" onClose=${onClose} actions=${html`<${UI.Btn} kind="primary" onClick=${onClose}>Done<//>`}>
      ${S.db.lotFields.map((f) => html`<div class="row"><${UI.Icon} n="ph-text-aa" /><span>${f.label}</span></div>`)}
      <div class="row"><${UI.Input} value=${name} onChange=${setName} placeholder="New field, e.g. Batch viscosity" /><${UI.Btn} icon="ph-plus" disabled=${!name.trim()} onClick=${() => { S.db.lotFields.push({ key: 'f' + Date.now(), label: name.trim() }); A.audit('Config change', 'Lots', 'Lot field added: ' + name.trim()); CMIS.commit(); setName(''); }}>Add field<//></div>
    <//>`;
  }
  function LotDrawer({ sys, onClose }) {
    const l = Q.lot(sys);
    const [edit, setEdit] = useState(false);
    const [hold, setHold] = useState(false);
    const [print, setPrint] = useState(false);
    if (!l) return null;
    const it = Q.item(l.item);
    const where = S.db.inv.filter((r) => r.lot === sys && r.qty > 0);
    // full history: this lot, its parent (transfer/downpack), and its children
    const family = [sys, l.parent, ...S.db.lots.filter((x) => x.parent === sys).map((x) => x.sys)].filter(Boolean);
    const hist = S.db.txns.filter((t) => family.includes(t.lot)).sort((a, b) => U.cmp(b.ts, a.ts));
    return html`<${UI.Drawer} wide title=${`Lot ${sys}`} sub=${`${it.id} · ${it.name} · manufacturer lot ${l.mfrLot}`} onClose=${onClose} tags=${html`<${UI.Tag} chip=${Q.lotStatus(l)} /><${UI.Tag} kind="neutral">${l.owner}<//>`}
      actions=${html`<${UI.Btn} icon="ph-printer" onClick=${() => setPrint(true)}>Label<//>${Q.can('hold') && html`<${UI.Btn} icon=${l.hold ? 'ph-lock-open' : 'ph-lock'} onClick=${() => setHold(true)}>${l.hold ? 'Release hold' : 'Place hold'}<//>`}${Q.can('lotEdit') && html`<${UI.Btn} icon="ph-pencil-simple" onClick=${() => setEdit(true)}>Update<//>`}`}>
      ${l.hold && html`<${UI.Callout} kind="bad">On hold: ${l.hold}. Not available to pick, order, issue or transfer for use.<//>`}
      <div class="grid g4">
        <${UI.Stat} label="On hand" value=${U.qty(Q.onHandLot(sys))} sub=${it.uom} />
        <${UI.Stat} label="Days in system" value=${U.days(l.recv, CMIS.TODAY)} sub=${'Received ' + l.recv} />
        <${UI.Stat} label="Days to expiry" value=${Q.expOf(l) ? U.days(CMIS.TODAY, Q.expOf(l)) : '—'} sub=${Q.expOf(l) ? 'Uses ' + it.expRule.toLowerCase() : 'No expiry'} />
        <${UI.Stat} label="Unit cost" value=${U.money(l.cost)} sub=${l.cost > 0 ? 'From PO line' : '$0 — fix before ERP posting'} color=${l.cost > 0 ? null : 'oklch(0.46 0.16 25)'} />
      </div>
      <${UI.KV} rows=${[['Date of manufacture', l.mfg], ['Manufacturer expiry', l.mfrExp], ['Customer expiry', l.custExp], ['Test date / result', `${l.test || '—'} · ${l.result}`], ['Received from', l.ref || '—'], l.parent && ['Parent lot', html`<a href="#" onClick=${(e) => { e.preventDefault(); A.go('lots', l.parent); }}>${l.parent}</a>`], ...S.db.lotFields.map((f) => [f.label, (l.extra || {})[f.key]]), l.components && ['Kit components', l.components.map((c) => `${c.item} lot ${c.lot}`).join(' · ')], l.recert && ['Recertified', l.recert.map((r) => `${r.ts.slice(0, 10)}: ${r.from} → ${r.to}`).join(' · ')]]} />
      ${l.serials && l.serials.length > 0 && html`<${UI.Section} title="Serial numbers"><table class="table"><thead><tr><th>Serial</th><th>Bin</th><th>Status</th></tr></thead><tbody>${l.serials.map((s) => html`<tr><td class="mono">${s.sn}</td><td>${s.bin}</td><td>${s.status}</td></tr>`)}</tbody></table><//>`}
      <${UI.Section} title="Where it is now"><table class="table"><thead><tr><th>Site</th><th>Bin</th><th class="right">Qty</th></tr></thead><tbody>${where.map((r) => html`<tr><td>${Q.site(r.site).short}</td><td>${r.bin}${Q.binHeld(r.site, r.bin) && html` <${UI.Tag} kind="m">Hold bin<//>`}</td><td class="right num">${U.qty(r.qty)}</td></tr>`)}${!where.length && html`<tr><td colspan="3" class="muted">Fully consumed.</td></tr>`}</tbody></table><//>
      <${UI.Section} title="Full lot history" kicker="Includes parent and child lots (transfers, repacks)"><${UI.DataTable} id=${'lh-' + sys} rows=${hist} pageSize=${10} exportName=${'Lot ' + sys + ' history'} cols=${[{ key: 'ts', label: 'Time' }, { key: 'type', label: 'Type' }, { key: 'lot', label: 'Lot' }, { key: 'from', label: 'From' }, { key: 'to', label: 'To' }, { key: 'qty', label: 'Qty', align: 'right', text: (t) => U.qty(t.qty) }, { key: 'user', label: 'User' }, { key: 'status', label: 'Status' }]} /><//>
      <${UI.Section} title="Change log" kicker="Expiry, test and hold changes — with reason">
        ${(l.log || []).slice().reverse().map((g) => html`<div class="row top nowrap" style=${{ fontSize: '14px' }}><span class="muted num" style=${{ width: '120px' }}>${g.ts}</span><span><b>${g.user}</b> · ${g.diffs.join(' · ')}<div class="muted small">Reason: ${g.reason}</div></span></div>`)}
        ${!(l.log || []).length && html`<span class="muted">No changes since receipt.</span>`}
      <//>
      ${edit && html`<${LotEdit} l=${l} onClose=${() => setEdit(false)} />`}
      ${hold && html`<${UI.Confirm} title=${l.hold ? 'Release hold on ' + sys : 'Place hold on ' + sys} body=${l.hold ? 'The lot becomes available again.' : 'The lot will not be available to pick, order, issue or transfer for use.'} reason okLabel=${l.hold ? 'Release' : 'Place hold'} onOk=${(r) => UI.act(A.setHold(sys, r), l.hold ? 'Hold released' : 'Lot on hold')} onClose=${() => setHold(false)} />`}
      ${print && html`<${CMIS.LabelSheet} kind="lot" rows=${[l]} onClose=${() => setPrint(false)} />`}
    <//>`;
  }
  function LotEdit({ l, onClose }) {
    const [f, setF] = useState({ mfg: l.mfg, mfrExp: l.mfrExp, custExp: l.custExp, test: l.test, result: l.result, owner: l.owner, ...Object.fromEntries(S.db.lotFields.map((x) => ['x_' + x.key, (l.extra || {})[x.key] || ''])) });
    const [reason, setReason] = useState('');
    const set = (k) => (v) => setF({ ...f, [k]: v });
    return html`<${UI.Dialog} wide title=${'Update lot ' + l.sys} sub="Every change is audited with your name, the time and the reason." onClose=${onClose} actions=${html`<${UI.Btn} onClick=${onClose}>Cancel<//><${UI.Btn} kind="primary" onClick=${() => {
      const extra = { ...(l.extra || {}) };
      S.db.lotFields.forEach((x) => (extra[x.key] = f['x_' + x.key]));
      const ch = { mfg: f.mfg, mfrExp: f.mfrExp, custExp: f.custExp, test: f.test, result: f.result, owner: f.owner };
      const extraChanged = JSON.stringify(extra) !== JSON.stringify(l.extra || {});
      if (extraChanged) { if (!reason) return CMIS.toast('A reason is required', 'bad'); l.extra = extra; }
      const r = A.updateLot(l.sys, ch, reason);
      if (!r.ok && !(extraChanged && r.msg === 'Nothing changed')) return CMIS.toast(r.msg, 'bad');
      if (extraChanged) { A.audit('Lot field change', l.sys, 'Lot fields updated', reason, l.site); CMIS.commit(); }
      CMIS.toast('Lot updated'); onClose();
    }}>Save change<//>`}>
      <div class="form-grid">
        <${UI.Field} label="Date of manufacture"><${UI.Input} type="date" value=${f.mfg} onChange=${set('mfg')} /><//>
        <${UI.Field} label="Manufacturer expiry"><${UI.Input} type="date" value=${f.mfrExp} onChange=${set('mfrExp')} /><//>
        <${UI.Field} label="Customer expiry"><${UI.Input} type="date" value=${f.custExp} onChange=${set('custExp')} /><//>
        <${UI.Field} label="Test date"><${UI.Input} type="date" value=${f.test} onChange=${set('test')} /><//>
        <${UI.Field} label="Test result"><${UI.Select} value=${f.result} onChange=${set('result')} options=${['Pass', 'Fail', 'Pending', 'N/A']} /><//>
        <${UI.Field} label="Ownership"><${UI.Select} value=${f.owner} onChange=${set('owner')} options=${['Chemico', 'Chemico (consigned)', 'Customer owned']} /><//>
        ${S.db.lotFields.map((x) => html`<${UI.Field} label=${x.label}><${UI.Input} value=${f['x_' + x.key]} onChange=${set('x_' + x.key)} /><//>`)}
      </div>
      <${UI.Field} label="Reason" req><${UI.Text} value=${reason} onChange=${setReason} placeholder="e.g. Retest passed, certificate CoA-4471" /><//>
    <//>`;
  }
  CMIS.screen('lots', { title: 'Lots', icon: 'ph-stack', kicker: 'Items', desc: 'Every receipt creates a system lot that carries the manufacturer lot, three dates, cost and ownership. Every change is audited.', render: Lots });
  CMIS.LotDrawer = LotDrawer;

  /* ════════════════ Label sheet (bins, lots, items) ════════════════ */
  CMIS.LabelSheet = function LabelSheet({ kind, rows, onClose }) {
    const card = (r) => {
      if (kind === 'bin') return html`<div class="lbl-card"><b style=${{ fontSize: '22px' }}>${r.code}</b><span class="small">${r.wh} · ${r.type}</span><div class="barcode"></div><span class="mono">${r.barcode}</span>${r.dept && html`<span class="small">${r.dept}${r.tags && r.tags.pou ? ' · ' + r.tags.pou : ''}</span>`}</div>`;
      const it = Q.item(r.item);
      return html`<div class="lbl-card"><b>${it.id} · ${it.name}</b><span class="small">System lot <b>${r.sys}</b> · mfr ${r.mfrLot}</span><span class="small">Expires ${Q.expOf(r) || '—'} · received ${r.recv}</span><div class="barcode"></div><span class="mono">${it.id}~${r.mfrLot}~${Q.expOf(r) || ''}</span><span class="small">${it.haz.cls !== 'None' ? '⚠ ' + it.haz.cls + ' · ' + it.haz.signal : ''}</span></div>`;
    };
    return html`<${UI.Dialog} xwide title=${`Print ${rows.length} ${kind} label(s)`} sub="2 × 1 in thermal labels. The lot barcode follows the client format ItemCode~MfrLot~ExpDate." onClose=${onClose} actions=${html`<${UI.Btn} onClick=${onClose}>Close<//><${UI.Btn} kind="primary" icon="ph-printer" onClick=${() => window.print()}>Print<//>`}>
      <div class="labels">${rows.slice(0, 60).map(card)}</div>
    <//>`;
  };
})();
