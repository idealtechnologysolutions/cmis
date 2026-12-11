/* CMIS unified prototype — app shell: sign-in, header, sidebar, page header, routing. */
(function () {
  const CMIS = window.CMIS;
  const { html, U, UI, Q, A, S } = CMIS;
  const { useState, useEffect, useRef } = React;
  const tr = (x) => CMIS.tr(x);

  CMIS.SCREENS = CMIS.SCREENS || {};
  CMIS.screen = (k, def) => (CMIS.SCREENS[k] = def);

  CMIS.NAV = [
    { k: 'overview', items: ['dashboard', 'inbox', 'approvals'] },
    { k: 'items', items: ['items', 'kits', 'bins', 'lots'] },
    { k: 'inventory', items: ['inventory', 'quick', 'transactions', 'transfers', 'counts', 'expired', 'reorder', 'pit'] },
    { k: 'orders', items: ['purchasing', 'receiving', 'outbound', 'returns', 'status', 'portal', 'review'] },
    { k: 'reports', items: ['reports', 'analytics', 'coolant', 'audit'] },
    { k: 'setup', items: ['config', 'tiers', 'users', 'partners', 'imports', 'integrations', 'system'] },
  ];
  // Screens that need a site module switched on
  const MOD = { counts: 'cycleCount', outbound: 'outbound', returns: 'outbound', portal: 'portal', status: 'orderStatus', kits: 'kits', coolant: 'coolant', pit: 'pointInTime' };
  CMIS.screenOpen = (k, site) => {
    if (!CMIS.SCREENS[k]) return false;
    if (MOD[k] && !Q.modOn(MOD[k], site)) return false;
    return Q.can('m:' + k, site);
  };

  const T = {
    en: { overview: 'Overview', items: 'Items', inventory: 'Inventory', orders: 'Orders', reports: 'Reports', setup: 'Setup' },
    es: { overview: 'General', items: 'Artículos', inventory: 'Inventario', orders: 'Órdenes', reports: 'Reportes', setup: 'Configuración', dashboard: 'Panel', inbox: 'Bandeja y alertas', approvals: 'Aprobaciones', kits: 'Kits y reempaque', bins: 'Ubicaciones', lots: 'Lotes', quick: 'Acciones rápidas', transactions: 'Movimientos', transfers: 'Traspasos', counts: 'Conteos cíclicos', expired: 'Caducados y retenciones', reorder: 'Mín/máx y reabasto', pit: 'Inventario a una fecha', purchasing: 'Órdenes de compra', receiving: 'Recepción', outbound: 'Pedidos de salida', returns: 'Devoluciones', status: 'Estado de pedidos', portal: 'Portal del cliente', review: 'Por revisar', analytics: 'Análisis', coolant: 'Análisis de refrigerante', audit: 'Bitácora', config: 'Configuración del sitio', tiers: 'Estructura', users: 'Usuarios y roles', partners: 'Clientes y proveedores', imports: 'Importar y etiquetas', integrations: 'Integraciones', system: 'Sistema y tareas' },
  };
  CMIS.t = (k, fallback) => (T[S.nav.lang] && T[S.nav.lang][k]) || fallback || (T.en[k]) || k;
  CMIS.title = (k) => CMIS.t(k, (CMIS.SCREENS[k] || {}).title || k);

  /* badge counts on the sidebar */
  function badge(k) {
    const site = S.nav.siteId, db = S.db;
    if (k === 'approvals') return pendingApprovals().length;
    if (k === 'review') return db.reviews.filter((r) => r.site === site && r.status === 'open').length;
    if (k === 'inbox') return myInbox().filter((n) => !n.read).length;
    if (k === 'receiving') return db.pos.filter((p) => p.site === site && ['Open', 'Backordered'].includes(p.status)).length + db.transfers.filter((t) => t.toSite === site && t.status === 'In transit').length;
    if (k === 'expired') return Q.invAt(site).filter((r) => { const l = Q.lot(r.lot); return l && (l.hold || (Q.expOf(l) && U.days(CMIS.TODAY, Q.expOf(l)) < 0)); }).length;
    return 0;
  }
  function myInbox() {
    const role = Q.roleAt();
    return S.db.inbox.filter((n) => n.site === S.nav.siteId && (role === 'Chemico Admin' || !n.to || n.to === role || (n.to === 'Site Supervisor' && role === 'Site Supervisor')));
  }
  CMIS.myInbox = myInbox;
  function pendingApprovals() {
    const site = S.nav.siteId, db = S.db, out = [];
    if (Q.can('t1')) db.orders.filter((o) => o.site === site && o.status === 'pending_s1').forEach((o) => out.push({ type: 'Order · Tier 1', o }));
    if (Q.can('t2')) db.orders.filter((o) => o.site === site && o.status === 'pending_s2').forEach((o) => out.push({ type: 'Order · Tier 2', o }));
    if (Q.can('approveVar')) db.countLines.filter((l) => l.site === site && l.status === 'pending').forEach((l) => out.push({ type: 'Count variance', l }));
    if (Q.can('approveUnpost')) db.unpostReqs.filter((r) => r.site === site && r.status === 'Pending').forEach((r) => out.push({ type: 'Unpost', r }));
    if (Q.can('approvePO')) db.pos.filter((p) => p.site === site && p.status === 'Awaiting approval').forEach((p) => out.push({ type: 'Purchase order', p }));
    return out;
  }
  CMIS.pendingApprovals = pendingApprovals;

  /* ── sign-in ────────────────────────────────────────────────────── */
  function Login() {
    const [site, setSite] = useState(S.nav.siteId || 'ula');
    const [uid, setUid] = useState(S.nav.userId || 'admin');
    const users = S.db.users.filter((u) => Q.roleAt(u, site));
    const u = users.find((x) => x.id === uid) || users[0];
    const h = new Date().getHours();
    return html`<div class="login">
      <div class="l">
        <div><img src=${CMIS.LOGO} alt="Chemico" style=${{ width: '220px', height: 'auto' }} /></div>
        <div class="stack" style=${{ gap: '20px', maxWidth: '520px' }}>
          <div style=${{ fontSize: '13px', fontWeight: 600, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--color-accent-100)' }}>Chemical management services</div>
          <h1 style=${{ fontSize: '80px', lineHeight: 0.95, margin: 0, color: '#FFFFFF' }}>CMIS</h1>
          <p style=${{ fontSize: '21px', lineHeight: 1.4, margin: 0, maxWidth: '24em', color: '#FFFFFF' }}>One shared core for every site. Inventory, lots, orders and compliance — switched on per site, never hard-coded.</p>
        </div>
        <span style=${{ fontSize: '13px', color: 'var(--color-accent-100)' }}>Unified prototype · FlowTrac logic + client requirements · ${S.nav.env} environment</span>
      </div>
      <div class="r">
        <div class="stack" style=${{ gap: '10px' }}>
          <span style=${{ fontSize: '17px', fontWeight: 600, color: 'var(--color-accent-700)' }}>${tr(h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening')}</span>
          <h1 style=${{ margin: 0, fontSize: '46px', lineHeight: 1.1 }}>${tr('Welcome to CMIS')}</h1>
          <p class="text-muted" style=${{ margin: 0, fontSize: '17px', maxWidth: '34em' }}>${tr('Choose your site, then sign in with your company Microsoft account. Your role on each site is set by your manager.')}</p>
        </div>
        <div class="stack" style=${{ gap: '12px' }}>
          <div class="row"><span class="kicker" style=${{ fontSize: '13px' }}>${tr('1 · Your site')}</span><span class="spacer"></span><div class="seg seg-sm" role="radiogroup" aria-label="Language">${[['en', 'EN'], ['es', 'ES']].map(([v, l]) => html`<label class="seg-opt"><input type="radio" name="llang" checked=${S.nav.lang === v} onChange=${() => A.setLang(v)} />${l}</label>`)}</div></div>
          <div class="sitepick" role="radiogroup" aria-label="Your site">
            ${S.db.sites.map((s) => html`<button role="radio" aria-checked=${site === s.id} class=${site === s.id ? 'on' : ''} onClick=${() => setSite(s.id)} title=${s.name}>
              <span style=${{ fontSize: '20px', fontWeight: 700, lineHeight: 1.15 }}>${s.short}</span>
              <span style=${{ fontSize: '14px', opacity: 0.8 }}>${S.db.users.filter((x) => Q.roleAt(x, s.id)).length} ${tr('people')}</span></button>`)}
          </div>
        </div>
        <button class="btn btn-primary btn-block" disabled=${!u} onClick=${() => A.login(u.id, site)} style=${{ padding: '18px 24px', fontSize: '19px', fontWeight: 600, gap: '12px' }}><${UI.Icon} n="ph-sign-in" s=${24} />${tr('Sign in with Microsoft')}${u ? ' ' + tr('as') + ' ' + u.name.split(' ')[0] : ''}</button>
        <div class="stack" style=${{ gap: 0 }}>
          <div class="row" style=${{ paddingBottom: '12px', borderBottom: '1px solid var(--color-neutral-300)' }}><span class="tag tag-neutral">Prototype</span><span class="kicker" style=${{ fontSize: '13px' }}>2 · Who is signing in at ${Q.site(site).short}</span></div>
          <div class="stack" style=${{ gap: 0, maxHeight: '420px', overflowY: 'auto' }}>
            ${users.map((x) => html`<button class=${'userpick' + (u && u.id === x.id ? ' on' : '')} onClick=${() => setUid(x.id)}>
              <span class="avatar" style=${{ width: '44px', height: '44px' }}>${U.initials(x.name)}</span>
              <span class="stack" style=${{ gap: 0, minWidth: 0 }}><span style=${{ fontWeight: 600, fontSize: '17px' }}>${x.name}</span><span class="text-muted" style=${{ fontSize: '14px' }}>${Q.roleAt(x, site)} · ${Q.roleSrc(x, site)}</span></span>
              ${u && u.id === x.id && html`<${UI.Icon} n="ph-check-circle" s=${26} c="var(--color-accent-700)" />`}</button>`)}
          </div>
        </div>
      </div>
    </div>`;
  }

  /* ── global search ──────────────────────────────────────────────── */
  function GlobalSearch() {
    const [q, setQ] = useState('');
    const [open, setOpen] = useState(false);
    const ref = useRef();
    useEffect(() => { const f = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false); document.addEventListener('mousedown', f); return () => document.removeEventListener('mousedown', f); }, []);
    const site = S.nav.siteId, db = S.db;
    const qq = q.trim().toLowerCase();
    let res = [];
    if (qq.length >= 2) {
      // a scanned label ItemCode~MfrLot~Exp jumps to the lot
      const lab = U.parseLabel(q);
      if (lab) db.lots.filter((l) => l.site === site && l.item === lab.item && l.mfrLot === lab.lot).forEach((l) => res.push({ icon: 'ph-barcode', t: `${l.sys} · ${l.item}`, s: 'Label scan → lot', go: () => A.go('lots', l.sys) }));
      db.items.filter((i) => [i.id, i.name, i.barcode, i.mpn, ...(i.alts || []), ...i.aliases.filter((a) => a.site === site).map((a) => a.part)].join(' ').toLowerCase().includes(qq)).slice(0, 6).forEach((i) => res.push({ icon: 'ph-package', t: `${i.id} · ${i.name}`, s: i.aliases.find((a) => a.site === site && a.part.toLowerCase().includes(qq)) ? 'Customer part ' + i.aliases.find((a) => a.site === site).part : 'Item', go: () => A.go('items', i.id) }));
      db.lots.filter((l) => l.site === site && (l.sys + ' ' + l.mfrLot).toLowerCase().includes(qq)).slice(0, 6).forEach((l) => res.push({ icon: 'ph-stack', t: `${l.sys} · mfr ${l.mfrLot}`, s: `Lot · ${l.item}`, go: () => A.go('lots', l.sys) }));
      Q.bins(site).filter((b) => (b.code + ' ' + b.barcode).toLowerCase().includes(qq)).slice(0, 5).forEach((b) => res.push({ icon: 'ph-archive', t: b.code, s: `Bin · ${b.type}`, go: () => A.go('bins', b.code) }));
      db.orders.filter((o) => o.site === site && o.id.toLowerCase().includes(qq)).slice(0, 4).forEach((o) => res.push({ icon: 'ph-truck', t: o.id, s: `Order · ${o.dept}`, go: () => A.go(CMIS.screenOpen('outbound') ? 'outbound' : 'portal', o.id) }));
      db.pos.filter((p) => p.site === site && (p.id + ' ' + p.erp).toLowerCase().includes(qq)).slice(0, 4).forEach((p) => res.push({ icon: 'ph-receipt', t: p.id, s: `PO · ${Q.vendor(p.vendor).name}`, go: () => A.go('purchasing', p.id) }));
    }
    return html`<div class="search" ref=${ref}>
      <${UI.Icon} n="ph-magnifying-glass" s=${19} c="var(--color-neutral-600)" />
      <input placeholder=${tr('Search items, part numbers, lots, bins, orders — or scan a label')} value=${q} onFocus=${() => setOpen(true)} onInput=${(e) => { setQ(e.target.value); setOpen(true); }} />
      ${open && qq.length >= 2 && html`<div class="search-results">
        ${res.map((r) => html`<button onClick=${() => { r.go(); setOpen(false); setQ(''); }}><${UI.Icon} n=${r.icon} c="var(--color-accent)" /><span>${r.t}</span><span class="muted small">${r.s}</span></button>`)}
        ${!res.length && html`<div class="muted small" style=${{ padding: '14px' }}>No match at ${Q.site().short}.</div>`}
      </div>`}
    </div>`;
  }

  /* ── shell helpers: My work, tips, nav button ───────────────────── */
  const MYWORK = {
    'Chemico Admin': ['dashboard', 'approvals', 'users', 'config', 'system'],
    'Site Supervisor': ['dashboard', 'approvals', 'expired', 'counts', 'reorder'],
    'Site Technician': ['quick', 'receiving', 'counts', 'transfers', 'review'],
    'Site Buyer': ['reorder', 'purchasing', 'receiving', 'status'],
    'Supervisor · Tier 1': ['approvals', 'outbound', 'portal'],
    'Supervisor · Tier 2': ['approvals', 'outbound', 'portal'],
    'Requester': ['portal', 'status', 'outbound'],
    'Customer Kiosk': ['portal', 'status'],
    'Report Viewer': ['reports', 'analytics', 'status'],
    'Auditor': ['audit', 'reports', 'pit'],
  };
  const myWork = (role) => MYWORK[role] || (CMIS.Q.role(role) ? CMIS.Q.role(role).perms.filter((p) => p.startsWith('m:')).slice(0, 4).map((p) => p.slice(2)) : []);
  CMIS.tipsOn = (k) => S.nav.tips === 'always' || !((S.nav.scr.seen || {})[k || S.nav.screen]);
  CMIS.markSeen = (k) => { S.nav.scr.seen = { ...(S.nav.scr.seen || {}), [k]: true }; };
  function navBtn(x, k) {
    const b = badge(x), d = CMIS.SCREENS[x];
    return html`<button class=${'navbtn' + (x === k ? ' on' : '')} onClick=${() => A.go(x)}><${UI.Icon} n=${d.icon} /><span class="lbl">${CMIS.title(x)}</span>${b > 0 && html`<span class="nb">${b}</span>`}</button>`;
  }

  /* ── shell ──────────────────────────────────────────────────────── */
  function Shell() {
    const site = Q.site(), u = Q.user(), role = Q.roleAt();
    const k = CMIS.screenOpen(S.nav.screen) ? S.nav.screen : A.firstScreen();
    const def = CMIS.SCREENS[k];
    const sites = Q.userSites(u);
    const unread = myInbox().filter((n) => !n.read).length;
    const Comp = def && def.render;
    const env = S.nav.env;
    return html`<div class="app">
      ${env !== 'Live' && html`<div class=${'envbar ' + env.toLowerCase()}><${UI.Icon} n=${env === 'Beta' ? 'ph-flask' : 'ph-presentation'} s=${16} />${env.toUpperCase()} ENVIRONMENT · data here is separate from Live${env === 'Demo' ? ' · safe to try anything' : ' · for testing new releases'}</div>`}
      <header class="topbar">
        <div class="brand"><img class="brand-logo" src=${CMIS.LOGO_BLUE} alt="The Chemico Group" /><i class="sep"></i><span>CMIS</span></div>
        <${GlobalSearch} />
        <div class="sitepick-top" title=${site.kind}><${UI.Icon} n="ph-map-pin" s=${18} c="var(--color-accent)" />${sites.length > 1 ? html`<select aria-label=${tr('Site')} value=${site.id} onChange=${(e) => A.setSite(e.target.value)}>${sites.map((s) => html`<option value=${s.id}>${s.name}</option>`)}</select>` : html`<b>${site.name}</b>`}</div>
        <div class="spacer"></div>
        ${Q.can('env') && html`<${UI.Menu} small label=${html`<${UI.Icon} n="ph-stack-simple" s=${16} />${env}`}>
          ${['Live', 'Beta', 'Demo'].map((e) => html`<button onClick=${() => A.setEnv(e)}><${UI.Icon} n=${e === env ? 'ph-check' : 'ph-circle'} s=${16} />${e}<span class="muted small" style=${{ marginLeft: 'auto' }}>${{ Live: 'production', Beta: 'test releases', Demo: 'sales & training' }[e]}</span></button>`)}
        <//>`}
        <div class="seg seg-sm" role="radiogroup" aria-label="Language">${[['en', 'EN'], ['es', 'ES']].map(([v, l]) => html`<label class="seg-opt"><input type="radio" name="lang" checked=${S.nav.lang === v} onChange=${() => A.setLang(v)} />${l}</label>`)}</div>
        <${UI.Menu} small kind="ghost" align="right" label=${html`<${UI.Icon} n="ph-question" s=${22} />${tr('Help')}`}>
          <button onClick=${() => { CMIS.help = k; CMIS.commit(); }}><${UI.Icon} n="ph-book-open" s=${16} />${tr('Help for this screen')}</button>
          <button onClick=${() => { S.nav.tips = S.nav.tips === 'always' ? '' : 'always'; CMIS.commit(); }}><${UI.Icon} n=${S.nav.tips === 'always' ? 'ph-check-square' : 'ph-square'} s=${16} />${tr('Show tips on every screen')}</button>
          <button onClick=${() => { CMIS.report = k; CMIS.commit(); }}><${UI.Icon} n="ph-bug" s=${16} />${tr('Report a problem')}</button>
          <button onClick=${() => { CMIS.showAbout = true; CMIS.commit(); }}><${UI.Icon} n="ph-info" s=${16} />${tr('About this prototype')}</button>
        <//>
        <button class="iconbtn" aria-label="Inbox" onClick=${() => A.go('inbox')}><${UI.Icon} n="ph-bell" s=${24} />${unread > 0 && html`<span class="badge-dot">${unread}</span>`}</button>
        <${UI.Menu} kind="ghost" align="right" icon="ph-caret-down" label=${html`<span class="row nowrap" style=${{ gap: '10px' }}><span class="stack" style=${{ gap: 0, alignItems: 'flex-end', lineHeight: 1.15 }}><span style=${{ fontSize: '15px', fontWeight: 600, color: 'var(--color-text)' }}>${u.name}</span><span style=${{ fontSize: '12px', color: 'var(--color-neutral-700)', fontWeight: 400 }}>${role}${u.cc && u.cc[site.id] ? ' · ' + u.cc[site.id] : ''}</span></span><span class="avatar">${U.initials(u.name)}</span></span>`}>
          <span class="kicker" style=${{ padding: '6px 10px' }}>${tr('Demo · switch person')}</span>
          ${S.db.users.filter((x) => Q.userSites(x).length).map((x) => html`<button onClick=${() => A.setUser(x.id)}><${UI.Icon} n=${x.id === u.id ? 'ph-check' : 'ph-user'} s=${16} /><span style=${{ flex: 1 }}>${x.name}</span><span class="muted small">${Q.roleAt(x, site.id) || Q.roleAt(x, Q.userSites(x)[0].id)}</span></button>`)}
          <hr /><button onClick=${A.logout}><${UI.Icon} n="ph-sign-out" s=${16} />${tr('Sign out')}</button>
        <//>
      </header>
      <div class="body-grid">
        <aside class="sidebar">
          <div class="logo"><img src=${CMIS.LOGO} alt="Chemico" /></div>
          <nav class="stack" style=${{ gap: '14px' }}>
            ${(() => { const mine = myWork(role).filter((x) => CMIS.screenOpen(x)); return mine.length > 0 && html`<div class="navgroup mywork"><span>${tr('My work')}</span>${mine.map((x) => navBtn(x, k))}</div>`; })()}
            ${(() => { const total = CMIS.NAV.reduce((n, g) => n + g.items.filter((x) => CMIS.screenOpen(x)).length, 0); return CMIS.NAV.map((g) => {
              const mine = myWork(role).filter((x) => CMIS.screenOpen(x));
              const its = g.items.filter((x) => CMIS.screenOpen(x) && !mine.includes(x));
              if (!its.length) return null;
              const st = (S.nav.scr.navc || {})[g.k];
              const open = its.includes(k) || (st != null ? st : total <= 18);
              return html`<div class="navgroup"><button class="navgroup-h" aria-expanded=${open} onClick=${() => { S.nav.scr.navc = { ...(S.nav.scr.navc || {}), [g.k]: !open }; CMIS.commit(); }}><span>${CMIS.t(g.k)}</span><span class="muted-w">${its.length}</span><${UI.Icon} n=${open ? 'ph-caret-up' : 'ph-caret-down'} s=${14} /></button>
                ${open && its.map((x) => navBtn(x, k))}
              </div>`;
            }); })()}
          </nav>
          ${Q.modOn('scanning') && Q.can('m:scanner') && html`<a class="side-link" href="scanner.html" target="_blank"><${UI.Icon} n="ph-device-mobile" s=${20} />${tr('Open scanner app')}</a>`}
        </aside>
        <div style=${{ minWidth: 0, display: 'flex', flexDirection: 'column' }}>
          <main class="main">
            <div class="pagehead compact">
              <span class="ic"><${UI.Icon} n=${def ? def.icon : 'ph-lock-key'} /></span>
              <div class="stack" style=${{ gap: '2px', flex: 1, minWidth: 0 }}>
                <div class="row nowrap" style=${{ gap: '12px' }}><h1>${def ? CMIS.title(k) : 'No access'}</h1>
                  ${def && def.desc && html`<button class="btn btn-ghost btn-icon" title=${tr('What is this screen?')} aria-label=${tr('What is this screen?')} onClick=${() => { CMIS.descOpen = !CMIS.descOpen; CMIS.commit(); }}><${UI.Icon} n="ph-info" s=${20} /></button>`}</div>
                <span class="k">${def ? CMIS.t(CMIS.NAV.find((g) => g.items.includes(k)).k) : ''} · ${site.short} · ${site.kind}</span>
              </div>
            </div>
            ${def && def.desc && (CMIS.tipsOn(k) || CMIS.descOpen) && html`<div class="pagedesc"><${UI.Icon} n="ph-lightbulb" s=${18} c="var(--color-accent-700)" /><span style=${{ flex: 1 }}>${CMIS.trDesc(k, def.desc)}</span><button class="btn btn-ghost" style=${{ fontSize: '13px', padding: '2px 8px' }} onClick=${() => { CMIS.markSeen(k); CMIS.descOpen = false; CMIS.commit(); }}>${tr('Got it')}</button></div>`}
            ${Comp ? html`<${Comp} key=${k + '|' + site.id} param=${S.nav.param} />` : html`<div class="row" style=${{ fontSize: '16px', padding: '20px 0' }}><${UI.Icon} n="ph-lock-key" s=${26} c="var(--color-accent-700)" />Your role has no screens switched on for this site. Ask a Chemico admin to grant access in Users & roles.</div>`}
          </main>
        </div>
      </div>
      ${CMIS.showAbout && html`<${About} onClose=${() => { CMIS.showAbout = false; CMIS.commit(); }} />`}
      ${CMIS.help && html`<${Help} k=${CMIS.help} onClose=${() => { CMIS.help = null; CMIS.commit(); }} />`}
      ${CMIS.report && html`<${Report} k=${CMIS.report} onClose=${() => { CMIS.report = null; CMIS.commit(); }} />`}
    </div>`;
  }

  function About({ onClose }) {
    return html`<${UI.Dialog} wide title="About this prototype" onClose=${onClose} actions=${html`<${UI.Btn} onClick=${() => { A.resetDemo(); onClose(); }} icon="ph-arrow-counter-clockwise">Reset demo data<//><${UI.Btn} kind="primary" onClick=${onClose}>Close<//>`}>
      <p style=${{ margin: 0 }}>Front-end demo for client approval. It merges the CMIS web v8 prototype, Sprint 1 item maintenance and the scanner with the FlowTrac functions (rebuilt in this design) and the Next Gen CMIS requirements.</p>
      <${UI.KV} rows=${[['Demo date', CMIS.TODAY + ' (fixed so expiry and due dates stay meaningful)'], ['Data', 'Kept in this browser, per environment (Live / Beta / Demo). Reset any time.'], ['Simulated', 'ERP sync (Sage, P21), Sphera, Power BI, e-mail delivery, scanner hardware and RFID reader.'], ['Real', 'Every rule and screen flow, exports to Excel / CSV / PDF, label printing.']]} />
      <${UI.Callout} keep kind="info">Use the person menu (top right) to switch person and see each role, and the site picker in the top bar to see each site’s modules.<//>
    <//>`;
  }

  const SEV = [['Critical', 'Stops work or loses data — no workaround'], ['High', 'Wrong numbers or a blocked task, with a workaround'], ['Medium', 'Slows work or confuses, numbers are right'], ['Low', 'Cosmetic or wording']];
  function Help({ k, onClose }) {
    const d = CMIS.SCREENS[k] || {};
    const tips = (CMIS.HELP || {})[k] || [];
    return html`<${UI.Dialog} wide title=${'Help · ' + CMIS.title(k)} onClose=${onClose} actions=${html`<${UI.Btn} icon="ph-bug" onClick=${() => { onClose(); CMIS.report = k; CMIS.commit(); }}>Report a problem<//><${UI.Btn} kind="primary" onClick=${onClose}>Close<//>`}>
      <p style=${{ margin: 0 }}>${d.desc}</p>
      ${tips.length > 0 && html`<ol style=${{ margin: 0, paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '6px' }}>${tips.map((t) => html`<li>${t}</li>`)}</ol>`}
      <${UI.Callout} keep kind="info">Every table: search, filter, sort by clicking a heading, choose columns, save a view, and export to Excel, CSV or PDF.<//>
    <//>`;
  }
  function Report({ k, onClose }) {
    const [sev, setSev] = useState('Medium');
    const [what, setWhat] = useState('');
    const [steps, setSteps] = useState('');
    const [file, setFile] = useState('');
    return html`<${UI.Dialog} wide title="Report a problem" sub=${`Screen: ${CMIS.title(k)} · ${Q.site().short} · ${Q.user().name} · ${S.nav.env}`} onClose=${onClose} actions=${html`<${UI.Btn} onClick=${onClose}>Cancel<//><${UI.Btn} kind="primary" disabled=${!what.trim()} onClick=${() => { S.db.problems = [{ id: 'PR-' + (1000 + (S.db.problems || []).length + 1), ts: U.now(), screen: CMIS.title(k), site: S.nav.siteId, user: Q.user().name, sev, what, steps, file, status: 'New' }, ...(S.db.problems || [])]; A.audit('Problem report', CMIS.title(k), sev + ' · ' + what.slice(0, 80)); CMIS.commit(); CMIS.toast('Thanks — problem logged for the support team'); onClose(); }}>Send<//>`}>
      <${UI.Field} label="How bad is it?"><div class="stack" style=${{ gap: '6px' }}>${SEV.map(([s, d]) => html`<label class="radio"><input type="radio" name="sev" checked=${sev === s} onChange=${() => setSev(s)} /><span class="dot"></span><b>${s}</b><span class="muted small">${d}</span></label>`)}</div><//>
      <${UI.Field} label="What happened" req><${UI.Text} value=${what} onChange=${setWhat} placeholder="What you expected and what you saw" /><//>
      <${UI.Field} label="Steps to repeat it"><${UI.Text} value=${steps} onChange=${setSteps} placeholder="1. …  2. …" /><//>
      <div class="row"><label class="btn btn-secondary"><${UI.Icon} n="ph-paperclip" s=${18} />Attach a screenshot<input type="file" accept="image/*" style=${{ display: 'none' }} onChange=${(e) => setFile(e.target.files[0] ? e.target.files[0].name : '')} /></label>${file && html`<span class="small">${file}</span>`}</div>
    <//>`;
  }

  function Toasts() {
    return html`<div class="toasts" aria-live="polite">${S.toasts.map((t) => html`<div class=${'toast ' + (t.kind === 'bad' ? 'bad' : t.kind === 'warn' ? 'warn' : '')}><${UI.Icon} n=${t.kind === 'bad' ? 'ph-warning-octagon' : t.kind === 'warn' ? 'ph-warning' : 'ph-check-circle'} />${t.msg}</div>`)}</div>`;
  }

  function Root() {
    CMIS.useStore();
    return html`${S.nav.loggedIn ? html`<${Shell} />` : html`<${Login} />`}<${Toasts} />`;
  }
  CMIS.start = () => ReactDOM.createRoot(document.getElementById('root')).render(html`<${Root} />`);
})();
