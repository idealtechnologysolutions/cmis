/* CMIS unified prototype — data store and business rules.
   One in-memory database per environment (Live / Beta / Demo), saved to localStorage.
   Every screen reads through the helpers here and changes data only through the actions here,
   so the rules (approved bins, FEFO, holds, approvals, audit) are the same everywhere. */
(function () {
  const CMIS = window.CMIS;
  const U = CMIS.U;
  const ENVS = ['Live', 'Beta', 'Demo'];
  const KEY = (env) => 'cmisU:db:' + env;
  const NAV = window.CMIS_NAV_KEY || 'cmisU:nav';

  const S = (CMIS.S = {
    db: null,
    nav: { loggedIn: false, userId: 'admin', siteId: 'ula', screen: 'dashboard', lang: 'en', env: 'Demo', scr: {} },
    listeners: new Set(),
    toasts: [],
  });

  /* ── persistence ─────────────────────────────────────────────────── */
  function load() {
    try { Object.assign(S.nav, JSON.parse(localStorage.getItem(NAV) || '{}')); } catch (e) {}
    if (!ENVS.includes(S.nav.env)) S.nav.env = 'Demo';
    S.db = readDb(S.nav.env);
  }
  function readDb(env) {
    try {
      const raw = localStorage.getItem(KEY(env));
      if (raw) {
        const d = JSON.parse(raw);
        if (d && d.v === 6) return d;
      }
    } catch (e) {}
    return CMIS.seed();
  }
  function save() {
    try {
      localStorage.setItem(KEY(S.nav.env), JSON.stringify(S.db));
      localStorage.setItem(NAV, JSON.stringify(S.nav));
    } catch (e) { console.warn('save failed', e); }
  }
  function commit() {
    save();
    S.listeners.forEach((f) => f());
  }
  CMIS.commit = commit;
  CMIS.subscribe = (f) => (S.listeners.add(f), () => S.listeners.delete(f));
  // Other tabs (the scanner) write the same storage: reload when they do.
  window.addEventListener('storage', (e) => {
    if (e.key === KEY(S.nav.env)) { S.db = readDb(S.nav.env); S.listeners.forEach((f) => f()); }
  });
  load();

  CMIS.useStore = function () {
    const [, setV] = React.useState(0);
    React.useEffect(() => CMIS.subscribe(() => setV((v) => v + 1)), []);
    return S;
  };

  /* ── toasts ──────────────────────────────────────────────────────── */
  CMIS.toast = (msg, kind = 'ok') => {
    const id = Math.random();
    S.toasts = [...S.toasts, { id, msg, kind }];
    S.listeners.forEach((f) => f());
    setTimeout(() => { S.toasts = S.toasts.filter((t) => t.id !== id); S.listeners.forEach((f) => f()); }, 4200);
  };

  /* ── lookups ─────────────────────────────────────────────────────── */
  const Q = (CMIS.Q = {});
  const db = () => S.db;
  Q.site = (id) => db().sites.find((s) => s.id === (id || S.nav.siteId)) || db().sites[0];
  Q.siteId = () => S.nav.siteId;
  Q.item = (id) => db().items.find((i) => i.id === id);
  Q.itemName = (id) => (Q.item(id) || { name: id }).name;
  Q.lot = (sys) => db().lots.find((l) => l.sys === sys);
  Q.user = (id) => db().users.find((u) => u.id === (id || S.nav.userId)) || db().users[0];
  Q.vendor = (id) => db().vendors.find((v) => v.id === id) || { id, name: id };
  Q.whs = (site) => db().warehouses.filter((w) => w.site === (site || S.nav.siteId));
  Q.bins = (site, wh) => db().bins.filter((b) => b.site === (site || S.nav.siteId) && (!wh || b.wh === wh) && b.active !== false);
  Q.bin = (site, code) => db().bins.find((b) => b.site === site && b.code === code);
  Q.settings = (site) => db().settings[site || S.nav.siteId];
  Q.modOn = (k, site) => !!(db().modules[site || S.nav.siteId] || {})[k];
  Q.cc = (site) => db().costCenters[site || S.nav.siteId] || [];
  Q.ccName = (site, code) => (Q.cc(site).find((c) => c.code === code) || { name: code || '—' }).name;
  Q.primaryVendor = (itemId) => {
    const it = Q.item(itemId);
    const v = it && (it.vendors.find((x) => x.primary) || it.vendors[0]);
    return v ? v.v : null;
  };

  const FLAG_DEFAULT = { onHand: true, avail: true, transfer: true, receive: true };
  // FlowTrac-style bin types: each type says whether its stock counts as on hand, available, transferable and receivable.
  Q.binFlags = (type) => ({ ...FLAG_DEFAULT, ...((db().binTypes || {})[type] || {}) });
  Q.binTypeNames = () => Object.keys(db().binTypes || {});
  Q.binHeld = (site, code) => {
    const b = Q.bin(site, code);
    return !!b && !Q.binFlags(b.type).avail;
  };
  Q.binCan = (site, code, flag) => { const b = Q.bin(site, code); return !b || Q.binFlags(b.type)[flag] !== false; };
  // Effective expiry follows the item's rule (client: "three dates")
  Q.expOf = (lot) => {
    if (!lot) return '';
    const it = Q.item(lot.item) || {};
    const m = lot.mfrExp || '', c = lot.custExp || '';
    switch (it.expRule) {
      case 'Customer expiration': return c || m;
      case 'Manufacturer expiration': return m || c;
      case 'Receipt date + N days': return lot.recv ? U.addDays(lot.recv, +it.expDays || 0) : '';
      case 'Entered at receipt': return c || m;
      case 'None': return '';
      default: return [m, c].filter(Boolean).sort()[0] || '';
    }
  };
  Q.lotStatus = (lot) => {
    if (!lot) return U.chip('—', 'neutral');
    if (lot.hold) return U.chip('On hold', 'm');
    const e = Q.expOf(lot);
    if (!e) return U.chip('No expiry', 'neutral');
    const d = U.days(CMIS.TODAY, e);
    if (d < 0) return U.chip('Expired', 'bad');
    if (d <= (Q.settings(lot.site) || {}).expiryWarn || d <= 30) return U.chip(`Expires in ${d} d`, 'warn');
    return U.chip('Good', 'ok');
  };
  Q.lotUsable = (lot) => {
    if (!lot || lot.hold) return false;
    const e = Q.expOf(lot);
    return !e || U.days(CMIS.TODAY, e) >= 0;
  };
  Q.invAt = (site) => db().inv.filter((r) => r.site === (site || S.nav.siteId) && r.qty > 0.00001);
  Q.rowAvail = (r) => !Q.binHeld(r.site, r.bin) && Q.lotUsable(Q.lot(r.lot));
  Q.onHand = (site, item, wh) => U.r4(U.sum(Q.invAt(site).filter((r) => r.item === item && Q.binCan(r.site, r.bin, 'onHand') && (!wh || (Q.bin(site, r.bin) || {}).wh === wh)), (r) => r.qty));
  Q.available = (site, item, wh) => U.r4(U.sum(Q.invAt(site).filter((r) => r.item === item && Q.rowAvail(r) && (!wh || (Q.bin(site, r.bin) || {}).wh === wh)), (r) => r.qty));
  Q.onPO = (site, item) => U.r4(U.sum(db().pos.filter((p) => p.site === site && ['Open', 'Backordered'].includes(p.status)).flatMap((p) => p.lines).filter((l) => l.item === item), (l) => l.ord - l.rec));
  Q.onPick = (site, item) => U.r4(U.sum(db().orders.filter((o) => o.site === site && ['released', 'picking'].includes(o.status)).flatMap((o) => o.lines).filter((l) => l.item === item), (l) => l.qty - (l.picked || 0)));
  Q.picked = (site, item) => U.r4(U.sum(db().orders.filter((o) => o.site === site && o.status === 'picking').flatMap((o) => o.lines).filter((l) => l.item === item), (l) => l.picked || 0));
  Q.inTransit = (site, item) => U.r4(U.sum(db().transfers.filter((t) => t.toSite === site && t.status === 'In transit').flatMap((t) => t.lines).filter((l) => l.item === item), (l) => l.qty - (l.rec || 0)));
  Q.usage = (site, item) => U.r4((db().usage30[item] || 0) * (db().usageF[site] || 1));
  Q.whMM = (wh, item) => db().whMM[wh + '|' + item] || [0, 0];
  Q.binMM = (site, code) => db().binMM[site + '|' + code];
  Q.orderValue = (o) => U.sum(o.lines, (l) => l.qty * ((Q.item(l.item) || {}).price || 0));
  Q.price = (item) => (Q.item(item) || {}).price || 0;
  Q.approvedBins = (item) => db().approved[item] || [];
  // Chemico (10 Dec): item control is a setting on each bin — Free for all, Restricted (approved items only) or Warning (allowed, logged).
  Q.binControl = (site, code) => {
    const b = Q.bin(site, code);
    if (!b) return 'Free';
    if (b.control) return b.control;
    if (['Receiving staging', 'Quarantine / inspection', 'Expired / waste staging'].includes(b.type)) return 'Free';
    return Q.modOn('ulaControls', site) ? 'Restricted' : 'Free';
  };
  Q.isApproved = (site, item, bin) => Q.binControl(site, bin) === 'Free' || Q.approvedBins(item).includes(bin);
  Q.costsOn = (site) => Q.settings(site).costs !== 'Off';
  // Below-min uses ONE rule everywhere (FlowTrac had two): available + on PO + in transit < min.
  Q.outbound = (site, item) => U.r4(U.sum(db().orders.filter((o) => o.site === site && ['released', 'picking'].includes(o.status)).flatMap((o) => o.lines).filter((l) => l.item === item), (l) => l.qty - (l.picked || 0)));
  Q.belowMin = (site, wh, item) => {
    const [mn] = Q.whMM(wh, item);
    return mn > 0 && Q.available(site, item, wh) + Q.onPO(site, item) + Q.inTransit(site, item) - Q.outbound(site, item) < mn;
  };

  /* ── access ──────────────────────────────────────────────────────── */
  Q.roleAt = (u, site) => {
    u = u || Q.user();
    site = site || S.nav.siteId;
    if (u.direct && u.direct[site]) return u.direct[site];
    for (const [gid, role] of Object.entries(u.groups || {})) {
      const g = db().groups.find((x) => x.id === gid);
      if (g && g.sites.includes(site)) return role;
    }
    return null;
  };
  Q.roleSrc = (u, site) => {
    if (u.direct && u.direct[site]) return 'Direct';
    for (const [gid] of Object.entries(u.groups || {})) {
      const g = db().groups.find((x) => x.id === gid);
      if (g && g.sites.includes(site)) return 'Group · ' + g.name;
    }
    return '';
  };
  Q.role = (name) => db().roles.find((r) => r.name === name);
  Q.can = (k, site, u) => {
    const r = Q.role(Q.roleAt(u, site));
    return !!r && r.perms.includes(k);
  };
  Q.userSites = (u) => db().sites.filter((s) => Q.roleAt(u || Q.user(), s.id));
  Q.roleRank = (name) => {
    const order = ['Chemico Admin', 'Site Supervisor', 'Site Buyer', 'Supervisor · Tier 2', 'Supervisor · Tier 1', 'Site Technician', 'Auditor', 'Report Viewer', 'Requester', 'Customer Kiosk'];
    const i = order.indexOf(name);
    return i < 0 ? 5.5 : i;
  };
  Q.canGrant = (role, site) => {
    if (Q.can('manageUsers', site)) return true;
    if (!Q.can('manageSiteUsers', site)) return false;
    return Q.roleRank(role) > Q.roleRank(Q.roleAt(null, site));
  };

  /* ── write helpers ───────────────────────────────────────────────── */
  const A = (CMIS.A = {});
  const me = () => Q.user().name;
  const nextId = (k, pre, w = 0) => { db().seq[k] = (db().seq[k] || 0) + 1; return pre + (w ? U.pad(db().seq[k], w) : db().seq[k]); };
  A.nextId = nextId;
  function audit(type, ref, detail, reason = '', site) {
    db().audit.unshift({ id: U.uid('A'), ts: U.now(), user: me(), site: site || S.nav.siteId, type, ref, detail, reason });
  }
  A.audit = audit;
  function txn(t) {
    const rec = { id: nextId('txn', 'T'), ts: U.now(), user: me(), src: 'Web', site: S.nav.siteId, reason: '', ref: '', notes: [], status: 'Posted', ...t };
    rec.qty = U.r4(rec.qty);
    db().txns.unshift(rec);
    return rec;
  }
  A.txn = txn;
  function notify(site, title, body, to, link, kind = 'alert') {
    db().inbox.unshift({ id: U.uid('N'), site, ts: U.now(), kind, title, body, to, read: false, link });
  }
  A.notify = notify;
  function addStock(site, item, bin, lot, qty) {
    const r = db().inv.find((x) => x.site === site && x.item === item && x.bin === bin && x.lot === lot);
    if (r) r.qty = U.r4(r.qty + qty);
    else db().inv.push({ site, item, bin, lot, qty: U.r4(qty) });
    db().inv = db().inv.filter((x) => x.qty > 0.00001 || x.qty < -0.00001);
  }
  A.addStock = addStock;
  function stockIn(site, item, bin, lot) {
    return U.r4(U.sum(db().inv.filter((x) => x.site === site && x.item === item && x.bin === bin && x.lot === lot), (x) => x.qty));
  }
  A.stockIn = stockIn;
  function newLot(site, item, f = {}) {
    const s = Q.site(site);
    db().seq['lot' + s.prefix] = (db().seq['lot' + s.prefix] || 0) + 1;
    const existing = db().lots.filter((l) => l.sys.startsWith(s.prefix + '-')).map((l) => +l.sys.split('-')[1] || 0);
    const n = Math.max(100, ...existing) + 1;
    const it = Q.item(item);
    const lot = { sys: `${s.prefix}-${U.pad(n, 6)}`, site, item, mfrLot: f.mfrLot || '—', mfg: f.mfg || '', mfrExp: f.mfrExp || '', custExp: f.custExp || '', recv: f.recv || CMIS.TODAY, test: f.test || '', result: f.result || 'N/A', cost: f.cost != null ? +f.cost : it.cost, owner: f.owner || (it.ownership === 'Account owned' && it.ownedBy ? (db().customers.find((c) => c.id === it.ownedBy) || { name: it.ownedBy }).name : site === 'slp' ? 'Chemico' : 'Chemico (consigned)'), hold: '', serials: f.serials || [], extra: {}, ref: f.ref || '', parent: f.parent || '' };
    db().lots.push(lot);
    return lot;
  }
  A.newLot = newLot;

  /* ── session ─────────────────────────────────────────────────────── */
  A.login = (userId, siteId) => {
    S.nav.userId = userId;
    const u = Q.user(userId);
    const sites = Q.userSites(u);
    S.nav.siteId = sites.find((s) => s.id === siteId) ? siteId : (sites[0] || {}).id || 'ula';
    S.nav.loggedIn = true;
    S.nav.screen = A.firstScreen();
    commit();
  };
  A.logout = () => { S.nav.loggedIn = false; commit(); };
  A.setSite = (id) => { S.nav.siteId = id; if (!CMIS.screenOpen(S.nav.screen)) S.nav.screen = A.firstScreen(); commit(); };
  A.setUser = (id) => { S.nav.userId = id; const s = Q.userSites(Q.user(id)); if (!s.find((x) => x.id === S.nav.siteId) && s[0]) S.nav.siteId = s[0].id; if (!CMIS.screenOpen(S.nav.screen)) S.nav.screen = A.firstScreen(); commit(); };
  A.go = (screen, param) => { if (S.nav.screen && S.nav.screen !== screen) S.nav.scr.seen = { ...(S.nav.scr.seen || {}), [S.nav.screen]: true }; CMIS.descOpen = false; S.nav.screen = screen; S.nav.param = param || null; commit(); window.scrollTo(0, 0); };
  A.firstScreen = () => (CMIS.NAV || []).flatMap((g) => g.items).find((k) => CMIS.screenOpen(k)) || 'dashboard';
  A.setLang = (l) => { S.nav.lang = l; commit(); };
  A.setEnv = (env) => {
    save();
    S.nav.env = env;
    S.db = readDb(env);
    audit('Config change', env, 'Switched environment to ' + env);
    commit();
    CMIS.toast(`Environment: ${env}. Data here is separate from the other environments.`);
  };
  A.resetDemo = () => { S.db = CMIS.seed(); commit(); CMIS.toast('Demo data reset for ' + S.nav.env); };
  A.scr = (key, patch) => { S.nav.scr[key] = { ...(S.nav.scr[key] || {}), ...patch }; commit(); };

  /* ── items, aliases, bins, min/max ───────────────────────────────── */
  Q.program = (id) => (db().programs || []).find((p) => p.id === id);
  Q.programOf = (site) => (db().programs || []).find((p) => p.sites.includes(site || S.nav.siteId)) || { id: site, name: (Q.site(site) || {}).short, sites: [site] };
  Q.erpItems = (sys) => (db().erpItems || []).filter((e) => !sys || e.sys === sys);
  Q.erpItem = (sys, code) => (db().erpItems || []).find((e) => e.sys === sys && e.code === code);
  Q.erpUnlinked = (sys) => Q.erpItems(sys).filter((e) => !db().items.some((i) => i.erpSys === e.sys && i.erpCode === e.code));
  A.saveItem = (it, isNew) => {
    const list = db().items;
    const prev = isNew ? null : list.find((x) => x.id === it.id);
    if ((db().erpItems || []).length && (isNew || (prev && (prev.erpCode !== it.erpCode || prev.erpSys !== it.erpSys)))) {
      if (!Q.erpItem(it.erpSys, it.erpCode)) return { ok: false, msg: `ERP item ${it.erpCode || '(blank)'} not found in ${it.erpSys}. Try ${Q.erpUnlinked(it.erpSys).slice(0, 3).map((e) => e.code).join(', ') || 'another code'}.` };
      if (prev && db().txns.some((t) => t.item === it.id)) return { ok: false, msg: 'This item has transactions — only the Sage → P21 cutover can change its ERP link' };
    }
    if (it.fn && it.fn.pick) it.fn.count = it.fn.pick; // Chemico: Count and Pick share one UOM
    if (isNew) {
      if (list.find((x) => x.id === it.id)) return { ok: false, msg: 'Item code already exists' };
      list.push(it);
      audit('Item', it.id, 'Item created · ' + it.name);
    } else {
      const i = list.findIndex((x) => x.id === it.id);
      list[i] = it;
      audit('Item', it.id, 'Item updated');
    }
    commit();
    return { ok: true };
  };
  A.saveBin = (b, isNew) => {
    if (isNew) {
      if (Q.bin(b.site, b.code)) return { ok: false, msg: 'Bin code already exists in this site' };
      b.barcode = b.barcode || `B~${b.wh}~${b.code}`;
      db().bins.push(b);
      audit('Bin', b.code, 'Bin created · ' + b.type, '', b.site);
    } else {
      const i = db().bins.findIndex((x) => x.site === b.site && x.code === b.code);
      db().bins[i] = b;
      audit('Bin', b.code, 'Bin updated', '', b.site);
    }
    commit();
    return { ok: true };
  };
  const isAdmin = () => Q.roleAt() === 'Chemico Admin';
  // Upload UOMs: Admins only (Chemico Sprint 1). Rows: code, name, conversion to the standard UOM (4 decimals).
  A.uploadUoms = (itemId, text) => {
    if (!isAdmin()) return { ok: false, msg: 'Uploading UOMs is for Chemico Admins only' };
    const it = Q.item(itemId);
    const rows = (text || '').split(/\n/).map((l) => l.split(/[,;\t]/).map((x) => x.trim())).filter((r) => r[0]);
    if (!rows.length) return { ok: false, msg: 'Paste at least one row: code, name, conversion' };
    const bad = rows.find((r) => !(+r[2] > 0));
    if (bad) return { ok: false, msg: `Row ${bad[0]}: conversion must be above 0` };
    const uoms = [...it.uoms];
    rows.forEach(([code, name, conv]) => { code = code.toUpperCase(); if (code === it.uom) return; const i = uoms.findIndex((u) => u.code === code); const u = { code, name: name || code, conv: U.r4(conv) }; if (i >= 0) uoms[i] = u; else uoms.push(u); });
    it.uoms = uoms;
    audit('Item', itemId, `UOMs uploaded · ${rows.length} row(s)`);
    commit();
    return { ok: true, n: rows.length };
  };
  // ERP item sync. Sage: Excel upload twice a month. P21: pushed on every change.
  // A Standard UOM change from the ERP is never applied: it is held and the Admins are alerted.
  A.erpSync = (sys) => {
    const changes = sys === 'Sage'
      ? [{ code: 'CH1004', field: 'desc', to: 'Primer, epoxy, gray, 1 qt' }, { code: 'CH1007', field: 'uom', to: 'CS' }]
      : [{ code: 'CH-1008', field: 'desc', to: 'Coolant concentrate, semi-synthetic, 5 gal' }, { code: 'CH-1008', field: 'uom', to: 'PL' }];
    let applied = 0, held = 0;
    changes.forEach((c) => {
      const e = Q.erpItem(sys, c.code);
      if (!e) return;
      const it = db().items.find((i) => i.erpSys === sys && i.erpCode === c.code);
      if (c.field === 'uom') {
        if (e.uom === c.to || (db().erpHolds || []).some((h) => h.code === c.code && h.to === c.to && h.status === 'Held')) return;
        db().erpHolds = db().erpHolds || [];
        db().erpHolds.unshift({ id: U.uid('H-'), sys, code: c.code, item: it ? it.id : '', field: 'Standard UOM', from: e.uom, to: c.to, at: U.now(), status: 'Held' });
        notify(S.nav.siteId, `ERP changed the Standard UOM of ${it ? it.id : c.code}`, `${sys} says ${e.uom} → ${c.to}. Not applied — stored quantities stay in ${e.uom}. Review with the ERP team.`, 'Chemico Admin', 'integrations', 'alert');
        audit('ERP sync', it ? it.id : c.code, `Standard UOM change ${e.uom} → ${c.to} from ${sys} held, not applied`);
        held++;
      } else {
        if (e.desc === c.to) return;
        e.desc = c.to;
        audit('ERP sync', it ? it.id : c.code, `ERP description updated from ${sys}: ${c.to}`);
        applied++;
      }
    });
    commit();
    return { ok: true, applied, held, msg: `${sys} sync · ${applied} change(s) applied · ${held} Standard UOM change(s) held for review` };
  };
  A.ackErpHold = (id) => { const h = (db().erpHolds || []).find((x) => x.id === id); if (!h) return { ok: false, msg: 'Not found' }; h.status = 'Acknowledged · not applied'; h.by = me(); audit('ERP sync', h.item || h.code, `Held Standard UOM change acknowledged (${h.from} → ${h.to}) — CMIS keeps ${h.from}`); commit(); return { ok: true }; };
  // Sage → P21 cutover: the only way an item with transactions can change its ERP link. Stored quantities never change.
  Q.cutoverRows = () => db().items.filter((i) => i.erpSys === 'Sage' || i.prevErp).map((i) => {
    const target = i.prevErp ? i.erpCode : (db().cutover.map[i.id] || '');
    const p = Q.erpItem('P21', target);
    const shared = db().items.filter((x) => x.id !== i.id && (x.prevErp ? x.erpCode : db().cutover.map[x.id]) === target && target);
    return { id: i.id, sage: i.prevErp ? i.prevErp.code : i.erpCode, p21: target, p21Desc: p ? p.desc : '', found: !!p, uomOk: !p || p.uom === i.uom, p21Uom: p ? p.uom : '', consolidated: shared.map((x) => x.id), done: !!i.prevErp, oh: U.sum(db().inv.filter((r) => r.item === i.id), (r) => r.qty), uom: i.uom };
  });
  A.saveProgram = ({ id, name, sites }) => {
    if (!name || !name.trim()) return { ok: false, msg: 'Name the program' };
    if (!(sites || []).length) return { ok: false, msg: 'Choose at least one site' };
    db().programs = db().programs || [];
    const taken = db().programs.find((p) => p.id !== id && p.sites.some((s) => sites.includes(s)));
    if (taken) return { ok: false, msg: `${Q.site(sites.find((s) => taken.sites.includes(s))).short} is already in program ${taken.name}` };
    if (id) Object.assign(db().programs.find((p) => p.id === id), { name: name.trim(), sites });
    else db().programs.push({ id: U.uid('PG-'), name: name.trim(), sites });
    audit('Program', name.trim(), (id ? 'Program updated · ' : 'Program created · ') + sites.map((s) => Q.site(s).short).join(', '));
    commit();
    return { ok: true };
  };
  A.setCutoverTarget = (itemId, code) => { db().cutover.map[itemId] = (code || '').trim(); commit(); return { ok: true }; };
  A.runCutover = () => {
    if (!isAdmin()) return { ok: false, msg: 'Only a Chemico Admin can run the cutover' };
    const rows = Q.cutoverRows().filter((r) => !r.done);
    if (!rows.length) return { ok: false, msg: 'Nothing left on Sage' };
    const bad = rows.find((r) => !r.found || !r.uomOk);
    if (bad) return { ok: false, msg: !bad.found ? `${bad.id}: P21 item ${bad.p21 || '(blank)'} not found` : `${bad.id}: P21 standard UOM ${bad.p21Uom} differs from ${bad.uom} — stored quantities would change. Fix in P21 first.` };
    rows.forEach((r) => { const it = Q.item(r.id); it.prevErp = { sys: 'Sage', code: it.erpCode }; it.erpSys = 'P21'; it.erpCode = r.p21; audit('Cutover', it.id, `ERP link Sage ${r.sage} → P21 ${r.p21}${r.consolidated.length ? ' (consolidated with ' + r.consolidated.join(', ') + ')' : ''} · stored quantity unchanged`); });
    db().cutover.done = U.now();
    commit();
    return { ok: true, n: rows.length };
  };
  A.undoCutover = () => { db().items.filter((i) => i.prevErp).forEach((i) => { i.erpSys = i.prevErp.sys; i.erpCode = i.prevErp.code; delete i.prevErp; }); db().cutover.done = ''; audit('Cutover', 'All items', 'Cutover undone (demo reset)'); commit(); return { ok: true }; };
  A.addItemNote = (itemId, { text, popup, file }) => {
    if (!text || !text.trim()) return { ok: false, msg: 'Write the note first' };
    const it = Q.item(itemId);
    it.notes = [...(it.notes || []), { text: text.trim(), popup: !!popup, file: file || '', by: me(), at: U.now() }];
    audit('Item', itemId, `Note added${popup ? ' (pop-up)' : ''}${file ? ' · ' + file : ''}`);
    commit();
    return { ok: true };
  };
  A.removeItemNote = (itemId, idx) => { const it = Q.item(itemId); const n = it.notes[idx]; it.notes = it.notes.filter((_, i) => i !== idx); audit('Item', itemId, 'Note removed · ' + (n ? n.text.slice(0, 40) : '')); commit(); return { ok: true }; };
  A.setBinFlag = (type, flag, val) => {
    if (!Q.can('binEdit')) return { ok: false, msg: 'Your role cannot change bin types' };
    const t = (db().binTypes[type] = { ...Q.binFlags(type) });
    t[flag] = !!val;
    audit('Config change', type, `Bin type rule: ${flag} → ${val ? 'Yes' : 'No'} (on-hand and available totals recalculated)`);
    commit();
    return { ok: true };
  };
  A.setOrderLimit = (itemId, site, lim) => {
    const it = Q.item(itemId);
    it.limits = { ...(it.limits || {}) };
    if (!lim || (!+lim.perOrder && !+lim.perPeriod)) delete it.limits[site];
    else it.limits[site] = { perOrder: +lim.perOrder || 0, perPeriod: +lim.perPeriod || 0, days: +lim.days || 30 };
    audit('Item', itemId, `Order limit at ${Q.site(site).short}: ${it.limits[site] ? `${it.limits[site].perOrder || '—'} per order · ${it.limits[site].perPeriod || '—'} per ${it.limits[site].days} days` : 'removed'}`);
    commit();
    return { ok: true };
  };
  // FlowTrac "Warehouse Transfer Needs": a warehouse below its minimum while another holds stock above its maximum.
  Q.transferNeeds = (site) => {
    const out = [];
    const whs = db().warehouses;
    db().items.filter((i) => !i.kit).forEach((it) => {
      whs.forEach((to) => {
        const [mn, mx] = Q.whMM(to.id, it.id);
        if (!(mn > 0)) return;
        const have = Q.available(to.site, it.id, to.id);
        if (have >= mn) return;
        const need = U.r4((mx || mn) - have);
        whs.filter((w) => w.id !== to.id).forEach((from) => {
          const [, fmx] = Q.whMM(from.id, it.id);
          const fav = Q.available(from.site, it.id, from.id);
          const surplus = U.r4(fav - (fmx || 0));
          // consigned stock never moves between different customers: only within a site, or out of Chemico's own hub stock
          const allowed = from.site === to.site || from.site === 'slp' || (Q.site(from.site) || {}).hub;
          if (allowed && fmx > 0 && surplus > 0 && (from.site === site || to.site === site)) out.push({ item: it.id, fromSite: from.site, fromWh: from.id, toSite: to.site, toWh: to.id, have, min: mn, max: mx, surplus, qty: U.r4(Math.min(surplus, need)) });
        });
      });
    });
    return out;
  };
  A.setApproved = (item, bins) => { db().approved[item] = bins; audit('Config change', item, 'Approved bins: ' + bins.join(', ')); commit(); };
  A.setWhMM = (wh, item, mn, mx) => {
    if (+mx < +mn) return { ok: false, msg: 'Max must be at least min' };
    const old = Q.whMM(wh, item);
    db().whMM[wh + '|' + item] = [+mn, +mx];
    audit('Min/max', item, `${wh}: ${old[0]}/${old[1]} → ${mn}/${mx}`);
    commit();
    return { ok: true };
  };
  A.setBinMM = (site, code, mn, mx) => {
    if (+mx < +mn) return { ok: false, msg: 'Max must be at least min' };
    db().binMM[site + '|' + code] = [+mn, +mx];
    audit('Min/max', code, `Bin min/max → ${mn}/${mx}`, '', site);
    commit();
    return { ok: true };
  };

  /* ── lots ────────────────────────────────────────────────────────── */
  A.updateLot = (sys, changes, reason) => {
    if (!reason) return { ok: false, msg: 'A reason is required' };
    const l = Q.lot(sys);
    const diffs = Object.entries(changes).filter(([k, v]) => (l[k] || '') !== (v || '')).map(([k, v]) => `${k} ${l[k] || '—'} → ${v || '—'}`);
    if (!diffs.length) return { ok: false, msg: 'Nothing changed' };
    Object.assign(l, changes);
    l.log = [...(l.log || []), { ts: U.now(), user: me(), diffs, reason }];
    audit('Lot field change', sys, diffs.join(' · '), reason, l.site);
    commit();
    return { ok: true };
  };
  A.setHold = (sys, reason) => {
    const l = Q.lot(sys);
    if (!reason) return { ok: false, msg: 'A reason is required' };
    const was = l.hold;
    l.hold = was ? '' : reason;
    l.log = [...(l.log || []), { ts: U.now(), user: me(), diffs: [was ? 'Hold released' : 'Hold placed'], reason }];
    audit(was ? 'Hold released' : 'Hold placed', sys, was ? 'Lot released for use' : 'Lot on hold — not available to pick, order or transfer', reason, l.site);
    commit();
    return { ok: true };
  };

  /* ── stock movements ─────────────────────────────────────────────── */
  // Move between bins in one site. Enforces approved bins (warn = override with reason, block = refuse).
  A.move = ({ site, item, lot, from, to, qty, type = 'Transfer', reason = '', override = '', ref = '', src = 'Web', silent }) => {
    site = site || S.nav.siteId;
    qty = U.r4(qty);
    if (!(qty > 0)) return { ok: false, msg: 'Enter a quantity above zero' };
    if (from === to) return { ok: false, msg: 'From and to bins are the same' };
    if (!Q.bin(site, to)) return { ok: false, msg: 'Unknown bin ' + to };
    const have = stockIn(site, item, from, lot);
    if (have < qty) return { ok: false, msg: `Only ${U.qty(have)} in ${from}` };
    if (!Q.binCan(site, from, 'transfer')) return { ok: false, msg: `Stock in ${from} (${Q.bin(site, from).type}) cannot be moved — bin type rule` };
    if (!Q.binCan(site, to, 'receive') && !Q.binHeld(site, to)) return { ok: false, msg: `${to} (${Q.bin(site, to).type}) does not accept stock — bin type rule` };
    const l = Q.lot(lot);
    if (l && l.hold && !Q.binHeld(site, to)) return { ok: false, msg: 'Lot is on hold — it can only move into a quarantine bin' };
    if (!Q.isApproved(site, item, to)) {
      if (Q.binControl(site, to) === 'Restricted') return { ok: false, msg: `${to} only takes approved items, and ${item} is not approved for it.`, blocked: true };
      if (!override) return { ok: false, msg: `${to} is not an approved bin for ${item}. Give an override reason.`, needOverride: true };
      audit('Override', to, `${type} of ${item} to non-approved bin ${to}`, override, site);
    }
    addStock(site, item, from, lot, -qty);
    addStock(site, item, to, lot, qty);
    // serial numbers follow the units they belong to
    if (l && l.serials && l.serials.length) { let k = Math.round(qty); l.serials.forEach((s) => { if (k > 0 && s.bin === from && s.status === 'In stock') { s.bin = to; k--; } }); }
    const t = txn({ site, type, item, lot, from, to, qty, reason: reason || override, ref, src });
    if (!silent) commit();
    return { ok: true, txn: t };
  };
  // Adjustment (+/-) with reason code. Role and size limits apply.
  A.adjust = ({ site, item, lot, bin, delta, reason, note, src = 'Web', type = 'Adjustment', silent, ref = '' }) => {
    site = site || S.nav.siteId;
    delta = U.r4(delta);
    if (!delta) return { ok: false, msg: 'Enter a change other than zero' };
    if (!reason) return { ok: false, msg: 'Choose a reason code' };
    if (!Q.can('adjust', site) && type === 'Adjustment') return { ok: false, msg: 'Your role cannot post adjustments' };
    const lim = Q.settings(site).adjustLimit;
    const val = Math.abs(delta) * ((Q.lot(lot) || {}).cost || (Q.item(item) || {}).cost || 0);
    if (type === 'Adjustment' && val > lim * 10 && !Q.can('adjustBig', site)) return { ok: false, msg: `Adjustment value ${U.money(val)} is over your limit (${U.money(lim * 10)}). A supervisor must post it.` };
    if (Math.abs(delta) > lim && !Q.can('adjustBig', site) && type === 'Adjustment') return { ok: false, msg: `Change of ${U.qty(Math.abs(delta))} is over the site limit of ${lim}. A supervisor must post it.` };
    if (delta < 0 && stockIn(site, item, bin, lot) < -delta) return { ok: false, msg: `Only ${U.qty(stockIn(site, item, bin, lot))} in ${bin}` };
    addStock(site, item, bin, lot, delta);
    const t = txn({ site, type, item, lot, from: delta < 0 ? bin : '—', to: delta > 0 ? bin : '—', qty: delta, reason, ref, src, notes: note ? [{ who: me(), when: U.now(), text: note }] : [] });
    audit(type, item, `${delta > 0 ? '+' : ''}${U.qty(delta)} in ${bin} · lot ${lot}`, reason, site);
    if (!silent) commit();
    return { ok: true, txn: t };
  };
  // Issue to a department / cost center (usage)
  A.issue = ({ site, item, lot, bin, qty, dept, cc, src = 'Web', silent, ref = '' }) => {
    site = site || S.nav.siteId;
    qty = U.r4(qty);
    if (!(qty > 0)) return { ok: false, msg: 'Enter a quantity above zero' };
    const l = Q.lot(lot);
    if (!Q.lotUsable(l)) return { ok: false, msg: l && l.hold ? 'Lot is on hold' : 'Lot is expired — it cannot be issued' };
    if (Q.binHeld(site, bin)) return { ok: false, msg: 'Stock in a hold bin cannot be issued' };
    if (stockIn(site, item, bin, lot) < qty) return { ok: false, msg: `Only ${U.qty(stockIn(site, item, bin, lot))} in ${bin}` };
    addStock(site, item, bin, lot, -qty);
    const t = txn({ site, type: 'Issue', item, lot, from: bin, to: dept || '—', qty: -qty, cc, src, ref });
    if (!silent) commit();
    return { ok: true, txn: t };
  };
  // FEFO allocation from available stock
  A.allocate = (site, item, qty, wh) => {
    const rows = Q.invAt(site).filter((r) => r.item === item && Q.rowAvail(r) && (!wh || (Q.bin(site, r.bin) || {}).wh === wh) && (Q.bin(site, r.bin) || {}).type !== 'Receiving staging')
      .sort((a, b) => U.cmp(Q.expOf(Q.lot(a.lot)) || '9999', Q.expOf(Q.lot(b.lot)) || '9999') || U.cmp(a.bin, b.bin));
    const picks = [];
    let left = U.r4(qty);
    for (const r of rows) {
      if (left <= 0) break;
      const take = Math.min(left, r.qty);
      picks.push({ bin: r.bin, lot: r.lot, qty: U.r4(take) });
      left = U.r4(left - take);
    }
    return { picks, short: left > 0 ? left : 0 };
  };

  /* ── purchase orders and receiving ───────────────────────────────── */
  A.savePO = (po, isNew) => {
    po.lines = po.lines.filter((l) => l.item && +l.ord > 0).map((l) => ({ rec: 0, ...l, ord: U.r4(l.ord), cost: +l.cost || 0 }));
    if (!po.lines.length) return { ok: false, msg: 'Add at least one line' };
    // One vendor per PO, each item once per PO — so the ERP import never fails
    const dup = po.lines.find((l, i) => po.lines.findIndex((x) => x.item === l.item) !== i);
    if (dup) return { ok: false, msg: `${dup.item} is on this PO twice. Each item goes on a PO once — combine the quantities.` };
    const zero = po.lines.find((l) => !(l.cost > 0));
    if (zero && Q.costsOn(po.site) && Q.settings(po.site).zeroCost === 'Block') return { ok: false, msg: `Line ${zero.item} has $0 cost. Enter the cost before saving.` };
    if (isNew) {
      po.id = nextId('po', 'PO-');
      po.source = po.source || 'Manual';
      db().pos.unshift(po);
      const val = U.sum(po.lines, (l) => l.ord * l.cost), lim = +(Q.settings(po.site).poApproval || 0);
      if (lim > 0 && val > lim) {
        po.status = 'Awaiting approval';
        po.erp = '— (sent after approval)';
        notify(po.site, `${po.id} needs approval`, `${Q.vendor(po.vendor).name} · ${U.money0(val)} (limit ${U.money0(lim)})`, 'Site Supervisor', 'approvals', 'approval');
        audit('Purchase order', po.id, `PO created · ${Q.vendor(po.vendor).name} · ${po.lines.length} lines · ${U.money0(val)} is over the ${U.money0(lim)} limit — waiting for approval`, '', po.site);
      } else {
        po.status = 'Open';
        sendPO(po);
        audit('Purchase order', po.id, `PO created · ${Q.vendor(po.vendor).name} · ${po.lines.length} lines`, '', po.site);
      }
    } else {
      const i = db().pos.findIndex((x) => x.id === po.id);
      db().pos[i] = po;
      audit('Purchase order', po.id, 'PO updated', '', po.site);
    }
    commit();
    return { ok: true, po };
  };
  function sendPO(po) {
    po.erp = Q.modOn('poToPo', po.site) || Q.modOn('poToSo', po.site) ? 'Queued for ' + Q.site(po.site).erp : '—';
    if (Q.modOn('poToPo', po.site) || Q.modOn('poToSo', po.site)) queue(po.site, Q.modOn('poToSo', po.site) ? 'poToSo' : 'poToPo', po.id, Q.modOn('poToSo', po.site) ? 'Sales order' : 'Purchase order', U.sum(po.lines, (l) => l.ord * l.cost));
  }
  // FlowTrac "Order Authorization": POs above the site limit wait for a supervisor before they reach the ERP.
  A.decidePO = (id, approve, comment = '') => {
    const po = db().pos.find((p) => p.id === id);
    if (!po || po.status !== 'Awaiting approval') return { ok: false, msg: 'This PO is not waiting for approval' };
    if (!Q.can('approvePO', po.site)) return { ok: false, msg: 'Your role cannot approve purchase orders' };
    if (!approve && !comment) return { ok: false, msg: 'A comment is required to reject' };
    po.approvedBy = me(); po.approvedAt = U.now();
    if (approve) { po.status = 'Open'; sendPO(po); }
    else { po.status = 'Void'; po.notes = 'Rejected: ' + comment; po.erp = '—'; }
    audit('Approval', id, approve ? 'PO approved · sent to ' + Q.site(po.site).erp : 'PO rejected', comment, po.site);
    commit();
    return { ok: true };
  };
  A.setPOStatus = (id, status, reason) => {
    const po = db().pos.find((p) => p.id === id);
    if (status === 'Void' && po.lines.some((l) => l.rec > 0)) return { ok: false, msg: 'Lines already received — close it instead of voiding' };
    if (!reason) return { ok: false, msg: 'A reason is required' };
    po.status = status;
    po.notes = reason;
    audit('Purchase order', id, 'Status → ' + status, reason, po.site);
    commit();
    return { ok: true };
  };
  // Receive PO lines. Each line creates a NEW system lot carrying the manufacturer lot and dates.
  A.receive = ({ site, poId, packingSlip, lines, src = 'Web', silent }) => {
    site = site || S.nav.siteId;
    const set = Q.settings(site);
    const po = poId ? db().pos.find((p) => p.id === poId) : null;
    const out = [];
    for (const ln of lines) {
      const good = +ln.qty > 0 ? +ln.qty : 0, dmg = +ln.dmg > 0 ? +ln.dmg : 0;
      if (!good && !dmg) continue;
      if (dmg && !ln.dmgReason) return { ok: false, msg: `${ln.item}: choose a reason for the damaged quantity` };
      const it = Q.item(ln.item);
      if (!it) return { ok: false, msg: 'Unknown item ' + ln.item };
      if (it.lotReq && !ln.mfrLot) return { ok: false, msg: `${it.id}: manufacturer lot is required` };
      if (it.expReq && !ln.mfrExp && !ln.custExp) return { ok: false, msg: `${it.id}: an expiration date is required` };
      if (it.serial && (ln.serials || []).length !== Math.round(good)) return { ok: false, msg: `${it.id}: scan one serial number per unit (${Math.round(good)} needed)` };
      const cost = ln.cost != null && ln.cost !== '' ? +ln.cost : po ? (po.lines[ln.idx] || {}).cost : it.cost;
      if (Q.costsOn(site) && !(cost > 0) && set.zeroCost === 'Block') return { ok: false, msg: `${it.id}: unit cost is $0. Fix the PO cost before receiving.` };
      let bin = ln.bin;
      if (set.receiveTo !== 'Final bin') bin = Q.bins(site).find((b) => b.type === 'Receiving staging' && (!ln.wh || b.wh === ln.wh))?.code || bin;
      if (!Q.bin(site, bin)) return { ok: false, msg: 'Choose a bin for ' + it.id };
      if (!Q.binCan(site, bin, 'receive')) return { ok: false, msg: `${bin} (${Q.bin(site, bin).type}) cannot receive stock — bin type rule` };
      if (!Q.isApproved(site, it.id, bin)) {
        if (Q.binControl(site, bin) === 'Restricted') return { ok: false, msg: `${bin} only takes approved items, and ${it.id} is not approved for it.` };
        if (!ln.override) return { ok: false, msg: `${bin} is not approved for ${it.id}. Give an override reason.` };
        audit('Override', bin, `Receipt of ${it.id} into non-approved bin ${bin}`, ln.override, site);
      }
      const conv = (it.uoms.find((u) => u.code === ln.uom) || { conv: 1 }).conv;
      const stdQty = U.r4(good * conv), dmgQty = U.r4(dmg * conv);
      const lot = newLot(site, it.id, { mfrLot: ln.mfrLot || '—', mfg: ln.mfg, mfrExp: ln.mfrExp, custExp: ln.custExp, cost, ref: poId || packingSlip || 'No PO', serials: (ln.serials || []).map((sn) => ({ sn, bin, status: 'In stock' })) });
      let t = null;
      if (stdQty > 0) {
        addStock(site, it.id, bin, lot.sys, stdQty);
        t = txn({ site, type: 'Receipt', item: it.id, lot: lot.sys, from: poId || 'No PO · ' + (packingSlip || '—'), to: bin, qty: stdQty, ref: poId || packingSlip || '', src, reason: ln.uom && ln.uom !== it.uom ? `${good} ${ln.uom} × ${conv}` : '' });
      }
      if (dmgQty > 0) {
        // FlowTrac puts damaged goods in a Damaged bin; here they go to the warehouse's quarantine bin (not available) with the reason.
        const wh = (Q.bin(site, bin) || {}).wh;
        const qb = Q.bins(site, wh).find((b) => b.type === 'Quarantine / inspection') || Q.bins(site).find((b) => b.type === 'Quarantine / inspection');
        addStock(site, it.id, qb.code, lot.sys, dmgQty);
        const td = txn({ site, type: 'Receipt · damaged', item: it.id, lot: lot.sys, from: poId || 'No PO · ' + (packingSlip || '—'), to: qb.code, qty: dmgQty, ref: poId || packingSlip || '', src, reason: ln.dmgReason });
        t = t || td;
        audit('Receipt', poId || 'No PO', `${U.qty(dmgQty)} ${it.uom} of ${it.id} received damaged into ${qb.code}`, ln.dmgReason, site);
      }
      out.push({ lot, txn: t, damaged: dmgQty });
      if (po) { const pl = po.lines[ln.idx]; const before = pl.rec || 0; pl.rec = U.r4(before + stdQty + dmgQty); if (dmgQty) pl.dmg = U.r4((pl.dmg || 0) + dmgQty); if (pl.rec > pl.ord) { audit('Over-receipt', poId, `${it.id}: received ${U.qty(pl.rec)} against ${U.qty(pl.ord)} ordered (+${U.qty(U.r4(pl.rec - Math.max(before, pl.ord)))})`, packingSlip ? 'Packing slip ' + packingSlip : '', site); out[out.length - 1].over = true; } }
      if (Q.modOn('r2r', site)) queue(site, 'r2r', poId || t.id, 'Receipt', (stdQty + dmgQty) * cost);
    }
    if (!out.length) return { ok: false, msg: 'Enter a quantity to receive' };
    if (po) {
      po.status = po.lines.every((l) => l.rec >= l.ord) ? 'Complete' : 'Backordered'; // Chemico: one PO marked Backordered, no -2 split
      po.packingSlips = [...(po.packingSlips || []), packingSlip].filter(Boolean);
    }
    audit('Receipt', poId || 'No PO', `${out.length} line(s) received · lots ${out.map((o) => o.lot.sys).join(', ')}`, packingSlip ? 'Packing slip ' + packingSlip : '', site);
    if (!silent) commit();
    return { ok: true, out };
  };

  /* ── warehouse transfer orders ───────────────────────────────────── */
  A.saveTO = (to) => {
    to.lines = to.lines.filter((l) => l.item && +l.qty > 0);
    if (!to.lines.length) return { ok: false, msg: 'Add at least one line' };
    if (to.fromWh === to.toWh) return { ok: false, msg: 'Choose two different warehouses' };
    to.id = nextId('to', 'TO-');
    to.status = 'Draft';
    to.created = U.now();
    to.hist = [{ k: 'Created', who: me(), when: U.now() }];
    db().transfers.unshift(to);
    audit('Transfer order', to.id, `${to.fromWh} → ${to.toWh} · ${to.lines.length} lines`, '', to.fromSite);
    commit();
    return { ok: true, to };
  };
  A.shipTO = (id) => {
    const to = db().transfers.find((t) => t.id === id);
    // allocate FEFO from source warehouse, remove from stock (in transit)
    for (const l of to.lines) {
      const { picks, short } = A.allocate(to.fromSite, l.item, l.qty, to.fromWh);
      if (short > 0) return { ok: false, msg: `${l.item}: short ${U.qty(short)} in ${to.fromWh}` };
      l.picks = picks;
    }
    for (const l of to.lines) for (const p of l.picks) {
      addStock(to.fromSite, l.item, p.bin, p.lot, -p.qty);
      txn({ site: to.fromSite, type: 'Transfer out', item: l.item, lot: p.lot, from: p.bin, to: `${to.id} → ${to.toWh}`, qty: -p.qty, ref: to.id });
    }
    to.status = to.toSite === to.fromSite && to.carrier === 'Internal' ? 'In transit' : 'In transit';
    to.hist.push({ k: 'Shipped', who: me(), when: U.now() });
    audit('Transfer order', id, 'Shipped · stock is in transit', '', to.fromSite);
    commit();
    return { ok: true };
  };
  A.receiveTO = (id) => {
    const to = db().transfers.find((t) => t.id === id);
    for (const l of to.lines) {
      const picks = l.picks || [{ lot: l.lot, qty: l.qty }];
      for (const p of picks) {
        const src = Q.lot(p.lot) || {};
        // Same site keeps the lot; another site gets its own system lot carrying the same manufacturer lot.
        let lotId = p.lot;
        if (to.toSite !== to.fromSite) {
          const nl = newLot(to.toSite, l.item, { mfrLot: src.mfrLot || l.mfrLot, mfg: src.mfg, mfrExp: src.mfrExp, custExp: src.custExp, cost: src.cost, ref: to.id, parent: p.lot });
          lotId = nl.sys;
        }
        addStock(to.toSite, l.item, l.toBin, lotId, p.qty);
        txn({ site: to.toSite, type: 'Transfer in', item: l.item, lot: lotId, from: `${to.id} ← ${to.fromWh}`, to: l.toBin, qty: p.qty, ref: to.id });
      }
      l.rec = l.qty;
    }
    to.status = 'Received';
    to.hist.push({ k: 'Received', who: me(), when: U.now() });
    audit('Transfer order', id, 'Received into ' + to.toWh, '', to.toSite);
    commit();
    return { ok: true };
  };

  /* ── unpost / void (FlowTrac lets users back-date and void freely; here it is a request + approval + reversal) ── */
  A.requestUnpost = (txnId, reason) => {
    if (!reason) return { ok: false, msg: 'A reason is required' };
    const t = db().txns.find((x) => x.id === txnId);
    if (!t || t.status !== 'Posted') return { ok: false, msg: 'Only posted transactions can be reversed' };
    if (db().unpostReqs.find((r) => r.txn === txnId && r.status === 'Pending')) return { ok: false, msg: 'A request is already pending' };
    if (!Q.settings(t.site).unpostApproval && Q.can('approveUnpost', t.site)) return A.reverse(txnId, reason);
    db().unpostReqs.unshift({ id: U.uid('UP-'), site: t.site, txn: txnId, reason, by: me(), when: U.now(), status: 'Pending' });
    audit('Unpost request', txnId, `${t.type} ${t.item} ${U.qty(t.qty)} — reversal requested`, reason, t.site);
    notify(t.site, `Unpost requested: ${t.type} ${t.item}`, reason, 'Site Supervisor', 'approvals', 'approval');
    commit();
    return { ok: true, pending: true };
  };
  A.reverse = (txnId, reason) => {
    const t = db().txns.find((x) => x.id === txnId);
    const site = t.site;
    // reverse the effect: move back / undo qty
    const isMove = ['Transfer', 'Putaway'].includes(t.type);
    if (isMove) {
      if (stockIn(site, t.item, t.to, t.lot) < t.qty) return { ok: false, msg: `Cannot reverse — only ${U.qty(stockIn(site, t.item, t.to, t.lot))} left in ${t.to}` };
      addStock(site, t.item, t.to, t.lot, -t.qty);
      addStock(site, t.item, t.from, t.lot, t.qty);
    } else {
      const bin = t.qty > 0 ? t.to : t.from;
      if (!Q.bin(site, bin)) return { ok: false, msg: 'This transaction type cannot be reversed here' };
      if (t.qty > 0 && stockIn(site, t.item, bin, t.lot) < t.qty) return { ok: false, msg: `Cannot reverse — only ${U.qty(stockIn(site, t.item, bin, t.lot))} left in ${bin}` };
      addStock(site, t.item, bin, t.lot, -t.qty);
    }
    t.status = 'Reversed';
    txn({ site, type: 'Reversal', item: t.item, lot: t.lot, from: isMove ? t.to : t.qty > 0 ? t.to : '—', to: isMove ? t.from : t.qty < 0 ? t.from : '—', qty: isMove ? t.qty : -t.qty, reason, ref: t.id });
    audit('Reversal', t.id, `${t.type} reversed with a new transaction dated today (original date kept)`, reason, site);
    return { ok: true };
  };
  A.decideUnpost = (id, approve, comment) => {
    const r = db().unpostReqs.find((x) => x.id === id);
    if (!approve && !comment) return { ok: false, msg: 'A comment is required to reject' };
    if (approve) {
      const res = A.reverse(r.txn, r.reason + (comment ? ' · ' + comment : ''));
      if (!res.ok) return res;
    } else audit('Unpost request', r.txn, 'Rejected', comment, r.site);
    r.status = approve ? 'Approved' : 'Rejected';
    r.decidedBy = me();
    r.decided = U.now();
    commit();
    return { ok: true };
  };
  A.addNote = (txnId, text, file) => {
    const t = db().txns.find((x) => x.id === txnId);
    t.notes = [...(t.notes || []), { who: me(), when: U.now(), text, file }];
    audit('Note', txnId, 'Note added to transaction', text, t.site);
    commit();
  };

  /* ── kits, part out, downpacking ─────────────────────────────────── */
  A.buildKit = ({ site, kit, qty, bin, compPicks }) => {
    site = site || S.nav.siteId;
    const k = Q.item(kit);
    qty = Math.round(+qty);
    if (!(qty > 0)) return { ok: false, msg: 'Enter how many kits to build' };
    // compPicks: auto FEFO when not given
    const plan = k.comps.map((c) => ({ ...c, need: c.qty * qty, ...A.allocate(site, c.item, c.qty * qty) }));
    const short = plan.find((p) => p.short > 0);
    if (short) return { ok: false, msg: `Short ${U.qty(short.short)} of ${short.item} to build ${qty} kits` };
    const exps = [];
    plan.forEach((p) => p.picks.forEach((pk) => {
      addStock(site, p.item, pk.bin, pk.lot, -pk.qty);
      const e = Q.expOf(Q.lot(pk.lot));
      if (e) exps.push(e);
      txn({ site, type: 'Kit consume', item: p.item, lot: pk.lot, from: pk.bin, to: 'Kit build', qty: -pk.qty });
    }));
    const lot = newLot(site, kit, { mfrLot: 'KIT-' + CMIS.TODAY.replace(/-/g, '').slice(2), mfrExp: exps.sort()[0] || '', mfg: CMIS.TODAY, cost: U.sum(k.comps, (c) => c.qty * (Q.item(c.item) || {}).cost), ref: 'Kit build' });
    lot.components = plan.flatMap((p) => p.picks.map((pk) => ({ item: p.item, lot: pk.lot, qty: pk.qty / qty })));
    addStock(site, kit, bin, lot.sys, qty);
    txn({ site, type: 'Kit build', item: kit, lot: lot.sys, from: 'Components', to: bin, qty });
    audit('Kit build', kit, `${qty} kits built into ${bin} · lot ${lot.sys} expires with earliest component ${lot.mfrExp || '—'}`, '', site);
    commit();
    return { ok: true, lot };
  };
  A.partOut = ({ site, kit, lot, from, qty, toBin }) => {
    site = site || S.nav.siteId;
    qty = Math.round(+qty);
    const k = Q.item(kit);
    if (stockIn(site, kit, from, lot) < qty) return { ok: false, msg: `Only ${stockIn(site, kit, from, lot)} kits in ${from}` };
    const kl = Q.lot(lot);
    addStock(site, kit, from, lot, -qty);
    txn({ site, type: 'Part out', item: kit, lot, from, to: 'Components', qty: -qty });
    k.comps.forEach((c) => {
      const src = (kl.components || []).find((x) => x.item === c.item);
      let compLot = src ? src.lot : null;
      if (!compLot || !Q.lot(compLot)) compLot = newLot(site, c.item, { mfrLot: kl.mfrLot, mfrExp: kl.mfrExp, ref: 'Part out ' + lot }).sys;
      addStock(site, c.item, toBin, compLot, c.qty * qty);
      txn({ site, type: 'Part out', item: c.item, lot: compLot, from: 'Kit ' + lot, to: toBin, qty: c.qty * qty });
    });
    audit('Part out', kit, `${qty} kits broken into components in ${toBin}`, '', site);
    commit();
    return { ok: true };
  };
  A.downpack = ({ site, child, lot, from, parentQty, toBin }) => {
    site = site || S.nav.siteId;
    const c = Q.item(child);
    const p = Q.item(c.packOf.item);
    parentQty = U.r4(parentQty);
    if (!(parentQty > 0)) return { ok: false, msg: 'Enter how much to repack' };
    if (stockIn(site, p.id, from, lot) < parentQty) return { ok: false, msg: `Only ${U.qty(stockIn(site, p.id, from, lot))} ${p.uom} in ${from}` };
    const pl = Q.lot(lot);
    const childQty = U.r4(parentQty * c.packOf.factor);
    addStock(site, p.id, from, lot, -parentQty);
    const nl = newLot(site, child, { mfrLot: pl.mfrLot, mfg: pl.mfg, mfrExp: pl.mfrExp, custExp: pl.custExp, cost: U.r4((pl.cost || p.cost) / c.packOf.factor), ref: 'Downpack ' + lot, parent: lot });
    addStock(site, child, toBin, nl.sys, childQty);
    txn({ site, type: 'Downpack', item: p.id, lot, from, to: 'Repack', qty: -parentQty });
    txn({ site, type: 'Downpack', item: child, lot: nl.sys, from: 'Repack of ' + lot, to: toBin, qty: childQty });
    audit('Downpack', child, `${U.qty(parentQty)} ${p.uom} of ${p.id} → ${U.qty(childQty)} ${c.uom} · new lot ${nl.sys} keeps mfr lot ${pl.mfrLot} and expiry`, '', site);
    commit();
    return { ok: true, lot: nl };
  };

  /* ── expired stock: isolate, recertify, discard ──────────────────── */
  A.isolateExpired = (site) => {
    site = site || S.nav.siteId;
    let n = 0;
    Q.invAt(site).forEach((r) => {
      const l = Q.lot(r.lot);
      if (Q.expOf(l) && U.days(CMIS.TODAY, Q.expOf(l)) < 0 && !Q.binHeld(site, r.bin)) {
        const wh = (Q.bin(site, r.bin) || {}).wh;
        const x = Q.bins(site, wh).find((b) => b.type === 'Expired / waste staging');
        if (x) { A.move({ site, item: r.item, lot: r.lot, from: r.bin, to: x.code, qty: r.qty, type: 'Isolate expired', silent: true }); n++; }
      }
    });
    audit('Expired stock', site, `${n} expired stock row(s) moved to expired staging`, '', site);
    commit();
    return { ok: true, n };
  };
  A.recertify = ({ sys, newExp, test, result, reason, toBin }) => {
    if (!reason || !newExp) return { ok: false, msg: 'New expiry and a reason are required' };
    if (result !== 'Pass') return { ok: false, msg: 'Only a passed test can recertify a lot' };
    const l = Q.lot(sys);
    const old = Q.expOf(l);
    l.custExp = newExp;
    if (l.mfrExp && l.mfrExp < newExp) l.mfrExp = newExp;
    l.test = test || CMIS.TODAY;
    l.result = result;
    l.recert = [...(l.recert || []), { ts: U.now(), user: me(), from: old, to: newExp, reason }];
    l.log = [...(l.log || []), { ts: U.now(), user: me(), diffs: [`expiry ${old} → ${newExp}`], reason: 'Recertified · ' + reason }];
    // move back out of expired staging
    if (toBin) Q.invAt(l.site).filter((r) => r.lot === sys && Q.binHeld(l.site, r.bin)).forEach((r) => A.move({ site: l.site, item: r.item, lot: sys, from: r.bin, to: toBin, qty: r.qty, type: 'Recertify', silent: true, override: 'Recertified' }));
    audit('Recertify', sys, `Expiry ${old} → ${newExp} · test ${result}`, reason, l.site);
    commit();
    return { ok: true };
  };
  A.discard = ({ site, rows, reason, method }) => {
    site = site || S.nav.siteId;
    if (!reason) return { ok: false, msg: 'A reason is required' };
    let n = 0;
    rows.forEach((r) => {
      const have = stockIn(site, r.item, r.bin, r.lot);
      if (have <= 0) return;
      addStock(site, r.item, r.bin, r.lot, -have);
      const l = Q.lot(r.lot);
      // serial items are included (FlowTrac's Discard Expired skipped them)
      if (l && l.serials && l.serials.length) l.serials.forEach((s) => { if (s.bin === r.bin && s.status === 'In stock') s.status = 'Discarded'; });
      txn({ site, type: 'Discard', item: r.item, lot: r.lot, from: r.bin, to: method || 'Hazardous waste', qty: -have, reason });
      n++;
    });
    audit('Discard', site, `${n} row(s) discarded · ${method || 'Hazardous waste'}`, reason, site);
    commit();
    return { ok: true, n };
  };

  /* ── cycle counts ────────────────────────────────────────────────── */
  A.createCount = ({ site, scope, target, bins, items, freq, due, who }) => {
    site = site || S.nav.siteId;
    if (!(bins || []).length && !(items || []).length) return { ok: false, msg: 'Choose what to count' };
    const id = nextId('cc', 'CC-0');
    db().counts.unshift({ id, site, scope, target, bins: bins || [], items: items || [], freq, due, who, status: 'Scheduled' });
    audit('Cycle count', id, `${scope} count scheduled · ${target} · due ${due}`, '', site);
    commit();
    return { ok: true, id };
  };
  // Lines expected for a count: every stock row in its bins/items
  Q.countRows = (c) => { const bins = c.bins || [], items = c.items || []; return Q.invAt(c.site).filter((r) => (bins.length ? bins.includes(r.bin) : true) && (items.length ? items.includes(r.item) : true) && !Q.binHeld(c.site, r.bin)); };
  A.recordCount = (ccId, counted, src = 'Web') => {
    const c = db().counts.find((x) => x.id === ccId);
    const thr = Q.settings(c.site).variance;
    const usageMode = Q.modOn('countUsage', c.site);
    db().countLines = db().countLines.filter((l) => l.cc !== ccId);
    counted.forEach((x, i) => {
      const exp = stockIn(c.site, x.item, x.bin, x.lot);
      const cnt = U.r4(x.cnt);
      const pct = exp ? (Math.abs(cnt - exp) / exp) * 100 : cnt ? 100 : 0;
      let status = cnt === exp ? 'match' : !(thr > 0) || pct <= thr ? 'auto' : 'pending';
      if (usageMode && cnt < exp) status = 'usage';
      // Count-ups follow the bin's item control, like any stock entering a bin (Chemico, 10 Dec)
      if (status === 'auto' && cnt > exp && !Q.isApproved(c.site, x.item, x.bin)) {
        if (Q.binControl(c.site, x.bin) === 'Restricted') status = 'blocked';
        else audit('Override', x.bin, `Count added ${U.qty(cnt - exp)} of ${x.item} to non-approved bin ${x.bin}`, 'Count ' + ccId, c.site);
      }
      const line = { id: ccId + '-' + i, cc: ccId, site: c.site, bin: x.bin, item: x.item, lot: x.lot, exp, cnt, status };
      db().countLines.push(line);
      if (status === 'auto') A.adjust({ site: c.site, item: x.item, lot: x.lot, bin: x.bin, delta: cnt - exp, reason: `Counted ${U.qty(cnt)}, expected ${U.qty(exp)}`, type: 'Count', silent: true, ref: ccId, src });
      if (status === 'usage') {
        const b = Q.bin(c.site, x.bin) || {};
        addStock(c.site, x.item, x.bin, x.lot, cnt - exp);
        txn({ site: c.site, type: 'Count usage', item: x.item, lot: x.lot, from: x.bin, to: b.dept || '—', qty: cnt - exp, cc: b.cc, ref: ccId, src });
      }
      db().lastCount[c.site + '|' + x.bin] = CMIS.TODAY;
    });
    c.counted = U.now();
    c.status = db().countLines.some((l) => l.cc === ccId && l.status === 'pending') ? 'Counted' : 'Closed';
    const pend = db().countLines.filter((l) => l.cc === ccId && l.status === 'pending').length;
    const blocked = db().countLines.filter((l) => l.cc === ccId && l.status === 'blocked').length;
    audit('Cycle count', ccId, `${counted.length} lines counted${thr > 0 ? ` · ${pend} variance(s) over ${thr}% waiting for approval` : ''}${blocked ? ` · ${blocked} count-up(s) not posted: item not approved for a restricted bin` : ''}`, '', c.site);
    if (pend) notify(c.site, `${ccId}: ${pend} variance(s) need approval`, c.target, 'Site Supervisor', 'counts', 'approval');
    commit();
    return { ok: true, pend };
  };
  A.decideCountLine = (id, approve) => {
    const l = db().countLines.find((x) => x.id === id);
    if (!Q.can('approveVar', l.site)) return { ok: false, msg: 'Your role cannot approve count variances' };
    if (approve) {
      const cur = stockIn(l.site, l.item, l.bin, l.lot);
      const delta = U.r4(l.cnt - cur);
      if (delta) {
        addStock(l.site, l.item, l.bin, l.lot, delta);
        txn({ site: l.site, type: 'Count', item: l.item, lot: l.lot, from: delta < 0 ? l.bin : '—', to: delta > 0 ? l.bin : '—', qty: delta, reason: `Counted ${U.qty(l.cnt)}, expected ${U.qty(l.exp)} · variance approved`, ref: l.cc });
      }
      l.status = 'approved';
    } else l.status = 'recount';
    audit('Cycle count', l.cc, `${l.bin} ${l.item}: variance ${approve ? 'approved' : 'sent for recount'}`, '', l.site);
    const c = db().counts.find((x) => x.id === l.cc);
    if (!db().countLines.some((x) => x.cc === l.cc && x.status === 'pending')) c.status = db().countLines.some((x) => x.cc === l.cc && x.status === 'recount') ? 'Recount' : 'Closed';
    commit();
    return { ok: true };
  };

  /* ── outbound orders, approvals, picking, shipping ───────────────── */
  A.saveOrder = ({ site, dept, cc, lines, need, onBehalf, type = 'Requisition', submit, note }) => {
    site = site || S.nav.siteId;
    lines = lines.filter((l) => l.item && +l.qty > 0).map((l) => ({ item: l.item, qty: U.r4(l.qty), picked: 0 }));
    if (!lines.length) return { ok: false, msg: 'Add at least one item' };
    for (const l of lines) { const chk = Q.limitCheck(site, l.item, l.qty); if (chk) return { ok: false, msg: chk }; }
    const requester = onBehalf || me();
    const o = { id: type === 'Requisition' && Q.modOn('portal', site) ? nextId('rq', 'RQ-') : nextId('so', 'SO-'), site, type, dept, cc: cc || (Q.user().cc || {})[site] || '', requester, enteredBy: onBehalf ? me() : '', created: U.now(), need: need || U.addDays(CMIS.TODAY, 2), status: 'draft', lines, hist: [], note };
    db().orders.unshift(o);
    audit('Order', o.id, `${type} created for ${dept}${onBehalf ? ' on behalf of ' + onBehalf : ''}`, '', site);
    if (submit) return A.orderAct(o.id, 'submit');
    commit();
    return { ok: true, order: o };
  };
  // FlowTrac "Pick Accounts" limits: most a customer may order per order and per period of N days.
  Q.orderLimit = (site, item) => ((Q.item(item) || {}).limits || {})[site] || null;
  Q.orderedInPeriod = (site, item, days) => {
    const since = U.addDays(CMIS.TODAY, -days);
    return U.r4(U.sum(db().orders.filter((o) => o.site === site && !['draft', 'cancelled'].includes(o.status) && (o.created || '').slice(0, 10) >= since).flatMap((o) => o.lines).filter((l) => l.item === item), (l) => l.qty));
  };
  Q.limitCheck = (site, item, qty) => {
    const lim = Q.orderLimit(site, item);
    if (!lim) return '';
    const u = (Q.item(item) || {}).uom || '', es = S.nav.lang === 'es', days = lim.days || 30;
    if (lim.perOrder && qty > lim.perOrder) return es ? `${item}: máximo ${lim.perOrder} ${u} por pedido` : `${item}: at most ${lim.perOrder} ${u} per order for this customer`;
    if (lim.perPeriod) {
      const done = Q.orderedInPeriod(site, item, days), left = U.qty(Math.max(0, lim.perPeriod - done));
      if (done + qty > lim.perPeriod) return es ? `${item}: el límite es ${lim.perPeriod} ${u} cada ${days} días — ya se pidieron ${U.qty(done)}, quedan ${left}` : `${item}: limit is ${lim.perPeriod} ${u} per ${days} days — ${U.qty(done)} already ordered, ${left} left`;
    }
    return '';
  };
  Q.limitText = (site, item) => {
    const lim = Q.orderLimit(site, item);
    if (!lim) return '';
    const es = S.nav.lang === 'es', days = lim.days || 30, left = lim.perPeriod ? U.qty(Math.max(0, lim.perPeriod - Q.orderedInPeriod(site, item, days))) : '';
    return [lim.perOrder ? (es ? `Máx. ${lim.perOrder} por pedido` : `Max ${lim.perOrder} per order`) : '', lim.perPeriod ? (es ? `${left} disponibles en ${days} días` : `${left} left in ${days} days`) : ''].filter(Boolean).join(' · ');
  };
  A.orderAct = (id, act, comment = '') => {
    const o = db().orders.find((x) => x.id === id);
    const site = o.site;
    const set = Q.settings(site);
    const val = Q.orderValue(o);
    const h = (k) => o.hist.push({ k, who: me(), when: U.now(), comment });
    if (act === 'submit') {
      h('sub');
      if (Q.modOn('approvals', site)) {
        o.status = 'pending_s1';
        notify(site, `${o.id} waiting for Tier 1`, `${o.dept} · ${U.money0(val)}`, 'Supervisor · Tier 1', 'approvals', 'approval');
      } else { o.status = 'released'; h('rel'); }
      if (Q.modOn('poToSo', site)) queue(site, 'poToSo', o.id, 'Sales order', val);
    } else if (act === 't1') {
      if (!Q.can('t1', site)) return { ok: false, msg: 'Your role cannot approve Tier 1' };
      h('s1');
      if (val > set.tier2) { o.status = 'pending_s2'; notify(site, `${o.id} waiting for Tier 2`, `${o.dept} · ${U.money0(val)} (over ${U.money0(set.tier2)})`, 'Supervisor · Tier 2', 'approvals', 'approval'); }
      else { o.status = 'released'; h('rel'); }
    } else if (act === 't2') {
      if (!Q.can('t2', site)) return { ok: false, msg: 'Your role cannot approve Tier 2' };
      h('s2'); o.status = 'released'; h('rel');
    } else if (act === 'reject') {
      if (!comment) return { ok: false, msg: 'A comment is required to reject' };
      h('rej'); o.status = 'draft';
      notify(site, `${o.id} returned to requester`, comment, 'Requester', 'outbound');
    } else if (act === 'cancel') {
      h('cancel'); o.status = 'cancelled';
    } else if (act === 'pick') {
      // FEFO pick list
      o.picks = o.lines.map((l) => ({ item: l.item, ...A.allocate(site, l.item, l.qty - (l.picked || 0)) }));
      o.status = 'picking';
      h('pick');
    } else if (act === 'ship') {
      if (!o.picks) return { ok: false, msg: 'Create the pick list first' };
      for (const pl of o.picks) for (const p of pl.picks) {
        if (stockIn(site, pl.item, p.bin, p.lot) < p.qty) return { ok: false, msg: `${pl.item} in ${p.bin}: stock changed since the pick list — rebuild it` };
      }
      o.picks.forEach((pl) => pl.picks.forEach((p) => {
        addStock(site, pl.item, p.bin, p.lot, -p.qty);
        const l = Q.lot(p.lot);
        if (l && l.serials && l.serials.length) { let k = p.qty; l.serials.forEach((s) => { if (k > 0 && s.bin === p.bin && s.status === 'In stock') { s.status = 'Shipped · ' + o.id; k--; } }); }
        txn({ site, type: 'Ship', item: pl.item, lot: p.lot, from: p.bin, to: o.id, qty: -p.qty, ref: o.id, cc: o.cc });
        const ln = o.lines.find((x) => x.item === pl.item);
        ln.picked = U.r4((ln.picked || 0) + p.qty);
      }));
      o.status = 'shipped';
      h('ship');
    }
    audit(act === 't1' || act === 't2' ? 'Approval' : 'Order', id, { submit: 'Submitted', t1: 'Supervisor 1 approved', t2: 'Supervisor 2 approved', reject: 'Rejected and returned', cancel: 'Cancelled', pick: 'Pick list created (FEFO)', ship: 'Shipped' }[act], comment, site);
    commit();
    return { ok: true, order: o };
  };
  A.reorderFrom = (id) => {
    const o = db().orders.find((x) => x.id === id);
    return A.saveOrder({ site: o.site, dept: o.dept, cc: o.cc, lines: o.lines.map((l) => ({ item: l.item, qty: l.qty })), type: o.type });
  };
  A.createReturn = ({ orderId, lines, reason, disposition, bin }) => {
    const o = db().orders.find((x) => x.id === orderId);
    if (!reason) return { ok: false, msg: 'A reason is required' };
    const site = o.site;
    lines = lines.filter((l) => +l.qty > 0);
    if (!lines.length) return { ok: false, msg: 'Enter a quantity to return' };
    const wh = Q.whs(site)[0].id;
    const target = disposition === 'Restock' ? bin : Q.bins(site, wh).find((b) => b.type === 'Quarantine / inspection').code;
    const id = nextId('rt', 'RMA-');
    lines.forEach((l) => {
      const shippedLot = (o.picks || []).flatMap((pl) => pl.picks.map((p) => ({ ...p, item: pl.item }))).find((p) => p.item === l.item);
      const lot = shippedLot ? shippedLot.lot : newLot(site, l.item, { mfrLot: 'RETURN', ref: id }).sys;
      if (disposition !== 'Discard') {
        addStock(site, l.item, target, lot, +l.qty);
        txn({ site, type: 'Return', item: l.item, lot, from: orderId, to: target, qty: +l.qty, reason, ref: id });
      } else txn({ site, type: 'Return · discard', item: l.item, lot, from: orderId, to: 'Hazardous waste', qty: 0, reason, ref: id });
    });
    db().returns.unshift({ id, site, order: orderId, lines, reason, disposition, bin: target, when: U.now(), by: me() });
    audit('Return', id, `${lines.length} line(s) from ${orderId} · ${disposition}${disposition !== 'Discard' ? ' into ' + target : ''}`, reason, site);
    commit();
    return { ok: true, id };
  };

  /* ── needs review ────────────────────────────────────────────────── */
  A.resolveReview = (id, action, fix) => {
    const r = db().reviews.find((x) => x.id === id);
    if (action === 'post') {
      let res;
      if (r.type === 'Move') res = A.move({ site: r.site, item: r.item, lot: r.lot, from: r.from, to: r.to, qty: fix ? fix.qty : r.qty, src: 'Scanner · corrected', silent: true, override: 'Corrected from Needs review' });
      else if (r.type === 'Issue') res = A.issue({ site: r.site, item: r.item, lot: fix && fix.lot ? fix.lot : r.lot, bin: fix && fix.bin ? fix.bin : r.from, qty: fix ? fix.qty : r.qty, dept: r.to, src: 'Scanner · corrected', silent: true });
      else res = { ok: true };
      if (!res.ok) return res;
    }
    r.status = action === 'post' ? 'posted' : action === 'return' ? 'returned' : 'voided';
    r.by = me();
    r.when = U.now();
    audit('Needs review', id, { post: 'Corrected and posted', return: 'Returned to device', void: 'Voided' }[action], '', r.site);
    commit();
    return { ok: true };
  };

  /* ── users, groups, roles ────────────────────────────────────────── */
  A.setAccess = (uid, site, role) => {
    const u = Q.user(uid);
    if (role && !Q.canGrant(role, site)) return { ok: false, msg: 'You cannot grant ' + role };
    if (role) u.direct[site] = role; else delete u.direct[site];
    audit('Access', u.name, role ? `${role} at ${Q.site(site).short}` : `Removed from ${Q.site(site).short}`, '', site);
    commit();
    return { ok: true };
  };
  A.setUserCC = (uid, site, cc) => { const u = Q.user(uid); u.cc = { ...(u.cc || {}), [site]: cc }; audit('Access', u.name, `Cost center at ${Q.site(site).short} → ${cc || '—'}`, '', site); commit(); };
  A.inviteUser = ({ name, email, site, role, cc }) => {
    if (!name || !email) return { ok: false, msg: 'Name and e-mail are required' };
    const id = U.uid('u');
    db().users.push({ id, name, email, direct: { [site]: role }, groups: {}, last: 'Invited', cc: cc ? { [site]: cc } : {} });
    audit('Access', name, `Invited as ${role} at ${Q.site(site).short}`, '', site);
    commit();
    return { ok: true };
  };
  A.setGroupRole = (uid, gid, role) => { const u = Q.user(uid); if (role) u.groups[gid] = role; else delete u.groups[gid]; audit('Access', u.name, role ? `${role} across ${gid}` : `Removed from group ${gid}`); commit(); };
  A.toggleGroupSite = (gid, site) => { const g = db().groups.find((x) => x.id === gid); g.sites = g.sites.includes(site) ? g.sites.filter((s) => s !== site) : [...g.sites, site]; audit('Access', g.name, 'Sites: ' + g.sites.join(', ')); commit(); };
  A.saveRole = ({ name, desc, copyFrom, perms, old }) => {
    if (!name) return { ok: false, msg: 'Give the role a name' };
    if (old) {
      const r = Q.role(old);
      if (old !== name && Q.role(name)) return { ok: false, msg: 'A role with that name exists' };
      r.name = name; r.desc = desc; if (perms) r.perms = perms;
      if (old !== name) db().users.forEach((u) => { Object.keys(u.direct).forEach((s) => { if (u.direct[s] === old) u.direct[s] = name; }); Object.keys(u.groups).forEach((g) => { if (u.groups[g] === old) u.groups[g] = name; }); });
      audit('Role', name, 'Role updated');
    } else {
      if (Q.role(name)) return { ok: false, msg: 'A role with that name exists' };
      const src = Q.role(copyFrom);
      db().roles.push({ name, desc: desc || '', base: false, perms: perms || (src ? [...src.perms] : ['m:dashboard']) });
      audit('Role', name, `Custom role created${src ? ' from ' + copyFrom : ''}`);
    }
    commit();
    return { ok: true };
  };
  A.deleteRole = (name) => {
    const used = db().users.some((u) => Object.values(u.direct).includes(name) || Object.values(u.groups).includes(name));
    if (used) return { ok: false, msg: 'Role is assigned to people — move them first' };
    db().roles = db().roles.filter((r) => r.name !== name);
    audit('Role', name, 'Role deleted');
    commit();
    return { ok: true };
  };
  A.togglePerm = (role, k) => {
    const r = Q.role(role);
    if (role === 'Chemico Admin') return { ok: false, msg: 'Chemico Admin always has every permission' };
    r.perms = r.perms.includes(k) ? r.perms.filter((x) => x !== k) : [...r.perms, k];
    audit('Role', role, `${r.perms.includes(k) ? 'Granted' : 'Removed'} ${k}`);
    commit();
    return { ok: true };
  };

  /* ── config ──────────────────────────────────────────────────────── */
  A.toggleMod = (site, k) => { const m = db().modules[site]; m[k] = m[k] ? 0 : 1; audit('Config change', Q.site(site).short, `${k} turned ${m[k] ? 'on' : 'off'}`, '', site); commit(); };
  A.setSetting = (site, k, v) => { const s = db().settings[site]; const old = s[k]; s[k] = v; audit('Config change', Q.site(site).short, `${k}: ${old} → ${v}`, '', site); commit(); };
  A.savePartner = (kind, rec, isNew) => {
    const list = db()[kind];
    if (isNew) { rec.id = rec.id || U.uid(kind === 'vendors' ? 'V-' : 'C-'); list.push(rec); } else list[list.findIndex((x) => x.id === rec.id)] = rec;
    audit(kind === 'vendors' ? 'Vendor' : 'Customer', rec.name, isNew ? 'Created' : 'Updated');
    commit();
    return { ok: true };
  };

  /* ── reports, schedules, alerts, inbox ───────────────────────────── */
  A.saveReport = (r) => { r.id = U.uid('R-'); r.site = S.nav.siteId; r.owner = me(); db().savedReports.unshift(r); audit('Report', r.name, 'Custom report saved'); commit(); return { ok: true }; };
  A.saveSchedule = (s) => { if (!s.to) return { ok: false, msg: 'Add at least one recipient' }; s.id = U.uid('SC-'); s.site = S.nav.siteId; s.active = true; s.last = '—'; s.next = U.addDays(CMIS.TODAY, 1) + ' 06:00'; db().schedules.unshift(s); audit('Schedule', s.report, `Scheduled ${s.freq} · ${s.format} to ${s.to}`); commit(); return { ok: true }; };
  A.toggleSchedule = (id) => { const s = db().schedules.find((x) => x.id === id); s.active = !s.active; commit(); };
  A.runScheduleNow = (id) => { const s = db().schedules.find((x) => x.id === id); s.last = U.now(); notify(s.site, `Scheduled report sent: ${s.report}`, `${s.format} to ${s.to}`, 'Site Supervisor', 'reports', 'report'); audit('Schedule', s.report, 'Sent now (simulated e-mail)'); commit(); };
  A.saveAlert = (a) => { if (!a.name) return { ok: false, msg: 'Name the alert' }; a.id = U.uid('AL-'); a.site = S.nav.siteId; a.active = true; db().alerts.unshift(a); audit('Alert', a.name, 'Alert rule created'); commit(); return { ok: true }; };
  A.toggleAlert = (id) => { const a = db().alerts.find((x) => x.id === id); a.active = !a.active; commit(); };
  A.markRead = (id) => { const n = db().inbox.find((x) => x.id === id); if (n) n.read = true; commit(); };
  A.markAllRead = (site) => { db().inbox.filter((n) => n.site === site).forEach((n) => (n.read = true)); commit(); };
  // Evaluate alert rules now (what the nightly job does)
  A.runAlerts = (site) => {
    site = site || S.nav.siteId;
    let n = 0;
    db().alerts.filter((a) => a.site === site && a.active).forEach((a) => {
      if (a.rule === 'expiry') db().lots.filter((l) => l.site === site && Q.expOf(l) && U.days(CMIS.TODAY, Q.expOf(l)) >= 0 && U.days(CMIS.TODAY, Q.expOf(l)) <= a.value && Q.onHandLot(l.sys) > 0).forEach((l) => { notify(site, `${l.item} lot ${l.sys} expires ${Q.expOf(l)}`, `${U.qty(Q.onHandLot(l.sys))} on hand`, a.to, 'lots'); n++; });
      if (a.rule === 'belowMin') Q.whs(site).forEach((w) => db().items.forEach((it) => { if (Q.belowMin(site, w.id, it.id)) { notify(site, `${it.id} below minimum in ${w.id}`, `Available ${U.qty(Q.available(site, it.id, w.id))} · min ${Q.whMM(w.id, it.id)[0]}`, a.to, 'reorder'); n++; } }));
    });
    audit('Alert', site, `Alert rules evaluated · ${n} notification(s)`);
    commit();
    return { ok: true, n };
  };
  Q.onHandLot = (sys) => U.r4(U.sum(db().inv.filter((r) => r.lot === sys), (r) => r.qty));

  /* ── integrations, ERP queue, jobs ───────────────────────────────── */
  function queue(site, flow, ref, type, amount) {
    const gl = { ula: '5100-ULA', chi: '5100-MX', mxl: '5100-MX', slp: '5100-MX', std: '5100-DEM', boe: '5100-BOE', gm: '5100-GM' }[site] || '';
    const rec = { id: U.uid('Q-'), site, flow, ref, type, erp: Q.site(site).erp, created: U.now(), amount: U.r4(amount), gl, status: 'Pending', msg: '' };
    // Validate before it enters the queue (FlowTrac let 383 $0 records with empty GL pile up)
    if (!(rec.amount > 0)) { rec.status = 'Blocked'; rec.msg = 'Validation: amount is $0.00'; }
    else if (!rec.gl) { rec.status = 'Blocked'; rec.msg = 'Validation: GL account is empty'; }
    db().erpQueue.unshift(rec);
  }
  A.queue = queue;
  A.syncNow = (site, flow) => {
    let n = 0, f = 0;
    db().erpQueue.filter((q) => q.site === site && (!flow || q.flow === flow) && ['Pending', 'Error'].includes(q.status)).forEach((q) => {
      if (q.erp === 'P21' && q.status === 'Error' && Math.random() < 0.0) { f++; return; }
      q.status = 'Sent';
      q.msg = `${q.erp} ${q.type.toLowerCase()} ${Math.floor(10000 + Math.random() * 89999)}`;
      q.sent = U.now();
      n++;
    });
    audit('Sync', Q.site(site).short, `Sync now (simulated) · ${n} sent${f ? ', ' + f + ' failed' : ''}`, '', site);
    commit();
    return { ok: true, n };
  };
  A.fixQueue = (id, gl, amount) => {
    const q = db().erpQueue.find((x) => x.id === id);
    if (gl != null) q.gl = gl;
    if (amount != null) q.amount = +amount;
    if (!(q.amount > 0)) { q.status = 'Blocked'; q.msg = 'Validation: amount is $0.00'; }
    else if (!q.gl) { q.status = 'Blocked'; q.msg = 'Validation: GL account is empty'; }
    else { q.status = 'Pending'; q.msg = 'Fixed — waiting for next sync'; }
    audit('Sync', q.ref, 'ERP record corrected', `GL ${q.gl} · ${U.money(q.amount)}`, q.site);
    commit();
    return { ok: true };
  };
  A.runJob = (id) => {
    const j = db().jobs.find((x) => x.id === id);
    j.last = U.now();
    j.status = 'OK';
    j.lastResult = 'OK · run manually by ' + me();
    if (id === 'J-02') A.runAlerts(S.nav.siteId);
    if (id === 'J-03') {
      let n = 0;
      db().pos.filter((p) => p.status === 'Open' && U.days(p.due, CMIS.TODAY) > Q.settings(p.site).staleDays).forEach((p) => { p.status = 'Stale'; n++; });
      j.lastResult = `OK · ${n} PO(s) marked stale`;
    }
    if (id === 'J-05') { db().erpQueue.filter((q) => q.erp === 'P21' && q.status === 'Error').forEach((q) => { q.status = 'Sent'; q.msg = 'P21 receipt ' + Math.floor(80000 + Math.random() * 9999); }); j.lastResult = 'OK · retried failed P21 receipts'; }
    audit('Job', j.name, 'Run now', '', S.nav.siteId);
    commit();
    return { ok: true };
  };
  A.toggleJob = (id) => { const j = db().jobs.find((x) => x.id === id); j.active = !j.active; audit('Job', j.name, j.active ? 'Resumed' : 'Paused'); commit(); };

  /* ── imports ─────────────────────────────────────────────────────── */
  A.importRows = (kind, rows) => {
    let ok = 0;
    const errs = [];
    rows.forEach((r, i) => {
      try {
        if (kind === 'minmax') {
          if (!Q.item(r.item)) throw new Error('unknown item ' + r.item);
          if (!db().warehouses.find((w) => w.id === r.warehouse)) throw new Error('unknown warehouse ' + r.warehouse);
          if (+r.max < +r.min) throw new Error('max below min');
          db().whMM[r.warehouse + '|' + r.item] = [+r.min, +r.max];
        } else if (kind === 'bins') {
          if (!db().warehouses.find((w) => w.id === r.warehouse)) throw new Error('unknown warehouse ' + r.warehouse);
          const site = db().warehouses.find((w) => w.id === r.warehouse).site;
          if (Q.bin(site, r.code)) throw new Error('bin exists ' + r.code);
          const p = r.code.split('-');
          db().bins.push({ site, wh: r.warehouse, code: r.code, area: p[0] || '', section: p[1] || '', level: p[2] || '', pos: p[3] || '', barcode: `B~${r.warehouse}~${r.code}`, type: r.type || 'Shelf', dept: r.department || '', cc: '', tags: {}, active: true });
        } else if (kind === 'items') {
          if (!r.id || !r.name) throw new Error('id and name required');
          if (Q.item(r.id)) throw new Error('item exists ' + r.id);
          db().items.push({ id: r.id, name: r.name, uom: r.uom || 'EA', erpSys: r.erp || 'P21', erpCode: r.id, mfr: r.manufacturer || '', mpn: r.mpn || '', barcode: r.barcode || '', container: r.container || '', size: r.size || '', haz: { cls: r.hazard || 'None', un: '—', signal: '—', sds: '', sdsDate: '' }, shelf: +r.shelf || 0, cost: +r.cost || 0, price: +r.price || 0, cat: r.category || '', storage: 'Shelf', expRule: 'Manufacturer expiration', status: 'Active', lotReq: true, expReq: r.expires !== 'N', serial: false, kit: false, comps: [], aliases: [], vendors: [], uoms: [{ code: r.uom || 'EA', name: r.uom || 'Each', conv: 1 }], fn: {} });
        }
        ok++;
      } catch (e) { errs.push(`Row ${i + 2}: ${e.message}`); }
    });
    audit('Import', kind, `${ok} row(s) imported, ${errs.length} rejected`);
    commit();
    return { ok: true, n: ok, errs };
  };

  /* ── scanner sync (offline queue from the scanner page) ──────────── */
  A.syncScans = (scans) => {
    const results = [];
    scans.forEach((s) => {
      if (db().txns.find((t) => t.scanId === s.uid) || db().reviews.find((r) => r.scanId === s.uid)) { results.push({ uid: s.uid, ok: true, dup: true }); return; }
      const prev = S.nav.userId;
      let res;
      if (s.type === 'Move' || s.type === 'Putaway') res = A.move({ site: s.site, item: s.item, lot: s.lot, from: s.from, to: s.to, qty: s.qty, type: s.type === 'Putaway' ? 'Putaway' : 'Transfer', override: s.override, src: 'Scanner', silent: true });
      else if (s.type === 'Issue') res = A.issue({ site: s.site, item: s.item, lot: s.lot, bin: s.from, qty: s.qty, dept: s.to, src: 'Scanner', silent: true });
      else if (s.type === 'Adjust') res = A.adjust({ site: s.site, item: s.item, lot: s.lot, bin: s.from, delta: s.qty, reason: s.reason || 'Count correction', src: 'Scanner', silent: true });
      else if (s.type === 'Receive') res = A.receive({ site: s.site, lines: [{ item: s.item, qty: s.qty, mfrLot: s.mfrLot, mfrExp: s.mfrExp, bin: s.to, override: s.override, serials: s.serials }], packingSlip: s.ref || 'Scanner', src: 'Scanner', silent: true });
      else if (s.type === 'Count') res = A.recordCount(s.cc, s.lines, 'Scanner');
      else if (s.type === 'RFID') {
        res = { ok: true };
        s.lines.forEach((ln) => { const cur = stockIn(s.site, ln.item, s.from, ln.lot); if (cur !== ln.cnt) A.adjust({ site: s.site, item: ln.item, lot: ln.lot, bin: s.from, delta: ln.cnt - cur, reason: 'RFID count', type: 'Count', src: 'Scanner · RFID', silent: true }); });
      }
      S.nav.userId = prev;
      if (res && res.ok) {
        if (res.txn) res.txn.scanId = s.uid;
        results.push({ uid: s.uid, ok: true });
      } else {
        db().reviews.unshift({ id: U.uid('NR-'), scanId: s.uid, site: s.site, type: s.type, item: s.item, lot: s.lot, from: s.from, to: s.to, qty: s.qty, issue: (res && res.msg) || 'Rejected', user: me(), device: s.device || 'ZB-TC58-0142', scan: s.ts, sync: U.now(), status: 'open' });
        results.push({ uid: s.uid, ok: false, msg: res && res.msg });
      }
    });
    const bad = results.filter((r) => !r.ok).length;
    audit('Sync', 'Scanner', `Scanner synced ${results.length} scans · ${results.length - bad} posted, ${bad} need review`);
    if (bad) notify(S.nav.siteId, `${bad} scanner record(s) need review`, 'From the scanner sync', 'Site Supervisor', 'review', 'review');
    commit();
    return results;
  };

  /* ── Point in time: replay transactions backwards from today ─────── */
  Q.pointInTime = (site, when) => {
    // when: 'YYYY-MM-DD HH:MM' (site local time). Undo every posted txn after it.
    const stock = {};
    Q.invAt(site).forEach((r) => { const k = r.item + '|' + r.bin + '|' + r.lot; stock[k] = (stock[k] || 0) + r.qty; });
    db().txns.filter((t) => t.site === site && t.ts > when && t.status !== 'Needs review').forEach((t) => {
      const undo = (bin, q) => { if (!Q.bin(site, bin)) return; const k = t.item + '|' + bin + '|' + t.lot; stock[k] = U.r4((stock[k] || 0) - q); };
      if (['Transfer', 'Putaway', 'Isolate expired', 'Recertify'].includes(t.type)) { undo(t.to, t.qty); undo(t.from, -t.qty); }
      else if (t.qty > 0) undo(t.to, t.qty);
      else undo(t.from, t.qty);
    });
    return Object.entries(stock).filter(([, q]) => Math.abs(q) > 0.00001).map(([k, qty]) => { const [item, bin, lot] = k.split('|'); return { item, bin, lot, qty: U.r4(qty) }; });
  };
})();
