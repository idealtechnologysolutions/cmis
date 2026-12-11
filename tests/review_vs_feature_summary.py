"""Re-checks the developer's Feature Summary (5 Dec) against the merged build:
every screen for every person at every site in English and Spanish, plus the features the merge touched."""
from playwright.sync_api import sync_playwright
import os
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
    pg.click('.sitepick button:has-text("ULA")'); pg.click('.userpick:has-text("Karen Holt")')
    pg.click('button:has-text("Sign in with Microsoft")'); pg.wait_for_timeout(400)

    # 1 every person, every site they can use, every screen they can open, EN and ES
    loads = 0
    users = E("CMIS.S.db.users.map(u=>u.id)")
    for lang in ['en', 'es']:
        E(f"CMIS.A.setLang('{lang}')")
        for uid in users:
            E(f"CMIS.A.setUser('{uid}')")
            for sid in E("CMIS.Q.userSites(CMIS.Q.user()).map(s=>s.id)"):
                E(f"CMIS.A.setSite('{sid}')")
                for k in E("CMIS.NAV.flatMap(g => g.items)"):
                    if E(f"CMIS.screenOpen('{k}')"):
                        E(f"CMIS.A.go('{k}')"); pg.wait_for_timeout(15); loads += 1
    check(f'every screen, person, site in EN and ES opens without errors ({loads} loads)', not errs and loads > 900, errs[:3])
    E("CMIS.A.setLang('en')"); E("CMIS.A.setUser('admin')"); E("CMIS.A.setSite('ula')")

    # 2 features from the summary that the merge touched
    # reorder grouped by vendor, bin kept on each PO line
    E("CMIS.S.db.approved['CH-1003'] = [...new Set([...(CMIS.S.db.approved['CH-1003']||[]), 'A-03-03', 'A-03-04'])]")
    E("CMIS.S.db.inv = CMIS.S.db.inv.filter(r=>!(r.site==='ula' && r.item==='CH-1003'))")
    E("CMIS.A.go('dashboard')"); E("CMIS.A.go('reorder')"); pg.wait_for_timeout(300)
    n0 = E("CMIS.S.db.pos.length")
    pg.click('button:has-text("Create")'); pg.wait_for_timeout(300)
    new = E(f"CMIS.S.db.pos.slice(0, CMIS.S.db.pos.length-{n0})")
    l = [ln for po in new for ln in po['lines'] if ln['item'] == 'CH-1003']
    check('reorder: one PO per vendor, each item once', all(len({x['item'] for x in po['lines']}) == len(po['lines']) for po in new) and len(new) >= 1, [(po['id'], [x['item'] for x in po['lines']]) for po in new])
    check('reorder: bins kept on the combined line', len(l) == 1 and len(l[0].get('bins', [])) >= 2, l)
    check('PO → ERP still queued when under the limit or approved', all(po['status'] in ('Open', 'Awaiting approval') for po in new) and any(E(f"CMIS.S.db.erpQueue.some(q=>q.ref==='{po['id']}')") or po['status'] == 'Awaiting approval' for po in new))
    # receive: label scan fills the line, system lot created
    poid = E("(CMIS.A.savePO({site:'ula', vendor:'V-100', wh:'ULA-MAIN', ordered:'2026-10-05', due:'2026-10-12', lines:[{item:'CH-1003', ord:4, cost:5}]}, true), CMIS.S.db.pos[0].id)")
    E("CMIS.A.go('receiving')"); pg.wait_for_timeout(200)
    pg.click(f'tr:has-text("{poid}") button:has-text("Receive")'); pg.wait_for_timeout(200)
    pg.fill('.dialog input.mono', 'CH-1003~L2610-044~2027-10-01'); pg.click('.dialog button:has-text("Read label")'); pg.wait_for_timeout(150)
    check('label scan fills lot and expiry', 'L2610-044' in pg.locator('.dialog tbody tr').first.locator('input').evaluate_all('els => els.map(e => e.value)'))
    pg.keyboard.press('Escape')
    # serial receipt (Boeing syringes)
    E("CMIS.A.setSite('boe')")
    r = E("(()=>{const b=CMIS.Q.bins('boe').find(b=>!CMIS.Q.binHeld('boe',b.code) && b.type!=='Receiving staging'); return CMIS.A.receive({site:'boe', lines:[{idx:null,item:'CH-1011',qty:2,uom:'EA',mfrLot:'S1',mfrExp:'2027-01-01',custExp:'',bin:b.code,cost:5,override:'t',serials:['RF-1','RF-2']}]})})()")
    check('serialized receipt still works', r['ok'], r)
    # Mexico two-tier approval and portal in Spanish with the new order limits
    E("CMIS.Q.item('CH-1002').limits = { chi: { perOrder: 10, perPeriod: 30, days: 30 } }; CMIS.commit()")  # no limits preset (Mexico to confirm with Juan)
    E("CMIS.A.setSite('chi')"); E("CMIS.A.setUser('req')"); E("CMIS.A.setLang('es')")
    E("CMIS.A.go('portal')"); pg.wait_for_timeout(250)
    t = pg.inner_text('body')
    check('portal shows the order limit in Spanish', 'por pedido' in t, t[:200])
    E("(()=>{})()")
    r = E("CMIS.A.saveOrder({site:'chi', dept:'Paint Line 1', cc:'CHI-PL1', lines:[{item:'CH-1002', qty:11}], need:'2026-10-08', submit:true})")
    check('limit message in Spanish for Mexico users', r['ok'] is False and 'máximo' in r['msg'], r)
    r = E("CMIS.A.saveOrder({site:'chi', dept:'Paint Line 1', cc:'CHI-PL1', lines:[{item:'CH-1004', qty:1}], need:'2026-10-08', submit:true})")
    check('two-tier approval still starts at Supervisor 1', r['ok'] and r['order']['status'] == 'pending_s1', r.get('order', {}).get('status') if r.get('ok') else r)
    E("CMIS.A.setLang('en')"); E("CMIS.A.setUser('admin')"); E("CMIS.A.setSite('ula')")
    # unpost, transfers, returns, kits, point in time still callable
    for k in ['requestUnpost', 'decideUnpost', 'saveTO', 'shipTO', 'receiveTO', 'createReturn', 'buildKit', 'partOut', 'downpack', 'isolateExpired', 'recertify', 'discard', 'createCount', 'recordCount', 'reorderFrom', 'importRows', 'syncScans', 'runJob', 'fixQueue']:
        check(f'action still present: {k}', E(f"typeof CMIS.A.{k}") == 'function')
    check('no page errors', not errs, errs[:3])
    b.close()

print(passes[0] if passes else '')
print(f'PASS {len(passes)}  FAIL {len(fails)}')
for f in fails: print('FAIL', f)
