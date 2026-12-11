"""Checks for Chemico's answers of 10 Dec 2026 (CMIS Review — All Questions).
Each check names the decision it covers."""
from playwright.sync_api import sync_playwright
import json, os
from urllib.parse import quote
ROOT = 'file://' + quote(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))) + '/'
fails, passes = [], []
def check(name, cond, info=''):
    (passes if cond else fails).append(name + ('' if cond else f'  -> {info}'))

with sync_playwright() as p:
    b = p.chromium.launch(args=['--allow-file-access-from-files'])
    pg = b.new_page(viewport={'width': 1440, 'height': 1000})
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(ROOT + 'index.html'); pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_timeout(700)
    E = lambda js: pg.evaluate(js)
    pg.click('button:has-text("Sign in with Microsoft")'); pg.wait_for_timeout(400)
    E("CMIS.A.setUser('admin')"); E("CMIS.A.setSite('ula')")

    # Site defaults
    check('ULA runs on P21', E("CMIS.Q.site('ula').erp") == 'P21')
    check('ULA POs go to P21 as sales orders', E("CMIS.S.db.pos.filter(p=>p.site==='ula' && p.erp !== '—').every(p=>/^P21 SO/.test(p.erp))"))
    check('PO approval limit off everywhere', E("CMIS.S.db.sites.every(s=>!CMIS.Q.settings(s.id).poApproval)"))
    check('count approval off everywhere', E("CMIS.S.db.sites.every(s=>!CMIS.Q.settings(s.id).variance)"))
    check('damaged at receipt off everywhere', E("CMIS.S.db.sites.every(s=>!CMIS.Q.settings(s.id).damagedAtReceipt)"))
    check('no customer order limits preset', not E("CMIS.S.db.items.some(i=>i.limits && Object.keys(i.limits).length)"))
    check('kits, part out & downpacking off everywhere', E("CMIS.S.db.sites.every(s=>!CMIS.Q.modOn('kits', s.id))"))
    check('point in time off everywhere', E("CMIS.S.db.sites.every(s=>!CMIS.Q.modOn('pointInTime', s.id))") and not E("CMIS.screenOpen('pit')"))
    check('ULA has no outbound (issues only)', not E("CMIS.Q.modOn('outbound','ula')") and not E("CMIS.screenOpen('outbound')"))
    check('costs off at US sites, on in Mexico', E("['ula','std','boe','gm'].every(s=>!CMIS.Q.costsOn(s)) && ['chi','mxl','slp'].every(s=>CMIS.Q.costsOn(s))"))
    check('Mexico two-tier approval kept', E("CMIS.Q.modOn('approvals','chi')"))

    # Backorders: one PO, marked Backordered
    r = E("CMIS.A.savePO({site:'ula', vendor:'V-100', wh:'ULA-MAIN', ordered:'2026-10-05', due:'2026-10-12', lines:[{item:'CH-1004', ord:10}]}, true)")
    check('PO saves with no cost at a US site', r['ok'], r)
    po = E("CMIS.S.db.pos[0].id")
    bin_ = E("CMIS.Q.approvedBins('CH-1004')[0]")
    n_po = E("CMIS.S.db.pos.length")
    r = E(f"CMIS.A.receive({{site:'ula', poId:'{po}', lines:[{{idx:0, item:'CH-1004', qty:4, uom:'EA', mfrLot:'BO-1', mfrExp:'2027-12-01', custExp:'', bin:'{bin_}'}}]}})")
    check('receipt with no cost posts at a US site', r['ok'], r)
    check('part-received PO is Backordered', E(f"CMIS.S.db.pos.find(p=>p.id==='{po}').status") == 'Backordered')
    check('no split PO created', E("CMIS.S.db.pos.length") == n_po)
    check('backordered qty still counts as on order', E("CMIS.Q.onPO('ula','CH-1004')") >= 6)
    E("CMIS.A.go('receiving')"); pg.wait_for_timeout(200)
    check('Backordered PO stays on the receiving list', po in pg.inner_text('main.main'))
    pg.click(f'tr:has-text("{po}") button:has-text("Receive")'); pg.wait_for_timeout(200)
    head = pg.inner_text('.dialog thead')
    check('ULA receipt has no cost or damaged column', 'Unit cost' not in head and 'Damaged' not in head, head)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(100)
    E("CMIS.A.go('purchasing')"); pg.wait_for_timeout(150)
    pg.click(f'tr.click:has-text("{po}")'); pg.wait_for_timeout(200)
    check('PO says fees are added in the ERP', 'Fees and charges are added to this order in P21' in pg.inner_text('body'))
    pg.keyboard.press('Escape'); pg.wait_for_timeout(100)
    E("CMIS.A.go('dashboard')"); pg.wait_for_timeout(150)
    check('no stock value tile at a site that keeps no costs', 'stock value' not in pg.inner_text('main.main').lower())
    E("CMIS.A.setSite('chi')"); E("CMIS.A.go('dashboard')"); pg.wait_for_timeout(150)
    check('stock value tile in Mexico', 'stock value' in pg.inner_text('main.main').lower())
    E("CMIS.A.setSite('ula')")

    # Per-bin item control
    check('ULA storage bins default to Restricted', E("CMIS.Q.binControl('ula','A-01-01')") == 'Restricted')
    check('sites without ULA controls default to Free', E("CMIS.Q.binControl('std', CMIS.S.db.bins.find(b=>b.site==='std').code)") == 'Free')
    E("CMIS.A.go('bins')"); pg.wait_for_timeout(200)
    check('bins list shows item control', 'Item control' in pg.inner_text('main.main'))
    pg.click('tr.click:has-text("A-01-01")'); pg.wait_for_timeout(200)
    check('bin drawer shows item control', 'Restricted · approved items only' in pg.inner_text('.drawer'))
    pg.click('.drawer button:has-text("Edit")'); pg.wait_for_timeout(200)
    check('bin form has an Item control setting', pg.locator('.dialog .field:has(label:has-text("Item control")) select').count() == 1)
    pg.select_option('.dialog .field:has(label:has-text("Item control")) select', 'Warning')
    pg.click('.dialog button:has-text("Save")'); pg.wait_for_timeout(150)
    check('bin saved as Warning', E("CMIS.Q.binControl('ula','A-01-01')") == 'Warning')
    lot = E("CMIS.S.db.inv.find(r=>r.site==='ula'&&r.item==='CH-1003'&&r.bin==='A-03-04').lot")
    r = E(f"CMIS.A.move({{site:'ula', item:'CH-1003', lot:'{lot}', from:'A-03-04', to:'A-01-01', qty:1}})")
    check('Warning bin asks for a reason', r['ok'] is False and r.get('needOverride'), r)
    r = E(f"CMIS.A.move({{site:'ula', item:'CH-1003', lot:'{lot}', from:'A-03-04', to:'A-01-01', qty:1, override:'Short term'}})")
    check('Warning bin accepts with reason and logs it', r['ok'] and E("CMIS.S.db.audit[0].type") == 'Override', r)
    E("CMIS.Q.bin('ula','A-01-01').control='Restricted'; CMIS.commit()")
    r = E(f"CMIS.A.move({{site:'ula', item:'CH-1003', lot:'{lot}', from:'A-03-04', to:'A-01-01', qty:1, override:'x'}})")
    check('Restricted bin refuses non-approved item even with a reason', r['ok'] is False and r.get('blocked'), r)

    # Counts: no approval, own transaction type, count-ups follow bin control
    E("CMIS.A.setUser('ulasup')")
    r = E("CMIS.A.createCount({site:'ula', scope:'Cabinet', target:'A-01', bins:['A-01-01','A-01-03'], freq:'One-off', due:'2026-10-05', who:'Marcus Reed'})")
    cc = r['id']
    rows = E(f"CMIS.Q.countRows(CMIS.S.db.counts.find(c=>c.id==='{cc}')).map(r=>({{bin:r.bin,item:r.item,lot:r.lot,cnt:r.qty}}))")
    i_dn = next(i for i, x in enumerate(rows) if x['bin'] == 'A-01-03')
    rows[i_dn]['cnt'] = rows[i_dn]['cnt'] - 3
    # a count-up of an item that is not approved for Restricted bin A-01-01
    stray = next((i for i, x in enumerate(rows) if x['bin'] == 'A-01-01' and not E(f"CMIS.Q.isApproved('ula','{x['item']}','A-01-01')")), None)
    if stray is not None: rows[stray]['cnt'] = rows[stray]['cnt'] + 1
    n_tx = E("CMIS.S.db.txns.length")
    r = E(f"CMIS.A.recordCount('{cc}', {json.dumps(rows)})")
    check('big count difference posts with no approval', r.get('pend', 0) == 0, r)
    t = E("CMIS.S.db.txns[0]")
    check('count posts as transaction type Count', E(f"CMIS.S.db.txns.slice(0, CMIS.S.db.txns.length-{n_tx}).some(t=>t.type==='Count' && t.qty===-3)"), t)
    check('Count transaction notes counted and expected', 'Counted' in (E(f"CMIS.S.db.txns.slice(0, CMIS.S.db.txns.length-{n_tx}).find(t=>t.type==='Count').reason") or ''))
    check('no "Count adjust" type left', not E("CMIS.S.db.txns.some(t=>t.type==='Count adjust')"))
    if stray is not None:
        check('count-up of non-approved item into Restricted bin is not posted', E(f"CMIS.S.db.countLines.some(l=>l.cc==='{cc}' && l.status==='blocked')"))
    E("CMIS.A.setUser('admin')")

    # Reorder considers outbound demand
    item = 'CH-1004'
    E("CMIS.A.setSite('chi')")
    wh = E("CMIS.Q.whs()[0].id")
    base = E(f"CMIS.Q.outbound('chi','{item}')")
    E(f"CMIS.S.db.orders.unshift({{id:'RQ-T1', site:'chi', type:'Requisition', dept:'Paint Line 1', cc:'CHI-PL1', status:'released', created:'2026-10-05', need:'2026-10-08', lines:[{{item:'{item}', qty:7, picked:2}}], hist:[]}}); CMIS.commit()")
    check('outbound demand = released, not yet picked', E(f"CMIS.Q.outbound('chi','{item}')") == base + 5)
    E("CMIS.A.go('reorder')"); pg.wait_for_timeout(200)
    check('reorder shows an Outbound column', 'outbound (to pick)' in pg.inner_text('main.main').lower())
    check('reorder formula explained', 'outbound still to pick' in pg.inner_text('main.main'))

    # Reports: day-one set; customer report viewers see only those
    E("CMIS.A.setSite('boe')"); E("CMIS.A.setUser('boecust')"); E("CMIS.A.go('reports')"); pg.wait_for_timeout(200)
    t = pg.inner_text('main.main')
    check('customer sees the three day-one reports', all(x in t for x in ['Product on hand', 'Product by lot', 'Customer usage']), t[:300])
    check('customer does not see other reports', 'Transactions' not in t and 'Stock valuation' not in t and 'Receiving' not in t, t[:400])
    E("CMIS.A.setUser('aud')"); E("CMIS.A.setSite('ula')")
    check('ULA auditor has a read-only role', E("CMIS.Q.roleAt()") == 'Auditor' and not E("CMIS.Q.can('adjust')"))
    E("CMIS.A.setUser('admin')"); E("CMIS.A.go('reports')"); pg.wait_for_timeout(200)
    check('admin sees all reports with day-one tags', pg.locator('main.main .tag:has-text("Day one")').count() == 3)

    # Programs created as needed
    E("CMIS.A.go('partners')"); pg.wait_for_timeout(200)
    pg.click('.tabs button:has-text("Programs")'); pg.wait_for_timeout(150)
    check('programs tab lists programs', pg.locator('#programs tbody tr').count() >= 5)
    r = E("CMIS.A.saveProgram({name:'Honeywell', sites:['ula']})")
    check('a site sits in one program only', r['ok'] is False and 'already in program' in r['msg'], r)
    E("CMIS.S.db.programs = CMIS.S.db.programs.filter(p=>p.id!=='std'); CMIS.commit()")
    r = E("CMIS.A.saveProgram({name:'Honeywell', sites:['std']})")
    check('new program created and audited', r['ok'] and E("CMIS.Q.programOf('std').name") == 'Honeywell' and E("CMIS.S.db.audit[0].type") == 'Program', r)

    # Site configuration shows the new rules
    E("CMIS.A.go('config')"); pg.wait_for_timeout(200)
    t = pg.inner_text('main.main')
    check('site rules show cost, damaged and count settings', all(x in t for x in ['Keep cost and price', 'Record damaged goods at receipt', 'Count differences needing approval']), t[:200])
    check('old site-wide bin rule removed', 'Non-approved bin' not in t)

    check('no page errors', not errs, errs[:5])
    b.close()

print(f'PASS {len(passes)}  FAIL {len(fails)}')
for f in fails: print('FAIL', f)
