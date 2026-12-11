/* CMIS unified prototype — handheld scanner (Zebra TC-series, simulated in the browser).
   Offline-first: every scan is saved on the device first; Sync sends them in order with a unique id,
   so resending never creates duplicates. Records the server rejects go to Needs review on the web. */
(function () {
  const CMIS = window.CMIS;
  const { html, U, UI, Q, A, S } = CMIS;
  const { useState } = React;
  const QKEY = () => 'cmisU:scanq:' + S.nav.env;
  const loadQ = () => { try { return JSON.parse(localStorage.getItem(QKEY()) || '{"q":[],"sent":[],"online":true,"last":null}'); } catch (e) { return { q: [], sent: [], online: true, last: null }; } };
  const saveQ = (d) => localStorage.setItem(QKEY(), JSON.stringify(d));
  const T = {
    en: { home: 'Home', receive: 'Receive', putaway: 'Put away', move: 'Move', issue: 'Issue', adjust: 'Adjust', count: 'Count', rfid: 'RFID read', lookup: 'Look up', queue: 'On this device', sync: 'Sync', scanBin: 'Scan bin', scanLot: 'Scan lot label', qty: 'Quantity', save: 'Save', offline: 'Offline', online: 'Online' },
    es: { home: 'Inicio', receive: 'Recibir', putaway: 'Acomodar', move: 'Mover', issue: 'Surtir', adjust: 'Ajustar', count: 'Contar', rfid: 'Lectura RFID', lookup: 'Consultar', queue: 'En este equipo', sync: 'Sincronizar', scanBin: 'Escanear ubicación', scanLot: 'Escanear etiqueta', qty: 'Cantidad', save: 'Guardar', offline: 'Sin conexión', online: 'En línea' },
  };

  function Scanner() {
    CMIS.useStore();
    const [dev, setDev] = useState(loadQ());
    const [screen, setScreen] = useState(S.nav.loggedIn ? 'home' : 'login');
    const [lang, setLang] = useState(S.nav.lang || 'en');
    const [msg, setMsg] = useState(null);
    const t = (k) => T[lang][k] || k;
    const upd = (d) => { saveQ(d); setDev({ ...d }); };
    const site = S.nav.siteId;
    const enqueue = (s) => {
      const rec = { ...s, uid: U.uid('SC-'), ts: U.now(), site, device: 'ZB-TC58-0142', user: Q.user().name };
      upd({ ...dev, q: [...dev.q, rec] });
      setMsg({ kind: 'ok', text: `Saved on device · ${s.type} ${s.item || ''} ${s.qty != null ? U.qty(s.qty) : ''}` });
      setScreen('home');
    };
    const sync = (failMode) => {
      if (!dev.online) return setMsg({ kind: 'warn', text: 'Offline. Sync turns on when the device reconnects — keep scanning.' });
      if (!dev.q.length) return setMsg({ kind: 'ok', text: 'Nothing to send.' });
      let send = dev.q;
      let dropped = [];
      if (failMode) { const n = Math.ceil(send.length / 2); dropped = send.slice(n); send = send.slice(0, n); }
      const res = A.syncScans(send);
      const okIds = res.map((r) => r.uid);
      const bad = res.filter((r) => !r.ok);
      upd({ ...dev, q: [...dropped], sent: [...send.map((s) => ({ ...s, result: (res.find((r) => r.uid === s.uid) || {}).ok ? 'Posted' : 'Needs review' })), ...dev.sent].slice(0, 30), last: { ts: U.now(), sent: okIds.length, bad: bad.length, dropped: dropped.length } });
      setMsg({ kind: bad.length || dropped.length ? 'warn' : 'ok', text: dropped.length ? `Connection dropped during sync. ${okIds.length} confirmed and cleared; ${dropped.length} still on the device — retrying is safe.` : bad.length ? `${okIds.length - bad.length} posted, ${bad.length} need review on the web.` : `All ${okIds.length} scans posted and cleared from the device.` });
    };
    const header = html`<div class="sc-head"><b style=${{ fontSize: '16px' }}>CMIS Scan</b><span class="spacer"></span><span class="small">${Q.site(site).short}</span><span class="tag" style=${{ background: dev.online ? 'oklch(0.93 0.05 150)' : 'oklch(0.93 0.07 85)', color: dev.online ? 'oklch(0.36 0.09 150)' : 'oklch(0.40 0.09 65)' }}>${dev.online ? t('online') : t('offline')}</span>${dev.q.length > 0 && html`<span class="tag tag-accent">${dev.q.length}</span>`}</div>`;
    let body;
    if (screen === 'login') body = html`<${Login} onDone=${() => setScreen('download')} />`;
    else if (screen === 'download') body = html`<${Download} onDone=${() => setScreen('home')} />`;
    else if (screen === 'home') body = html`<${Home} t=${t} dev=${dev} go=${setScreen} sync=${() => sync(false)} msg=${msg} />`;
    else if (screen === 'queue') body = html`<${Queue} dev=${dev} back=${() => setScreen('home')} sync=${() => sync(false)} />`;
    else body = html`<${Flow} kind=${screen} t=${t} onSave=${enqueue} back=${() => setScreen('home')} />`;
    return html`<div style=${{ minHeight: '100vh', background: 'var(--color-surface)', display: 'flex', flexWrap: 'wrap', gap: '40px', justifyContent: 'center', alignItems: 'flex-start', padding: '40px 20px' }}>
      <div class="device">
        <div class="dtop"><span>RUGGED · TC-SERIES</span><span>ZB-TC58-0142</span></div>
        <div class="screen">${screen !== 'login' && header}${body}</div>
        <button class="scanbtn" onClick=${() => CMIS.toast('Use the simulated labels on the screen to scan', 'warn')}>SCAN</button>
      </div>
      <div class="stack lg" style=${{ maxWidth: '380px' }}>
        <div class="stack" style=${{ gap: '6px' }}><span class="kicker">Prototype controls</span><h2 style=${{ margin: 0 }}>Scanner, offline-first</h2><p class="muted" style=${{ margin: 0 }}>Every scan is saved on the device first. Sync sends them in order once the device is online. Approved-bin rules are checked on the device from offline reference data.</p></div>
        <${UI.Field} label="Connectivity"><${UI.Seg} name="conn" value=${dev.online ? 'Online' : 'Offline'} onChange=${(v) => upd({ ...dev, online: v === 'Online' })} options=${['Offline', 'Online']} /><//>
        <${UI.Field} label="Language"><${UI.Seg} name="sl" value=${lang} onChange=${setLang} options=${[{ v: 'en', l: 'EN' }, { v: 'es', l: 'ES' }]} /><//>
        <${UI.Field} label="Failure test" hint="Sends half the queue, then drops the connection"><${UI.Btn} icon="ph-wifi-slash" disabled=${!dev.q.length || !dev.online} onClick=${() => sync(true)}>Sync with a dropped connection<//><//>
        ${dev.last && html`<div class="panel tight"><b>Last sync</b><span class="small">${dev.last.ts} · ${dev.last.sent} confirmed · ${dev.last.bad} need review${dev.last.dropped ? ' · ' + dev.last.dropped + ' not sent' : ''}</span></div>`}
        <div class="row"><a class="btn btn-secondary" href="index.html" target="_blank"><${UI.Icon} n="ph-desktop" />Open the web app</a><${UI.Btn} kind="ghost" onClick=${() => { upd({ q: [], sent: [], online: true, last: null }); setMsg(null); }}>Reset scanner demo<//></div>
        <${UI.Callout} keep kind="info">Records the server rejects appear in <b>Needs review</b> on the web — nothing is dropped silently.<//>
      </div>
    </div>`;
  }

  function Login({ onDone }) {
    const [sid, setSid] = useState(S.nav.siteId || 'ula');
    const people = S.db.users.filter((u) => ['Site Technician', 'Site Supervisor', 'Chemico Admin'].includes(Q.roleAt(u, sid)));
    const [uid, setUid] = useState((people.find((p) => p.id === 'tech') || people[0] || {}).id);
    const [pin, setPin] = useState('');
    const sites = S.db.sites.filter((s) => Q.modOn('scanning', s.id));
    return html`<div class="sc-body" style=${{ gap: '14px' }}>
      <img src=${CMIS.LOGO} alt="Chemico" style=${{ width: '120px', background: 'var(--color-accent)', padding: '10px', borderRadius: '6px' }} />
      <h3 style=${{ margin: 0 }}>Sign in</h3>
      <${UI.Field} label="Site"><${UI.Select} value=${sid} onChange=${(v) => { setSid(v); setUid(''); }} options=${sites.map((s) => ({ v: s.id, l: s.short }))} /><//>
      <${UI.Field} label="User"><${UI.Select} value=${uid} placeholder="Choose…" onChange=${setUid} options=${people.map((p) => ({ v: p.id, l: `${p.name} · ${Q.roleAt(p, sid)}` }))} /><//>
      <${UI.Field} label="PIN" hint="Prototype: any 4 digits"><input class="input w" type="password" inputmode="numeric" maxlength="4" value=${pin} onInput=${(e) => setPin(e.target.value.replace(/\D/g, ''))} /><//>
      <${UI.Btn} kind="primary" disabled=${!uid || pin.length < 4} onClick=${() => { A.login(uid, sid); onDone(); }}>Sign in<//>
      <span class="muted small">Only sites with the scanning module are listed.</span>
    </div>`;
  }
  function Download({ onDone }) {
    const [p, setP] = useState(0);
    React.useEffect(() => { const id = setInterval(() => setP((x) => { if (x >= 100) { clearInterval(id); setTimeout(onDone, 300); return 100; } return x + 20; }), 180); return () => clearInterval(id); }, []);
    return html`<div class="sc-body"><b>Downloading items, bins, lots and approved bins for offline use…</b><${UI.Bar} pct=${p} /><span class="muted small">${S.db.items.length} items · ${Q.bins().length} bins · ${S.db.lots.filter((l) => l.site === S.nav.siteId).length} lots · refresh ${Q.settings().refData.toLowerCase()}</span></div>`;
  }
  function Home({ t, dev, go, sync, msg }) {
    const tiles = [['receive', 'ph-tray-arrow-down'], ['putaway', 'ph-arrow-square-in'], ['move', 'ph-arrows-left-right'], ['issue', 'ph-hand-arrow-up'], ['adjust', 'ph-plus-minus'], ['count', 'ph-clipboard-text'], ...(Q.modOn('rfid') ? [['rfid', 'ph-broadcast']] : []), ['lookup', 'ph-magnifying-glass']];
    const can = { receive: 'receive', putaway: 'receive', move: 'transfer', issue: 'transfer', adjust: 'adjust' };
    return html`<div class="sc-body">
      <div class="row"><b>${Q.user().name}</b><span class="muted small">${Q.roleAt()}</span><span class="spacer"></span><button class="btn btn-ghost" style=${{ padding: '2px 6px', fontSize: '12px' }} onClick=${() => { if (dev.q.length) return CMIS.toast(`${dev.q.length} scan(s) aren’t synced — sync first`, 'warn'); A.logout(); location.reload(); }}>Sign out</button></div>
      ${msg && html`<${UI.Callout} kind=${msg.kind}>${msg.text}<//>`}
      <div class="grid" style=${{ gridTemplateColumns: '1fr 1fr', gap: '10px' }}>${tiles.filter(([k]) => !can[k] || Q.can(can[k])).map(([k, i]) => html`<button class="sc-tile" onClick=${() => go(k)}><${UI.Icon} n=${i} />${t(k)}</button>`)}</div>
      <button class="sc-tile" style=${{ flexDirection: 'row', alignItems: 'center' }} onClick=${() => go('queue')}><${UI.Icon} n="ph-device-mobile" />${t('queue')}<span class="spacer"></span><span class="tag tag-accent">${dev.q.length}</span></button>
      <${UI.Btn} kind="primary" icon="ph-arrows-clockwise" onClick=${sync}>${t('sync')} (${dev.q.length})<//>
    </div>`;
  }
  function Queue({ dev, back, sync }) {
    return html`<div class="sc-body">
      <div class="row"><button class="btn btn-ghost" onClick=${back}>‹ Back</button><b>On this device</b></div>
      ${dev.q.map((s) => html`<div class="panel tight"><b>${s.type} · ${s.item || s.cc || ''}</b><span class="small">${s.qty != null ? U.qty(s.qty) : ''} ${s.from || ''} → ${s.to || ''}</span><span class="muted small">${s.ts} · ${s.uid}</span></div>`)}
      ${!dev.q.length && html`<span class="muted">Nothing stored on this device — everything has been sent.</span>`}
      ${dev.q.length > 0 && html`<${UI.Btn} kind="primary" onClick=${sync}>Sync now<//>`}
      <span class="kicker">Sent and cleared from device</span>
      ${dev.sent.slice(0, 8).map((s) => html`<div class="row small"><${UI.Icon} n=${s.result === 'Posted' ? 'ph-check-circle' : 'ph-warning'} c=${s.result === 'Posted' ? 'oklch(0.36 0.09 150)' : 'oklch(0.46 0.16 25)'} /><span>${s.type} ${s.item || ''} ${s.qty != null ? U.qty(s.qty) : ''}</span><span class="muted">${s.result}</span></div>`)}
      <span class="muted small">A scan is deleted from the device only after the server confirms it.</span>
    </div>`;
  }
  // Simulated labels the user taps to "scan"
  function Labels({ list, onPick }) {
    const [q, setQ] = useState('');
    const shown = list.filter((l) => !q || l.l.toLowerCase().includes(q.toLowerCase())).slice(0, 10);
    return html`<div class="stack" style=${{ gap: '6px' }}><span class="muted small">Simulated labels — tap one to scan it</span>
      ${list.length > 6 && html`<input class="input w" placeholder="Filter labels (item, bin, lot)" value=${q} onInput=${(e) => setQ(e.target.value)} />`}
      ${shown.map((l) => html`<button class="label-sim" onClick=${() => onPick(l.v)}><${UI.Icon} n="ph-barcode" />${l.l}</button>`)}
      ${!shown.length && html`<span class="muted small">No label matches.</span>`}</div>`;
  }
  function Flow({ kind, t, onSave, back }) {
    const site = S.nav.siteId;
    const [step, setStep] = useState(0);
    const [d, setD] = useState({});
    const set = (p) => setD({ ...d, ...p });
    const stockLabels = (filter) => Q.invAt(site).filter((r) => !filter || filter(r)).sort((a, b) => U.cmp(a.bin, b.bin)).map((r) => ({ v: r, l: `${r.item}~${(Q.lot(r.lot) || {}).mfrLot}~${Q.expOf(Q.lot(r.lot)) || ''} · ${r.bin} · ${U.qty(r.qty)}` }));
    const binLabels = (filter) => Q.bins(site).filter((b) => !filter || filter(b)).map((b) => ({ v: b.code, l: `B~${b.wh}~${b.code} · ${b.type}` }));
    const title = html`<div class="row"><button class="btn btn-ghost" onClick=${back}>‹</button><b style=${{ fontSize: '17px' }}>${t(kind)}</b></div>`;
    const approvedWarn = ['move', 'putaway', 'receive'].includes(kind) && d.item && d.to && !Q.isApproved(site, d.item, d.to);
    if (kind === 'lookup') return html`<div class="sc-body">${title}${!d.r ? html`<${Labels} list=${stockLabels()} onPick=${(r) => set({ r })} />` : html`<div class="panel tight"><b>${d.r.item} · ${Q.itemName(d.r.item)}</b><span class="small">Lot ${d.r.lot} · mfr ${(Q.lot(d.r.lot) || {}).mfrLot}</span><span class="small">Bin ${d.r.bin} · ${U.qty(d.r.qty)} on hand</span><span class="small">Expires ${Q.expOf(Q.lot(d.r.lot)) || '—'}</span><${UI.Tag} chip=${Q.lotStatus(Q.lot(d.r.lot))} /></div><${UI.Btn} onClick=${() => set({ r: null })}>Scan another<//>`}</div>`;
    if (kind === 'count') {
      const cabs = S.db.counts.filter((c) => c.site === site && ['Scheduled', 'Recount'].includes(c.status));
      if (!d.cc) return html`<div class="sc-body">${title}<span class="muted small">Cabinet first: pick the cabinet, then count every bin in it. Expected quantities stay hidden.</span>${cabs.map((c) => { const last = c.bins.map((b) => S.db.lastCount[site + '|' + b]).filter(Boolean).sort()[0]; return html`<button class="sc-tile" onClick=${() => set({ cc: c.id, cnt: {} })}><span>${c.target}</span><span class="muted small" style=${{ fontWeight: 400 }}>${c.id} · due ${c.due} · last counted ${last || 'never'}</span></button>`; })}${!cabs.length && html`<span class="muted">No counts assigned.</span>`}</div>`;
      const c = S.db.counts.find((x) => x.id === d.cc);
      const rows = Q.countRows(c);
      const k = (r) => r.bin + '|' + r.item + '|' + r.lot;
      return html`<div class="sc-body">${title}<b>${c.target}</b>${rows.map((r) => html`<div class="panel tight"><b>${r.bin}</b><span class="small">${r.item} · lot ${r.lot}</span><input class="input w num" type="number" step="0.0001" placeholder="Counted" value=${d.cnt[k(r)] ?? ''} onInput=${(e) => set({ cnt: { ...d.cnt, [k(r)]: e.target.value } })} /></div>`)}
        <${UI.Btn} kind="primary" disabled=${rows.some((r) => d.cnt[k(r)] === undefined || d.cnt[k(r)] === '')} onClick=${() => onSave({ type: 'Count', cc: c.id, lines: rows.map((r) => ({ bin: r.bin, item: r.item, lot: r.lot, cnt: +d.cnt[k(r)] })) })}>${t('save')}<//></div>`;
    }
    if (kind === 'rfid') {
      const bins = Q.bins(site).filter((b) => b.tags && b.tags.rfid);
      if (!d.bin) return html`<div class="sc-body">${title}<span class="muted small">Pull the trigger at a bin to read every tag at once.</span>${bins.map((b) => html`<button class="label-sim" onClick=${() => set({ bin: b.code })}><${UI.Icon} n="ph-broadcast" />${b.code} · ${b.tags.pou}</button>`)}</div>`;
      const rows = Q.invAt(site).filter((r) => r.bin === d.bin);
      return html`<div class="sc-body">${title}<b>Bin tags read · ${d.bin}</b>${rows.map((r) => { const l = Q.lot(r.lot); const sn = (l.serials || []).filter((s) => s.bin === d.bin && s.status === 'In stock'); return html`<div class="panel tight"><b>${r.item}</b><span class="small">${sn.length ? sn.length + ' serials · ' + sn.map((s) => s.sn).join(', ') : U.qty(r.qty) + ' read'}</span></div>`; })}
        <${UI.Btn} kind="primary" onClick=${() => onSave({ type: 'RFID', from: d.bin, lines: rows.map((r) => ({ item: r.item, lot: r.lot, cnt: r.qty })) })}>Save as one transaction<//></div>`;
    }
    // stock flows
    const needSrc = ['putaway', 'move', 'issue', 'adjust'].includes(kind);
    if (kind === 'receive') {
      if (step === 0) return html`<div class="sc-body">${title}<b>${t('scanLot')}</b><${Labels} list=${S.db.items.filter((i) => !i.kit && i.vendors.length).slice(0, 7).map((i) => ({ v: i, l: `${i.id}~L2610-${i.id.slice(-3)}~${U.addMonths(CMIS.TODAY, i.shelf || 12)}` }))} onPick=${(i) => { set({ item: i.id, mfrLot: 'L2610-' + i.id.slice(-3), mfrExp: U.addMonths(CMIS.TODAY, i.shelf || 12), serials: i.serial ? ['SN-' + Date.now().toString().slice(-6)] : [] }); setStep(1); }} /></div>`;
      if (step === 1) return html`<div class="sc-body">${title}<b>${d.item}</b><span class="small">Lot ${d.mfrLot} · exp ${d.mfrExp}</span><b>${t('scanBin')}</b><${Labels} list=${binLabels((b) => !Q.binHeld(site, b.code))} onPick=${(b) => { set({ to: b }); setStep(2); }} /></div>`;
    }
    if (needSrc && step === 0) return html`<div class="sc-body">${title}<b>${t('scanLot')}</b><${Labels} list=${stockLabels((r) => (kind === 'putaway' ? (Q.bin(site, r.bin) || {}).type === 'Receiving staging' : kind === 'issue' ? true : true))} onPick=${(r) => { set({ item: r.item, lot: r.lot, from: r.bin, have: r.qty }); setStep(kind === 'adjust' || kind === 'issue' ? 2 : 1); }} />${kind === 'putaway' && !stockLabels((r) => (Q.bin(site, r.bin) || {}).type === 'Receiving staging').length && html`<span class="muted">Nothing in staging.</span>`}</div>`;
    if (needSrc && step === 1) return html`<div class="sc-body">${title}<b>${d.item}</b><span class="small">From ${d.from} · ${U.qty(d.have)} there</span><b>${t('scanBin')}</b><${Labels} list=${binLabels((b) => b.code !== d.from && !Q.binHeld(site, b.code))} onPick=${(b) => { set({ to: b }); setStep(2); }} /></div>`;
    // quantity step
    return html`<div class="sc-body">${title}
      <div class="panel tight"><b>${d.item} · ${Q.itemName(d.item)}</b><span class="small">${d.from ? 'From ' + d.from : ''}${d.to ? ' → ' + d.to : ''}</span>${d.lot && html`<span class="small">Lot ${d.lot}</span>`}</div>
      ${approvedWarn && html`<${UI.Callout} kind=${Q.binControl(Q.siteId(), d.to) === 'Restricted' ? 'bad' : 'warn'}>${d.to} is not an approved bin for ${d.item}. Approved: ${Q.approvedBins(d.item).join(', ')}.${Q.binControl(Q.siteId(), d.to) === 'Restricted' ? ' Restricted bin — not allowed.' : ''}<//>`}
      ${approvedWarn && Q.binControl(Q.siteId(), d.to) !== 'Restricted' && html`<input class="input w" placeholder="Override reason" value=${d.override || ''} onInput=${(e) => set({ override: e.target.value })} />`}
      ${kind === 'issue' && html`<${UI.Field} label="Department"><${UI.Select} value=${d.to || ''} placeholder="Choose…" onChange=${(v) => set({ to: v })} options=${Q.site().depts} /><//>`}
      ${kind === 'adjust' && html`<${UI.Field} label="Reason"><${UI.Select} value=${d.reason || ''} placeholder="Choose…" onChange=${(v) => set({ reason: v })} options=${['Damaged', 'Count correction', 'Found stock', 'Spill / leak']} /><//>`}
      <${UI.Field} label=${kind === 'adjust' ? 'Change (+ / −)' : t('qty')}><input class="input w num" type="number" step="0.0001" style=${{ fontSize: '22px' }} value=${d.qty ?? ''} onInput=${(e) => set({ qty: e.target.value })} /><//>
      <${UI.Btn} kind="primary" disabled=${!d.qty || (approvedWarn && (Q.binControl(Q.siteId(), d.to) === 'Restricted' || !d.override)) || (kind === 'issue' && !d.to) || (kind === 'adjust' && !d.reason)} onClick=${() => onSave({ type: { receive: 'Receive', putaway: 'Putaway', move: 'Move', issue: 'Issue', adjust: 'Adjust' }[kind], item: d.item, lot: d.lot, from: d.from, to: d.to, qty: +d.qty, override: d.override, reason: d.reason, mfrLot: d.mfrLot, mfrExp: d.mfrExp, serials: d.serials })}>${t('save')}<//>
    </div>`;
  }

  CMIS.startScanner = () => ReactDOM.createRoot(document.getElementById('root')).render(html`<${Scanner} />`);
})();
