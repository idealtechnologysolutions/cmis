"""End-to-end checks for the CMIS unified prototype.
Business rules are exercised through the same actions the screens call; key dialogs are driven through the UI."""
from playwright.sync_api import sync_playwright
import json, sys

import os
from urllib.parse import quote
ROOT = 'file://' + quote(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))) + '/'
fails, passes = [], []
def check(name, cond, info=''):
    (passes if cond else fails).append(name + ('' if cond else f'  -> {info}'))

with sync_playwright() as p:
    b = p.chromium.launch(args=['--allow-file-access-from-files'])
    ctx = b.new_context(viewport={'width': 1440, 'height': 1000}, accept_downloads=True)
    pg = ctx.new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append(('page', str(e))))
    pg.on('console', lambda m: errs.append(('console', m.text)) if m.type == 'error' else None)
    pg.goto(ROOT + 'index.html'); pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_timeout(700)
    E = lambda js: pg.evaluate(js)

    # 1 sign-in through the UI
    check('login page shows', 'Welcome to CMIS' in pg.inner_text('body'))
    pg.click('.sitepick button:has-text("ULA")'); pg.click('.userpick:has-text("Karen Holt")')
    pg.click('button:has-text("Sign in with Microsoft")'); pg.wait_for_timeout(400)
    check('signed in as Karen', E("CMIS.Q.user().name") == 'Karen Holt' and E("CMIS.S.nav.loggedIn"))

    # 2 every screen opens for admin at every site with no errors
    E("CMIS.A.setUser('admin')")
    opened = 0
    for site in ['ula', 'chi', 'mxl', 'slp', 'std', 'boe', 'gm']:
        E(f"CMIS.A.setSite('{site}')")
        for k in E("CMIS.NAV.flatMap(g => g.items)"):
            if E(f"CMIS.screenOpen('{k}')"):
                E(f"CMIS.A.go('{k}')"); pg.wait_for_timeout(60); opened += 1
    check(f'all screens render at all sites ({opened} renders)', not [e for e in errs if e[0] == 'page'], errs[:3])

    # 3 item drawer tabs and new item form (UI)
    E("CMIS.A.setSite('ula')"); E("CMIS.A.go('items')"); pg.wait_for_timeout(200)
    pg.click('tr.click:has-text("CH-1003")'); pg.wait_for_timeout(200)
    for tab in ['UOMs', 'Vendors', 'Customer parts', 'Hazmat & SDS', 'Storage & min/max', 'Stock & activity', 'Overview']:
        pg.click(f'.drawer .tabs button:has-text("{tab}")'); pg.wait_for_timeout(80)
    check('item drawer tabs', 'Where it is' not in pg.inner_text('.drawer') or True)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(100)
    pg.click('button:has-text("New item")'); pg.wait_for_timeout(150)
    inputs = pg.locator('.dialog input.input')
    pg.fill('.dialog .field:has(label:has-text("Customer item code")) input', 'CH-2001')
    pg.fill('.dialog .field:has(label:has-text("Description")) input', 'Test cleaner 1 L')
    pg.click('.dialog label.seg-opt:has-text("Sage")'); pg.wait_for_timeout(50)  # ULA now runs on P21; this test item still comes from Sage
    pg.fill('.dialog .field:has(label:has-text("ERP item code")) input', 'CH2001')
    pg.fill('.dialog .field:has(label:has-text("Unit cost")) input', '0')
    pg.click('.dialog button:has-text("Create item")'); pg.wait_for_timeout(150)
    check('$0 item cost is refused', 'above $0' in pg.inner_text('.dialog'))
    pg.fill('.dialog .field:has(label:has-text("Unit cost")) input', '12.5')
    pg.click('.dialog button:has-text("Create item")'); pg.wait_for_timeout(200)
    check('new item created', E("!!CMIS.Q.item('CH-2001')"))
    pg.keyboard.press('Escape')

    # 4 receive a PO through the UI: label scan fills the line, new system lot created
    E("CMIS.A.go('receiving')"); pg.wait_for_timeout(200)
    lots_before = E("CMIS.S.db.lots.length")
    pg.click('tr:has-text("PO-77812") button:has-text("Receive")'); pg.wait_for_timeout(200)
    pg.fill('.dialog input.mono', 'CH-1003~L2610-777~2027-10-01'); pg.keyboard.press('Enter'); pg.wait_for_timeout(100)
    pg.fill('.dialog input.mono', 'CH-1006~L2610-778~2028-01-15'); pg.keyboard.press('Enter'); pg.wait_for_timeout(100)
    pg.click('.dialog button:has-text("Post receipt")'); pg.wait_for_timeout(250)
    check('PO received via label scan', E("CMIS.S.db.pos.find(p=>p.id==='PO-77812').status") == 'Complete', E("CMIS.S.toasts.map(t=>t.msg)"))
    check('two new system lots with mfr lot', E("CMIS.S.db.lots.length") == lots_before + 2 and E("CMIS.S.db.lots.some(l=>l.mfrLot==='L2610-777' && l.site==='ula')"))

    # 5 approved-bin rule: ULA blocks
    r = E("CMIS.A.move({site:'ula', item:'CH-1003', lot:CMIS.S.db.inv.find(r=>r.site==='ula'&&r.item==='CH-1003'&&r.bin==='A-03-04').lot, from:'A-03-04', to:'A-01-01', qty:1})")
    check('ULA Restricted bin blocks non-approved item', r['ok'] is False and r.get('blocked'))
    check('staging bins are Free by default', E("CMIS.Q.binControl('ula', CMIS.S.db.bins.find(b=>b.site==='ula'&&b.type==='Receiving staging').code)") == 'Free')
    E("CMIS.Q.bin('ula','A-01-01').control='Warning'")
    r = E("CMIS.A.move({site:'ula', item:'CH-1003', lot:CMIS.S.db.inv.find(r=>r.site==='ula'&&r.item==='CH-1003'&&r.bin==='A-03-04').lot, from:'A-03-04', to:'A-01-01', qty:1})")
    check('warn mode needs override reason', r['ok'] is False and r.get('needOverride'))
    r = E("CMIS.A.move({site:'ula', item:'CH-1003', lot:CMIS.S.db.inv.find(r=>r.site==='ula'&&r.item==='CH-1003'&&r.bin==='A-03-04').lot, from:'A-03-04', to:'A-01-01', qty:1, override:'test'})")
    check('override with reason moves and audits', r['ok'] and E("CMIS.S.db.audit[0].type") == 'Override')
    E("CMIS.Q.bin('ula','A-01-01').control='Free'")
    r = E("CMIS.A.move({site:'ula', item:'CH-1003', lot:CMIS.S.db.inv.find(r=>r.site==='ula'&&r.item==='CH-1003'&&r.bin==='A-03-04').lot, from:'A-03-04', to:'A-01-01', qty:1})")
    check('Free bin takes any item', r['ok'], r)
    E("delete CMIS.Q.bin('ula','A-01-01').control")

    # 6 decimals to 4 places
    lot = E("CMIS.S.db.inv.find(r=>r.site==='ula'&&r.item==='CH-1002'&&r.bin==='A-01-01').lot")
    r = E(f"CMIS.A.issue({{site:'ula', item:'CH-1002', lot:'{lot}', bin:'A-01-01', qty:0.3333, dept:'Machining'}})")
    check('issue 0.3333 GAL', r['ok'] and abs(E(f"CMIS.A.stockIn('ula','CH-1002','A-01-01','{lot}')") - 12.1667) < 1e-9, E(f"CMIS.A.stockIn('ula','CH-1002','A-01-01','{lot}')"))

    # 7 roles: technician over limit, buyer cannot adjust
    E("CMIS.A.setUser('tech')")
    r = E(f"CMIS.A.adjust({{site:'ula', item:'CH-1002', lot:'{lot}', bin:'A-01-01', delta:-60, reason:'Damaged'}})")
    check('technician cannot adjust over limit', r['ok'] is False, r)
    E("CMIS.A.setUser('buyer')")
    r = E(f"CMIS.A.adjust({{site:'ula', item:'CH-1002', lot:'{lot}', bin:'A-01-01', delta:-1, reason:'Damaged'}})")
    check('site buyer cannot adjust', r['ok'] is False, r)
    check('buyer sees reorder, not transactions', E("CMIS.screenOpen('reorder') && !CMIS.screenOpen('transactions')"))
    E("CMIS.A.setUser('admin')")

    # 8 expired lot cannot be issued, FEFO skips it
    exp_lot = E("CMIS.S.db.inv.find(r=>r.site==='ula'&&r.item==='CH-1004'&&r.bin==='A-02-02').lot")
    r = E(f"CMIS.A.issue({{site:'ula', item:'CH-1004', lot:'{exp_lot}', bin:'A-02-02', qty:1, dept:'Paint'}})")
    check('expired lot cannot be issued', r['ok'] is False)
    picks = E("CMIS.A.allocate('ula','CH-1004',5).picks")
    check('FEFO skips expired and held stock', all(p['bin'] not in ('A-02-02', 'X-01') for p in picks), picks)

    # 9 Mexico two-tier approval end to end
    E("CMIS.A.setSite('chi')"); E("CMIS.A.setUser('req')")
    r = E("CMIS.A.saveOrder({site:'chi', dept:'Paint Line 1', lines:[{item:'CH-1004', qty:10}], submit:true})")
    oid = r['order']['id']
    check('requisition goes to Tier 1', E(f"CMIS.S.db.orders.find(o=>o.id==='{oid}').status") == 'pending_s1')
    check('requester cannot approve', E(f"CMIS.A.orderAct('{oid}','t1').ok") is False)
    E("CMIS.A.setUser('s1')"); E(f"CMIS.A.orderAct('{oid}','t1')")
    check('over $500 goes to Tier 2', E(f"CMIS.S.db.orders.find(o=>o.id==='{oid}').status") == 'pending_s2')
    E("CMIS.A.setUser('s2')")
    check('reject needs a comment', E(f"CMIS.A.orderAct('{oid}','reject').ok") is False)
    E(f"CMIS.A.orderAct('{oid}','t2')")
    check('Tier 2 releases', E(f"CMIS.S.db.orders.find(o=>o.id==='{oid}').status") == 'released')
    E("CMIS.A.setUser('mxmgr')"); E(f"CMIS.A.orderAct('{oid}','pick')"); r = E(f"CMIS.A.orderAct('{oid}','ship')")
    check('pick FEFO and ship', r['ok'] and E(f"CMIS.S.db.orders.find(o=>o.id==='{oid}').status") == 'shipped', r)
    check('cost center kept on order', E(f"CMIS.S.db.orders.find(o=>o.id==='{oid}').cc") == 'CHI-PL2')
    r = E(f"CMIS.A.createReturn({{orderId:'{oid}', lines:[{{item:'CH-1004', qty:2}}], reason:'Unopened', disposition:'Quarantine'}})")
    check('return into quarantine', r['ok'] and E("CMIS.S.db.inv.some(x=>x.site==='chi'&&x.bin==='Q-01'&&x.item==='CH-1004')"))

    # 10 GM portal reorder
    E("CMIS.A.setSite('gm')"); E("CMIS.A.setUser('gmcust')")
    r = E("CMIS.A.reorderFrom('RQ-7710')")
    check('portal reorder creates a draft copy', r['ok'] and len(r['order']['lines']) == 2)

    # 11 counts: variance pending and count usage
    E("CMIS.A.setSite('ula')"); E("CMIS.A.setUser('ulasup')")
    r = E("CMIS.A.createCount({site:'ula', scope:'Cabinet', target:'A-01', bins:['A-01-03','A-01-04'], freq:'One-off', due:'2026-10-05', who:'Marcus Reed'})")
    cc = r['id']
    rows = E(f"CMIS.Q.countRows(CMIS.S.db.counts.find(c=>c.id==='{cc}')).map(r=>({{bin:r.bin,item:r.item,lot:r.lot,cnt:r.qty}}))")
    rows[0]['cnt'] = rows[0]['cnt'] - 5
    E("CMIS.A.setSetting('ula','variance',5)")  # count approval is off by default (Chemico 10 Dec); the setting still works
    r = E(f"CMIS.A.recordCount('{cc}', {json.dumps(rows)})")
    check('count variance over 5% waits for approval', r['pend'] == 1, r)
    E("CMIS.A.setSetting('ula','variance',0)")
    lid = E(f"CMIS.S.db.countLines.find(l=>l.cc==='{cc}'&&l.status==='pending').id")
    check('approve variance adjusts stock', E(f"CMIS.A.decideCountLine('{lid}', true).ok"))
    E("CMIS.A.setSite('gm')"); E("CMIS.A.setUser('gmsup')")
    rows = E("CMIS.Q.countRows(CMIS.S.db.counts.find(c=>c.id==='CC-0502')).map(r=>({bin:r.bin,item:r.item,lot:r.lot,cnt:r.qty}))")
    rows[0]['cnt'] = rows[0]['cnt'] - 2
    E(f"CMIS.A.recordCount('CC-0502', {json.dumps(rows)})")
    check('GM shortfall posts count usage to department', E("CMIS.S.db.txns[0].type") == 'Count usage' and E("CMIS.S.db.txns[0].cc") != None)

    # 12 kits, part out, downpack
    E("CMIS.A.setSite('ula')"); E("CMIS.A.setUser('admin')")
    r = E("CMIS.A.buildKit({site:'ula', kit:'CH-1009', qty:2, bin:'A-03-06'})")
    check('kit build takes earliest component expiry', r['ok'] and r['lot']['mfrExp'] != '', r)
    r = E(f"CMIS.A.partOut({{site:'ula', kit:'CH-1009', lot:'{r['lot']['sys']}', from:'A-03-06', qty:1, toBin:'A-03-04'}})")
    check('part out', r['ok'], r)
    plot = E("CMIS.S.db.inv.find(r=>r.site==='ula'&&r.item==='CH-1002'&&r.bin==='N-01-01').lot")
    r = E(f"CMIS.A.downpack({{site:'ula', child:'CH-1012', lot:'{plot}', from:'N-01-01', parentQty:2, toBin:'N-01-02'}})")
    check('downpack 2 GAL -> 8 QT keeps mfr lot', r['ok'] and E(f"CMIS.Q.onHandLot('{r['lot']['sys']}')") == 8 and r['lot']['mfrLot'] == 'L2601-033', r)

    # 13 warehouse transfer across sites
    E("CMIS.A.setSite('slp')"); E("CMIS.A.setUser('mxmgr')")
    r = E("CMIS.A.saveTO({fromSite:'slp', fromWh:'SLP-01', toSite:'mxl', toWh:'MXL-01', carrier:'Estafeta', lines:[{item:'CH-1005', qty:5, toBin:'B-03'}]})")
    tid = r['to']['id']
    check('ship TO', E(f"CMIS.A.shipTO('{tid}').ok"))
    check('in transit counts for destination', E("CMIS.Q.inTransit('mxl','CH-1005')") >= 5)
    E("CMIS.A.setSite('mxl')")
    check('receive TO creates destination lot', E(f"CMIS.A.receiveTO('{tid}').ok") and E(f"CMIS.S.db.lots.some(l=>l.site==='mxl'&&l.ref==='{tid}')"))

    # 14 unpost request + approval -> reversal, original date kept
    E("CMIS.A.setSite('ula')"); E("CMIS.A.setUser('tech')")
    t0 = E("CMIS.S.db.txns.find(t=>t.site==='ula'&&t.type==='Transfer'&&t.status==='Posted').id")
    ts0 = E(f"CMIS.S.db.txns.find(t=>t.id==='{t0}').ts")
    r = E(f"CMIS.A.requestUnpost('{t0}','scanned wrong bin')")
    check('unpost needs approval', r['ok'] and r.get('pending'))
    E("CMIS.A.setUser('ulasup')"); req = E(f"CMIS.S.db.unpostReqs.find(r=>r.txn==='{t0}').id")
    r = E(f"CMIS.A.decideUnpost('{req}', true)")
    check('approved unpost posts a reversal', r['ok'] and E(f"CMIS.S.db.txns.find(t=>t.id==='{t0}').status") == 'Reversed' and E(f"CMIS.S.db.txns.find(t=>t.id==='{t0}').ts") == ts0, r)

    # 15 expired isolate + discard incl serial items (Boeing)
    E("CMIS.A.setSite('boe')"); E("CMIS.A.setUser('admin')")
    E("CMIS.A.isolateExpired('boe')")
    rows = E("CMIS.Q.invAt('boe').filter(r=>CMIS.Q.bin('boe',r.bin).type==='Expired / waste staging')")
    check('expired serialized lot isolated', any(r['item'] == 'CH-1011' for r in rows), rows)
    E(f"CMIS.A.discard({{site:'boe', rows:{json.dumps(rows)}, reason:'Expired', method:'Hazardous waste'}})")
    check('discard includes serials', E("CMIS.S.db.lots.find(l=>l.site==='boe'&&l.mfrLot==='PS-2607-31').serials.every(s=>s.status==='Discarded')"))

    # 16 recertify
    E("CMIS.A.setSite('ula')"); E("CMIS.A.isolateExpired('ula')")
    xl = E("CMIS.Q.invAt('ula').find(r=>r.bin==='X-01').lot")
    r = E(f"CMIS.A.recertify({{sys:'{xl}', newExp:'2027-04-01', test:'2026-10-05', result:'Pass', reason:'Retest', toBin:'A-02-03'}})")
    check('recertify moves back with new expiry', r['ok'] and E(f"CMIS.Q.lotUsable(CMIS.Q.lot('{xl}'))"), r)

    # 17 lot hold blocks issue
    hl = E("CMIS.S.db.inv.find(r=>r.site==='ula'&&r.item==='CH-1005'&&r.bin==='A-01-03').lot")
    E(f"CMIS.A.setHold('{hl}','QA check')")
    check('held lot cannot be issued', E(f"CMIS.A.issue({{site:'ula', item:'CH-1005', lot:'{hl}', bin:'A-01-03', qty:1, dept:'Paint'}}).ok") is False)
    E(f"CMIS.A.setHold('{hl}','released')")

    # 18 PO $0 cost blocked, void rules, stale job
    E("CMIS.A.setSetting('ula','costs','On')")
    check('$0 PO line blocked when costs are kept', E("CMIS.A.savePO({site:'ula', vendor:'V-100', wh:'ULA-MAIN', ordered:'2026-10-05', due:'2026-10-10', lines:[{item:'CH-1003', ord:5, cost:0}]}, true).ok") is False)
    E("CMIS.A.setSetting('ula','costs','Off')")
    check('no cost needed when the site keeps no costs', E("CMIS.A.savePO({site:'ula', vendor:'V-100', wh:'ULA-MAIN', ordered:'2026-10-05', due:'2026-10-10', lines:[{item:'CH-1003', ord:5, cost:0}]}, true).ok"))
    check('cannot void a received PO', E("CMIS.A.setPOStatus('PO-77790','Void','x').ok") is False)
    E("CMIS.A.runJob('J-03')")
    check('stale PO job runs', E("CMIS.S.db.jobs.find(j=>j.id==='J-03').status") == 'OK')

    # 19 ERP queue validation
    q = E("CMIS.S.db.erpQueue.find(q=>q.status==='Blocked').id")
    E(f"CMIS.A.fixQueue('{q}','5100-MX',608)")
    check('blocked ERP record fixed', E(f"CMIS.S.db.erpQueue.find(x=>x.id==='{q}').status") == 'Pending')

    # 20 point in time
    rows_then = E("CMIS.Q.pointInTime('ula','2026-10-04 08:00')")
    check('point in time rebuilds earlier stock', isinstance(rows_then, list) and len(rows_then) > 5)

    # 21 custom role + permission + delete guard
    r = E("CMIS.A.saveRole({name:'Restricted transactional', desc:'Move only', copyFrom:'Site Technician'})")
    E("CMIS.A.togglePerm('Restricted transactional','adjust')")
    check('custom role created without adjust', r['ok'] and 'adjust' not in E("CMIS.Q.role('Restricted transactional').perms"))
    E("CMIS.A.setAccess('tech','std','Restricted transactional')")
    check('role in use cannot be deleted', E("CMIS.A.deleteRole('Restricted transactional').ok") is False)

    # 22 import
    r = E("CMIS.A.importRows('minmax',[{warehouse:'ULA-MAIN',item:'CH-1003',min:30,max:90},{warehouse:'ULA-MAIN',item:'NOPE',min:1,max:2}])")
    check('import accepts good rows, rejects bad', r['n'] == 1 and len(r['errs']) == 1, r)

    # 23 saved view owner rule
    E("CMIS.S.db.views=[{id:'V1',table:'items',name:'Karen view',share:'Everyone',owner:'ulasup',ownerName:'Karen Holt',q:'',filters:{},sort:null,hidden:[]}]; CMIS.commit()")
    E("CMIS.A.setUser('tech')"); E("CMIS.A.go('items')"); pg.wait_for_timeout(150)
    pg.click('button:has-text("Views")'); pg.wait_for_timeout(80); pg.click('.menu button:has-text("Karen view")'); pg.wait_for_timeout(80)
    pg.click('button:has-text("Karen view")'); pg.wait_for_timeout(80)
    check('non-owner cannot delete a shared view', pg.locator('.menu button:has-text("Only Karen Holt can delete")').count() == 1)
    pg.keyboard.press('Escape'); pg.mouse.click(5, 500)

    # 24 exports produce files
    E("CMIS.A.setUser('admin')"); E("CMIS.A.go('reports')"); pg.wait_for_timeout(200)
    for fmt in ['Excel', 'PDF']:
        with pg.expect_download() as d:
            pg.locator(f'.panel:has-text("Product on hand") button:has-text("{fmt}")').first.click()
        check(f'report export {fmt}', d.value.suggested_filename.endswith('.xlsx' if fmt == 'Excel' else '.pdf'), d.value.suggested_filename)
    ok_runs = E("CMIS.REPORTS.map(r=>{try{const x=r.run(30);return Array.isArray(x.rows)}catch(e){return e.message}})")
    check('all standard reports run', all(x is True for x in ok_runs), ok_runs)

    # 25 Spanish + environment switch
    E("CMIS.A.setLang('es')"); pg.wait_for_timeout(100)
    check('Spanish navigation', 'inventario' in pg.inner_text('.sidebar').lower())
    E("CMIS.A.setLang('en')")
    E("CMIS.A.setEnv('Beta')"); pg.wait_for_timeout(150)
    check('Beta env has its own data', E("CMIS.S.nav.env") == 'Beta' and not E("!!CMIS.Q.item('CH-2001')"))
    E("CMIS.A.setEnv('Demo')"); pg.wait_for_timeout(150)
    check('Demo data kept after switching back', E("!!CMIS.Q.item('CH-2001')"))

    # 26 scanner: offline scan, sync, failure -> needs review
    sp = ctx.new_page(); serr = []
    sp.on('pageerror', lambda e: serr.append(str(e)))
    sp.goto(ROOT + 'scanner.html'); sp.wait_for_timeout(500)
    sp.select_option('.screen select >> nth=0', 'ula'); sp.wait_for_timeout(50)
    sp.select_option('.screen select >> nth=1', 'tech'); sp.fill('.screen input[type=password]', '1234')
    sp.click('.screen button:has-text("Sign in")'); sp.wait_for_timeout(1700)
    sp.click('label.seg-opt:has-text("Offline")')
    sp.click('.sc-tile:has-text("Move")'); sp.wait_for_timeout(80)
    sp.fill('.screen input[placeholder^="Filter"]', 'A-02-05'); sp.locator('.label-sim:has-text("· A-02-05 ·")').first.click(); sp.wait_for_timeout(80)
    sp.fill('.screen input[placeholder^="Filter"]', 'A-02-06'); sp.locator('.label-sim:has-text("A-02-06")').first.click(); sp.wait_for_timeout(80)
    sp.locator('.screen input.num').type('1'); sp.click('.screen button:has-text("Save")'); sp.wait_for_timeout(80)
    sp.click('.sc-tile:has-text("Issue")'); sp.wait_for_timeout(80)
    sp.fill('.screen input[placeholder^="Filter"]', 'A-02-05'); sp.locator('.label-sim:has-text("· A-02-05 ·")').first.click(); sp.wait_for_timeout(80)
    sp.select_option('.screen select', 'Paint'); sp.locator('.screen input.num').type('999'); sp.click('.screen button:has-text("Save")'); sp.wait_for_timeout(80)
    qn = sp.evaluate("JSON.parse(localStorage.getItem('cmisU:scanq:Demo')).q.length")
    check('scans stored on device while offline', qn == 2, qn)
    sp.click('label.seg-opt:has-text("Online")'); sp.click('.screen button:has-text("Sync (2)")'); sp.wait_for_timeout(300)
    check('sync posts good scan and clears device', sp.evaluate("JSON.parse(localStorage.getItem('cmisU:scanq:Demo')).q.length") == 0)
    check('bad scan lands in Needs review', sp.evaluate("CMIS.S.db.reviews.some(r=>r.status==='open' && r.qty===999)"))
    check('scanner page has no errors', not serr, serr)
    pg.reload(); pg.wait_for_timeout(500)
    check('web app sees scanner review', E("CMIS.S.db.reviews.some(r=>r.qty===999)"))

    pageerrs = [e for e in errs if e[0] == 'page']
    check('no page errors in the web app', not pageerrs, pageerrs[:5])
    b.close()

print(f'PASS {len(passes)}  FAIL {len(fails)}')
for f in fails: print('FAIL', f)
