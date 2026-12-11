/* CMIS unified prototype — shared helpers.
   Loaded first. Everything hangs off window.CMIS so the files stay plain scripts
   (no build step, opens from disk). */
(function () {
  const CMIS = (window.CMIS = window.CMIS || {});
  CMIS.html = htm.bind(React.createElement);

  // Demo "today". Fixed so expiry statuses, due dates and ages stay meaningful.
  CMIS.TODAY = '2026-10-05';
  CMIS.LOGO = window.CMIS_LOGO || 'img/chemico-logo.png';
  CMIS.LOGO_BLUE = window.CMIS_LOGO_BLUE || 'img/chemico-logo-blue.png'; // full-colour logo for light backgrounds
  CMIS.DECIMALS = 4;

  // Status colours — same values the prototype uses.
  CMIS.C = {
    ok: ['oklch(0.93 0.05 150)', 'oklch(0.36 0.09 150)'],
    warn: ['oklch(0.93 0.07 85)', 'oklch(0.40 0.09 65)'],
    bad: ['oklch(0.92 0.05 20)', 'oklch(0.46 0.16 25)'],
    info: ['var(--color-accent-100)', 'var(--color-accent-800)'],
    neutral: ['var(--color-neutral-200)', 'var(--color-neutral-800)'],
    m: ['var(--color-accent-2-100)', 'var(--color-accent-2-800)'],
  };

  const U = (CMIS.U = {});
  U.clone = (o) => JSON.parse(JSON.stringify(o));
  U.pad = (n, w = 2) => String(n).padStart(w, '0');
  U.now = () => {
    const d = new Date();
    return `${CMIS.TODAY} ${U.pad(d.getHours())}:${U.pad(d.getMinutes())}`;
  };
  U.uid = (p) => p + Math.random().toString(36).slice(2, 8).toUpperCase();
  // Quantities: stored as numbers, rounded to 4 decimals, shown without trailing zeros.
  U.r4 = (v) => Math.round((+v || 0) * 10000) / 10000;
  U.qty = (v) => {
    const n = U.r4(v);
    return n.toLocaleString('en-US', { maximumFractionDigits: CMIS.DECIMALS });
  };
  U.money = (v, d = 2) => '$' + (+v || 0).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  U.money0 = (v) => '$' + Math.round(+v || 0).toLocaleString('en-US');
  U.days = (a, b) => {
    if (!a || !b || a === '—' || b === '—') return null;
    return Math.round((new Date(b.slice(0, 10)) - new Date(a.slice(0, 10))) / 86400000);
  };
  U.addDays = (d, n) => {
    const x = new Date(d.slice(0, 10) + 'T12:00:00');
    x.setDate(x.getDate() + n);
    return x.toISOString().slice(0, 10);
  };
  U.addMonths = (d, n) => {
    const x = new Date(d.slice(0, 10) + 'T12:00:00');
    x.setMonth(x.getMonth() + n);
    return x.toISOString().slice(0, 10);
  };
  U.cmp = (a, b) => {
    if (a == null && b == null) return 0;
    if (a == null) return -1;
    if (b == null) return 1;
    if (typeof a === 'number' && typeof b === 'number') return a - b;
    return String(a).localeCompare(String(b), 'en', { numeric: true });
  };
  U.sum = (arr, f) => arr.reduce((s, x) => s + (+f(x) || 0), 0);
  U.groupBy = (arr, f) => arr.reduce((m, x) => ((m[f(x)] = m[f(x)] || []).push(x), m), {});
  U.initials = (n) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  U.chip = (label, k) => ({ label, bg: CMIS.C[k][0], fg: CMIS.C[k][1] });

  /* Barcode on a manufacturer label: ItemCode~MfrLot~ExpDate (client requirement).
     Accepts YYYY-MM-DD, YYYYMMDD or MM/DD/YYYY for the date. */
  U.parseLabel = (s) => {
    const parts = String(s || '').trim().split('~');
    if (parts.length < 2) return null;
    let [item, lot, exp] = parts.map((x) => (x || '').trim());
    if (exp) {
      if (/^\d{8}$/.test(exp)) exp = `${exp.slice(0, 4)}-${exp.slice(4, 6)}-${exp.slice(6, 8)}`;
      else if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(exp)) {
        const [m, d, y] = exp.split('/');
        exp = `${y}-${U.pad(m)}-${U.pad(d)}`;
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(exp)) exp = '';
    }
    return { item, lot, exp: exp || '' };
  };

  // CSV text for exports
  U.csv = (cols, rows) => {
    const esc = (v) => {
      const s = v == null ? '' : String(v);
      return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    return [cols.map((c) => esc(c.label)).join(','), ...rows.map((r) => cols.map((c) => esc(c.text ? c.text(r) : r[c.key])).join(','))].join('\n');
  };
  U.download = (name, content, type = 'text/plain') => {
    const blob = content instanceof Blob ? content : new Blob([content], { type });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 500);
  };
})();
