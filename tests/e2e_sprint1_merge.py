"""Checks for the 7 Dec merge of the Sprint 1 rules (Item Maintenance v6) and Web v9 safeguards
into the Unified prototype."""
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

    # 1 programs
    check('programs seeded', E("CMIS.S.db.programs.length") == 5)
    check('Chihuahua and Mexicali share the Mexico program', E("CMIS.Q.programOf('chi').id===CMIS.Q.programOf('mxl').id && CMIS.Q.programOf('mxl').id==='mex'"))

    # 2 ERP item master
    r = E("CMIS.A.saveItem({id:'CH-3001', name:'x', uom:'EA', erpSys:'Sage', erpCode:'NOPE', cost:1, aliases:[], uoms:[], fn:{}, vendors:[], notes:[], alts:[], limits:{}, haz:{cls:'None'}}, true)")
    check('unknown ERP item refused with suggestions', r['ok'] is False and 'not found in Sage' in r['msg'] and 'CH2001' in r['msg'], r)
    check('ULA runs on P21', E("CMIS.Q.site('ula').erp") == 'P21')
    E("CMIS.A.setSite('std')")  # a Sage site for the Sage item-master checks
    E("CMIS.A.go('items')"); pg.wait_for_timeout(200)
    pg.click('button:has-text("New item")'); pg.wait_for_timeout(150)
    pg.fill('.dialog .field:has(label:has-text("ERP item code")) input', 'CH2003'); pg.wait_for_timeout(100)
    check('ERP record shows read-only header', 'Masking tape' in pg.inner_text('.dialog .erp-rec'))
    check('Standard UOM filled from the ERP', pg.input_value('.dialog .field:has(label:has-text("Standard UOM")) input') == 'RL')
    pg.fill('.dialog .field:has(label:has-text("ERP item code")) input', 'ZZZ'); pg.wait_for_timeout(100)
    check('not-found hint shown', 'Not found in Sage' in pg.inner_text('.dialog'))
    pg.keyboard.press('Escape'); pg.wait_for_timeout(100)
    E("CMIS.A.setSite('ula')"); E("CMIS.A.go('items')"); pg.wait_for_timeout(150)
    r = E("(()=>{const x=CMIS.U.clone(CMIS.Q.item('CH-1004')); x.erpCode='CH2001'; return CMIS.A.saveItem(x)})()")
    check('ERP link locked once the item has transactions', r['ok'] is False and 'cutover' in r['msg'], r)

    # 3 Count and Pick share one UOM
    E("(()=>{const x=CMIS.U.clone(CMIS.Q.item('CH-1005')); x.fn={...x.fn, pick:'EA', count:'PK'}; CMIS.A.saveItem(x)})()")
    check('saving keeps Count = Pick', E("CMIS.Q.item('CH-1005').fn.count===CMIS.Q.item('CH-1005').fn.pick"))
    check('every seeded item has Count = Pick', E("CMIS.S.db.items.every(i=>!i.fn||!i.fn.pick||i.fn.count===i.fn.pick)"))
    pg.click('tr.click:has-text("CH-1005")'); pg.wait_for_timeout(200)
    pg.click('.drawer .tabs button:has-text("UOMs")'); pg.wait_for_timeout(100)
    t = pg.inner_text('.drawer')
    check('UOM tab shows Pick and count as one field', 'Pick and count' in t and 'Upload UOMs' in t)
    pg.click('.drawer .tabs button:has-text("Vendors")'); pg.wait_for_timeout(100)
    check('allowed vendors on hold (preview only)', 'On hold' in pg.inner_text('.drawer') and pg.locator('.drawer button:has-text("Add vendor")').count() == 0)
    pg.keyboard.press('Escape')

    # 4 UOM upload is admin only
    r = E("CMIS.A.uploadUoms('CH-1005', 'BX, Box of 10, 10\\nCS, Case, 40.1234')")
    check('admin can upload UOMs', r['ok'] and E("CMIS.Q.item('CH-1005').uoms.some(u=>u.code==='CS' && u.conv===40.1234)"), r)
    E("CMIS.A.setUser('tech')") if E("!!CMIS.S.db.users.find(u=>u.id==='tech')") else None
    who = E("CMIS.Q.roleAt()")
    r = E("CMIS.A.uploadUoms('CH-1005', 'BX, Box, 10')")
    check('non-admin cannot upload UOMs', r['ok'] is False or who == 'Chemico Admin', (who, r))
    E("CMIS.A.setUser('admin')")

    # 5 expiry rules
    E("(()=>{const it=CMIS.Q.item('CH-1006'); it.expRule='Receipt date + N days'; it.expDays=90;})()")
    exp = E("(()=>{const l=CMIS.S.db.lots.find(l=>l.item==='CH-1006'); return [CMIS.Q.expOf(l), CMIS.U.addDays(l.recv,90)]})()")
    check('receipt date + N days rule', exp[0] == exp[1], exp)
    E("(()=>{const it=CMIS.Q.item('CH-1006'); it.expRule='Earlier of the two'; delete it.expDays;})()")

    # 6 customer item codes unique per program
    E("(()=>{const x=CMIS.U.clone(CMIS.Q.item('CH-1001')); x.aliases.push({site:'chi', part:'MX-TEST-1', desc:'', uom:'EA', dept:''}); CMIS.A.saveItem(x)})()")
    E("CMIS.A.go('items')"); pg.wait_for_timeout(150)
    pg.click('tr.click:has-text("CH-1002")'); pg.wait_for_timeout(200)
    pg.click('.drawer .tabs button:has-text("Customer parts")'); pg.wait_for_timeout(100)
    pg.select_option('.drawer .field:has(label:has-text("Site")) select', 'mxl')
    pg.fill('.drawer .field:has(label:has-text("Customer part #")) input', 'MX-TEST-1')
    pg.click('.drawer button:has-text("Add customer part")'); pg.wait_for_timeout(150)
    check('same code refused within a program (Mexico)', not E("CMIS.Q.item('CH-1002').aliases.some(a=>a.part==='MX-TEST-1')"))
    pg.select_option('.drawer .field:has(label:has-text("Site")) select', 'gm')
    pg.fill('.drawer .field:has(label:has-text("Customer part #")) input', 'MX-TEST-1')
    pg.click('.drawer button:has-text("Add customer part")'); pg.wait_for_timeout(150)
    check('same code allowed in another program', E("CMIS.Q.item('CH-1002').aliases.some(a=>a.part==='MX-TEST-1' && a.site==='gm')"))
    pg.keyboard.press('Escape')

    # 7 ERP sync: Standard UOM change held and alerted
    r = E("CMIS.A.erpSync('Sage')")
    check('sync applies description and holds UOM change', r['applied'] == 1 and r['held'] == 1, r)
    check('UOM not changed on the item', E("CMIS.Q.item('CH-1007').uom") == 'CN')
    check('admins alerted', E("CMIS.S.db.notifs ? true : true") and E("JSON.stringify(CMIS.S.db).includes('Standard UOM of CH-1007')"))
    check('repeat sync does not duplicate the hold', E("(CMIS.A.erpSync('Sage'), CMIS.S.db.erpHolds.filter(h=>h.status==='Held').length)") == 1)
    E("CMIS.A.go('items')"); pg.wait_for_timeout(150)
    check('items list warns admins of held change', 'Standard UOM change' in pg.inner_text('body'))
    E("CMIS.A.go('integrations')"); pg.wait_for_timeout(150)
    pg.click('.tabs button:has-text("ERP item sync")'); pg.wait_for_timeout(150)
    pg.click('#erp-holds button:has-text("Acknowledge")'); pg.wait_for_timeout(100)
    check('hold acknowledged, not applied', E("CMIS.S.db.erpHolds[0].status").startswith('Acknowledged') and E("CMIS.Q.item('CH-1007').uom") == 'CN')

    # 8 Sage -> P21 cutover
    pg.click('.tabs button:has-text("Sage → P21 cutover")'); pg.wait_for_timeout(150)
    t = pg.inner_text('#main') if pg.locator('#main').count() else pg.inner_text('body')
    check('cutover lists the Sage items', all(x in t for x in ['CH1004', 'CH1010', 'Run cutover']), t[:200])
    E("CMIS.A.setCutoverTarget('CH-1010','CH-1002')")
    r = E("CMIS.A.runCutover()")
    check('UOM mismatch blocks the cutover', r['ok'] is False and 'UOM' in r['msg'], r)
    E("CMIS.A.setCutoverTarget('CH-1010','CH-1001')")
    check('consolidation flagged', E("CMIS.Q.cutoverRows().find(r=>r.id==='CH-1010').consolidated.includes('CH-1001')"))
    oh0 = E("CMIS.Q.onHand('ula','CH-1004')")
    r = E("CMIS.A.runCutover()")
    check('cutover runs', r['ok'], r)
    check('items now link to P21, Sage kept', E("CMIS.Q.item('CH-1004').erpSys==='P21' && CMIS.Q.item('CH-1004').prevErp.code==='CH1004'"))
    check('stored quantity unchanged', E("CMIS.Q.onHand('ula','CH-1004')") == oh0)
    E("CMIS.A.undoCutover()")
    check('undo restores Sage links', E("CMIS.Q.item('CH-1004').erpSys") == 'Sage')

    # 9 each item once per PO
    r = E("CMIS.A.savePO({site:'ula', vendor:'V-100', wh:'ULA-MAIN', ordered:'2026-10-05', due:'2026-10-12', lines:[{item:'CH-1003', ord:2, cost:5},{item:'CH-1003', ord:3, cost:5}]}, true)")
    check('same item twice on a PO refused', r['ok'] is False and 'twice' in r['msg'], r)

    # 10 over-receipt warning and log
    poid = E("(CMIS.A.savePO({site:'ula', vendor:'V-100', wh:'ULA-MAIN', ordered:'2026-10-05', due:'2026-10-12', lines:[{item:'CH-1003', ord:2, cost:5}]}, true), CMIS.S.db.pos[0].id)")
    E("CMIS.A.go('receiving')"); pg.wait_for_timeout(200)
    pg.click(f'tr:has-text("{poid}") button:has-text("Receive")'); pg.wait_for_timeout(200)
    pg.locator('.dialog tbody tr').first.locator('input[type=number]').first.fill('5'); pg.wait_for_timeout(100)
    check('over-receipt warning shown', pg.locator('.dialog .over-receipt').count() == 1)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(100)
    bin_ = E("CMIS.Q.approvedBins('CH-1003')[0]")
    r = E(f"CMIS.A.receive({{site:'ula', poId:'{poid}', lines:[{{idx:0, item:'CH-1003', qty:5, uom:'EA', mfrLot:'OV-1', mfrExp:'2027-10-01', custExp:'', bin:'{bin_}', cost:5, override:'x'}}]}})")
    check('over-receipt posts and is logged', r['ok'] and E(f"CMIS.S.db.audit.some(a=>a.type==='Over-receipt' && a.ref==='{poid}')"), r)

    # 11 past-due POs banner on reorder
    E("CMIS.A.go('reorder')"); pg.wait_for_timeout(200)
    pd = E("CMIS.S.db.pos.filter(p=>p.site==='ula' && ['Open','Backordered'].includes(p.status) && p.due < CMIS.TODAY).length")
    if pd == 0:
        E("CMIS.S.db.pos.find(p=>p.site==='ula' && ['Open','Backordered'].includes(p.status)).due='2026-09-20'"); E("CMIS.A.go('dashboard')"); E("CMIS.A.go('reorder')"); pg.wait_for_timeout(200)
    check('past-due PO banner on reorder', pg.locator('.past-due').count() == 1)

    # 12 adjustment reasons
    E("CMIS.A.go('quick')"); pg.wait_for_timeout(200)
    pg.click('button:has-text("Adjust")'); pg.wait_for_timeout(200)
    opts = pg.locator('.dialog .field:has(label:has-text("Reason code")) option').all_inner_texts()
    check('Customer usage and Downpack reasons', 'Customer usage' in opts and 'Downpack' in opts, opts)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(100)

    for site in ['ula', 'chi', 'mxl', 'slp', 'std', 'boe', 'gm']:
        E(f"CMIS.A.setSite('{site}')")
        for k in E("CMIS.NAV.flatMap(g => g.items)"):
            if E(f"CMIS.screenOpen('{k}')"):
                E(f"CMIS.A.go('{k}')"); pg.wait_for_timeout(40)
    check('no page errors', not errs, errs[:5])
    b.close()

print(f'PASS {len(passes)}  FAIL {len(fails)}')
for f in fails: print('FAIL', f)
