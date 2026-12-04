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
        if (d && d.v === 3) return d;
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

  const HOLD_TYPES = ['Quarantine / inspection', 'Expired / waste staging'];
  Q.binHeld = (site, code) => {
    const b = Q.bin(site, code);
    return !!b && HOLD_TYPES.includes(b.type);
  };
  // Effective expiry follows the item's rule (client: "three dates")
  Q.expOf = (lot) => {
    if (!lot) return '';
    const it = Q.item(lot.item) || {};
    const m = lot.mfrExp || '', c = lot.custExp || '';
    switch (it.expRule) {
      case 'Customer expiration': return c || m;
      case 'Manufacturer expiration': return m || c;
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
  Q.onHand = (site, item, wh) => U.r4(U.sum(Q.invAt(site).filter((r) => r.item === item && (!wh || (Q.bin(site, r.bin) || {}).wh === wh)), (r) => r.qty));
  Q.available = (site, item, wh) => U.r4(U.sum(Q.invAt(site).filter((r) => r.item === item && Q.rowAvail(r) && (!wh || (Q.bin(site, r.bin) || {}).wh === wh)), (r) => r.qty));
  Q.onPO = (site, item) => U.r4(U.sum(db().pos.filter((p) => p.site === site && ['Open', 'Partial'].includes(p.status)).flatMap((p) => p.lines).filter((l) => l.item === item), (l) => l.ord - l.rec));
  Q.onPick = (site, item) => U.r4(U.sum(db().orders.filter((o) => o.site === site && ['released', 'picking'].includes(o.status)).flatMap((o) => o.lines).filter((l) => l.item === item), (l) => l.qty - (l.picked || 0)));
  Q.picked = (site, item) => U.r4(U.sum(db().orders.filter((o) => o.site === site && o.status === 'picking').flatMap((o) => o.lines).filter((l) => l.item === item), (l) => l.picked || 0));
  Q.inTransit = (site, item) => U.r4(U.sum(db().transfers.filter((t) => t.toSite === site && t.status === 'In transit').flatMap((t) => t.lines).filter((l) => l.item === item), (l) => l.qty - (l.rec || 0)));
  Q.usage = (site, item) => U.r4((db().usage30[item] || 0) * (db().usageF[site] || 1));
  Q.whMM = (wh, item) => db().whMM[wh + '|' + item] || [0, 0];
  Q.binMM = (site, code) => db().binMM[site + '|' + code];
  Q.orderValue = (o) => U.sum(o.lines, (l) => l.qty * ((Q.item(l.item) || {}).price || 0));
  Q.price = (item) => (Q.item(item) || {}).price || 0;
  Q.approvedBins = (item) => db().approved[item] || [];
  Q.isApproved = (site, item, bin) => {
    if (!Q.modOn('ulaControls', site)) return true;
    const b = Q.bin(site, bin);
    if (b && ['Receiving staging', 'Quarantine / inspection', 'Expired / waste staging'].includes(b.type)) return true;
    return Q.approvedBins(item).includes(bin);
  };
  // Below-min uses ONE rule everywhere (FlowTrac had two): available + on PO + in transit < min.
  Q.belowMin = (site, wh, item) => {
    const [mn] = Q.whMM(wh, item);
    return mn > 0 && Q.available(site, item, wh) + Q.onPO(site, item) + Q.inTransit(site, item) < mn;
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
    const lot = { sys: `${s.prefix}-${U.pad(n, 6)}`, site, item, mfrLot: f.mfrLot || '—', mfg: f.mfg || '', mfrExp: f.mfrExp || '', custExp: f.custExp || '', recv: f.recv || CMIS.TODAY, test: f.test || '', result: f.result || 'N/A', cost: f.cost != null ? +f.cost : it.cost, owner: f.owner || (site === 'slp' ? 'Chemico' : 'Chemico (consigned)'), hold: '', serials: f.serials || [], extra: {}, ref: f.ref || '', parent: f.parent || '' };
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
  A.saveItem = (it, isNew) => {
    const list = db().items;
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
    const l = Q.lot(lot);
    if (l && l.hold && !Q.binHeld(site, to)) return { ok: false, msg: 'Lot is on hold — it can only move into a quarantine bin' };
    if (!Q.isApproved(site, item, to)) {
      const mode = Q.settings(site).binEnforce;
      if (mode === 'Block') return { ok: false, msg: `${to} is not an approved bin for ${item}. Site rule blocks it.`, blocked: true };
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
    const zero = po.lines.find((l) => !(l.cost > 0));
    if (zero && Q.settings(po.site).zeroCost === 'Block') return { ok: false, msg: `Line ${zero.item} has $0 cost. Enter the cost before saving.` };
    if (isNew) {
      po.id = nextId('po', 'PO-');
      po.status = 'Open';
      po.source = po.source || 'Manual';
      po.erp = Q.modOn('poToPo', po.site) || Q.modOn('poToSo', po.site) ? 'Queued for ' + Q.site(po.site).erp : '—';
      db().pos.unshift(po);
      if (Q.modOn('poToPo', po.site) || Q.modOn('poToSo', po.site)) queue(po.site, Q.modOn('poToSo', po.site) ? 'poToSo' : 'poToPo', po.id, Q.modOn('poToSo', po.site) ? 'Sales order' : 'Purchase order', U.sum(po.lines, (l) => l.ord * l.cost));
      audit('Purchase order', po.id, `PO created · ${Q.vendor(po.vendor).name} · ${po.lines.length} lines`, '', po.site);
    } else {
      const i = db().pos.findIndex((x) => x.id === po.id);
      db().pos[i] = po;
      audit('Purchase order', po.id, 'PO updated', '', po.site);
    }
    commit();
    return { ok: true, po };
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
      if (!(+ln.qty > 0)) continue;
      const it = Q.item(ln.item);
      if (!it) return { ok: false, msg: 'Unknown item ' + ln.item };
      if (it.lotReq && !ln.mfrLot) return { ok: false, msg: `${it.id}: manufacturer lot is required` };
      if (it.expReq && !ln.mfrExp && !ln.custExp) return { ok: false, msg: `${it.id}: an expiration date is required` };
      if (it.serial && (ln.serials || []).length !== Math.round(+ln.qty)) return { ok: false, msg: `${it.id}: scan one serial number per unit (${Math.round(+ln.qty)} needed)` };
      const cost = ln.cost != null && ln.cost !== '' ? +ln.cost : po ? (po.lines[ln.idx] || {}).cost : it.cost;
      if (!(cost > 0) && set.zeroCost === 'Block') return { ok: false, msg: `${it.id}: unit cost is $0. Fix the PO cost before receiving.` };
      let bin = ln.bin;
      if (set.receiveTo !== 'Final bin') bin = Q.bins(site).find((b) => b.type === 'Receiving staging' && (!ln.wh || b.wh === ln.wh))?.code || bin;
      if (!Q.bin(site, bin)) return { ok: false, msg: 'Choose a bin for ' + it.id };
      if (!Q.isApproved(site, it.id, bin)) {
        if (set.binEnforce === 'Block') return { ok: false, msg: `${bin} is not approved for ${it.id}. Site rule blocks it.` };
        if (!ln.override) return { ok: false, msg: `${bin} is not approved for ${it.id}. Give an override reason.` };
        audit('Override', bin, `Receipt of ${it.id} into non-approved bin ${bin}`, ln.override, site);
      }
      const conv = (it.uoms.find((u) => u.code === ln.uom) || { conv: 1 }).conv;
      const stdQty = U.r4(+ln.qty * conv);
      const lot = newLot(site, it.id, { mfrLot: ln.mfrLot || '—', mfg: ln.mfg, mfrExp: ln.mfrExp, custExp: ln.custExp, cost, ref: poId || packingSlip || 'No PO', serials: (ln.serials || []).map((sn) => ({ sn, bin, status: 'In stock' })) });
      addStock(site, it.id, bin, lot.sys, stdQty);
      const t = txn({ site, type: 'Receipt', item: it.id, lot: lot.sys, from: poId || 'No PO · ' + (packingSlip || '—'), to: bin, qty: stdQty, ref: poId || packingSlip || '', src, reason: ln.uom && ln.uom !== it.uom ? `${ln.qty} ${ln.uom} × ${conv}` : '' });
      out.push({ lot, txn: t });
      if (po) po.lines[ln.idx].rec = U.r4((po.lines[ln.idx].rec || 0) + stdQty);
      if (Q.modOn('r2r', site)) queue(site, 'r2r', poId || t.id, 'Receipt', stdQty * cost);
    }
    if (!out.length) return { ok: false, msg: 'Enter a quantity to receive' };
    if (po) {
      po.status = po.lines.every((l) => l.rec >= l.ord) ? 'Complete' : 'Partial';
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
      let status = cnt === exp ? 'match' : pct <= thr ? 'auto' : 'pending';
      if (usageMode && cnt < exp) status = 'usage';
      const line = { id: ccId + '-' + i, cc: ccId, site: c.site, bin: x.bin, item: x.item, lot: x.lot, exp, cnt, status };
      db().countLines.push(line);
      if (status === 'auto') A.adjust({ site: c.site, item: x.item, lot: x.lot, bin: x.bin, delta: cnt - exp, reason: 'Count correction', type: 'Count adjust', silent: true, ref: ccId, src });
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
    audit('Cycle count', ccId, `${counted.length} lines counted · ${pend} variance(s) over ${thr}% waiting for approval`, '', c.site);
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
        txn({ site: l.site, type: 'Count adjust', item: l.item, lot: l.lot, from: delta < 0 ? l.bin : '—', to: delta > 0 ? l.bin : '—', qty: delta, reason: 'Count variance approved', ref: l.cc });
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
    const requester = onBehalf || me();
    const o = { id: type === 'Requisition' && Q.modOn('portal', site) ? nextId('rq', 'RQ-') : nextId('so', 'SO-'), site, type, dept, cc: cc || (Q.user().cc || {})[site] || '', requester, enteredBy: onBehalf ? me() : '', created: U.now(), need: need || U.addDays(CMIS.TODAY, 2), status: 'draft', lines, hist: [], note };
    db().orders.unshift(o);
    audit('Order', o.id, `${type} created for ${dept}${onBehalf ? ' on behalf of ' + onBehalf : ''}`, '', site);
    if (submit) return A.orderAct(o.id, 'submit');
    commit();
    return { ok: true, order: o };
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
        s.lines.forEach((ln) => { const cur = stockIn(s.site, ln.item, s.from, ln.lot); if (cur !== ln.cnt) A.adjust({ site: s.site, item: ln.item, lot: ln.lot, bin: s.from, delta: ln.cnt - cur, reason: 'RFID count', type: 'Count adjust', src: 'Scanner · RFID', silent: true }); });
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
