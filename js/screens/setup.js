/* Setup group: Site configuration, Tiered setup, Users & roles, Customers & vendors, Import & labels, Integrations, System & jobs */
(function () {
  const CMIS = window.CMIS;
  const { html, U, UI, Q, A, S } = CMIS;
  const { useState } = React;

  /* ════════════════ SITE CONFIGURATION ════════════════ */
  function Config() {
    const sid = Q.siteId();
    const set = Q.settings();
    const can = Q.can('configure');
    const s = (k) => (v) => A.setSetting(sid, k, v);
    const approvers = (perm) => S.db.users.filter((u) => Q.can(perm, sid, u)).map((u) => ({ v: u.id, l: u.name }));
    const groups = U.groupBy(S.db.mods, (m) => m.g);
    return html`
      <div class="row"><${UI.Tag} kind="info">Primary ERP · ${Q.site().erp}<//><${UI.Tag} kind="neutral">${Q.site().kind}<//><span class="muted small">Every site runs the same core. Switch modules on or off and set their rules — no site-specific code.</span></div>
      ${!can && html`<${UI.Callout} keep kind="info">Read-only — your role cannot change site configuration.<//>`}
      <div class="grid g2" style=${{ alignItems: 'start' }}>
        <div class="stack lg">${Object.entries(groups).map(([g, ms]) => html`<${UI.Panel} title=${g}>${ms.map((m) => html`<div class="row nowrap top" style=${{ padding: '6px 0', borderBottom: '1px solid var(--color-neutral-200)' }}><${UI.Switch} on=${Q.modOn(m.k)} disabled=${!can} onClick=${() => A.toggleMod(sid, m.k)} title=${m.label} /><div class="stack" style=${{ gap: 0, flex: 1 }}><b>${m.label}</b><span class="muted small">${m.desc}</span></div></div>`)}<//>`)}</div>
        <${UI.Panel} title="Rules for this site">
          <div class="form-grid">
            <${UI.Field} label="Count differences needing approval (%)" hint="0 = off: counts post straight away and stay auditable (Chemico: not needed for ULA and US sites)"><${UI.Num} step="1" value=${set.variance} disabled=${!can} onChange=${(v) => A.setSetting(sid, 'variance', +v)} /><//>
            <${UI.Field} label="Keep cost and price" hint="Off for US sites (fields kept empty); on in Mexico for approvals"><${UI.Select} value=${set.costs || 'Off'} disabled=${!can} onChange=${s('costs')} options=${[{ v: 'Off', l: 'Off — no cost or price' }, { v: 'On', l: 'On — by system lot' }]} /><//>
            <${UI.Field} label="Record damaged goods at receipt" hint="Not used at ULA or US sites today"><${UI.Select} value=${set.damagedAtReceipt ? 'yes' : 'no'} disabled=${!can} onChange=${(v) => A.setSetting(sid, 'damagedAtReceipt', v === 'yes')} options=${[{ v: 'no', l: 'No' }, { v: 'yes', l: 'Yes — to quarantine with a reason' }]} /><//>
            <${UI.Field} label="Supervisor 1 (Tier 1)"><${UI.Select} value=${set.t1} disabled=${!can} onChange=${s('t1')} options=${approvers('t1').length ? approvers('t1') : [{ v: set.t1, l: Q.user(set.t1).name }]} /><//>
            <${UI.Field} label="Supervisor 2 (Tier 2)"><${UI.Select} value=${set.t2} disabled=${!can} onChange=${s('t2')} options=${approvers('t2').length ? approvers('t2') : [{ v: set.t2, l: Q.user(set.t2).name }]} /><//>
            <${UI.Field} label="Tier 2 required above (USD)"><${UI.Num} step="1" value=${set.tier2} disabled=${!can} onChange=${(v) => A.setSetting(sid, 'tier2', +v)} /><//>
        <${UI.Field} label="PO approval required above (USD)" hint="0 = off (Chemico: not needed — approvals come from the customer's own chain on orders)."><${UI.Num} step="1" value=${set.poApproval || 0} disabled=${!can} onChange=${(v) => A.setSetting(sid, 'poApproval', +v)} /><//>
            <${UI.Field} label="Approval notifications"><${UI.Select} value=${set.notify} disabled=${!can} onChange=${s('notify')} options=${['Email + in-app', 'In-app only', 'Email only']} /><//>
            <${UI.Field} label="Scanner reference data refresh"><${UI.Select} value=${set.refData} disabled=${!can} onChange=${s('refData')} options=${['Every 4 h', 'Every shift', 'On login only']} /><//>
            <${UI.Field} label="Receive into"><${UI.Select} value=${set.receiveTo} disabled=${!can} onChange=${s('receiveTo')} options=${['Final bin', 'Staging, then put away']} /><//>
            <${UI.Field} label="Adjustment limit (units)" hint="Above this a supervisor posts it"><${UI.Num} step="1" value=${set.adjustLimit} disabled=${!can} onChange=${(v) => A.setSetting(sid, 'adjustLimit', +v)} /><//>
            <${UI.Field} label="Unpost / void"><${UI.Select} value=${set.unpostApproval ? 'yes' : 'no'} disabled=${!can} onChange=${(v) => A.setSetting(sid, 'unpostApproval', v === 'yes')} options=${[{ v: 'yes', l: 'Needs supervisor approval' }, { v: 'no', l: 'Supervisors reverse directly' }]} /><//>
            <${UI.Field} label="Lot & expiration level" hint="Open point with Chemico"><${UI.Select} value=${set.lotLevel} disabled=${!can} onChange=${s('lotLevel')} options=${['Item', 'Customer + warehouse']} /><//>
            <${UI.Field} label="Expiry warning (days)"><${UI.Num} step="1" value=${set.expiryWarn} disabled=${!can} onChange=${(v) => A.setSetting(sid, 'expiryWarn', +v)} /><//>
            <${UI.Field} label="PO is stale after (days late)"><${UI.Num} step="1" value=${set.staleDays} disabled=${!can} onChange=${(v) => A.setSetting(sid, 'staleDays', +v)} /><//>
            <${UI.Field} label="$0 cost on PO lines and receipts" hint="Only when cost is kept"><${UI.Select} value=${set.zeroCost} disabled=${!can} onChange=${s('zeroCost')} options=${['Block', 'Warn']} /><//>
            <${UI.Field} label="Default language"><${UI.Select} value=${set.lang} disabled=${!can} onChange=${s('lang')} options=${[{ v: 'en', l: 'English' }, { v: 'es', l: 'Español' }]} /><//>
          </div>
          <span class="muted small">Every change is saved at once and written to the audit log.</span>
        <//>
      </div>
      <${UI.Section} title="Modules across all sites">
        <div class="dt-wrap"><table class="table" style=${{ fontSize: '13px' }}><thead><tr><th>Module</th>${S.db.sites.map((x) => html`<th style=${{ textAlign: 'center' }}>${x.short}</th>`)}</tr></thead>
        <tbody>${S.db.mods.map((m) => html`<tr><td>${m.label}</td>${S.db.sites.map((x) => html`<td style=${{ textAlign: 'center' }}>${Q.modOn(m.k, x.id) ? html`<${UI.Icon} n="ph-check-circle" c="var(--color-accent)" />` : html`<span class="muted">–</span>`}</td>`)}</tr>`)}</tbody></table></div>
      <//>
    `;
  }
  CMIS.screen('config', { title: 'Site configuration', icon: 'ph-sliders', kicker: 'Setup', desc: 'Every site runs the same core. Switch modules on or off and set their rules — no site-specific code.', render: Config });

  /* ════════════════ TIERED SETUP ════════════════ */
  function Tiers() {
    const [add, setAdd] = useState(null);
    const t = S.db.tiers;
    const kids = (id) => t.filter((x) => x.parent === id);
    const icon = { Company: 'ph-buildings', Account: 'ph-briefcase', Customer: 'ph-factory', Warehouse: 'ph-warehouse', Department: 'ph-users-three' };
    const Node = ({ n, d }) => html`<div style=${{ marginLeft: d * 26 + 'px' }}>
      <div class="row nowrap" style=${{ padding: '8px 10px', borderLeft: '3px solid ' + (n.site === Q.siteId() ? 'var(--color-accent)' : 'transparent'), background: n.site === Q.siteId() ? 'var(--color-accent-100)' : 'transparent', borderRadius: 'var(--radius-sm)' }}>
        <${UI.Icon} n=${icon[n.kind] || 'ph-circle'} c="var(--color-accent)" /><b>${n.label}</b><span class="tag tag-neutral">${n.kind}</span>${n.site && html`<span class="muted small">site ${Q.site(n.site).short}</span>`}
        <span class="spacer"></span>${Q.can('configure') && html`<${UI.Btn} small kind="ghost" icon="ph-plus" onClick=${() => setAdd(n)}>Add below<//>`}
      </div>
      ${kids(n.id).map((c) => html`<${Node} n=${c} d=${1} />`)}
      ${n.site && Q.site(n.site).depts.map((dp) => html`<div class="row nowrap" style=${{ marginLeft: '26px', padding: '4px 10px' }}><${UI.Icon} n="ph-users-three" s=${16} c="var(--color-neutral-600)" /><span class="small">${dp}</span><span class="muted small">· ${(Q.cc(n.site).find((c) => c.name === dp) || {}).code || ''}</span></div>`)}
    </div>`;
    return html`
      <${UI.Callout} kind="info">Chemico → account → warehouse / customer → department. Permissions and reports inherit down the tree.<//>
      <${UI.Panel}>${t.filter((x) => !x.parent).map((n) => html`<${Node} n=${n} d=${0} />`)}<//>
      ${add && html`<${AddTier} parent=${add} onClose=${() => setAdd(null)} />`}
    `;
  }
  function AddTier({ parent, onClose }) {
    const [label, setLabel] = useState('');
    const [kind, setKind] = useState(parent.kind === 'Company' ? 'Account' : 'Customer');
    return html`<${UI.Dialog} title=${'Add below ' + parent.label} onClose=${onClose} actions=${html`<${UI.Btn} onClick=${onClose}>Cancel<//><${UI.Btn} kind="primary" disabled=${!label.trim()} onClick=${() => { S.db.tiers.push({ id: U.uid('t-'), label: label.trim(), kind, parent: parent.id }); A.audit('Config change', label.trim(), `${kind} added under ${parent.label}`); CMIS.commit(); CMIS.toast(kind + ' added'); onClose(); }}>Add<//>`}>
      <${UI.Field} label="Name" req><${UI.Input} value=${label} onChange=${setLabel} autoFocus /><//>
      <${UI.Field} label="Kind"><${UI.Select} value=${kind} onChange=${setKind} options=${['Account', 'Customer', 'Warehouse', 'Department']} /><//>
      <span class="muted small">A new site (with its own warehouses, modules and rules) is set up from the Customer or Warehouse level during onboarding.</span>
    <//>`;
  }
  CMIS.screen('tiers', { title: 'Tiered setup', icon: 'ph-tree-structure', kicker: 'Setup', desc: 'Chemico → account → warehouse → customer → department. Permissions and reports inherit down the tree.', render: Tiers });

  /* ════════════════ USERS & ROLES ════════════════ */
  function Users() {
    const sid = Q.siteId();
    const [tab, setTab] = useState('site');
    const [person, setPerson] = useState(Q.user().id);
    const [invite, setInvite] = useState(false);
    const [role, setRole] = useState(S.db.roles[1].name);
    const [newRole, setNewRole] = useState(false);
    const [chk, setChk] = useState({ u: S.db.users[3].id, s: sid });
    const canSite = Q.can('manageUsers') || Q.can('manageSiteUsers');
    const atSite = S.db.users.filter((u) => Q.roleAt(u, sid));
    const grantable = S.db.roles.map((r) => r.name).filter((r) => Q.canGrant(r, sid));
    return html`
      <${UI.Tabs} value=${tab} onChange=${setTab} tabs=${[{ k: 'site', l: 'People at ' + Q.site().short, icon: 'ph-users', n: atSite.length }, { k: 'person', l: 'Person', icon: 'ph-user' }, { k: 'groups', l: 'Site groups', icon: 'ph-users-three', n: S.db.groups.length }, { k: 'roles', l: 'Roles & permissions', icon: 'ph-shield-check', n: S.db.roles.length }, { k: 'check', l: 'Access check', icon: 'ph-check-square' }]} />
      ${tab === 'site' && html`<${UI.DataTable} id="users-site" rows=${atSite} exportName=${'People at ' + Q.site().short} tools=${canSite && html`<${UI.Btn} kind="primary" icon="ph-user-plus" onClick=${() => setInvite(true)}>Invite user<//>`} cols=${[
        { key: 'name', label: 'Person', render: (u) => html`<div class="row nowrap"><span class="avatar sm">${U.initials(u.name)}</span><div class="stack" style=${{ gap: 0 }}><b>${u.name}</b><span class="muted small">${u.email}</span></div></div>` },
        { key: 'role', label: 'Role here', filter: 'select', text: (u) => Q.roleAt(u, sid), render: (u) => canSite && Q.canGrant(Q.roleAt(u, sid), sid) && u.direct[sid] ? html`<select class="input w" value=${Q.roleAt(u, sid)} onChange=${(e) => UI.act(A.setAccess(u.id, sid, e.target.value), 'Role updated')}>${grantable.map((r) => html`<option>${r}</option>`)}</select>` : Q.roleAt(u, sid) },
        { key: 'src', label: 'Granted by', text: (u) => Q.roleSrc(u, sid) },
        { key: 'cc', label: 'Cost center', text: (u) => (u.cc || {})[sid] || '', render: (u) => canSite ? html`<select class="input w" value=${(u.cc || {})[sid] || ''} onChange=${(e) => A.setUserCC(u.id, sid, e.target.value)}><option value="">—</option>${Q.cc().map((c) => html`<option value=${c.code}>${c.code} · ${c.name}</option>`)}</select>` : (u.cc || {})[sid] || '—' },
        { key: 'last', label: 'Last active' },
        { key: 'a', label: '', sort: false, render: (u) => canSite && u.direct[sid] && Q.canGrant(u.direct[sid], sid) && u.id !== Q.user().id && html`<${UI.Btn} small kind="ghost" icon="ph-user-minus" title="Remove from this site" onClick=${() => UI.act(A.setAccess(u.id, sid, null), 'Removed from ' + Q.site().short)} />` },
      ]} />`}
      ${tab === 'person' && html`<${PersonTab} person=${person} setPerson=${setPerson} />`}
      ${tab === 'groups' && html`<${GroupsTab} />`}
      ${tab === 'roles' && html`<div class="grid" style=${{ gridTemplateColumns: '300px minmax(0,1fr)', alignItems: 'start' }}>
        <${UI.Panel} title="Roles" actions=${Q.can('roleEdit') && html`<${UI.Btn} small kind="primary" icon="ph-plus" onClick=${() => setNewRole(true)}>New role<//>`}>
          ${S.db.roles.map((r) => html`<button class=${'navbtn' + (r.name === role ? ' on' : '')} style=${{ color: r.name === role ? undefined : 'var(--color-text)', fontSize: '15px', padding: '8px 10px' }} onClick=${() => setRole(r.name)}><span class="lbl">${r.name}</span>${!r.base && html`<span class="tag tag-accent">Custom</span>`}<span class="muted small">${S.db.users.filter((u) => Object.values(u.direct).includes(r.name) || Object.values(u.groups).includes(r.name)).length}</span></button>`)}
        <//>
        <${RoleMatrix} name=${role} onRenamed=${setRole} />
      </div>`}
      ${tab === 'check' && html`<${AccessCheck} chk=${chk} setChk=${setChk} />`}
      ${invite && html`<${Invite} onClose=${() => setInvite(false)} roles=${grantable} />`}
      ${newRole && html`<${NewRole} onClose=${(n) => { setNewRole(false); if (n) setRole(n); }} />`}
    `;
  }
  function PersonTab({ person, setPerson }) {
    const u = Q.user(person);
    return html`<div class="row"><span class="muted">Person</span><${UI.Select} value=${person} onChange=${setPerson} options=${S.db.users.map((x) => ({ v: x.id, l: x.name }))} style=${{ width: 'auto' }} /></div>
      <${UI.Panel} title=${u.name} actions=${html`<span class="muted small">${u.email} · last active ${u.last}</span>`}>
        <table class="table"><thead><tr><th>Site</th><th>Role</th><th>Granted by</th><th>Cost center</th><th>Change</th></tr></thead>
        <tbody>${S.db.sites.map((s) => { const r = Q.roleAt(u, s.id); const can = Q.can('manageUsers', s.id) || Q.can('manageSiteUsers', s.id); return html`<tr><td>${s.name}</td><td>${r || html`<span class="muted">No access</span>`}</td><td>${r ? Q.roleSrc(u, s.id) : ''}</td><td>${(u.cc || {})[s.id] || '—'}</td>
          <td>${can && html`<select class="input w" value=${u.direct[s.id] || ''} onChange=${(e) => UI.act(A.setAccess(u.id, s.id, e.target.value || null), 'Access updated')}><option value="">${r && !u.direct[s.id] ? 'From group' : 'No direct role'}</option>${S.db.roles.map((x) => x.name).filter((x) => Q.canGrant(x, s.id)).map((x) => html`<option>${x}</option>`)}</select>`}</td></tr>`; })}</tbody></table>
        <span class="muted small">One role per person per site. A direct role on a site overrides the group role there.</span>
      <//>`;
  }
  function GroupsTab() {
    const can = Q.can('manageUsers');
    return html`<div class="grid g2">${S.db.groups.map((g) => html`<${UI.Panel} title=${g.name} actions=${html`<span class="muted small">${g.desc}</span>`}>
      <div class="row">${S.db.sites.map((s) => html`<button class=${'tag ' + (g.sites.includes(s.id) ? 'tag-accent' : 'tag-neutral')} style=${{ border: 'none', cursor: can ? 'pointer' : 'default' }} disabled=${!can} onClick=${() => A.toggleGroupSite(g.id, s.id)}>${g.sites.includes(s.id) ? '✓ ' : ''}${s.short}</button>`)}</div>
      <table class="table"><thead><tr><th>Member</th><th>Role across the group</th></tr></thead><tbody>${S.db.users.filter((u) => u.groups[g.id]).map((u) => html`<tr><td>${u.name}</td><td>${can ? html`<select class="input w" value=${u.groups[g.id]} onChange=${(e) => A.setGroupRole(u.id, g.id, e.target.value || null)}><option value="">Remove from group</option>${S.db.roles.map((r) => html`<option>${r.name}</option>`)}</select>` : u.groups[g.id]}</td></tr>`)}</tbody></table>
      ${can && html`<select class="input w" value="" onChange=${(e) => e.target.value && A.setGroupRole(e.target.value, g.id, 'Auditor')}><option value="">Add a person (as Auditor, change after)…</option>${S.db.users.filter((u) => !u.groups[g.id]).map((u) => html`<option value=${u.id}>${u.name}</option>`)}</select>`}
      <span class="muted small">Sites added to the group later come with every member.</span>
    <//>`)}</div>`;
  }
  function RoleMatrix({ name, onRenamed }) {
    const r = Q.role(name);
    const [ren, setRen] = useState(false);
    const [del, setDel] = useState(false);
    if (!r) return null;
    const can = Q.can('roleEdit') && name !== 'Chemico Admin';
    const areas = U.groupBy(S.db.permList, (p) => p.area);
    return html`<${UI.Panel} title=${name} actions=${html`<span class="muted small">${r.desc}</span>${Q.can('roleEdit') && html`<${UI.Btn} small icon="ph-pencil-simple" onClick=${() => setRen(true)}>Rename<//>`}${Q.can('roleEdit') && !r.base && html`<${UI.Btn} small kind="ghost" icon="ph-trash" onClick=${() => setDel(true)}>Delete<//>`}`}>
      ${name === 'Chemico Admin' && html`<${UI.Callout} keep kind="info">Chemico Admin always has every permission (admin lock).<//>`}
      ${Object.entries(areas).map(([area, ps]) => html`<div class="stack" style=${{ gap: '6px' }}><span class="kicker">${area}</span><div class="grid" style=${{ gridTemplateColumns: 'repeat(auto-fill,minmax(230px,1fr))', gap: '6px 16px' }}>${ps.map((p) => html`<${UI.Check} checked=${r.perms.includes(p.k)} disabled=${!can} onChange=${() => UI.act(A.togglePerm(name, p.k))} label=${p.name} />`)}</div></div>`)}
      <span class="muted small">A screen opens only when the module is on for the site and the role grants it. Changes apply at once and are audited.</span>
      ${ren && html`<${NewRole} edit=${r} onClose=${(n) => { setRen(false); if (n) onRenamed(n); }} />`}
      ${del && html`<${UI.Confirm} title=${'Delete role ' + name} body="People must be moved to another role first." okLabel="Delete" danger onOk=${() => { const x = A.deleteRole(name); if (x.ok) onRenamed(S.db.roles[0].name); return x; }} onClose=${() => setDel(false)} />`}
    <//>`;
  }
  function NewRole({ onClose, edit }) {
    const [name, setName] = useState(edit ? edit.name : '');
    const [desc, setDesc] = useState(edit ? edit.desc : '');
    const [from, setFrom] = useState('Site Technician');
    return html`<${UI.Dialog} title=${edit ? 'Edit role' : 'New role'} sub=${edit ? '' : 'Start from an existing role, then adjust its permissions.'} onClose=${() => onClose()} actions=${html`<${UI.Btn} onClick=${() => onClose()}>Cancel<//><${UI.Btn} kind="primary" onClick=${() => { const r = A.saveRole({ name: name.trim(), desc, copyFrom: from, old: edit && edit.name }); if (UI.act(r, edit ? 'Role saved' : 'Role created').ok) onClose(name.trim()); }}>${edit ? 'Save' : 'Create role'}<//>`}>
      <${UI.Field} label="Role name" req><${UI.Input} value=${name} onChange=${setName} placeholder="e.g. Restricted transactional" autoFocus /><//>
      <${UI.Field} label="Description"><${UI.Input} value=${desc} onChange=${setDesc} /><//>
      ${!edit && html`<${UI.Field} label="Copy permissions from"><${UI.Select} value=${from} onChange=${setFrom} options=${S.db.roles.map((r) => r.name)} /><//>`}
    <//>`;
  }
  function Invite({ onClose, roles }) {
    const sid = Q.siteId();
    const [f, setF] = useState({ name: '', email: '', role: roles.includes('Site Technician') ? 'Site Technician' : roles[0], cc: '' });
    const set = (k) => (v) => setF({ ...f, [k]: v });
    return html`<${UI.Dialog} title=${'Invite to ' + Q.site().short} sub="They sign in with their company Microsoft account." onClose=${onClose} actions=${html`<${UI.Btn} onClick=${onClose}>Cancel<//><${UI.Btn} kind="primary" onClick=${() => { if (UI.act(A.inviteUser({ ...f, site: sid }), 'Invitation sent (simulated e-mail)').ok) onClose(); }}>Send invite<//>`}>
      <div class="form-grid"><${UI.Field} label="Name" req><${UI.Input} value=${f.name} onChange=${set('name')} /><//><${UI.Field} label="E-mail" req><${UI.Input} type="email" value=${f.email} onChange=${set('email')} /><//><${UI.Field} label="Role"><${UI.Select} value=${f.role} onChange=${set('role')} options=${roles} /><//><${UI.Field} label="Cost center"><${UI.Select} value=${f.cc} placeholder="—" onChange=${set('cc')} options=${Q.cc().map((c) => ({ v: c.code, l: c.code + ' · ' + c.name }))} /><//></div>
    <//>`;
  }
  function AccessCheck({ chk, setChk }) {
    const u = Q.user(chk.u);
    const role = Q.roleAt(u, chk.s);
    const scr = CMIS.NAV.flatMap((g) => g.items);
    return html`<div class="row"><${UI.Select} value=${chk.u} onChange=${(v) => setChk({ ...chk, u: v })} options=${S.db.users.map((x) => ({ v: x.id, l: x.name }))} style=${{ width: 'auto' }} /><span class="muted">at</span><${UI.Select} value=${chk.s} onChange=${(v) => setChk({ ...chk, s: v })} options=${S.db.sites.map((x) => ({ v: x.id, l: x.short }))} style=${{ width: 'auto' }} /><${UI.Tag} kind=${role ? 'info' : 'bad'}>${role || 'No access to this site'}<//></div>
      <div class="grid g2">
        <${UI.Panel} title="Screens">${scr.map((k) => { const mod = !{ counts: 'cycleCount', outbound: 'outbound', returns: 'outbound', portal: 'portal', status: 'orderStatus', kits: 'kits', coolant: 'coolant' }[k] || Q.modOn({ counts: 'cycleCount', outbound: 'outbound', returns: 'outbound', portal: 'portal', status: 'orderStatus', kits: 'kits', coolant: 'coolant' }[k], chk.s); const rl = Q.can('m:' + k, chk.s, u); const ok = mod && rl; return html`<div class="row nowrap"><${UI.Icon} n=${ok ? 'ph-check-circle' : 'ph-x-circle'} c=${ok ? 'oklch(0.36 0.09 150)' : 'var(--color-neutral-500)'} /><span style=${{ flex: 1 }}>${CMIS.title(k)}</span><span class="muted small">${ok ? 'Open' : !role ? 'No access' : !mod && !rl ? 'Module off · not in role' : !mod ? 'Module off at this site' : 'Not in role'}</span></div>`; })}<//>
        <${UI.Panel} title="Actions">${S.db.permList.filter((p) => !p.k.startsWith('m:')).map((p) => { const ok = Q.can(p.k, chk.s, u); return html`<div class="row nowrap"><${UI.Icon} n=${ok ? 'ph-check-circle' : 'ph-x-circle'} c=${ok ? 'oklch(0.36 0.09 150)' : 'var(--color-neutral-500)'} /><span style=${{ flex: 1 }}>${p.name}</span><span class="muted small">${ok ? 'Allowed' : role ? 'Not in role' : 'No access'}</span></div>`; })}<//>
      </div>`;
  }
  CMIS.screen('users', { title: 'Users & roles', icon: 'ph-users', kicker: 'Setup', desc: 'People, their sites and cost centers, site groups, and exactly what each role may do — including custom roles.', render: Users });

  /* ════════════════ CUSTOMERS & VENDORS ════════════════ */
  function Programs({ can }) {
    const [f, setF] = useState(null);
    const progs = S.db.programs || [];
    return html`<${UI.Section} title="Programs" kicker="Group a customer's sites. A customer item code is unique within its program. Programs are created as they are needed." actions=${can && html`<${UI.Btn} kind="primary" icon="ph-plus" onClick=${() => setF({ name: '', sites: [] })}>New program<//>`}>
      <table class="table" id="programs"><thead><tr><th>Program</th><th>Sites</th><th></th></tr></thead><tbody>
      ${progs.map((p) => html`<tr><td><b>${p.name}</b></td><td>${p.sites.map((s) => Q.site(s).short).join(', ')}</td><td>${can && html`<${UI.Btn} small onClick=${() => setF(U.clone(p))}>Edit<//>`}</td></tr>`)}
      ${!progs.length && html`<tr><td colspan="3" class="muted">No programs yet.</td></tr>`}</tbody></table>
      ${f && html`<${UI.Dialog} title=${f.id ? 'Edit program' : 'New program'} onClose=${() => setF(null)} actions=${html`<${UI.Btn} onClick=${() => setF(null)}>Cancel<//><${UI.Btn} kind="primary" onClick=${() => { if (UI.act(A.saveProgram(f), 'Program saved').ok) setF(null); }}>Save<//>`}>
        <${UI.Field} label="Name" req><${UI.Input} value=${f.name} onChange=${(v) => setF({ ...f, name: v })} placeholder="Honeywell Aerospace" /><//>
        <${UI.Field} label="Sites"><div class="stack">${S.db.sites.map((s) => html`<${UI.Check} checked=${f.sites.includes(s.id)} onChange=${(on) => setF({ ...f, sites: on ? [...f.sites, s.id] : f.sites.filter((x) => x !== s.id) })} label=${s.name} />`)}</div><//>
      <//>`}
    <//>`;
  }
  function Partners() {
    const [tab, setTab] = useState('vendors');
    const [edit, setEdit] = useState(null);
    const can = Q.can('po') || Q.can('manageUsers');
    return html`
      <${UI.Tabs} value=${tab} onChange=${setTab} tabs=${[{ k: 'vendors', l: 'Vendors', icon: 'ph-truck', n: S.db.vendors.length }, { k: 'customers', l: 'Customers', icon: 'ph-factory', n: S.db.customers.length }, { k: 'programs', l: 'Programs', icon: 'ph-stack', n: (S.db.programs || []).length }]} />
      ${tab === 'programs' && html`<${Programs} can=${Q.can('manageUsers')} />`}
      ${tab === 'vendors' && html`<${UI.DataTable} id="vendors" rows=${S.db.vendors} onRow=${(v) => can && setEdit({ kind: 'vendors', rec: v })} exportName="Vendors" tools=${can && html`<${UI.Btn} kind="primary" icon="ph-plus" onClick=${() => setEdit({ kind: 'vendors', rec: null })}>New vendor<//>`} cols=${[
        { key: 'name', label: 'Vendor', render: (v) => html`<b>${v.name}</b>` }, { key: 'erp', label: 'ERP vendor' }, { key: 'contact', label: 'Order e-mail' }, { key: 'phone', label: 'Phone' }, { key: 'terms', label: 'Terms' }, { key: 'lead', label: 'Lead time', text: (v) => v.lead + ' days' },
        { key: 'items', label: 'Items', text: (v) => S.db.items.filter((i) => i.vendors.some((x) => x.v === v.id)).length },
        { key: 'active', label: 'Status', text: (v) => (v.active ? 'Active' : 'Inactive'), filter: 'select' },
      ]} />`}
      ${tab === 'customers' && html`<${UI.DataTable} id="customers" rows=${S.db.customers} onRow=${(c) => can && setEdit({ kind: 'customers', rec: c })} exportName="Customers" tools=${can && html`<${UI.Btn} kind="primary" icon="ph-plus" onClick=${() => setEdit({ kind: 'customers', rec: null })}>New customer<//>`} cols=${[
        { key: 'name', label: 'Customer', render: (c) => html`<b>${c.name}</b>` }, { key: 'site', label: 'Site', text: (c) => Q.site(c.site).short }, { key: 'erp', label: 'ERP customer' }, { key: 'billTo', label: 'Bill to' }, { key: 'contact', label: 'Contact' },
        { key: 'active', label: 'Status', text: (c) => (c.active ? 'Active' : 'Inactive'), filter: 'select' },
      ]} />`}
      <span class="muted small">Vendors and customers come from the ERP (items & vendors sync); fields added here are CMIS-only.</span>
      ${edit && html`<${PartnerForm} kind=${edit.kind} rec=${edit.rec} onClose=${() => setEdit(null)} />`}
    `;
  }
  function PartnerForm({ kind, rec, onClose }) {
    const isNew = !rec;
    const [f, setF] = useState(rec ? { ...rec } : kind === 'vendors' ? { name: '', erp: '', contact: '', phone: '', terms: 'Net 30', lead: 5, active: true } : { name: '', site: Q.siteId(), erp: '', billTo: '', contact: '', active: true });
    const set = (k) => (v) => setF({ ...f, [k]: v });
    return html`<${UI.Dialog} title=${(isNew ? 'New ' : 'Edit ') + (kind === 'vendors' ? 'vendor' : 'customer')} onClose=${onClose} actions=${html`<${UI.Btn} onClick=${onClose}>Cancel<//><${UI.Btn} kind="primary" disabled=${!f.name.trim()} onClick=${() => { if (UI.act(A.savePartner(kind, { ...f, lead: +f.lead || 0 }, isNew), 'Saved').ok) onClose(); }}>Save<//>`}>
      <div class="form-grid">
        <${UI.Field} label="Name" req span2><${UI.Input} value=${f.name} onChange=${set('name')} /><//>
        <${UI.Field} label=${kind === 'vendors' ? 'ERP vendor #' : 'ERP customer #'}><${UI.Input} value=${f.erp} onChange=${set('erp')} /><//>
        ${kind === 'vendors' ? html`<${UI.Field} label="Order e-mail"><${UI.Input} value=${f.contact} onChange=${set('contact')} /><//><${UI.Field} label="Phone"><${UI.Input} value=${f.phone} onChange=${set('phone')} /><//><${UI.Field} label="Terms"><${UI.Select} value=${f.terms} onChange=${set('terms')} options=${['Net 30', 'Net 45', 'Net 60', 'Prepaid']} /><//><${UI.Field} label="Lead time (days)"><${UI.Num} step="1" value=${f.lead} onChange=${set('lead')} /><//>`
          : html`<${UI.Field} label="Site"><${UI.Select} value=${f.site} onChange=${set('site')} options=${S.db.sites.map((s) => ({ v: s.id, l: s.short }))} /><//><${UI.Field} label="Bill to"><${UI.Input} value=${f.billTo} onChange=${set('billTo')} /><//><${UI.Field} label="Contact"><${UI.Input} value=${f.contact} onChange=${set('contact')} /><//>`}
        <${UI.Field} label="Status"><${UI.Seg} name="act" value=${f.active ? 'Active' : 'Inactive'} onChange=${(v) => set('active')(v === 'Active')} options=${['Active', 'Inactive']} /><//>
      </div>
    <//>`;
  }
  CMIS.screen('partners', { title: 'Customers & vendors', icon: 'ph-address-book', kicker: 'Setup', desc: 'Vendors with lead times and terms, and customers per site — synced from the ERP.', render: Partners });

  /* ════════════════ IMPORT & LABELS ════════════════ */
  const TEMPLATES = {
    items: { label: 'Items', cols: ['id', 'name', 'uom', 'category', 'manufacturer', 'mpn', 'barcode', 'container', 'size', 'hazard', 'shelf', 'cost', 'price', 'expires', 'erp'], sample: [['CH-1020', 'Acetone 99% 1 gal', 'GAL', 'Solvents', 'Avantor', 'ACE-1G', '0084910001020', 'Metal can', '1 gal', 'Flammable · Class 3', 24, 18.4, 23, 'Y', 'P21']] },
    bins: { label: 'Bins', cols: ['warehouse', 'code', 'type', 'department'], sample: [['ULA-MAIN', 'A-04-01', 'Shelf', 'Assembly']] },
    minmax: { label: 'Min / max', cols: ['warehouse', 'item', 'min', 'max'], sample: [['ULA-MAIN', 'CH-1003', 30, 90]] },
  };
  function Imports() {
    const [tab, setTab] = useState('import');
    const [kind, setKind] = useState('minmax');
    const [rows, setRows] = useState(null);
    const [res, setRes] = useState(null);
    const [labels, setLabels] = useState(null);
    const sid = Q.siteId();
    const tpl = TEMPLATES[kind];
    const readFile = (file) => {
      const r = new FileReader();
      r.onload = (e) => {
        try {
          const wb = XLSX.read(new Uint8Array(e.target.result), { type: 'array' });
          const data = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' });
          const norm = data.map((row) => Object.fromEntries(Object.entries(row).map(([k, v]) => [String(k).trim().toLowerCase(), typeof v === 'string' ? v.trim() : v])));
          setRows(norm); setRes(null);
        } catch (err) { CMIS.toast('Could not read the file: ' + err.message, 'bad'); }
      };
      r.readAsArrayBuffer(file);
    };
    const missing = rows ? tpl.cols.filter((c) => !(c in (rows[0] || {}))) : [];
    return html`
      <${UI.Tabs} value=${tab} onChange=${setTab} tabs=${[{ k: 'import', l: 'Import data', icon: 'ph-upload-simple' }, { k: 'labels', l: 'Print labels', icon: 'ph-printer' }]} />
      ${tab === 'import' && html`<div class="grid" style=${{ gridTemplateColumns: '340px minmax(0,1fr)', alignItems: 'start' }}>
        <${UI.Panel} title="1 · Choose and upload">
          <${UI.Field} label="What to import"><${UI.Select} value=${kind} onChange=${(v) => { setKind(v); setRows(null); setRes(null); }} options=${Object.entries(TEMPLATES).map(([k, v]) => ({ v: k, l: v.label }))} /><//>
          <${UI.Btn} icon="ph-file-xls" onClick=${() => { const ws = XLSX.utils.aoa_to_sheet([tpl.cols, ...tpl.sample]); const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, tpl.label); U.download(`CMIS import template - ${tpl.label}.xlsx`, new Blob([XLSX.write(wb, { bookType: 'xlsx', type: 'array' })])); }}>Download template<//>
          <label class="btn btn-primary"><${UI.Icon} n="ph-upload-simple" s=${18} />Upload Excel or CSV<input type="file" accept=".xlsx,.xls,.csv" style=${{ display: 'none' }} onChange=${(e) => e.target.files[0] && readFile(e.target.files[0])} /></label>
          <${UI.Btn} kind="ghost" icon="ph-flask" onClick=${() => { setRows(tpl.sample.map((r) => Object.fromEntries(tpl.cols.map((c, i) => [c, r[i]])))); setRes(null); }}>Use the sample rows<//>
          <span class="muted small">Columns are matched by heading. Every row is checked before anything is saved; rejected rows are listed with the reason.</span>
        <//>
        <${UI.Panel} title="2 · Preview and import">
          ${!rows && html`<${UI.Empty} icon="ph-table">Upload a file to preview it here.<//>`}
          ${rows && missing.length > 0 && html`<${UI.Callout} kind="warn">Missing columns: ${missing.join(', ')}. Rows may be rejected.<//>`}
          ${rows && html`<${UI.DataTable} id="imp" rows=${rows} cols=${tpl.cols.map((c) => ({ key: c, label: c }))} pageSize=${10} dense exportName="Import preview" />
            <div class="row"><${UI.Btn} kind="primary" icon="ph-check" disabled=${!Q.can('import')} onClick=${() => { const r = A.importRows(kind, rows); setRes(r); CMIS.toast(`${r.n} row(s) imported`, r.errs.length ? 'warn' : 'ok'); }}>Import ${rows.length} row(s)<//>${!Q.can('import') && html`<span class="muted small">Your role cannot import.</span>`}</div>`}
          ${res && html`<${UI.Callout} kind=${res.errs.length ? 'warn' : 'ok'}>${res.n} imported, ${res.errs.length} rejected.${res.errs.length > 0 && html`<ul style=${{ margin: '6px 0 0', paddingLeft: '18px' }}>${res.errs.map((e) => html`<li>${e}</li>`)}</ul>`}<//>`}
        <//>
      </div>`}
      ${tab === 'labels' && html`<div class="grid g3">
        <${UI.Panel} title="Bin labels"><span class="muted small">Every bin at ${Q.site().short}, with barcode and point of use.</span>${Q.whs().map((w) => html`<${UI.Btn} icon="ph-printer" onClick=${() => setLabels({ kind: 'bin', rows: Q.bins(sid, w.id) })}>${w.id} · ${Q.bins(sid, w.id).length} bins<//>`)}<//>
        <${UI.Panel} title="Lot labels"><span class="muted small">Barcode ItemCode~MfrLot~ExpDate for every lot with stock.</span><${UI.Btn} icon="ph-printer" onClick=${() => setLabels({ kind: 'lot', rows: S.db.lots.filter((l) => l.site === sid && Q.onHandLot(l.sys) > 0) })}>All lots with stock<//><//>
        <${UI.Panel} title="Received today"><span class="muted small">Lots received on ${CMIS.TODAY}.</span><${UI.Btn} icon="ph-printer" onClick=${() => setLabels({ kind: 'lot', rows: S.db.lots.filter((l) => l.site === sid && l.recv === CMIS.TODAY) })}>${S.db.lots.filter((l) => l.site === sid && l.recv === CMIS.TODAY).length} lot(s)<//><//>
      </div>`}
      ${labels && html`<${CMIS.LabelSheet} kind=${labels.kind} rows=${labels.rows} onClose=${() => setLabels(null)} />`}
    `;
  }
  CMIS.screen('imports', { title: 'Import & labels', icon: 'ph-upload-simple', kicker: 'Setup', desc: 'Bulk import items, bins and min/max from Excel with a checked preview, and print bin and lot labels.', render: Imports });

  /* ════════════════ INTEGRATIONS ════════════════ */
  function Integrations() {
    const sid = Q.siteId();
    const [tab, setTab] = useState('flows');
    const [fix, setFix] = useState(null);
    const [mig, setMig] = useState(S.nav.scr.mig || 0);
    const erp = Q.site().erp;
    const q = S.db.erpQueue.filter((x) => x.site === sid);
    const flows = S.db.mods.filter((m) => m.g === 'Integrations');
    const qk = { Sent: 'ok', Pending: 'info', Error: 'bad', Blocked: 'warn' };
    const stepMig = (n) => { S.nav.scr.mig = n; setMig(n); A.audit('Migration', 'Clearspider', ['Reset', 'Extract', 'Validate', 'Parallel run', 'Cut over'][n]); CMIS.commit(); };
    return html`
      <div class="grid g3">
        <${UI.Panel} title=${erp + ' connector'}><${UI.KV} rows=${[['Mode', erp === 'Sage' ? 'Sage 100 · FTP file exchange' : 'Prophet 21 · REST API'], ['Status', html`<${UI.Tag} kind=${q.some((x) => x.status === 'Error') ? 'bad' : 'ok'}>${q.some((x) => x.status === 'Error') ? 'Errors waiting' : 'Connected'}<//>`], ['Records · 24 h', q.filter((x) => U.days(x.created.slice(0, 10), CMIS.TODAY) <= 1).length], ['Waiting', q.filter((x) => x.status !== 'Sent').length]]} /><${UI.Btn} kind="primary" icon="ph-arrows-clockwise" onClick=${() => UI.act(A.syncNow(sid), (r) => `Sync now (simulated) · ${r.n} sent`)}>Sync now<//><//>
        <${UI.Panel} title="Sphera"><${UI.KV} rows=${[['Status', Q.modOn('sphera') ? 'On · SDS and hazmat pulled nightly' : 'Off for this site'], ['Last pull', Q.modOn('sphera') ? '2026-10-05 02:10' : '—']]} /><//>
        <${UI.Panel} title="Power BI"><${UI.KV} rows=${[['Status', 'Planned · open item T6'], ['Dataset', 'CMIS usage & stock (daily refresh)']]} /><//>
      </div>
      <${UI.Panel} title="Other FlowTrac connectors" cls="flat"><div class="row">${['Xero', 'QuickBooks', 'Shopify', 'ShipStation'].map((n) => html`<span class="tag tag-neutral">${n} · out of scope</span>`)}</div><span class="muted small">Chemico confirmed (8 Dec 2026): CMIS connects to Sage and P21 only.</span><span class="muted small">FlowTrac had these connectors. CMIS keeps Sage and P21 as the systems of record; the others can be added as flows on the same queue if the client needs them.</span><//>
      <${UI.Tabs} value=${tab} onChange=${setTab} tabs=${[{ k: 'flows', l: 'Flows', icon: 'ph-flow-arrow' }, { k: 'queue', l: 'ERP queue', icon: 'ph-queue', n: q.filter((x) => x.status !== 'Sent').length }, { k: 'sync', l: 'ERP item sync', icon: 'ph-arrows-clockwise', n: (S.db.erpHolds || []).filter((h) => h.status === 'Held').length }, { k: 'cut', l: 'Sage → P21 cutover', icon: 'ph-swap' }, { k: 'mig', l: 'Clearspider migration', icon: 'ph-database' }]} />
      ${tab === 'flows' && html`<table class="table"><thead><tr><th>Flow</th><th>What it does</th><th>Status</th><th>Last sync</th><th class="right">Records · 24 h</th><th></th></tr></thead><tbody>${flows.map((m) => { const on = Q.modOn(m.k); const rs = q.filter((x) => x.flow === m.k); return html`<tr><td><b>${m.label}</b></td><td class="small">${m.desc}</td><td><${UI.Tag} kind=${on ? 'ok' : 'neutral'}>${on ? 'On' : 'Off'}<//></td><td class="num">${rs[0] ? rs[0].sent || rs[0].created : '—'}</td><td class="right num">${rs.length}</td><td>${on && html`<${UI.Btn} small onClick=${() => UI.act(A.syncNow(sid, m.k), (r) => `${r.n} sent`)}>Sync now<//>`}</td></tr>`; })}</tbody></table>`}
      ${tab === 'queue' && html`
        <${UI.Callout} kind="info">Records are checked before they enter the queue: $0 amounts and empty GL accounts are blocked here, not sent (FlowTrac let 383 such records pile up).<//>
        <${UI.DataTable} id="erpq" rows=${q} exportName="ERP queue" cols=${[
          { key: 'created', label: 'Created' }, { key: 'flow', label: 'Flow', filter: 'select', text: (x) => (S.db.mods.find((m) => m.k === x.flow) || {}).short || x.flow }, { key: 'type', label: 'Type' }, { key: 'ref', label: 'Reference' },
          { key: 'amount', label: 'Amount', align: 'right', text: (x) => U.money(x.amount) }, { key: 'gl', label: 'GL account', text: (x) => x.gl || '—' },
          { key: 'status', label: 'Status', filter: 'select', render: (x) => html`<${UI.Tag} kind=${qk[x.status]}>${x.status}<//>` }, { key: 'msg', label: 'Message' },
          { key: 'a', label: '', sort: false, render: (x) => ['Blocked', 'Error'].includes(x.status) && html`<${UI.Btn} small onClick=${() => (x.status === 'Error' ? UI.act(A.syncNow(sid, x.flow), 'Retried') : setFix(x))}>${x.status === 'Error' ? 'Retry' : 'Fix'}<//>` },
        ]} />`}
      ${tab === 'mig' && html`<${UI.Panel} title="Clearspider → CMIS · one time" actions=${html`<${UI.Btn} small kind="ghost" onClick=${() => stepMig(0)}>Reset demo<//>`}>
        <div class="row">${['Extract', 'Validate', 'Parallel run', 'Cut over'].map((s, i) => html`<${UI.Tag} kind=${mig > i ? 'ok' : mig === i ? 'info' : 'neutral'}>${i + 1} · ${s}<//>`)}</div>
        ${mig === 0 && html`<p>Pull items, bins, lots, on-hand and open POs from Clearspider for ${Q.site().short}.</p><div><${UI.Btn} kind="primary" onClick=${() => stepMig(1)}>Extract<//></div>`}
        ${mig >= 1 && html`<table class="table"><thead><tr><th>Entity</th><th class="right">In Clearspider</th><th class="right">Imported</th><th class="right">Errors</th><th class="right">Warnings</th></tr></thead><tbody>${[['Items', 11, 11, 0, 1], ['Bins', 30, 30, 0, 0], ['Lots', 18, 17, 1, 2], ['On-hand rows', 22, 21, 1, 0], ['Open POs', 4, 4, 0, 1]].map(([e, a, b, c, d]) => html`<tr><td>${e}</td><td class="right num">${a}</td><td class="right num">${mig >= 2 ? b : '—'}</td><td class="right num">${mig >= 2 ? c : '—'}</td><td class="right num">${mig >= 2 ? d : '—'}</td></tr>`)}</tbody></table>`}
        ${mig === 1 && html`<div><${UI.Btn} kind="primary" onClick=${() => stepMig(2)}>Validate<//></div>`}
        ${mig >= 2 && html`<${UI.Callout} kind="warn">2 errors: lot L2411-171 has no expiry in Clearspider; on-hand row A-03-06 references a deleted item. Fix in Clearspider or skip.<//>`}
        ${mig === 2 && html`<div><${UI.Btn} kind="primary" onClick=${() => stepMig(3)}>Start parallel run<//></div>`}
        ${mig >= 3 && html`<h5 style=${{ margin: 0 }}>Parallel run · on hand, Clearspider vs CMIS</h5><table class="table"><thead><tr><th>Bin</th><th>Item</th><th class="right">Clearspider</th><th class="right">CMIS</th><th class="right">Diff</th></tr></thead><tbody>${Q.invAt().slice(0, 6).map((r, i) => html`<tr><td>${r.bin}</td><td>${r.item}</td><td class="right num">${U.qty(r.qty + (i === 2 ? 1 : 0))}</td><td class="right num">${U.qty(r.qty)}</td><td class="right num">${i === 2 ? html`<${UI.Tag} kind="warn">−1<//>` : '0'}</td></tr>`)}</tbody></table>`}
        ${mig === 3 && html`<div><${UI.Btn} kind="primary" onClick=${() => stepMig(4)}>Cut over<//></div>`}
        ${mig === 4 && html`<${UI.Callout} kind="ok">Cut over complete. Clearspider is read-only for this site.<//>`}
      <//>`}
      ${tab === 'sync' && html`<${ErpSync} />`}
      ${tab === 'cut' && html`<${Cutover} />`}
      ${fix && html`<${FixQueue} x=${fix} onClose=${() => setFix(null)} />`}
    `;
  }
  function ErpSync() {
    const holds = S.db.erpHolds || [];
    const adm = Q.roleAt() === 'Chemico Admin';
    return html`<${UI.Section} title="ERP item sync" kicker="ERP item master housed in CMIS and kept in sync">
      <table class="table"><thead><tr><th>ERP</th><th>How often</th><th>How</th><th class="right">Items in master</th><th></th></tr></thead><tbody>
        <tr><td><b>Sage 100</b></td><td>Twice a month</td><td>Excel upload, as done today in FlowTrac</td><td class="right num">${Q.erpItems('Sage').length}</td><td>${adm && html`<${UI.Btn} small onClick=${() => UI.act(A.erpSync('Sage'), (r) => r.msg)}>Simulate Sage upload<//>`}</td></tr>
        <tr><td><b>P21</b></td><td>On every change</td><td>Pushed automatically (API options to be reviewed)</td><td class="right num">${Q.erpItems('P21').length}</td><td>${adm && html`<${UI.Btn} small onClick=${() => UI.act(A.erpSync('P21'), (r) => r.msg)}>Simulate P21 change<//>`}</td></tr>
      </tbody></table>
      <${UI.Callout} keep kind="info">A Standard UOM change from the ERP is <b>never applied</b>: every stored quantity is in the Standard UOM. It is held here and the Admins are alerted. Other header fields (description, container) update automatically.<//>
      <h5 style=${{ margin: '6px 0 0' }}>Held changes</h5>
      <table class="table" id="erp-holds"><thead><tr><th>When</th><th>ERP</th><th>Item</th><th>Change</th><th>Status</th><th></th></tr></thead><tbody>
        ${holds.map((h) => html`<tr><td class="nw">${h.at}</td><td>${h.sys}</td><td><b>${h.item || h.code}</b></td><td>Standard UOM ${h.from} → ${h.to}</td><td><${UI.Tag} kind=${h.status === 'Held' ? 'warn' : 'neutral'}>${h.status}<//></td><td>${h.status === 'Held' && adm && html`<${UI.Btn} small onClick=${() => UI.act(A.ackErpHold(h.id), 'Acknowledged · CMIS keeps the current UOM')}>Acknowledge<//>`}</td></tr>`)}
        ${!holds.length && html`<tr><td colspan="6" class="muted">Nothing held.</td></tr>`}
      </tbody></table>
    <//>`;
  }
  function Cutover() {
    const rows = Q.cutoverRows();
    const adm = Q.roleAt() === 'Chemico Admin';
    const done = !!S.db.cutover.done;
    return html`<${UI.Section} title="Sage → P21 cutover" kicker="The only way an item with transactions can change its ERP link. Stored quantities never change.">
      ${done ? html`<${UI.Callout} keep kind="ok">Cutover ran ${S.db.cutover.done}. Items now link to P21; the Sage link is kept for history.<//>` : html`<${UI.Callout} keep kind="info">Check the P21 item for each Sage item. Two CMIS items may point to the same P21 item (consolidated) — each keeps its own stock. A different Standard UOM blocks the run.<//>`}
      <${UI.DataTable} id="cutover" rows=${rows} exportName="Sage to P21 cutover" cols=${[
        { key: 'id', label: 'CMIS item', render: (r) => html`<${UI.ItemCell} id=${r.id} />` },
        { key: 'sage', label: 'Sage item' },
        { key: 'p21', label: 'P21 item', render: (r) => r.done || !adm ? html`<b>${r.p21}</b>` : html`<input class="input w" style=${{ width: '120px' }} value=${r.p21} onChange=${(e) => A.setCutoverTarget(r.id, e.target.value)} />` },
        { key: 'p21Desc', label: 'P21 description', text: (r) => (r.found ? r.p21Desc : 'Not found in P21') },
        { key: 'chk', label: 'Check', render: (r) => (!r.found ? html`<${UI.Tag} kind="bad">Not found<//>` : !r.uomOk ? html`<${UI.Tag} kind="bad">UOM ${r.p21Uom} ≠ ${r.uom}<//>` : r.consolidated.length ? html`<${UI.Tag} kind="info">Consolidated with ${r.consolidated.join(', ')}<//>` : html`<${UI.Tag} kind="ok">OK<//>`) },
        { key: 'oh', label: 'Stored qty', align: 'right', text: (r) => `${U.qty(r.oh)} ${r.uom}` },
        { key: 'st', label: 'Linked to', text: (r) => (r.done ? 'P21' : 'Sage') },
      ]} />
      ${adm && html`<div class="row end">${done ? html`<${UI.Btn} kind="ghost" onClick=${() => UI.act(A.undoCutover(), 'Cutover undone (demo)')}>Undo (demo)<//>` : html`<${UI.Btn} kind="primary" icon="ph-swap" onClick=${() => UI.act(A.runCutover(), (r) => `${r.n} item(s) moved to P21 · stored quantities unchanged`)}>Run cutover<//>`}</div>`}
    <//>`;
  }
  function FixQueue({ x, onClose }) {
    const [gl, setGl] = useState(x.gl || '');
    const [amt, setAmt] = useState(x.amount);
    return html`<${UI.Dialog} title=${'Fix ' + x.ref} sub=${x.msg} onClose=${onClose} actions=${html`<${UI.Btn} onClick=${onClose}>Cancel<//><${UI.Btn} kind="primary" onClick=${() => { UI.act(A.fixQueue(x.id, gl, amt), 'Corrected · waiting for next sync'); onClose(); }}>Save<//>`}>
      <div class="form-grid"><${UI.Field} label="GL account"><${UI.Select} value=${gl} placeholder="Choose…" onChange=${setGl} options=${['5100-ULA', '5100-MX', '5100-DEM', '5100-BOE', '5100-GM']} /><//><${UI.Field} label="Amount (USD)" hint="Take it from the PO line cost"><${UI.Num} step="0.01" value=${amt} onChange=${setAmt} /><//></div>
    <//>`;
  }
  CMIS.screen('integrations', { title: 'Integrations', icon: 'ph-plugs-connected', kicker: 'Setup', desc: 'ERP connectors (Sage FTP, P21 API), the validated ERP queue, Sphera, Power BI and the one-time Clearspider migration. Simulated in the demo.', render: Integrations });

  /* ════════════════ SYSTEM & JOBS ════════════════ */
  function System() {
    const env = S.nav.env;
    const [reset, setReset] = useState(false);
    return html`
      <${UI.Section} title="Automated programs" kicker="Every scheduled job shows its last run and result. A failed or overdue job alerts the admins (FlowTrac’s jobs had silently stopped in 2022).">
        <${UI.DataTable} id="jobs" rows=${S.db.jobs} exportName="Automated programs" cols=${[
          { key: 'name', label: 'Job', render: (j) => html`<b>${j.name}</b>` }, { key: 'schedule', label: 'Schedule' }, { key: 'last', label: 'Last run' }, { key: 'lastResult', label: 'Result' }, { key: 'next', label: 'Next run' },
          { key: 'status', label: 'Status', filter: 'select', render: (j) => html`<${UI.Tag} kind=${!j.active ? 'neutral' : j.status === 'OK' ? 'ok' : 'bad'}>${!j.active ? 'Paused' : j.status}<//>` },
          { key: 'a', label: '', sort: false, render: (j) => Q.can('configure') && html`<div class="row nowrap"><${UI.Btn} small onClick=${() => UI.act(A.runJob(j.id), 'Job run')}>Run now<//><${UI.Btn} small kind="ghost" onClick=${() => A.toggleJob(j.id)}>${j.active ? 'Pause' : 'Resume'}<//></div>` },
        ]} />
      <//>
      <${UI.Section} title="Problem reports" kicker="Sent from Help → Report a problem, with screen, site, person and severity">
        <${UI.DataTable} id="problems" rows=${S.db.problems || []} empty="No problems reported yet." exportName="Problem reports" cols=${[
          { key: 'id', label: 'Report' }, { key: 'ts', label: 'When' }, { key: 'sev', label: 'Severity', filter: 'select', render: (r) => html`<${UI.Tag} kind=${{ Critical: 'bad', High: 'warn', Medium: 'info', Low: 'neutral' }[r.sev]}>${r.sev}<//>` },
          { key: 'screen', label: 'Screen', filter: 'select' }, { key: 'site', label: 'Site', text: (r) => Q.site(r.site).short }, { key: 'user', label: 'From' }, { key: 'what', label: 'What happened' },
          { key: 'status', label: 'Status', filter: 'select', render: (r) => html`<select class="input w" value=${r.status} onChange=${(e) => { r.status = e.target.value; CMIS.commit(); }}>${['New', 'In progress', 'Fixed', 'Won’t fix'].map((x) => html`<option>${x}</option>`)}</select>` },
        ]} />
      <//>
      <${UI.Section} title="Environments" kicker="Live, beta and demo keep separate data">
        <div class="grid g3">${[['Live', 'Production data. Changes are real.', 'ph-lightning'], ['Beta', 'New releases are tested here before Live.', 'ph-flask'], ['Demo', 'Sales demos and training. Safe to try anything.', 'ph-presentation']].map(([e, d, i]) => html`<div class="panel tight" style=${{ borderColor: e === env ? 'var(--color-accent)' : undefined }}><div class="row"><${UI.Icon} n=${i} s=${22} c="var(--color-accent)" /><b>${e}</b><span class="spacer"></span>${e === env ? html`<${UI.Tag} kind="ok">Current<//>` : Q.can('env') && html`<${UI.Btn} small onClick=${() => A.setEnv(e)}>Switch<//>`}</div><span class="muted small">${d}</span></div>`)}</div>
      <//>
      <${UI.Section} title="Backups">
        <${UI.Callout} kind="info">Backups run nightly and are managed by IT. There is no restore button in the app — a restore is requested through an IT ticket and never overwrites live data from a screen (FlowTrac had a Restore button on snapshots).<//>
      <//>
      <${UI.Section} title="This prototype">
        <${UI.KV} rows=${[['Version', 'Unified prototype 1.0 · ' + CMIS.TODAY], ['Environment', env], ['Records', `${S.db.items.length} items · ${S.db.lots.length} lots · ${S.db.inv.length} stock rows · ${S.db.txns.length} transactions · ${S.db.audit.length} audit entries`]]} />
        <div><${UI.Btn} icon="ph-arrow-counter-clockwise" onClick=${() => setReset(true)}>Reset ${env} demo data<//></div>
      <//>
      ${reset && html`<${UI.Confirm} title=${'Reset ' + env + ' data'} body="All changes made in this environment in this browser are replaced with the starting demo data." okLabel="Reset" danger onOk=${() => { A.resetDemo(); return { ok: true }; }} onClose=${() => setReset(false)} />`}
    `;
  }
  CMIS.screen('system', { title: 'System & jobs', icon: 'ph-gear-six', kicker: 'Setup', desc: 'Automated programs with their status, environments, and how backups are handled.', render: System });
})();
