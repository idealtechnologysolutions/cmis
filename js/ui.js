/* CMIS unified prototype — shared UI components (Broadsheet + Chemico look). */
(function () {
  const CMIS = window.CMIS;
  const { html, U } = CMIS;
  const { useState, useMemo, useEffect, useRef } = React;
  const UI = (CMIS.UI = {});

  UI.Icon = ({ n, s = 20, c, style }) => html`<i class=${'ph-duotone ' + n} style=${{ fontSize: s + 'px', color: c, ...(style || {}) }}></i>`;
  UI.Tag = ({ chip, children, kind }) => {
    if (chip) return html`<span class="tag" style=${{ background: chip.bg, color: chip.fg, whiteSpace: 'nowrap' }}>${CMIS.tr(chip.label)}</span>`;
    if (typeof children === 'string') children = CMIS.tr(children);
    const c = CMIS.C[kind || 'neutral'];
    return html`<span class="tag" style=${{ background: c[0], color: c[1], whiteSpace: 'nowrap' }}>${children}</span>`;
  };
  UI.Btn = ({ kind = 'secondary', icon, children, onClick, disabled, title, type, small, style }) => html`
    <button type=${type || 'button'} class=${'btn btn-' + kind + (children ? '' : ' btn-icon')} onClick=${onClick} disabled=${disabled} title=${title} style=${{ ...(small ? { padding: '6px 10px', fontSize: '13px' } : {}), ...(style || {}) }}>
      ${icon && html`<${UI.Icon} n=${icon} s=${small ? 16 : 18} />`}${typeof children === 'string' ? CMIS.tr(children) : children}
    </button>`;
  UI.Field = ({ label, hint, err, req, children, span2, style }) => html`
    <div class=${'field' + (span2 ? ' span2' : '')} style=${style}>
      ${label && html`<label class=${req ? 'req' : ''}>${CMIS.label(label)}</label>`}
      ${children}
      ${err ? html`<span class="err">${err}</span>` : hint ? html`<span class="hint">${hint}</span>` : null}
    </div>`;
  UI.Input = ({ value, onChange, type = 'text', placeholder, step, min, disabled, style, autoFocus, list, onKeyDown }) => html`
    <input class="input w" type=${type} value=${value == null ? '' : value} placeholder=${placeholder} step=${step} min=${min} disabled=${disabled} style=${style} autoFocus=${autoFocus} list=${list} onKeyDown=${onKeyDown}
      onInput=${(e) => onChange && onChange(e.target.value)} />`;
  UI.Num = ({ value, onChange, placeholder, disabled, style, step = '0.0001', min }) => html`
    <input class="input w num" type="number" step=${step} min=${min} value=${value == null ? '' : value} placeholder=${placeholder} disabled=${disabled} style=${style}
      onInput=${(e) => onChange && onChange(e.target.value)} />`;
  UI.Text = ({ value, onChange, placeholder, rows = 3 }) => html`<textarea class="input w" rows=${rows} placeholder=${placeholder} value=${value || ''} onInput=${(e) => onChange(e.target.value)}></textarea>`;
  UI.Select = ({ value, onChange, options, placeholder, disabled, style }) => html`
    <select class="input w" value=${value == null ? '' : value} disabled=${disabled} style=${style} onChange=${(e) => onChange(e.target.value)}>
      ${placeholder != null && html`<option value="">${placeholder}</option>`}
      ${options.map((o) => (typeof o === 'string' ? html`<option value=${o}>${o}</option>` : html`<option value=${o.v} disabled=${o.disabled}>${o.l}</option>`))}
    </select>`;
  UI.Check = ({ checked, onChange, label, disabled }) => html`<label class="check"><input type="checkbox" checked=${!!checked} disabled=${disabled} onChange=${(e) => onChange(e.target.checked)} />${label}</label>`;
  UI.Switch = ({ on, onClick, disabled, title }) => html`<button class=${'switch' + (on ? ' on' : '')} onClick=${onClick} disabled=${disabled} title=${title} aria-pressed=${!!on}></button>`;
  UI.Seg = ({ value, onChange, options, name }) => html`
    <div class="seg" role="radiogroup">${options.map((o) => {
      const v = typeof o === 'string' ? o : o.v, l = typeof o === 'string' ? o : o.l;
      return html`<label class="seg-opt"><input type="radio" name=${name || 'seg' + Math.random()} checked=${value === v} onChange=${() => onChange(v)} />${l}</label>`;
    })}</div>`;
  UI.Tabs = ({ tabs, value, onChange }) => html`
    <div class="tabs" role="tablist">${tabs.map((t) => html`
      <button role="tab" class=${value === t.k ? 'on' : ''} onClick=${() => onChange(t.k)}>${t.icon && html`<${UI.Icon} n=${t.icon} s=${18} />`}${CMIS.tr(t.l)}${t.n != null && html`<span class="cnt">${t.n}</span>`}</button>`)}
    </div>`;
  UI.Section = ({ title, kicker, actions, children, style }) => html`
    <section class="section" style=${style}>
      ${(title || actions) && html`<div class="section-h">${title && html`<h4>${CMIS.tr(title)}</h4>`}${kicker && html`<span class="muted small">${CMIS.tr(kicker)}</span>`}<span class="grow"></span>${actions}</div>`}
      ${children}
    </section>`;
  UI.Panel = ({ title, actions, children, style, cls }) => html`
    <div class=${'panel ' + (cls || '')} style=${style}>
      ${(title || actions) && html`<div class="section-h">${title && html`<h4>${CMIS.tr(title)}</h4>`}<span class="grow"></span>${actions}</div>`}
      ${children}
    </div>`;
  UI.Callout = ({ kind = 'info', icon, children, keep }) => (kind === 'info' && !keep && !CMIS.tipsOn()) ? null : html`<div class=${'callout ' + kind}><${UI.Icon} n=${icon || { info: 'ph-info', warn: 'ph-warning', bad: 'ph-warning-octagon', ok: 'ph-check-circle' }[kind]} />${html`<div>${children}</div>`}</div>`;
  UI.Empty = ({ icon = 'ph-tray', children }) => html`<div class="empty"><${UI.Icon} n=${icon} s=${36} /><div>${children}</div></div>`;
  UI.KV = ({ rows }) => html`<div class="kv">${rows.filter(Boolean).map(([k, v]) => html`<span>${CMIS.label(k)}</span><span>${v == null || v === '' ? '—' : v}</span>`)}</div>`;
  UI.Stat = ({ label, value, sub, color }) => html`<div class="stat"><span class="kicker">${label}</span><span class="v num" style=${{ color }}>${value}</span>${sub && html`<span class="muted small">${sub}</span>`}</div>`;
  UI.Bar = ({ pct, color }) => html`<div class="bar"><i style=${{ width: Math.max(0, Math.min(100, pct)) + '%', background: color }}></i></div>`;

  UI.Dialog = ({ title, sub, onClose, children, actions, wide, xwide }) => {
    useEffect(() => {
      const f = (e) => e.key === 'Escape' && onClose && onClose();
      window.addEventListener('keydown', f);
      return () => window.removeEventListener('keydown', f);
    }, []);
    return html`
      <div class="dialog-backdrop" onMouseDown=${(e) => e.target === e.currentTarget && onClose && onClose()}>
        <div class=${'dialog' + (wide ? ' wide' : '') + (xwide ? ' xwide' : '')} role="dialog" aria-modal="true">
          <div class="dialog-head"><div class="stack" style=${{ gap: '4px', flex: 1 }}><span class="dialog-title">${title}</span>${sub && html`<span class="muted small">${sub}</span>`}</div>
            ${onClose && html`<button class="btn btn-ghost btn-icon" aria-label="Close" onClick=${onClose}><${UI.Icon} n="ph-x" s=${18} /></button>`}</div>
          <div class="dialog-body">${children}</div>
          ${actions && html`<div class="dialog-actions">${actions}</div>`}
        </div>
      </div>`;
  };
  UI.Drawer = ({ title, sub, onClose, children, actions, wide, tags }) => {
    useEffect(() => {
      const f = (e) => e.key === 'Escape' && onClose();
      window.addEventListener('keydown', f);
      return () => window.removeEventListener('keydown', f);
    }, []);
    return html`
      <div class="drawer-back" onClick=${onClose}></div>
      <aside class=${'drawer' + (wide ? ' wide' : '')} role="dialog" aria-modal="true">
        <div class="drawer-h">
          <div class="stack" style=${{ gap: '6px', flex: 1, minWidth: 0 }}><h3>${title}</h3>${sub && html`<span class="muted">${sub}</span>`}${tags && html`<div class="row">${tags}</div>`}</div>
          ${actions}
          <button class="btn btn-ghost btn-icon" aria-label="Close" onClick=${onClose}><${UI.Icon} n="ph-x" s=${18} /></button>
        </div>
        <div class="drawer-b">${children}</div>
      </aside>`;
  };
  // Small confirm with optional required reason
  UI.Confirm = ({ title, body, reason, reasonLabel = 'Reason', okLabel = 'Confirm', danger, onOk, onClose }) => {
    const [r, setR] = useState('');
    const [err, setErr] = useState('');
    return html`<${UI.Dialog} title=${title} onClose=${onClose} actions=${html`
      <${UI.Btn} onClick=${onClose}>Cancel<//>
      <${UI.Btn} kind="primary" style=${danger ? { background: 'oklch(0.46 0.16 25)' } : null} onClick=${() => { if (reason && !r.trim()) return setErr('Required — it is kept in the audit log'); const res = onOk(r.trim()); if (res && res.ok === false) return setErr(res.msg); onClose(); }}>${okLabel}<//>`}>
      ${body && html`<div>${body}</div>`}
      ${reason && html`<${UI.Field} label=${reasonLabel} req err=${err}><${UI.Text} value=${r} onChange=${setR} /><//>`}
      ${!reason && err && html`<${UI.Callout} kind="bad">${err}<//>`}
    <//>`;
  };
  // Run an action and toast the result
  UI.act = (res, okMsg) => {
    if (!res) return res;
    if (res.ok === false) CMIS.toast(res.msg, 'bad');
    else if (okMsg) CMIS.toast(typeof okMsg === 'function' ? okMsg(res) : okMsg);
    return res;
  };

  UI.Timeline = ({ events }) => html`<div class="timeline">${events.map((e) => html`
    <div class="ev"><span class=${'dot ' + (e.state || 'done')}><${UI.Icon} n=${e.icon || 'ph-check'} s=${13} /></span>
      <div class="stack" style=${{ gap: '2px' }}><span style=${{ fontWeight: 600 }}>${e.title}</span>${e.sub && html`<span class="muted small">${e.sub}</span>`}${e.note && html`<span class="small">“${e.note}”</span>`}</div></div>`)}</div>`;

  /* ── Exports: CSV, Excel (.xlsx via SheetJS), PDF (jsPDF) ───────── */
  UI.exportRows = (fmt, name, cols, rows, title) => {
    const vis = cols.filter((c) => c.label && c.export !== false);
    const val = (c, r) => { const v = c.text ? c.text(r) : r[c.key]; return v == null ? '' : v; };
    const fname = (name || 'export').replace(/[^\w\- ]+/g, '').trim() + ' ' + CMIS.TODAY;
    if (fmt === 'csv') return U.download(fname + '.csv', U.csv(vis, rows), 'text/csv');
    if (fmt === 'xlsx') {
      const data = [vis.map((c) => c.label), ...rows.map((r) => vis.map((c) => val(c, r)))];
      const ws = XLSX.utils.aoa_to_sheet(data);
      ws['!cols'] = vis.map((c) => ({ wch: Math.max(10, c.label.length + 2) }));
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Data');
      const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
      return U.download(fname + '.xlsx', new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
    }
    if (fmt === 'pdf') {
      const { jsPDF } = window.jspdf;
      const doc = new jsPDF({ orientation: vis.length > 6 ? 'landscape' : 'portrait', unit: 'pt' });
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(15);
      doc.setTextColor(0, 106, 152);
      doc.text('Chemico CMIS', 40, 40);
      doc.setTextColor(35, 31, 32);
      doc.setFontSize(12);
      doc.text(title || name || 'Report', 40, 60);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.text(`${CMIS.Q.site().name} · ${CMIS.S.nav.env} · generated ${U.now()} by ${CMIS.Q.user().name}`, 40, 75);
      doc.autoTable({ startY: 88, head: [vis.map((c) => c.label)], body: rows.map((r) => vis.map((c) => String(val(c, r)))), styles: { fontSize: 8, cellPadding: 4 }, headStyles: { fillColor: [0, 106, 152] }, alternateRowStyles: { fillColor: [245, 245, 245] } });
      return doc.save(fname + '.pdf');
    }
  };

  /* ── Popover menu ─────────────────────────────────────────────── */
  UI.Menu = ({ label, icon = 'ph-caret-down', children, kind = 'secondary', align = 'left', small }) => {
    const [open, setOpen] = useState(false);
    const ref = useRef();
    useEffect(() => {
      if (!open) return;
      const f = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
      document.addEventListener('mousedown', f);
      return () => document.removeEventListener('mousedown', f);
    }, [open]);
    return html`<div class="rel" ref=${ref}>
      <${UI.Btn} kind=${kind} small=${small} onClick=${() => setOpen(!open)}>${label}<${UI.Icon} n=${icon} s=${14} /><//>
      ${open && html`<div class="menu" style=${{ [align]: 0, top: '42px' }} onClick=${(e) => { if (e.target.closest('button')) setOpen(false); }}>${children}</div>`}
    </div>`;
  };

  /* ── DataTable: search, column filters, sort, column chooser, saved views, export, paging ──
     cols: [{ key, label, render(r), text(r), sort:true, filter:'select'|'text', align, hide, w }]
     Saved views live in db.views so they belong to the environment and have an owner:
     only the owner (or an admin) can delete a view (FlowTrac let anyone delete anyone's). */
  UI.DataTable = ({ id, cols, rows, rowKey = (r, i) => r.id || i, onRow, selected, placeholder = 'Search', tools, exportName, pageSize = 25, empty = 'Nothing to show', footer, selectable, sel, onSel, dense, initialSort, noExport }) => {
    const S = CMIS.S, Q = CMIS.Q;
    const st0 = (id && S.nav.scr['dt:' + id]) || {};
    const [q, setQ] = useState(st0.q || '');
    const [filters, setFilters] = useState(st0.filters || {});
    const [sort, setSort] = useState(st0.sort || initialSort || null);
    const [hidden, setHidden] = useState(st0.hidden || UI.defaultHidden(cols));
    const [page, setPage] = useState(0);
    const [view, setView] = useState(st0.view || '');
    const [saving, setSaving] = useState(false);
    useEffect(() => { if (id) S.nav.scr['dt:' + id] = { q, filters, sort, hidden, view }; }, [q, filters, sort, hidden, view]);
    const text = (c, r) => { const v = c.text ? c.text(r) : r[c.key]; return v == null ? '' : String(v); };
    const filtered = useMemo(() => {
      let out = rows;
      const qq = q.trim().toLowerCase();
      if (qq) out = out.filter((r) => cols.some((c) => text(c, r).toLowerCase().includes(qq)));
      Object.entries(filters).forEach(([k, v]) => { if (v) { const c = cols.find((x) => x.key === k); if (c) out = out.filter((r) => text(c, r) === v); } });
      if (sort) {
        const c = cols.find((x) => x.key === sort.k);
        if (c) out = [...out].sort((a, b) => { const va = c.sortVal ? c.sortVal(a) : c.text ? c.text(a) : a[c.key]; const vb = c.sortVal ? c.sortVal(b) : c.text ? c.text(b) : b[c.key]; return U.cmp(va, vb) * (sort.d === 'desc' ? -1 : 1); });
      }
      return out;
    }, [rows, q, filters, sort]);
    const visCols = cols.filter((c) => !hidden.includes(c.key));
    const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
    const pg = Math.min(page, pages - 1);
    const shown = filtered.slice(pg * pageSize, pg * pageSize + pageSize);
    const fcols = cols.filter((c) => c.filter && !hidden.includes(c.key));
    const views = id ? (S.db.views || []).filter((v) => v.table === id && (v.owner === Q.user().id || v.share === 'Everyone' || v.share === Q.roleAt())) : [];
    const applyView = (v) => { setView(v ? v.id : ''); setQ(v ? v.q : ''); setFilters(v ? v.filters : {}); setSort(v ? v.sort : null); setHidden(v ? v.hidden : UI.defaultHidden(cols)); setPage(0); };
    const allSel = selectable && shown.length && shown.every((r, i) => (sel || []).includes(rowKey(r, i)));
    return html`<div class="dt">
      <div class="dt-tools">
        <div class="dt-search"><${UI.Icon} n="ph-magnifying-glass" s=${17} c="var(--color-neutral-600)" /><input placeholder=${CMIS.tr(placeholder)} value=${q} onInput=${(e) => { setQ(e.target.value); setPage(0); }} />${q && html`<button class="btn btn-ghost" style=${{ padding: 0 }} onClick=${() => setQ('')}><${UI.Icon} n="ph-x" s=${14} /></button>`}</div>
        ${fcols.map((c) => {
          const opts = [...new Set(rows.map((r) => text(c, r)).filter(Boolean))].sort((a, b) => U.cmp(a, b));
          return html`<select class="input w" style=${{ width: 'auto', minHeight: '38px', fontSize: '14px' }} value=${filters[c.key] || ''} onChange=${(e) => { setFilters({ ...filters, [c.key]: e.target.value }); setPage(0); }} aria-label=${c.label}>
            <option value="">${CMIS.label(c.label)}: ${CMIS.tr('all')}</option>${opts.map((o) => html`<option value=${o}>${o}</option>`)}</select>`;
        })}
        <span class="spacer"></span>
        ${tools}
        ${id && html`<${UI.Menu} small label=${html`<${UI.Icon} n="ph-bookmark-simple" s=${16} />${view ? (views.find((v) => v.id === view) || {}).name || 'View' : CMIS.tr('Views')}`}>
          <button onClick=${() => applyView(null)}><${UI.Icon} n="ph-arrow-counter-clockwise" s=${16} />${CMIS.tr('Default view')}</button>
          ${views.map((v) => html`<button onClick=${() => applyView(v)}><${UI.Icon} n=${v.id === view ? 'ph-check' : 'ph-bookmark-simple'} s=${16} /><span style=${{ flex: 1 }}>${v.name}</span><span class="muted small">${v.owner === Q.user().id ? 'mine' : v.ownerName}</span></button>`)}
          <hr />
          <button onClick=${() => setSaving(true)}><${UI.Icon} n="ph-floppy-disk" s=${16} />${CMIS.tr('Save current view…')}</button>
          ${view && (() => { const v = views.find((x) => x.id === view); const mine = v && (v.owner === Q.user().id || Q.can('manageUsers')); return v && html`<button disabled=${!mine} title=${mine ? '' : 'Only the owner can delete this view'} onClick=${() => { if (!mine) return; S.db.views = S.db.views.filter((x) => x.id !== view); applyView(null); CMIS.commit(); CMIS.toast('View deleted'); }}><${UI.Icon} n="ph-trash" s=${16} />${mine ? 'Delete this view' : 'Only ' + v.ownerName + ' can delete'}</button>`; })()}
        <//>`}
        <${UI.Menu} small label=${html`<${UI.Icon} n="ph-columns" s=${16} />${CMIS.tr('Columns')}`}>
          ${cols.filter((c) => c.label).map((c) => html`<label><input type="checkbox" checked=${!hidden.includes(c.key)} onChange=${() => setHidden(hidden.includes(c.key) ? hidden.filter((x) => x !== c.key) : [...hidden, c.key])} />${CMIS.label(c.label)}</label>`)}
        <//>
        ${!noExport && html`<${UI.Menu} small align="right" label=${html`<${UI.Icon} n="ph-export" s=${16} />${CMIS.tr('Export')}`}>
          <button onClick=${() => UI.exportRows('xlsx', exportName || id, visCols, filtered, exportName)}><${UI.Icon} n="ph-file-xls" s=${16} />Excel (.xlsx)</button>
          <button onClick=${() => UI.exportRows('csv', exportName || id, visCols, filtered, exportName)}><${UI.Icon} n="ph-file-csv" s=${16} />CSV</button>
          <button onClick=${() => UI.exportRows('pdf', exportName || id, visCols, filtered, exportName)}><${UI.Icon} n="ph-file-pdf" s=${16} />PDF</button>
          <button onClick=${() => window.print()}><${UI.Icon} n="ph-printer" s=${16} />${CMIS.tr('Print')}</button>
        <//>`}
      </div>
      ${(Object.values(filters).some(Boolean) || sort) && html`<div class="dt-filters">
        ${Object.entries(filters).filter(([, v]) => v).map(([k, v]) => html`<span class="chipf">${(cols.find((c) => c.key === k) || {}).label}: ${v}<button onClick=${() => setFilters({ ...filters, [k]: '' })}><${UI.Icon} n="ph-x" s=${12} /></button></span>`)}
        ${sort && html`<span class="chipf">Sorted by ${(cols.find((c) => c.key === sort.k) || {}).label} ${sort.d === 'desc' ? '↓' : '↑'}<button onClick=${() => setSort(null)}><${UI.Icon} n="ph-x" s=${12} /></button></span>`}
      </div>`}
      <div class="dt-wrap">
        <table class="table" style=${dense ? { fontSize: '13px' } : null}>
          <thead><tr>
            ${selectable && html`<th style=${{ width: '36px' }}><input type="checkbox" checked=${!!allSel} onChange=${() => { const keys = shown.map((r, i) => rowKey(r, i)); onSel(allSel ? (sel || []).filter((k) => !keys.includes(k)) : [...new Set([...(sel || []), ...keys])]); }} aria-label="Select all on this page" /></th>`}
            ${visCols.map((c) => html`<th class=${c.sort === false ? '' : 's'} style=${{ textAlign: c.align || 'left', width: c.w }} onClick=${() => c.sort !== false && setSort(sort && sort.k === c.key ? (sort.d === 'asc' ? { k: c.key, d: 'desc' } : null) : { k: c.key, d: 'asc' })}>
              ${CMIS.label(c.label)}${sort && sort.k === c.key ? (sort.d === 'asc' ? ' ↑' : ' ↓') : ''}</th>`)}
          </tr></thead>
          <tbody>
            ${shown.map((r, i) => {
              const k = rowKey(r, i + pg * pageSize);
              return html`<tr key=${k} class=${(onRow ? 'click ' : '') + (selected && selected === k ? 'sel' : '')} onClick=${(e) => { if (onRow && !e.target.closest('button,input,select,a,label')) onRow(r); }}>
                ${selectable && html`<td><input type="checkbox" checked=${(sel || []).includes(k)} onChange=${() => onSel((sel || []).includes(k) ? sel.filter((x) => x !== k) : [...(sel || []), k])} aria-label="Select row" /></td>`}
                ${visCols.map((c) => html`<td style=${{ textAlign: c.align || 'left' }} class=${c.num ? 'num' : ''}>${c.render ? c.render(r) : text(c, r)}</td>`)}
              </tr>`;
            })}
            ${!shown.length && html`<tr><td colspan=${visCols.length + (selectable ? 1 : 0)}><${UI.Empty}>${CMIS.tr(empty)}<//></td></tr>`}
          </tbody>
          ${footer && shown.length > 0 && html`<tfoot><tr>${selectable && html`<td></td>`}${visCols.map((c) => html`<td style=${{ textAlign: c.align || 'left' }} class="num">${footer(c, filtered)}</td>`)}</tr></tfoot>`}
        </table>
      </div>
      <div class="dt-foot">
        <span>${filtered.length} ${CMIS.tr('of')} ${rows.length} ${CMIS.tr('rows')}</span>${selectable && (sel || []).length > 0 && html`<span>· ${(sel || []).length} selected</span>`}
        <span class="spacer"></span>
        ${pages > 1 && html`<${UI.Btn} small kind="ghost" icon="ph-caret-left" disabled=${pg === 0} onClick=${() => setPage(pg - 1)} /><span>${CMIS.tr('Page')} ${pg + 1} ${CMIS.tr('of')} ${pages}</span><${UI.Btn} small kind="ghost" icon="ph-caret-right" disabled=${pg >= pages - 1} onClick=${() => setPage(pg + 1)} />`}
      </div>
      ${saving && html`<${SaveView} onClose=${() => setSaving(false)} onSave=${(name, share) => {
        const v = { id: U.uid('VW'), table: id, name, share, owner: Q.user().id, ownerName: Q.user().name, q, filters, sort, hidden };
        S.db.views = [...(S.db.views || []), v];
        setView(v.id);
        CMIS.commit();
        CMIS.toast('View saved · filters, sort and columns');
      }} />`}
    </div>`;
  };
  function SaveView({ onClose, onSave }) {
    const [name, setName] = useState('');
    const [share, setShare] = useState('Only me');
    const roles = CMIS.S.db.roles.map((r) => r.name);
    return html`<${UI.Dialog} title="Save view" onClose=${onClose} actions=${html`<${UI.Btn} onClick=${onClose}>Cancel<//><${UI.Btn} kind="primary" disabled=${!name.trim()} onClick=${() => { onSave(name.trim(), share); onClose(); }}>Save view<//>`}>
      <${UI.Field} label="View name" req><${UI.Input} value=${name} onChange=${setName} autoFocus placeholder="e.g. Paint cabinets, expiring" /><//>
      <${UI.Field} label="Who can use it" hint="Only you can change or delete a view you made."><${UI.Select} value=${share} onChange=${setShare} options=${['Only me', 'Everyone', ...roles]} /><//>
    <//>`;
  }

  // Columns hidden by default: flagged hide; staff-only columns for customer roles; optional ones on smaller screens
  const STAFF_ONLY = ['src', 'erp', 'barcode', 'owner', 'dis', 'rfid', 'last', 'pk', 'op', 'tr', 'track', 'haz', 'cost', 'source', 'user', 'mfr'];
  UI.defaultHidden = (cols) => cols.filter((c) => c.hide || (CMIS.plain() && (c.staff || STAFF_ONLY.includes(c.key))) || (c.opt && window.innerWidth < 1500)).map((c) => c.key);

  /* ── Common pickers ───────────────────────────────────────────── */
  UI.itemOpts = (filter) => CMIS.S.db.items.filter((i) => i.status === 'Active' && (!filter || filter(i))).map((i) => ({ v: i.id, l: `${i.id} · ${i.name}` }));
  UI.binOpts = (site, filter) => CMIS.Q.bins(site).filter((b) => !filter || filter(b)).map((b) => ({ v: b.code, l: `${b.code} · ${b.type}${b.dept ? ' · ' + b.dept : ''}` }));
  UI.lotLabel = (sys) => { const l = CMIS.Q.lot(sys); return l ? `${sys} · mfr ${l.mfrLot}${CMIS.Q.expOf(l) ? ' · exp ' + CMIS.Q.expOf(l) : ''}` : sys; };
  UI.stockOpts = (site, item, bin) => CMIS.Q.invAt(site).filter((r) => r.item === item && (!bin || r.bin === bin)).map((r) => ({ v: r.bin + '|' + r.lot, l: `${r.bin} · ${UI.lotLabel(r.lot)} · ${U.qty(r.qty)} on hand` }));
  // FlowTrac "pop-up notes": notes flagged pop-up show wherever the item is received, moved, issued or ordered.
  UI.PopNotes = ({ items }) => {
    const ids = [...new Set((items || []).filter(Boolean))];
    const notes = ids.flatMap((id) => { const it = CMIS.Q.item(id); return it ? (it.notes || []).filter((n) => n.popup).map((n) => ({ id, n })) : []; });
    if (!notes.length) return null;
    return html`<div class="callout warn popnote" data-popnote="1"><${UI.Icon} n="ph-note" /><div>${notes.map(({ id, n }) => html`<div><b>${id}:</b> ${n.text}${n.file ? html` <span class="muted small">· ${CMIS.S.nav.lang === 'es' ? 'adjunto' : 'attached'}: ${n.file}</span>` : ''}</div>`)}</div></div>`;
  };
  UI.ItemCell = ({ id }) => { const it = CMIS.Q.item(id); return html`<div class="stack" style=${{ gap: 0 }}><span style=${{ fontWeight: 600 }}>${id}</span><span class="muted small">${it ? it.name : ''}</span></div>`; };
  UI.LotCell = ({ sys }) => { const l = CMIS.Q.lot(sys); return html`<div class="stack" style=${{ gap: 0 }}><span class="num" style=${{ fontWeight: 600 }}>${sys}</span><span class="muted small">mfr ${l ? l.mfrLot : '—'}</span></div>`; };
})();
