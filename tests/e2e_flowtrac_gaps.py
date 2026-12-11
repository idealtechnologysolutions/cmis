"""Checks for the FlowTrac-manual gaps added 7 Dec 2026: bin-type flags, PO approval limit,
damaged goods at receipt, customer order limits, alternate part numbers, pop-up item notes,
Track by / ownership, and suggested warehouse transfers."""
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
    E("CMIS.A.setUser('admin')"); E("CMIS.A.setSite('ula')")

    # 1 data version bumped so old browsers reseed
    check('seed is version 6', E("CMIS.S.db.v") == 6)

    # 2 bin-type flags
    check('quarantine is on hand but not available', E("(f=>f.onHand && !f.avail)(CMIS.Q.binFlags('Quarantine / inspection'))"))
    check('expired/waste cannot receive', E("CMIS.Q.binFlags('Expired / waste staging').receive") is False)
    row = E("(()=>{const r=CMIS.Q.invAt('ula').find(r=>CMIS.Q.rowAvail(r) && r.qty>=1 && CMIS.Q.bin('ula',r.bin).type!=='Receiving staging'); return r && {item:r.item, lot:r.lot, bin:r.bin, type:CMIS.Q.bin('ula',r.bin).type}})()")
    check('found stock to move', bool(row), row)
    E(f"CMIS.A.setBinFlag('{row['type']}','transfer',false)")
    r = E(f"CMIS.A.move({{site:'ula', item:'{row['item']}', lot:'{row['lot']}', from:'{row['bin']}', to:'Q-01', qty:1}})")
    check('transfer=No blocks moving out', r['ok'] is False and 'bin type rule' in r['msg'], r)
    E(f"CMIS.A.setBinFlag('{row['type']}','transfer',true)")
    oh0 = E(f"CMIS.Q.onHand('ula','{row['item']}')")
    E(f"CMIS.A.setBinFlag('{row['type']}','onHand',false)")
    oh1 = E(f"CMIS.Q.onHand('ula','{row['item']}')")
    check('onHand=No removes that bin type from on hand', oh1 < oh0, (oh0, oh1))
    E(f"CMIS.A.setBinFlag('{row['type']}','onHand',true)")
    check('bin flag changes are audited', E("CMIS.S.db.audit.some(a=>/Bin type rule/.test(a.detail))"))
    E("CMIS.A.go('bins')"); pg.wait_for_timeout(150)
    pg.click('.tabs button:has-text("Bin types & rules")'); pg.wait_for_timeout(150)
    check('bin types tab shows flag table', pg.locator('#bintype-flags tbody tr').count() >= 9, pg.locator('#bintype-flags tbody tr').count())

    # 3 PO approval limit — off by default since Chemico's 10 Dec answers; the setting still works when a site turns it on
    check('PO approval is off by default', E("CMIS.Q.settings('ula').poApproval") == 0)
    E("CMIS.A.setSetting('ula','poApproval',2500)")
    r = E("CMIS.A.savePO({site:'ula', vendor:'V-100', wh:'ULA-MAIN', ordered:'2026-10-05', due:'2026-10-12', lines:[{item:'CH-1004', ord:200, cost:30}]}, true)")
    big = E("CMIS.S.db.pos[0]")
    check('PO over limit waits for approval', big['status'] == 'Awaiting approval', big['status'])
    check('PO over limit not queued to ERP', not E(f"CMIS.S.db.erpQueue ? CMIS.S.db.erpQueue.some(q=>q.ref==='{big['id']}') : CMIS.S.db.queue.some(q=>q.ref==='{big['id']}')"))
    E("CMIS.A.go('dashboard')"); pg.wait_for_timeout(200)
    check('dashboard renders with a PO waiting', big['id'] in pg.inner_text('body') and not errs, errs[:2])
    check('PO appears in Approvals', E(f"CMIS.pendingApprovals().some(x=>x.p && x.p.id==='{big['id']}')"))
    E("CMIS.A.go('approvals')"); pg.wait_for_timeout(200)
    check('Approvals screen lists the PO', big['id'] in pg.inner_text('#main') if pg.locator('#main').count() else big['id'] in pg.inner_text('body'))
    check('PO reject needs comment', E(f"CMIS.A.decidePO('{big['id']}', false, '').ok") is False)
    pg.click(f'tr:has-text("{big["id"]}") button:has-text("Approve")'); pg.wait_for_timeout(200)
    check('approve from Approvals opens the PO', E(f"CMIS.S.db.pos.find(p=>p.id==='{big['id']}').status") == 'Open')
    small = E("(CMIS.A.savePO({site:'ula', vendor:'V-100', wh:'ULA-MAIN', ordered:'2026-10-05', due:'2026-10-12', lines:[{item:'CH-1004', ord:2, cost:30}]}, true), CMIS.S.db.pos[0].status)")
    check('PO under limit opens directly', small == 'Open', small)
    r2 = E("(CMIS.A.savePO({site:'ula', vendor:'V-100', wh:'ULA-MAIN', ordered:'2026-10-05', due:'2026-10-12', lines:[{item:'CH-1004', ord:300, cost:30}]}, true), CMIS.A.decidePO(CMIS.S.db.pos[0].id, false, 'Too much'), CMIS.S.db.pos[0].status)")
    check('rejected PO is void', r2 == 'Void', r2)

    # 4 damaged at receipt
    poid = big['id']
    bin_ = E("CMIS.Q.approvedBins('CH-1004')[0] || CMIS.Q.bins('ula','ULA-MAIN').find(b=>!CMIS.Q.binHeld('ula',b.code) && b.type!=='Receiving staging').code")
    r = E(f"CMIS.A.receive({{site:'ula', poId:'{poid}', lines:[{{idx:0, item:'CH-1004', qty:10, dmg:2, uom:'EA', mfrLot:'DMG-1', mfrExp:'2027-12-01', custExp:'', bin:'{bin_}', cost:30, override:'x'}}]}})")
    check('damaged without reason refused', r['ok'] is False and 'reason' in r['msg'], r)
    r = E(f"CMIS.A.receive({{site:'ula', poId:'{poid}', lines:[{{idx:0, item:'CH-1004', qty:10, dmg:2, dmgReason:'Leaking', uom:'EA', mfrLot:'DMG-1', mfrExp:'2027-12-01', custExp:'', bin:'{bin_}', cost:30, override:'x'}}]}})")
    check('receipt with damaged qty posts', r['ok'], r)
    pl = E(f"CMIS.S.db.pos.find(p=>p.id==='{poid}').lines[0]")
    check('PO line counts good + damaged', pl['rec'] == 12 and pl.get('dmg') == 2, pl)
    check('damaged units sit in quarantine (not available)', E("CMIS.S.db.txns.some(t=>t.type==='Receipt · damaged' && t.qty===2 && CMIS.Q.binHeld('ula', t.to) && t.reason==='Leaking')"))

    E("CMIS.A.setSetting('ula','poApproval',0)")
    # 5 customer order limits — none preset now (Mexico to confirm with Juan); set one and check it is enforced
    check('no order limits preset', not E("CMIS.S.db.items.some(i=>i.limits && Object.keys(i.limits).length)"))
    E("CMIS.Q.item('CH-1002').limits = { chi: { perOrder: 10, perPeriod: 30, days: 30 } }; CMIS.commit()")
    E("CMIS.A.setSite('chi')")
    r = E("CMIS.A.saveOrder({site:'chi', dept:'Paint Line 1', cc:'CHI-PL1', lines:[{item:'CH-1002', qty:11}], need:'2026-10-08', submit:false})")
    check('per-order limit enforced', r['ok'] is False and 'per order' in r['msg'], r)
    done = E("CMIS.Q.orderedInPeriod('chi','CH-1002',30)")
    left = 30 - done
    for _ in range(5):
        if left <= 0: break
        q = min(10, left)
        E(f"CMIS.A.saveOrder({{site:'chi', dept:'Paint Line 1', cc:'CHI-PL1', lines:[{{item:'CH-1002', qty:{q}}}], need:'2026-10-08', submit:true}})")
        left -= q
    r = E("CMIS.A.saveOrder({site:'chi', dept:'Paint Line 1', cc:'CHI-PL1', lines:[{item:'CH-1002', qty:1}], need:'2026-10-08', submit:true})")
    check('per-period limit enforced', r['ok'] is False and 'per 30 days' in r['msg'], r)
    check('drafts do not use up the limit', E("CMIS.Q.orderedInPeriod('chi','CH-1002',30)") == 30)

    # 6 alternate part numbers in search
    E("CMIS.A.setSite('ula')"); E("CMIS.A.go('dashboard')"); pg.wait_for_timeout(150)
    pg.fill('.search input', 'PPG-PR1776'); pg.wait_for_timeout(200)
    check('search finds item by alternate part #', 'CH-1003' in pg.inner_text('.search'))
    pg.fill('.search input', ''); pg.keyboard.press('Escape')

    # 7 pop-up notes, notes tab, limits tab, track by / ownership
    E("CMIS.A.go('items')"); pg.wait_for_timeout(200)
    pg.click('tr.click:has-text("CH-1002")'); pg.wait_for_timeout(200)
    pg.click('.drawer .tabs button:has-text("Notes")'); pg.wait_for_timeout(100)
    check('notes tab shows pop-up note', 'Ground and bond' in pg.inner_text('.drawer'))
    pg.fill('.drawer textarea', 'Customer wants 2 drums max on the floor'); pg.click('.drawer button:has-text("Add note")'); pg.wait_for_timeout(100)
    check('note added from drawer', E("CMIS.Q.item('CH-1002').notes.length") == 2)
    pg.click('.drawer .tabs button:has-text("Order limits")'); pg.wait_for_timeout(100)
    check('order limits tab lists Chihuahua', 'Chihuahua' in pg.inner_text('.drawer'))
    pg.click('.drawer .tabs button:has-text("Overview")'); pg.wait_for_timeout(100)
    check('overview shows Track by', 'Track by' in pg.inner_text('.drawer'))
    pg.keyboard.press('Escape'); pg.wait_for_timeout(100)
    E("CMIS.A.go('purchasing')"); pg.wait_for_timeout(150)
    po2 = E("(CMIS.A.savePO({site:'ula', vendor:'V-100', wh:'ULA-MAIN', ordered:'2026-10-05', due:'2026-10-12', lines:[{item:'CH-1002', ord:4, cost:20}]}, true), CMIS.S.db.pos[0].id)")
    E("CMIS.A.go('receiving')"); pg.wait_for_timeout(200)
    pg.click(f'tr:has-text("{po2}") button:has-text("Receive")'); pg.wait_for_timeout(250)
    check('pop-up note shows on receiving', pg.locator('.dialog .popnote').count() == 1 and 'Ground and bond' in pg.inner_text('.dialog .popnote'))
    check('damaged column hidden by default (not used at ULA)', pg.locator('.dialog input.dmg-qty').count() == 0)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(100)
    E("CMIS.A.setSetting('ula','damagedAtReceipt',true)")
    pg.click(f'tr:has-text("{po2}") button:has-text("Receive")'); pg.wait_for_timeout(250)
    check('receive dialog has damaged column when switched on', pg.locator('.dialog input.dmg-qty').count() >= 1)
    pg.locator('.dialog input.dmg-qty').first.fill('1'); pg.wait_for_timeout(100)
    check('damaged qty shows reason picker', pg.locator('.dialog select.dmg-reason').count() == 1)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(100)

    # Track by + ownership through the item form
    E("CMIS.A.go('items')"); pg.wait_for_timeout(150)
    pg.click('button:has-text("New item")'); pg.wait_for_timeout(150)
    pg.fill('.dialog .field:has(label:has-text("Customer item code")) input', 'CH-2002')
    pg.fill('.dialog .field:has(label:has-text("Description")) input', 'Customer-owned primer')
    pg.click('.dialog label.seg-opt:has-text("Sage")'); pg.wait_for_timeout(50)
    pg.fill('.dialog .field:has(label:has-text("ERP item code")) input', 'CH2002')
    pg.fill('.dialog .field:has(label:has-text("Unit cost")) input', '9')
    pg.click('.dialog .seg-opt:has-text("Quantity only")')
    pg.click('.dialog .seg-opt:has-text("Account owned")'); pg.wait_for_timeout(80)
    pg.click('.dialog button:has-text("Create item")'); pg.wait_for_timeout(120)
    check('account-owned item needs an owner', 'owns this item' in pg.inner_text('.dialog'))
    pg.select_option('.dialog .field:has(label:has-text("Owned by")) select', 'C-ULA')
    pg.fill('.dialog .field:has(label:has-text("Alternate part numbers")) input', 'ALT-1, ALT-2')
    pg.click('.dialog button:has-text("Create item")'); pg.wait_for_timeout(200)
    it = E("CMIS.Q.item('CH-2002')")
    check('item saved with Track by, owner and alternates', it and it['trackBy'] == 'Quantity only' and not it['lotReq'] and it['ownedBy'] == 'C-ULA' and it['alts'] == ['ALT-1', 'ALT-2'], it and {k: it.get(k) for k in ['trackBy', 'lotReq', 'ownedBy', 'alts']})
    E("CMIS.A.setSite('boe')")
    lot = E("(()=>{const b=CMIS.Q.bins('boe').find(b=>!CMIS.Q.binHeld('boe',b.code) && b.type!=='Receiving staging'); const r=CMIS.A.receive({site:'boe', lines:[{idx:null,item:'CH-1011',qty:2,uom:CMIS.Q.item('CH-1011').uom,mfrLot:'OWN-1',mfrExp:'2027-01-01',custExp:'',bin:b.code,cost:5,override:'test',serials:['S-A1','S-A2']}]}); return r.ok ? r.out[0].lot.owner : r.msg})()")
    check('account-owned item lots carry the customer as owner', lot == 'Boeing St. Louis', lot)

    # 8 suggested warehouse transfers
    E("CMIS.A.setSite('ula')")
    E("(()=>{const db=CMIS.S.db; db.whMM['ULA-ANNEX|CH-1005']=[500,600];})()")
    E("(()=>{const db=CMIS.S.db; db.whMM['ULA-MAIN|CH-1005']=[1,2];})()")
    needs = E("CMIS.Q.transferNeeds('ula').filter(n=>n.item==='CH-1005' && n.toWh==='ULA-ANNEX')")
    check('transfer need found for short warehouse', len(needs) >= 1 and needs[0]['fromWh'] == 'ULA-MAIN' and needs[0]['qty'] > 0, needs)
    check('no suggestions between different customers', not E("CMIS.Q.transferNeeds('ula').some(n=>n.fromSite!==n.toSite && n.fromSite!=='slp')"))
    E("CMIS.A.go('transfers')"); pg.wait_for_timeout(200)
    pg.click('.tabs button:has-text("Suggested transfers")'); pg.wait_for_timeout(150)
    n0 = E("CMIS.S.db.transfers.length")
    pg.click('#to-needs tr:has-text("CH-1005") button:has-text("Create transfer")') if pg.locator('#to-needs').count() else pg.click('tr:has-text("CH-1005") button:has-text("Create transfer")')
    pg.wait_for_timeout(200)
    check('create transfer opens prefilled', pg.locator('.dialog').count() == 1 and 'ULA-ANNEX' in pg.locator('.dialog select').nth(1).input_value())
    pg.locator('.dialog tbody tr').first.locator('select').nth(1).select_option(index=1)
    pg.click('.dialog button:has-text("Create transfer")')
    pg.wait_for_timeout(200)
    check('suggested transfer saved as a draft TO', E("CMIS.S.db.transfers.length") == n0 + 1, E("CMIS.S.db.transfers.length"))

    # 9 every screen still renders at every site
    for site in ['ula', 'chi', 'mxl', 'slp', 'std', 'boe', 'gm']:
        E(f"CMIS.A.setSite('{site}')")
        for k in E("CMIS.NAV.flatMap(g => g.items)"):
            if E(f"CMIS.screenOpen('{k}')"):
                E(f"CMIS.A.go('{k}')"); pg.wait_for_timeout(40)
    check('no page errors', not errs, errs[:5])
    b.close()

print(f'PASS {len(passes)}  FAIL {len(fails)}')
for f in fails: print('FAIL', f)
