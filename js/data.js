/* CMIS unified prototype — demo data.
   Starts from the web v8 prototype's data (same sites, people, items, orders) and adds what the
   FlowTrac logic and the client requirements need: system lots, decimal quantities, bin
   structure, kits, UOMs, vendors, customers, cost centers, transfer orders, jobs, ERP queue. */
(function () {
  const CMIS = window.CMIS;
  const U = CMIS.U;

  CMIS.seed = function seed() {
    /* ── Sites, warehouses, departments ───────────────────────────── */
    const sites = [
      { id: 'ula', name: 'ULA · Decatur', short: 'ULA', kind: 'Aerospace', erp: 'P21', wh: ['ULA-MAIN', 'ULA-ANNEX'], cust: 'ULA Decatur Operations', depts: ['Machining', 'Paint', 'Assembly'], cp: 'ULA-PN-', prefix: 'ULA' },
      { id: 'chi', name: 'Mexico Customer · Chihuahua', short: 'Chihuahua', kind: 'Mexico Customer', erp: 'P21', wh: ['CHI-01'], cust: 'Chihuahua Plant', depts: ['Paint Line 1', 'Paint Line 2', 'Maintenance'], cp: 'CHI-', prefix: 'CHI' },
      { id: 'mxl', name: 'Mexico Customer · Mexicali', short: 'Mexicali', kind: 'Mexico Customer', erp: 'P21', wh: ['MXL-01'], cust: 'Mexicali Plant', depts: ['Assembly', 'Quality', 'Maintenance'], cp: 'MXL-', prefix: 'MXL' },
      { id: 'slp', name: 'SLP Warehouse · San Luis Potosí', short: 'SLP', kind: 'Chemico Warehouse · Mexico', erp: 'P21', wh: ['SLP-01'], cust: 'Chemico Mexico (internal)', depts: ['Receiving', 'Shipping'], cp: 'SLP-', prefix: 'SLP' },
      { id: 'std', name: 'Standard Site (demo)', short: 'Standard', kind: 'Standard Site', erp: 'Sage', wh: ['STD-WH1'], cust: 'Demo Customer', depts: ['Production', 'Maintenance'], cp: 'DEM-', prefix: 'STD' },
      { id: 'boe', name: 'Boeing St. Louis', short: 'Boeing', kind: 'Aerospace · pilot', erp: 'Sage', wh: ['BOE-STL'], cust: 'Boeing St. Louis', depts: ['Final Assembly', 'Sealing', 'Composites'], cp: 'BAC-', prefix: 'BOE' },
      { id: 'gm', name: 'GM · Wentzville', short: 'Wentzville', kind: 'Automotive · GM', erp: 'Sage', wh: ['WZV-01'], cust: 'GM Wentzville Assembly', depts: ['Paint Shop', 'Body Shop', 'General Assembly', 'Maintenance'], cp: 'GM-', prefix: 'WZV' },
    ];
    const warehouses = [
      { id: 'ULA-MAIN', site: 'ula', name: 'ULA main stores', type: 'Customer site' },
      { id: 'ULA-ANNEX', site: 'ula', name: 'ULA annex (Building 4)', type: 'Customer site' },
      { id: 'CHI-01', site: 'chi', name: 'Chihuahua plant stores', type: 'Customer site' },
      { id: 'MXL-01', site: 'mxl', name: 'Mexicali plant stores', type: 'Customer site' },
      { id: 'SLP-01', site: 'slp', name: 'San Luis Potosí distribution', type: 'Chemico warehouse' },
      { id: 'STD-WH1', site: 'std', name: 'Demo warehouse', type: 'Customer site' },
      { id: 'BOE-STL', site: 'boe', name: 'Boeing St. Louis crib', type: 'Customer site' },
      { id: 'WZV-01', site: 'gm', name: 'Wentzville chemical crib', type: 'Customer site' },
    ];
    const costCenters = {
      ula: [{ code: 'CC-4410', name: 'Machining' }, { code: 'CC-4420', name: 'Paint' }, { code: 'CC-4430', name: 'Assembly' }],
      chi: [{ code: 'CHI-PL1', name: 'Paint Line 1' }, { code: 'CHI-PL2', name: 'Paint Line 2' }, { code: 'CHI-MNT', name: 'Maintenance' }],
      mxl: [{ code: 'MXL-ASM', name: 'Assembly' }, { code: 'MXL-QA', name: 'Quality' }, { code: 'MXL-MNT', name: 'Maintenance' }],
      slp: [{ code: 'SLP-OPS', name: 'Operations' }],
      std: [{ code: 'DEM-100', name: 'Production' }, { code: 'DEM-200', name: 'Maintenance' }],
      boe: [{ code: 'BOE-FA', name: 'Final Assembly' }, { code: 'BOE-SL', name: 'Sealing' }, { code: 'BOE-CM', name: 'Composites' }],
      gm: [{ code: 'GM-PS', name: 'Paint Shop' }, { code: 'GM-BS', name: 'Body Shop' }, { code: 'GM-GA', name: 'General Assembly' }, { code: 'GM-MT', name: 'Maintenance' }],
    };

    /* ── Vendors and customers ────────────────────────────────────── */
    const vendors = [
      { id: 'V-100', name: 'Gulf Coast Industrial Supply', erp: 'Sage V-2210', contact: 'orders@gulfcoast.example', phone: '+1 251 555 0140', terms: 'Net 30', lead: 5, active: true },
      { id: 'V-110', name: 'Northline Distributors', erp: 'Sage V-1880', contact: 'po@northline.example', phone: '+1 314 555 0122', terms: 'Net 30', lead: 4, active: true },
      { id: 'V-120', name: 'Midwest Coatings Supply', erp: 'Sage V-3015', contact: 'sales@midwestcoat.example', phone: '+1 636 555 0190', terms: 'Net 45', lead: 7, active: true },
      { id: 'V-130', name: 'Norte Industrial Supply', erp: 'P21 V-0412', contact: 'ventas@norte.example', phone: '+52 614 555 0101', terms: 'Net 30', lead: 6, active: true },
      { id: 'V-140', name: 'Baja Chemical Distribution', erp: 'P21 V-0388', contact: 'pedidos@bajachem.example', phone: '+52 686 555 0177', terms: 'Net 30', lead: 6, active: true },
    ];
    const customers = [
      { id: 'C-ULA', name: 'ULA Decatur Operations', site: 'ula', erp: 'P21 C-1001', billTo: 'Decatur, AL', contact: 'stores@ula.example', active: true },
      { id: 'C-CHI', name: 'Chihuahua Plant', site: 'chi', erp: 'P21 C-2201', billTo: 'Chihuahua, CHH', contact: 'compras@cliente-mx.example', active: true },
      { id: 'C-MXL', name: 'Mexicali Plant', site: 'mxl', erp: 'P21 C-2202', billTo: 'Mexicali, BC', contact: 'compras@cliente-mx.example', active: true },
      { id: 'C-DEM', name: 'Demo Customer', site: 'std', erp: 'Sage C-9000', billTo: 'Demo', contact: 'demo@example.com', active: true },
      { id: 'C-BOE', name: 'Boeing St. Louis', site: 'boe', erp: 'Sage C-1300', billTo: 'St. Louis, MO', contact: 'crib@boeing.example', active: true },
      { id: 'C-GM', name: 'GM Wentzville Assembly', site: 'gm', erp: 'Sage C-1500', billTo: 'Wentzville, MO', contact: 'chem@gm.example', active: true },
    ];

    /* ── Items (ERP item master + CMIS fields) ────────────────────── */
    const I = (o) => { const x = { status: 'Active', lotReq: true, expReq: true, serial: false, kit: false, comps: [], aliases: [], alts: [], notes: [], limits: {}, ownership: 'Stock', ownedBy: '', ...o }; x.trackBy = x.trackBy || (x.serial ? 'Serial' : x.lotReq ? 'Lot & quantity' : 'Quantity only'); if (x.fn && x.fn.pick) x.fn.count = x.fn.pick; return x; };
    const items = [
      I({ id: 'CH-1001', name: 'Two-part epoxy adhesive 50 ml', uom: 'EA', erpSys: 'Sage', erpCode: 'CH1001', mfr: 'Henkel', mpn: 'EA-9394-50', barcode: '0084910001001', container: 'Dual cartridge', size: '50 ml', haz: { cls: 'Irritant', un: '—', signal: 'Warning', sds: 'SDS-1001 rev 4', sdsDate: '2026-02-11' }, shelf: 12, cost: 31.4, price: 38, cat: 'Adhesives', storage: 'Cold storage 2–8 °C', expRule: 'Earlier of the two', vendors: [{ v: 'V-100', primary: true, uom: 'EA' }, { v: 'V-110', primary: false, uom: 'EA' }], uoms: [{ code: 'EA', name: 'Each', conv: 1 }, { code: 'BX10', name: 'Box of 10', conv: 10 }], fn: { pick: 'EA', receive: 'BX10', count: 'EA', issue: 'EA' } }),
      I({ id: 'CH-1002', name: 'Isopropyl alcohol 99% 1 gal', uom: 'GAL', erpSys: 'Sage', erpCode: 'CH1002', mfr: 'Avantor', mpn: 'IPA99-1G', barcode: '0084910001002', container: 'Metal can', size: '1 gal', haz: { cls: 'Flammable · Class 3', un: 'UN1219', signal: 'Danger', sds: 'SDS-1002 rev 7', sdsDate: '2025-11-03' }, shelf: 36, cost: 19.8, price: 24, cat: 'Solvents', storage: 'Flammable cabinet', expRule: 'Manufacturer expiration', vendors: [{ v: 'V-110', primary: true, uom: 'GAL' }], uoms: [{ code: 'GAL', name: 'Gallon', conv: 1 }, { code: 'QT', name: 'Quart', conv: 0.25 }, { code: 'CS4', name: 'Case of 4 gal', conv: 4 }], fn: { pick: 'GAL', receive: 'CS4', count: 'GAL', issue: 'QT' } }),
      I({ id: 'CH-1003', name: 'Polysulfide sealant 6 oz cartridge', uom: 'EA', erpSys: 'Sage', erpCode: 'CH1003', mfr: 'PPG Aerospace', mpn: 'PR-1776M-B2', barcode: '0084910001003', container: 'Semkit cartridge', size: '6 oz', haz: { cls: 'Irritant', un: '—', signal: 'Warning', sds: 'SDS-1003 rev 2', sdsDate: '2026-04-20' }, shelf: 12, cost: 39.1, price: 46, cat: 'Sealants', storage: 'Cold storage 2–8 °C', expRule: 'Customer expiration', vendors: [{ v: 'V-100', primary: true, uom: 'EA' }], uoms: [{ code: 'EA', name: 'Each', conv: 1 }, { code: 'CS12', name: 'Case of 12', conv: 12 }], fn: { pick: 'EA', receive: 'CS12', count: 'EA', issue: 'EA' } }),
      I({ id: 'CH-1004', name: 'Primer, epoxy, 1 qt', uom: 'QT', erpSys: 'Sage', erpCode: 'CH1004', mfr: 'Akzo Nobel', mpn: '10P20-44', barcode: '0084910001004', container: 'Metal can', size: '1 qt', haz: { cls: 'Flammable · Class 3', un: 'UN1263', signal: 'Danger', sds: 'SDS-1004 rev 5', sdsDate: '2025-08-14' }, shelf: 12, cost: 61, price: 72, cat: 'Coatings', storage: 'Flammable cabinet', expRule: 'Earlier of the two', vendors: [{ v: 'V-120', primary: true, uom: 'QT' }], uoms: [{ code: 'QT', name: 'Quart', conv: 1 }, { code: 'GAL', name: 'Gallon', conv: 4 }], fn: { pick: 'QT', receive: 'QT', count: 'QT', issue: 'QT' } }),
      I({ id: 'CH-1005', name: 'Solvent wipes, 100 ct', uom: 'PK', erpSys: 'Sage', erpCode: 'CH1005', mfr: 'Berkshire', mpn: 'SW-100', barcode: '0084910001005', container: 'Canister', size: '100 ct', haz: { cls: 'Flammable solid', un: 'UN1325', signal: 'Warning', sds: 'SDS-1005 rev 1', sdsDate: '2024-12-01' }, shelf: 24, cost: 15.2, price: 19, cat: 'Wipes', storage: 'Flammable cabinet', expRule: 'Manufacturer expiration', vendors: [{ v: 'V-110', primary: true, uom: 'PK' }], uoms: [{ code: 'PK', name: 'Pack', conv: 1 }, { code: 'CS6', name: 'Case of 6', conv: 6 }], fn: { pick: 'PK', receive: 'CS6', count: 'PK', issue: 'PK' } }),
      I({ id: 'CH-1006', name: 'Threadlocker, medium strength 50 ml', uom: 'EA', erpSys: 'Sage', erpCode: 'CH1006', mfr: 'Loctite', mpn: '243-50', barcode: '0084910001006', container: 'Bottle', size: '50 ml', haz: { cls: 'None', un: '—', signal: '—', sds: 'SDS-1006 rev 3', sdsDate: '2026-01-09' }, shelf: 24, cost: 17.5, price: 21, cat: 'Adhesives', storage: 'Shelf', expRule: 'Manufacturer expiration', vendors: [{ v: 'V-100', primary: true, uom: 'EA' }], uoms: [{ code: 'EA', name: 'Each', conv: 1 }, { code: 'CS12', name: 'Case of 12', conv: 12 }], fn: { pick: 'EA', receive: 'CS12', count: 'EA', issue: 'EA' } }),
      I({ id: 'CH-1007', name: 'Corrosion inhibitor aerosol 12 oz', uom: 'CN', erpSys: 'Sage', erpCode: 'CH1007', mfr: 'LPS', mpn: 'LPS3-12', barcode: '0084910001007', container: 'Aerosol can', size: '12 oz', haz: { cls: 'Aerosol · Div 2.1', un: 'UN1950', signal: 'Danger', sds: 'SDS-1007 rev 6', sdsDate: '2025-06-30' }, shelf: 36, cost: 12.9, price: 16, cat: 'Lubricants', storage: 'Aerosol cage', expRule: 'Manufacturer expiration', vendors: [{ v: 'V-110', primary: true, uom: 'CN' }], uoms: [{ code: 'CN', name: 'Can', conv: 1 }, { code: 'CS12', name: 'Case of 12', conv: 12 }], fn: { pick: 'CN', receive: 'CS12', count: 'CN', issue: 'CN' } }),
      I({ id: 'CH-1008', name: 'Coolant concentrate, semi-synthetic', uom: 'GAL', erpSys: 'P21', erpCode: 'CH-1008', mfr: 'Master Fluid Solutions', mpn: 'TRIM-SC520', barcode: '0084910001008', container: 'Drum', size: '55 gal', haz: { cls: 'None', un: '—', signal: 'Warning', sds: 'SDS-1008 rev 2', sdsDate: '2026-03-05' }, shelf: 24, cost: 14.25, price: 18.5, cat: 'Coolants', storage: 'Floor', expRule: 'Manufacturer expiration', vendors: [{ v: 'V-130', primary: true, uom: 'GAL' }], uoms: [{ code: 'GAL', name: 'Gallon', conv: 1 }, { code: 'DR55', name: 'Drum 55 gal', conv: 55 }, { code: 'L', name: 'Litre', conv: 0.2642 }], fn: { pick: 'GAL', receive: 'DR55', count: 'GAL', issue: 'L' } }),
      I({ id: 'CH-1010', name: 'Static mixing nozzle', uom: 'EA', erpSys: 'Sage', erpCode: 'CH1010', mfr: 'Sulzer', mpn: 'MBH-06-16', barcode: '0084910001010', container: 'Bag', size: '1 ea', haz: { cls: 'None', un: '—', signal: '—', sds: '—', sdsDate: '' }, shelf: 0, cost: 0.85, price: 1.2, cat: 'Accessories', storage: 'Shelf', expRule: 'None', lotReq: false, expReq: false, vendors: [{ v: 'V-100', primary: true, uom: 'EA' }], uoms: [{ code: 'EA', name: 'Each', conv: 1 }, { code: 'BG50', name: 'Bag of 50', conv: 50 }], fn: { pick: 'EA', receive: 'BG50', count: 'EA', issue: 'EA' } }),
      I({ id: 'CH-1009', name: 'Sealant kit · 4 cartridges + 4 nozzles', uom: 'KT', erpSys: 'Sage', erpCode: 'CH1009', mfr: 'Chemico', mpn: 'KIT-1003-4', barcode: '0084910001009', container: 'Kit box', size: '4 + 4', haz: { cls: 'Irritant', un: '—', signal: 'Warning', sds: 'SDS-1003 rev 2', sdsDate: '2026-04-20' }, shelf: 12, cost: 160, price: 192, cat: 'Kits', storage: 'Cold storage 2–8 °C', expRule: 'Earliest component', kit: true, comps: [{ item: 'CH-1003', qty: 4 }, { item: 'CH-1010', qty: 4 }], vendors: [], uoms: [{ code: 'KT', name: 'Kit', conv: 1 }], fn: { pick: 'KT', receive: 'KT', count: 'KT', issue: 'KT' } }),
      I({ id: 'CH-1012', name: 'Isopropyl alcohol 99% 1 qt (repacked)', uom: 'QT', erpSys: 'Sage', erpCode: 'CH1012', mfr: 'Avantor · repacked by Chemico', mpn: 'IPA99-1G', barcode: '0084910001012', container: 'Squeeze bottle', size: '1 qt', haz: { cls: 'Flammable · Class 3', un: 'UN1219', signal: 'Danger', sds: 'SDS-1002 rev 7', sdsDate: '2025-11-03' }, shelf: 36, cost: 5.6, price: 7.5, cat: 'Solvents', storage: 'Flammable cabinet', expRule: 'Inherited from parent lot', packOf: { item: 'CH-1002', factor: 4 }, vendors: [], uoms: [{ code: 'QT', name: 'Quart', conv: 1 }], fn: { pick: 'QT', receive: 'QT', count: 'QT', issue: 'QT' } }),
      I({ id: 'CH-1011', name: 'Frozen sealant syringe 3 cc (serialized)', uom: 'EA', erpSys: 'Sage', erpCode: 'CH1011', mfr: 'PPG Aerospace', mpn: 'PR-1782-B1/2-3CC', barcode: '0084910001011', container: 'Pre-filled syringe', size: '3 cc', haz: { cls: 'Irritant', un: '—', signal: 'Warning', sds: 'SDS-1011 rev 1', sdsDate: '2026-05-15' }, shelf: 2, cost: 22, price: 27.5, cat: 'Sealants', storage: 'Freezer −40 °C', expRule: 'Manufacturer expiration', serial: true, vendors: [{ v: 'V-100', primary: true, uom: 'EA' }], uoms: [{ code: 'EA', name: 'Each', conv: 1 }], fn: { pick: 'EA', receive: 'EA', count: 'EA', issue: 'EA' } }),
    ];
    // Customer part numbers (aliases)
    const alias = (site, item, part, desc, uom, dept) => items.find((i) => i.id === item).aliases.push({ site, part, desc, uom, dept });
    alias('ula', 'CH-1003', 'ULA-PN-77120', 'Sealant, fuel tank, class B', 'EA', 'Assembly');
    alias('ula', 'CH-1004', 'ULA-PN-55031', 'Primer, corrosion resistant', 'QT', 'Paint');
    alias('ula', 'CH-1002', 'ULA-PN-11007', 'IPA cleaning solvent', 'GAL', 'Machining');
    alias('boe', 'CH-1003', 'BAC5010-T2', 'Sealant, BMS 5-26 type II', 'EA', 'Sealing');
    alias('boe', 'CH-1011', 'BAC5010-T81', 'Sealant syringe BMS 5-45', 'EA', 'Sealing');
    alias('gm', 'CH-1005', 'GM-9984412', 'Wipe, solvent pre-paint', 'PK', 'Paint Shop');
    alias('chi', 'CH-1004', 'CHI-PR-004', 'Primer epóxico', 'QT', 'Paint Line 2');

    /* ── Bins (area / section / level / position + barcode) ───────── */
    const bins = [];
    const B = (site, wh, code, type, extra = {}) => {
      const parts = code.split('-');
      bins.push({ site, wh, code, area: parts[0] || '', section: parts[1] || '', level: parts[2] || '', pos: parts[3] || '', barcode: `B~${wh}~${code}`, type, dept: '', cc: '', tags: {}, active: true, ...extra });
    };
    const ulaType = { 'A-01-01': 'Flammable cabinet', 'A-01-02': 'Flammable cabinet', 'A-02-01': 'Flammable cabinet', 'A-02-02': 'Flammable cabinet', 'A-02-03': 'Flammable cabinet', 'A-02-05': 'Aerosol cage', 'A-02-06': 'Aerosol cage', 'A-03-01': 'Cold storage', 'A-03-02': 'Cold storage', 'A-03-03': 'Cold storage', 'A-03-04': 'Cold storage' };
    for (let z = 1; z <= 3; z++) for (let b = 1; b <= 6; b++) {
      const code = `A-0${z}-0${b}`;
      B('ula', 'ULA-MAIN', code, ulaType[code] || 'Shelf', { dept: sites[0].depts[z - 1], cc: costCenters.ula[z - 1].code });
    }
    ['N-01-01', 'N-01-02', 'N-02-01'].forEach((c, i) => B('ula', 'ULA-ANNEX', c, i === 0 ? 'Flammable cabinet' : 'Shelf', { dept: 'Assembly', cc: 'CC-4430' }));
    const gtypes = ['Flammable cabinet', 'Shelf', 'Shelf', 'Aerosol cage'];
    ['R1-01', 'R1-02', 'R1-03', 'R1-04', 'R2-01', 'R2-02', 'R2-03', 'R2-04'].forEach((c, i) => B('chi', 'CHI-01', c, gtypes[i % 4]));
    ['B-01', 'B-02', 'B-03', 'B-04', 'B-05', 'B-06', 'B-07', 'B-08'].forEach((c, i) => B('mxl', 'MXL-01', c, gtypes[i % 4]));
    ['W1-01', 'W1-02', 'W1-03', 'W1-04', 'W2-01', 'W2-02', 'W2-03', 'W2-04'].forEach((c, i) => B('slp', 'SLP-01', c, gtypes[i % 4]));
    ['S-01', 'S-02', 'S-03', 'S-04', 'S-05', 'S-06'].forEach((c, i) => B('std', 'STD-WH1', c, gtypes[i % 4]));
    [['WZ-C01', 'Paint Shop'], ['WZ-C02', 'Paint Shop'], ['WZ-C03', 'Body Shop'], ['WZ-C04', 'Body Shop'], ['WZ-C05', 'General Assembly'], ['WZ-C06', 'General Assembly'], ['WZ-C07', 'Maintenance'], ['WZ-C08', 'Maintenance']].forEach(([c, d], i) =>
      B('gm', 'WZV-01', c, i % 2 ? 'Shelf' : 'Flammable cabinet', { dept: d, cc: costCenters.gm.find((x) => x.name === d).code })
    );
    // Boeing: point-of-use bins with tags
    [['FA-01-01', 'Final Assembly', 'Shelf', { pou: 'Line 4 · Station 12', shop: 'Wing join', rfid: 'E280-1160-6000-0209-01' }], ['FA-01-02', 'Final Assembly', 'Flammable cabinet', { pou: 'Line 4 · Station 14', shop: 'Wing join', rfid: 'E280-1160-6000-0209-02' }], ['SL-01-01', 'Sealing', 'Freezer', { pou: 'Seal cell 2', shop: 'Fuel tank sealing', rfid: 'E280-1160-6000-0209-11', temp: '−40 °C' }], ['SL-01-02', 'Sealing', 'Cold storage', { pou: 'Seal cell 2', shop: 'Fuel tank sealing', rfid: 'E280-1160-6000-0209-12', temp: '2–8 °C' }], ['CM-01-01', 'Composites', 'Shelf', { pou: 'Layup room A', shop: 'Composites', rfid: 'E280-1160-6000-0209-21' }]].forEach(([c, d, t, tags]) =>
      B('boe', 'BOE-STL', c, t, { dept: d, cc: costCenters.boe.find((x) => x.name === d).code, tags })
    );
    // Every warehouse gets the three hold / staging bins
    warehouses.forEach((w) => {
      B(w.site, w.id, w.id === 'ULA-ANNEX' ? 'NQ-01' : 'Q-01', 'Quarantine / inspection');
      B(w.site, w.id, w.id === 'ULA-ANNEX' ? 'NX-01' : 'X-01', 'Expired / waste staging');
      B(w.site, w.id, w.id === 'ULA-ANNEX' ? 'NSTG-01' : 'STG-01', 'Receiving staging');
    });

    /* ── Lots: one system lot per receipt, carrying the manufacturer lot ── */
    const mlots = [
      { m: 'L2603-114', item: 'CH-1001', mfg: '2026-03-02', exp: '2026-10-22', cexp: '2026-10-15', test: '2026-09-01', result: 'Pass' },
      { m: 'L2606-207', item: 'CH-1001', mfg: '2026-06-11', exp: '2027-06-11', cexp: '2027-03-11', test: '2026-06-20', result: 'Pass' },
      { m: 'L2601-033', item: 'CH-1002', mfg: '2026-01-15', exp: '2029-01-15', cexp: '2028-07-15', test: '2026-01-20', result: 'Pass' },
      { m: 'L2511-092', item: 'CH-1003', mfg: '2025-11-03', exp: '2026-10-30', cexp: '', test: '2026-08-20', result: 'Pass' },
      { m: 'L2604-150', item: 'CH-1003', mfg: '2026-04-10', exp: '2027-04-10', cexp: '2027-01-10', test: '2026-04-18', result: 'Pass' },
      { m: 'L2509-061', item: 'CH-1004', mfg: '2025-09-28', exp: '2026-09-28', cexp: '2026-09-28', test: '2026-03-28', result: 'Pass' },
      { m: 'L2607-118', item: 'CH-1004', mfg: '2026-07-02', exp: '2027-07-02', cexp: '2027-04-02', test: '2026-07-09', result: 'Pass' },
      { m: 'L2602-044', item: 'CH-1005', mfg: '2026-02-01', exp: '2028-02-01', cexp: '2027-08-01', test: '', result: 'N/A' },
      { m: 'L2411-171', item: 'CH-1006', mfg: '2024-11-02', exp: '2026-11-02', cexp: '2026-10-02', test: '2026-05-02', result: 'Pass' },
      { m: 'L2608-009', item: 'CH-1007', mfg: '2026-08-01', exp: '2029-08-01', cexp: '', test: '2026-08-05', result: 'Pass' },
      { m: 'MF-24-8812', item: 'CH-1008', mfg: '2026-05-20', exp: '2028-05-20', cexp: '', test: '2026-05-25', result: 'Pass' },
      { m: '—', item: 'CH-1010', mfg: '', exp: '', cexp: '', test: '', result: 'N/A' },
      { m: 'K-2609-01', item: 'CH-1009', mfg: '2026-09-15', exp: '2026-10-30', cexp: '', test: '', result: 'N/A' },
      { m: 'PS-2609-77', item: 'CH-1011', mfg: '2026-09-02', exp: '2026-11-02', cexp: '', test: '2026-09-05', result: 'Pass' },
      { m: 'PS-2607-31', item: 'CH-1011', mfg: '2026-07-01', exp: '2026-09-01', cexp: '', test: '2026-07-04', result: 'Pass' },
    ];
    const lots = [];
    const seq = {};
    const itemOf = (id) => items.find((i) => i.id === id);
    const lotFor = (site, m, recv) => {
      const key = site + '|' + m;
      const ex = lots.find((l) => l.key === key);
      if (ex) return ex.sys;
      const base = mlots.find((x) => x.m === m);
      const pre = sites.find((s) => s.id === site).prefix;
      seq[pre] = (seq[pre] || 100) + 1;
      const sys = `${pre}-${U.pad(seq[pre], 6)}`;
      const it = itemOf(base.item);
      lots.push({ key, sys, site, item: base.item, mfrLot: base.m, mfg: base.mfg, mfrExp: base.exp, custExp: base.cexp, recv: recv || U.addDays(base.mfg || '2026-08-01', 14), test: base.test, result: base.result, cost: it.cost, owner: site === 'slp' ? 'Chemico' : 'Chemico (consigned)', hold: '', serials: [], extra: {} });
      return sys;
    };

    /* ── Inventory (quantities to 4 decimals) ─────────────────────── */
    const inv = [];
    const put = (site, item, bin, m, qty) => {
      const lot = lotFor(site, m);
      inv.push({ site, item, bin, lot, qty: U.r4(qty) });
    };
    put('ula', 'CH-1001', 'A-03-01', 'L2603-114', 6); put('ula', 'CH-1001', 'A-03-02', 'L2606-207', 18);
    put('ula', 'CH-1002', 'A-01-01', 'L2601-033', 12.5); put('ula', 'CH-1002', 'A-01-02', 'L2601-033', 1.75);
    put('ula', 'CH-1003', 'A-03-03', 'L2511-092', 9); put('ula', 'CH-1003', 'A-03-04', 'L2604-150', 24);
    put('ula', 'CH-1004', 'A-02-02', 'L2509-061', 3); put('ula', 'CH-1004', 'A-02-03', 'L2607-118', 10);
    put('ula', 'CH-1005', 'A-01-03', 'L2602-044', 14); put('ula', 'CH-1005', 'A-02-04', 'L2602-044', 4);
    put('ula', 'CH-1006', 'A-01-04', 'L2411-171', 7);
    put('ula', 'CH-1007', 'A-02-05', 'L2608-009', 20); put('ula', 'CH-1007', 'A-02-06', 'L2608-009', 1);
    put('ula', 'CH-1003', 'Q-01', 'L2511-092', 3); put('ula', 'CH-1004', 'X-01', 'L2509-061', 2);
    put('ula', 'CH-1010', 'A-03-05', '—', 120); put('ula', 'CH-1009', 'A-03-06', 'K-2609-01', 3);
    put('ula', 'CH-1002', 'N-01-01', 'L2601-033', 8); put('ula', 'CH-1006', 'N-01-02', 'L2411-171', 12);
    const others = { chi: ['R1-01', 'R1-02', 'R1-03', 'R1-04', 'R2-01', 'R2-02', 'R2-03', 'R2-04'], mxl: ['B-01', 'B-02', 'B-03', 'B-04', 'B-05', 'B-06', 'B-07', 'B-08'], slp: ['W1-01', 'W1-02', 'W1-03', 'W1-04', 'W2-01', 'W2-02', 'W2-03', 'W2-04'], std: ['S-01', 'S-02', 'S-03', 'S-04', 'S-05', 'S-06'], gm: ['WZ-C01', 'WZ-C02', 'WZ-C03', 'WZ-C04', 'WZ-C05', 'WZ-C06', 'WZ-C07', 'WZ-C08'] };
    Object.entries(others).forEach(([sid, bl], k) => {
      items.filter((i) => +i.id.slice(3) <= 1007).forEach((it, i) => {
        const ls = mlots.filter((l) => l.item === it.id);
        const q = [14, 22, 9, 4, 30, 12, 18][(i + k) % 7] + 2 * k + (it.uom === 'GAL' ? 0.5 : 0);
        put(sid, it.id, bl[(i + k) % bl.length], ls[0].m, q);
        if (ls.length > 1) put(sid, it.id, bl[(i + 3 + k) % bl.length], ls[ls.length - 1].m, [6, 11, 8, 5][(i + k) % 4]);
      });
    });
    put('chi', 'CH-1004', 'X-01', 'L2509-061', 2);
    put('chi', 'CH-1008', 'R2-03', 'MF-24-8812', 82.5);
    put('slp', 'CH-1008', 'W2-03', 'MF-24-8812', 330);
    // GM: the GM cabinets hold their items
    put('gm', 'CH-1008', 'WZ-C07', 'MF-24-8812', 41.25);
    // Boeing pilot stock (serialized syringes)
    put('boe', 'CH-1003', 'SL-01-02', 'L2604-150', 36);
    put('boe', 'CH-1006', 'FA-01-01', 'L2411-171', 10);
    put('boe', 'CH-1002', 'FA-01-02', 'L2601-033', 6);
    put('boe', 'CH-1001', 'CM-01-01', 'L2606-207', 12);
    const sl1 = lotFor('boe', 'PS-2609-77');
    const sl2 = lotFor('boe', 'PS-2607-31');
    const serA = ['SN-77-0001', 'SN-77-0002', 'SN-77-0003', 'SN-77-0004', 'SN-77-0005', 'SN-77-0006'];
    const serB = ['SN-31-0040', 'SN-31-0041'];
    lots.find((l) => l.sys === sl1).serials = serA.map((s) => ({ sn: s, bin: 'SL-01-01', status: 'In stock' }));
    lots.find((l) => l.sys === sl2).serials = serB.map((s) => ({ sn: s, bin: 'SL-01-01', status: 'In stock' }));
    inv.push({ site: 'boe', item: 'CH-1011', bin: 'SL-01-01', lot: sl1, qty: 6 });
    inv.push({ site: 'boe', item: 'CH-1011', bin: 'SL-01-01', lot: sl2, qty: 2 });
    // One lot received at $0 to show the cost check (FlowTrac problem)
    // and one on hold to show a lot-level hold
    lots.forEach((l) => delete l.key);
    const holdLot = lots.find((l) => l.site === 'mxl' && l.item === 'CH-1003');
    if (holdLot) holdLot.hold = 'QA hold · viscosity complaint (NCR-2291)';

    /* ── Min / max, approved bins ──────────────────────────────────── */
    const binMM = {};
    ['A-01-01', 'A-01-02', 'A-01-03', 'A-01-04', 'A-02-02', 'A-02-03', 'A-02-04', 'A-02-05', 'A-02-06', 'A-03-01', 'A-03-02', 'A-03-03', 'A-03-04'].forEach((c) => (binMM['ula|' + c] = [5, 24]));
    binMM['ula|A-01-02'] = [6, 20];
    binMM['ula|A-02-06'] = [6, 30];
    const whMMbase = { 'CH-1001': [20, 60], 'CH-1002': [10, 40], 'CH-1003': [25, 80], 'CH-1004': [15, 40], 'CH-1005': [15, 50], 'CH-1006': [10, 30], 'CH-1007': [15, 50], 'CH-1008': [50, 220], 'CH-1010': [50, 200], 'CH-1009': [2, 8], 'CH-1011': [6, 20], 'CH-1012': [8, 24] };
    const whMM = {};
    warehouses.forEach((w) => Object.entries(whMMbase).forEach(([it, mm]) => (whMM[w.id + '|' + it] = [...mm])));
    const approved = { 'CH-1001': ['A-03-01', 'A-03-02'], 'CH-1002': ['A-01-01', 'A-01-02', 'A-02-01', 'N-01-01'], 'CH-1003': ['A-03-03', 'A-03-04'], 'CH-1004': ['A-02-02', 'A-02-03'], 'CH-1005': ['A-01-03', 'A-02-04', 'A-03-05'], 'CH-1006': ['A-01-04', 'A-03-06', 'N-01-02'], 'CH-1007': ['A-02-05', 'A-02-06'], 'CH-1010': ['A-03-05'], 'CH-1009': ['A-03-06'] };

    /* ── People, roles, groups ─────────────────────────────────────── */
    const users = [
      { id: 'admin', name: 'Dana Whitfield', direct: {}, groups: { all: 'Chemico Admin' }, email: 'dana.whitfield@chemico.com', last: 'Now', cc: {} },
      { id: 'mxmgr', name: 'Rafael Medina', direct: {}, groups: { mx: 'Site Supervisor' }, email: 'rafael.medina@chemico.com', last: '08:30', cc: {} },
      { id: 'ulasup', name: 'Karen Holt', direct: { ula: 'Site Supervisor', gm: 'Auditor' }, groups: {}, email: 'karen.holt@chemico.com', last: 'Yesterday', cc: {} },
      { id: 'tech', name: 'Marcus Reed', direct: { ula: 'Site Technician', boe: 'Site Technician' }, groups: {}, email: 'marcus.reed@chemico.com', last: '07:15 · scanner', cc: {} },
      { id: 'buyer', name: 'Helen Park', direct: { ula: 'Site Buyer' }, groups: {}, email: 'helen.park@chemico.com', last: 'Yesterday', cc: {} },
      { id: 'req', name: 'Ana Lucía Torres', direct: { chi: 'Requester', mxl: 'Requester' }, groups: {}, email: 'ana.torres@cliente-mx.example', last: '08:12', cc: { chi: 'CHI-PL2', mxl: 'MXL-ASM' } },
      { id: 's1', name: 'Luis Ortega', direct: { chi: 'Supervisor · Tier 1', mxl: 'Supervisor · Tier 1' }, groups: {}, email: 'luis.ortega@cliente-mx.example', last: 'Yesterday', cc: { chi: 'CHI-PL1', mxl: 'MXL-ASM' } },
      { id: 's2', name: 'Gabriela Ríos', direct: { chi: 'Supervisor · Tier 2', mxl: 'Supervisor · Tier 2' }, groups: {}, email: 'gabriela.rios@cliente-mx.example', last: 'Yesterday', cc: { chi: 'CHI-MNT', mxl: 'MXL-QA' } },
      { id: 'kiosk', name: 'Kiosk — Paint Line 2', direct: { chi: 'Customer Kiosk' }, groups: {}, email: 'kiosk.pl2@cliente-mx.example', last: '06:50', cc: { chi: 'CHI-PL2' } },
      { id: 'gmsup', name: 'Tom Becker', direct: { gm: 'Site Supervisor', ula: 'Site Technician' }, groups: {}, email: 'tom.becker@chemico.com', last: '07:40', cc: {} },
      { id: 'gmcust', name: 'Jordan Alvarez', direct: { gm: 'Requester' }, groups: {}, email: 'jordan.alvarez@gm.example', last: 'Yesterday', cc: { gm: 'GM-PS' } },
      { id: 'boecust', name: 'Sam Whitaker', direct: { boe: 'Report Viewer' }, groups: {}, email: 'sam.whitaker@boeing.example', last: 'Monday', cc: { boe: 'BOE-SL' } },
      { id: 'aud', name: 'Priya Nair', direct: {}, groups: { us: 'Auditor' }, email: 'priya.nair@chemico.com', last: 'Monday', cc: {} },
    ];
    const groups = [
      { id: 'all', name: 'All active sites', desc: 'Chemico-wide roles', sites: ['ula', 'chi', 'mxl', 'slp', 'std', 'boe', 'gm'] },
      { id: 'mx', name: 'Mexico region', desc: 'Customer plants and the SLP warehouse', sites: ['chi', 'mxl', 'slp'] },
      { id: 'us', name: 'US aerospace & automotive', desc: 'ULA, Boeing and GM programs', sites: ['ula', 'boe', 'gm'] },
    ];

    // Permissions: m:<screen> opens a screen, other keys are actions.
    const permList = [
      ['m:dashboard', 'Screens', 'Dashboard'], ['m:inbox', 'Screens', 'Inbox & alerts'], ['m:approvals', 'Screens', 'Approvals'],
      ['m:items', 'Screens', 'Items'], ['m:kits', 'Screens', 'Kits & repack'], ['m:bins', 'Screens', 'Bins'], ['m:lots', 'Screens', 'Lots'],
      ['m:inventory', 'Screens', 'Inventory'], ['m:pit', 'Screens', 'Point in time'], ['m:quick', 'Screens', 'Quick actions'], ['m:transactions', 'Screens', 'Transactions'], ['m:transfers', 'Screens', 'Warehouse transfers'], ['m:counts', 'Screens', 'Cycle counts'], ['m:expired', 'Screens', 'Expired & holds'], ['m:reorder', 'Screens', 'Min/max & reorder'],
      ['m:purchasing', 'Screens', 'Purchase orders'], ['m:receiving', 'Screens', 'Receiving'], ['m:outbound', 'Screens', 'Outbound orders'], ['m:returns', 'Screens', 'Returns'], ['m:status', 'Screens', 'Order status'], ['m:portal', 'Screens', 'Customer portal'], ['m:review', 'Screens', 'Needs review'],
      ['m:reports', 'Screens', 'Reports'], ['m:analytics', 'Screens', 'Analytics'], ['m:coolant', 'Screens', 'Coolant analysis'], ['m:audit', 'Screens', 'Audit log'],
      ['m:config', 'Screens', 'Site configuration'], ['m:tiers', 'Screens', 'Tiered setup'], ['m:users', 'Screens', 'Users & roles'], ['m:partners', 'Screens', 'Customers & vendors'], ['m:imports', 'Screens', 'Import & labels'], ['m:integrations', 'Screens', 'Integrations'], ['m:system', 'Screens', 'System & jobs'], ['m:scanner', 'Screens', 'Scanner'],
      ['itemEdit', 'Items', 'Create and edit items'], ['binEdit', 'Items', 'Create and edit bins'], ['lotEdit', 'Items', 'Edit lot data'], ['mmEdit', 'Items', 'Edit min / max'],
      ['receive', 'Inventory', 'Receive & put away'], ['transfer', 'Inventory', 'Move stock'], ['adjust', 'Inventory', 'Post adjustments'], ['adjustBig', 'Inventory', 'Adjust above the limit'], ['override', 'Inventory', 'Override approved bin'], ['approveVar', 'Inventory', 'Approve count variances'], ['unpost', 'Inventory', 'Request unpost / void'], ['approveUnpost', 'Inventory', 'Approve unpost / void'], ['hold', 'Inventory', 'Place and release holds'], ['kitBuild', 'Inventory', 'Build kits, part out, downpack'], ['discard', 'Inventory', 'Recertify and discard expired'],
      ['po', 'Orders', 'Create and edit POs'], ['approvePO', 'Orders', 'Approve POs above the site limit'], ['requisition', 'Orders', 'Create requisitions'], ['orderOnBehalf', 'Orders', 'Order on behalf of a customer'], ['t1', 'Orders', 'Approve outbound · Tier 1'], ['t2', 'Orders', 'Approve outbound · Tier 2'], ['ship', 'Orders', 'Pick & ship orders'], ['returns', 'Orders', 'Process returns'],
      ['configure', 'Admin', 'Configure site modules'], ['manageUsers', 'Admin', 'Manage all users, sites & roles'], ['manageSiteUsers', 'Admin', 'Manage users at own sites'], ['roleEdit', 'Admin', 'Create and edit roles'], ['import', 'Admin', 'Import data'], ['env', 'Admin', 'Switch environment'],
      ['customReports', 'Reports', 'Build custom reports'], ['schedule', 'Reports', 'Schedule reports & alerts'], ['exportAudit', 'Reports', 'Export audit log'],
    ].map(([k, area, name]) => ({ k, area, name }));
    const M = (s) => s.split(' ').map((x) => 'm:' + x);
    const allKeys = permList.map((p) => p.k);
    const roles = [
      { name: 'Chemico Admin', desc: 'Everything, every site', base: true, perms: allKeys },
      { name: 'Site Supervisor', desc: 'Runs a site: stock, counts, orders, approvals, site users', base: true, perms: [...M('dashboard inbox approvals items kits bins lots inventory pit quick transactions transfers counts expired reorder purchasing receiving outbound returns status review reports analytics coolant audit tiers users partners imports scanner'), 'itemEdit', 'binEdit', 'lotEdit', 'mmEdit', 'receive', 'transfer', 'adjust', 'adjustBig', 'override', 'approveVar', 'unpost', 'approveUnpost', 'hold', 'kitBuild', 'discard', 'po', 'approvePO', 'requisition', 'orderOnBehalf', 'ship', 'returns', 'manageSiteUsers', 'import', 'customReports', 'schedule', 'exportAudit'] },
      { name: 'Site Technician', desc: 'Receives, moves, counts and ships', base: true, perms: [...M('dashboard inbox items kits bins lots inventory quick transactions transfers counts expired receiving outbound returns status review reports scanner'), 'receive', 'transfer', 'adjust', 'unpost', 'kitBuild', 'ship', 'returns'] },
      { name: 'Site Buyer', desc: 'Reorders and purchases — cannot adjust stock (ULA)', base: true, perms: [...M('dashboard inbox items lots inventory pit reorder purchasing receiving status reports analytics partners'), 'po', 'mmEdit'] },
      { name: 'Supervisor · Tier 1', desc: 'Customer approver, first step', base: true, perms: [...M('dashboard inbox approvals inventory lots status outbound portal reports audit'), 'requisition', 't1'] },
      { name: 'Supervisor · Tier 2', desc: 'Customer approver above the threshold', base: true, perms: [...M('dashboard inbox approvals inventory lots status outbound portal reports audit'), 'requisition', 't2'] },
      { name: 'Requester', desc: 'Customer user who orders', base: true, perms: [...M('dashboard inbox inventory status outbound portal reports'), 'requisition'] },
      { name: 'Customer Kiosk', desc: 'Shared device on the line: order and track only', base: true, perms: [...M('portal status'), 'requisition'] },
      { name: 'Report Viewer', desc: 'Customer user who only reads reports', base: true, perms: [...M('dashboard reports analytics status')] },
      { name: 'Auditor', desc: 'Read-only, with audit export', base: true, perms: [...M('dashboard inventory pit lots transactions status reports analytics audit'), 'exportAudit'] },
    ];

    /* ── FlowTrac manual additions (7 Dec): notes, alternate part numbers, ownership, order limits ── */
    (() => {
      const it = (id) => items.find((x) => x.id === id);
      it('CH-1002').notes = [{ text: 'Flammable: keep away from heat and sparks. Ground and bond the drum before dispensing.', popup: true, file: 'SDS-1002 rev 7.pdf', by: 'Nick Lewis', at: '2026-09-12 10:05' }];
      it('CH-1003').alts = ['PR1776B2-6OZ', 'PPG-PR1776-6'];
      it('CH-1003').notes = [{ text: 'Store at 2–8 °C. Thaw 30 minutes before use; do not refreeze.', popup: true, file: '', by: 'Karen Holt', at: '2026-08-30 14:20' }];
      it('CH-1011').ownership = 'Account owned'; it('CH-1011').ownedBy = 'C-BOE';
    })();
    /* Sprint 1: programs, the ERP item master and the Sage → P21 cutover map */
    const programs = [
      { id: 'aero', name: 'ULA · Aero', sites: ['ula'] },
      { id: 'mex', name: 'Mexico', sites: ['chi', 'mxl', 'slp'] },
      { id: 'boe', name: 'Boeing', sites: ['boe'] },
      { id: 'auto', name: 'Wentzville · Auto', sites: ['gm'] },
      { id: 'std', name: 'Standard (demo)', sites: ['std'] },
    ];
    // ERP item master housed in CMIS: every linked item, plus ERP items not yet linked to a CMIS item
    const erpItems = items.map((i) => ({ sys: i.erpSys, code: i.erpCode, desc: i.name, uom: i.uom, container: i.container, size: i.size, cost: i.cost }));
    [['Sage', 'CH2001', 'Aqueous parts cleaner 1 L', 'EA', 'Bottle', '1 L', 12.5], ['Sage', 'CH2002', 'Epoxy primer, customer-owned 1 qt', 'QT', 'Metal can', '1 qt', 9], ['Sage', 'CH2003', 'Masking tape 2 in', 'RL', 'Roll', '60 yd', 6.4],
     ['P21', 'CH-2101', 'Coolant concentrate, synthetic', 'GAL', 'Jug', '1 gal', 28], ['P21', 'CH-2102', 'Tapping fluid 16 oz', 'EA', 'Bottle', '16 oz', 11.2]]
      .forEach(([sys, code, desc, uom, container, size, cost]) => erpItems.push({ sys, code, desc, uom, container, size, cost }));
    // Proposed P21 item for each Sage item (P21 uses the customer code). Editable on the cutover screen.
    const cutMap = {};
    items.filter((i) => i.erpSys === 'Sage').forEach((i) => (cutMap[i.id] = i.id));
    [['P21', 'CH-1001', 'Two-part epoxy adhesive 50 ml', 'EA'], ['P21', 'CH-1002', 'Isopropyl alcohol 99% 1 gal', 'GAL'], ['P21', 'CH-1003', 'Polysulfide sealant 6 oz cartridge', 'EA'], ['P21', 'CH-1004', 'Primer, epoxy, 1 qt', 'QT'], ['P21', 'CH-1005', 'Solvent wipes, 100 ct', 'PK'], ['P21', 'CH-1006', 'Threadlocker, medium strength 50 ml', 'EA'], ['P21', 'CH-1007', 'Corrosion inhibitor aerosol 12 oz', 'CN'], ['P21', 'CH-1009', 'Sealant kit · 4 cartridges + 4 nozzles', 'KT'], ['P21', 'CH-1010', 'Static mixing nozzle', 'EA'], ['P21', 'CH-1011', 'Frozen sealant syringe 3 cc', 'EA'], ['P21', 'CH-1012', 'Isopropyl alcohol 99% 1 qt', 'QT']]
      .forEach(([sys, code, desc, uom]) => { if (!erpItems.some((e) => e.sys === sys && e.code === code)) erpItems.push({ sys, code, desc, uom, container: '', size: '', cost: 0 }); });

    /* Bin types: what stock in each type counts as (FlowTrac's four flags) */
    const binTypes = {};
    ['Flammable cabinet', 'Shelf', 'Aerosol cage', 'Cold storage', 'Freezer', 'Floor', 'Receiving staging'].forEach((t) => (binTypes[t] = { onHand: true, avail: true, transfer: true, receive: true }));
    binTypes['Quarantine / inspection'] = { onHand: true, avail: false, transfer: true, receive: true };
    binTypes['Expired / waste staging'] = { onHand: true, avail: false, transfer: true, receive: false };

    /* ── Modules and site settings ─────────────────────────────────── */
    const mods = [
      { k: 'ulaControls', label: 'ULA controls', short: 'ULA controls', desc: 'Approved bins, bin departments, bin min/max', g: 'Optional modules' },
      { k: 'cycleCount', label: 'Cycle counts', short: 'Cycle counts', desc: 'Scheduled counts by bin, item or cabinet; optional approval threshold (off by default)', g: 'Optional modules' },
      { k: 'customReports', label: 'Custom report builder', short: 'Custom reports', desc: 'Pick fields, filters, schedule; export Excel/PDF', g: 'Optional modules' },
      { k: 'approvals', label: 'Outbound approvals · 2-tier', short: '2-tier approvals', desc: 'Requester → Supervisor 1 → Supervisor 2 → released', g: 'Optional modules' },
      { k: 'outbound', label: 'Outbound orders & shipping', short: 'Outbound', desc: 'Orders, picking, ship confirmation, returns', g: 'Optional modules' },
      { k: 'departments', label: 'Customer departments & cost centers', short: 'Departments', desc: 'Stock, usage and requisitions by department and cost center', g: 'Optional modules' },
      { k: 'scanning', label: 'Scanning app · barcode/QR, offline', short: 'Scanning', desc: 'Handheld app; scans saved on device, synced later', g: 'Optional modules' },
      { k: 'rfid', label: 'RFID bulk read & serials', short: 'RFID', desc: 'Grouped transactions from the device reader; serial tracking', g: 'Optional modules' },
      { k: 'portal', label: 'Customer portal', short: 'Customer portal', desc: 'Kiosk ordering, requisitions, order history, report access', g: 'Optional modules' },
      { k: 'orderStatus', label: 'Customer order status', short: 'Order status', desc: 'Customers see open and closed POs for their facility, live from the ERP', g: 'Optional modules' },
      { k: 'countUsage', label: 'Count-based usage', short: 'Count usage', desc: 'Shortfall at a cycle count posts as usage, charged to the cabinet’s department', g: 'Optional modules' },
      { k: 'kits', label: 'Kits, part out & downpacking', short: 'Kits', desc: 'Build kits from components, break them down, repack to smaller units. Not needed at ULA or US sites today', g: 'Optional modules' },
      { k: 'pointInTime', label: 'Point in time', short: 'Point in time', desc: 'Rebuild stock as it stood at an earlier date and time. Not needed today', g: 'Optional modules' },
      { k: 'binTags', label: 'Bin tags & point of use', short: 'Bin tags', desc: 'Point-of-use, shop and RFID tag data on bins (Boeing)', g: 'Optional modules' },
      { k: 'coolant', label: 'Coolant analysis', short: 'Coolant', desc: 'Daily coolant rounds, washers, mix tank, mist checks', g: 'Optional modules' },
      { k: 'poToSo', label: 'PO → SO', short: 'PO→SO', desc: 'Customer PO creates an ERP sales order', g: 'Integrations' },
      { k: 'poToPo', label: 'PO → PO', short: 'PO→PO', desc: 'Replenishment PO mirrored to ERP purchasing', g: 'Integrations' },
      { k: 'r2r', label: 'Receipt → Receipt', short: 'Receipt→Receipt', desc: 'CMIS receipts post as ERP receipts', g: 'Integrations' },
      { k: 'itemsSync', label: 'Items & vendors sync', short: 'Items sync', desc: 'ERP item master and vendors into CMIS', g: 'Integrations' },
      { k: 'sphera', label: 'Sphera compliance API', short: 'Sphera', desc: 'SDS and hazmat data from Sphera', g: 'Integrations' },
    ];
    const base = { orderStatus: 0, countUsage: 0, ulaControls: 0, cycleCount: 1, customReports: 0, approvals: 0, outbound: 1, departments: 1, scanning: 0, rfid: 0, portal: 1, kits: 0, pointInTime: 0, binTags: 0, coolant: 0, poToSo: 0, poToPo: 1, r2r: 1, itemsSync: 1, sphera: 0 };
    const modules = {
      ula: { ...base, ulaControls: 1, customReports: 1, scanning: 1, portal: 0, outbound: 0, poToSo: 1, poToPo: 0, r2r: 0 },
      chi: { ...base, approvals: 1, coolant: 1 },
      mxl: { ...base, approvals: 1 },
      slp: { ...base, portal: 0 },
      std: { ...base, customReports: 1 },
      boe: { ...base, scanning: 1, rfid: 1, sphera: 1, binTags: 1, portal: 0 },
      gm: { ...base, outbound: 0, countUsage: 1, orderStatus: 1, coolant: 1 },
    };
    const sb = { poApproval: 0, costs: 'Off', damagedAtReceipt: false, variance: 0, tier2: 500, t1: 's1', t2: 's2', notify: 'Email + in-app', lang: 'en', refData: 'Every 4 h', receiveTo: 'Final bin', adjustLimit: 50, unpostApproval: true, lotLevel: 'Item', staleDays: 30, expiryWarn: 30, fefo: true, zeroCost: 'Block' };
    const settings = { ula: { ...sb }, chi: { ...sb, lang: 'es', costs: 'On' }, mxl: { ...sb, lang: 'es', costs: 'On' }, slp: { ...sb, lang: 'es', costs: 'On' }, std: { ...sb }, boe: { ...sb, lotLevel: 'Customer + warehouse' }, gm: { ...sb, receiveTo: 'Staging, then put away' } };

    /* ── Outbound orders ───────────────────────────────────────────── */
    const L = (item, qty) => ({ item, qty, picked: 0 });
    const orders = [
      { id: 'SO-24520', site: 'chi', type: 'Requisition', dept: 'Paint Line 2', cc: 'CHI-PL2', requester: 'Ana Lucía Torres', created: '2026-10-05 08:12', need: '2026-10-07', status: 'draft', lines: [L('CH-1004', 6), L('CH-1005', 10)], hist: [] },
      { id: 'SO-24518', site: 'chi', type: 'Requisition', dept: 'Paint Line 1', cc: 'CHI-PL1', requester: 'Ana Lucía Torres', created: '2026-10-04 15:40', need: '2026-10-06', status: 'pending_s1', lines: [L('CH-1002', 12), L('CH-1007', 24)], hist: [{ k: 'sub', who: 'Ana Lucía Torres', when: '2026-10-04 15:41' }] },
      { id: 'SO-24511', site: 'chi', type: 'Requisition', dept: 'Maintenance', cc: 'CHI-MNT', requester: 'Ana Lucía Torres', created: '2026-10-03 11:02', need: '2026-10-06', status: 'pending_s2', lines: [L('CH-1006', 20), L('CH-1001', 8)], hist: [{ k: 'sub', who: 'Ana Lucía Torres', when: '2026-10-03 11:03' }, { k: 's1', who: 'Luis Ortega', when: '2026-10-04 10:05', comment: 'OK for weekend shift' }] },
      { id: 'SO-24502', site: 'chi', type: 'Requisition', dept: 'Paint Line 2', cc: 'CHI-PL2', requester: 'Ana Lucía Torres', created: '2026-10-01 09:20', need: '2026-10-03', status: 'released', lines: [L('CH-1003', 10)], hist: [{ k: 'sub', who: 'Ana Lucía Torres', when: '2026-10-01 09:21' }, { k: 's1', who: 'Luis Ortega', when: '2026-10-01 11:40' }, { k: 's2', who: 'Gabriela Ríos', when: '2026-10-02 08:15' }, { k: 'rel', who: 'System', when: '2026-10-02 08:15' }] },
      { id: 'SO-24497', site: 'chi', type: 'Requisition', dept: 'Paint Line 1', cc: 'CHI-PL1', requester: 'Ana Lucía Torres', created: '2026-09-29 14:10', need: '2026-10-01', status: 'shipped', lines: [{ item: 'CH-1005', qty: 8, picked: 8 }, { item: 'CH-1002', qty: 4, picked: 4 }], hist: [{ k: 'sub', who: 'Ana Lucía Torres', when: '2026-09-29 14:11' }, { k: 's1', who: 'Luis Ortega', when: '2026-09-29 16:02' }, { k: 's2', who: 'Gabriela Ríos', when: '2026-09-30 08:30' }, { k: 'rel', who: 'System', when: '2026-09-30 08:30' }, { k: 'ship', who: 'Chemico CHI-01', when: '2026-09-30 13:45' }] },
      { id: 'SO-31207', site: 'mxl', type: 'Requisition', dept: 'Assembly', cc: 'MXL-ASM', requester: 'Ana Lucía Torres', created: '2026-10-04 13:00', need: '2026-10-08', status: 'pending_s1', lines: [L('CH-1001', 16), L('CH-1006', 12)], hist: [{ k: 'sub', who: 'Ana Lucía Torres', when: '2026-10-04 13:02' }] },
      { id: 'SO-31199', site: 'mxl', type: 'Requisition', dept: 'Quality', cc: 'MXL-QA', requester: 'Ana Lucía Torres', created: '2026-10-02 10:00', need: '2026-10-05', status: 'released', lines: [L('CH-1002', 6)], hist: [{ k: 'sub', who: 'Ana Lucía Torres', when: '2026-10-02 10:01' }, { k: 's1', who: 'Luis Ortega', when: '2026-10-02 12:20' }, { k: 'rel', who: 'System', when: '2026-10-02 12:20' }] },
      { id: 'SO-40112', site: 'std', type: 'Requisition', dept: 'Production', cc: 'DEM-100', requester: 'Kiosk — Line A', created: '2026-10-04 07:30', need: '2026-10-05', status: 'released', lines: [L('CH-1005', 12), L('CH-1002', 4)], hist: [{ k: 'sub', who: 'Kiosk — Line A', when: '2026-10-04 07:30' }, { k: 'rel', who: 'System', when: '2026-10-04 07:30' }] },
      { id: 'SO-40108', site: 'std', type: 'Requisition', dept: 'Maintenance', cc: 'DEM-200', requester: 'Kiosk — Line A', created: '2026-10-02 07:10', need: '2026-10-03', status: 'shipped', lines: [{ item: 'CH-1006', qty: 4, picked: 4 }], hist: [{ k: 'sub', who: 'Kiosk — Line A', when: '2026-10-02 07:10' }, { k: 'rel', who: 'System', when: '2026-10-02 07:10' }, { k: 'ship', who: 'Chemico STD-WH1', when: '2026-10-02 15:00' }] },
      { id: 'SO-11873', site: 'ula', type: 'Sales order', dept: 'Paint', cc: 'CC-4420', requester: 'Karen Holt', created: '2026-10-04 12:00', need: '2026-10-05', status: 'picking', lines: [L('CH-1004', 2), L('CH-1005', 3)], hist: [{ k: 'sub', who: 'Karen Holt', when: '2026-10-04 12:00' }, { k: 'rel', who: 'System', when: '2026-10-04 12:00' }] },
      { id: 'SO-11866', site: 'ula', type: 'Sales order', dept: 'Machining', cc: 'CC-4410', requester: 'Karen Holt', created: '2026-10-03 09:00', need: '2026-10-04', status: 'released', lines: [L('CH-1002', 3.5), L('CH-1006', 4)], hist: [{ k: 'sub', who: 'Karen Holt', when: '2026-10-03 09:00' }, { k: 'rel', who: 'System', when: '2026-10-03 09:00' }] },
      { id: 'SO-50021', site: 'boe', type: 'Sales order', dept: 'Sealing', cc: 'BOE-SL', requester: 'Sam Whitaker', created: '2026-10-04 14:00', need: '2026-10-06', status: 'released', lines: [L('CH-1011', 2), L('CH-1003', 6)], hist: [{ k: 'sub', who: 'Sam Whitaker', when: '2026-10-04 14:00' }, { k: 'rel', who: 'System', when: '2026-10-04 14:00' }] },
    ];
    // GM portal order history (for reorder)
    const gmHist = [
      ['RQ-7710', '2026-09-30', 'Paint Shop', 'GM-PS', [['CH-1005', 12], ['CH-1002', 4]]],
      ['RQ-7694', '2026-09-23', 'Paint Shop', 'GM-PS', [['CH-1005', 10], ['CH-1007', 6]]],
      ['RQ-7681', '2026-09-16', 'Maintenance', 'GM-MT', [['CH-1006', 6], ['CH-1008', 20]]],
    ];
    gmHist.forEach(([id, d, dept, cc, ls]) => orders.push({ id, site: 'gm', type: 'Requisition', dept, cc, requester: 'Jordan Alvarez', created: d + ' 08:00', need: U.addDays(d, 2), status: 'shipped', lines: ls.map(([i, q]) => ({ item: i, qty: q, picked: q })), hist: [{ k: 'sub', who: 'Jordan Alvarez', when: d + ' 08:00' }, { k: 'rel', who: 'System', when: d + ' 08:00' }, { k: 'ship', who: 'Chemico WZV-01', when: d + ' 14:00' }] }));

    /* ── Purchase orders ───────────────────────────────────────────── */
    const P = (id, site, vendor, erp, ordered, due, status, lines, extra = {}) => ({ id, site, vendor, erp, ordered, due, status, lines: lines.map((l) => ({ cost: items.find((i) => i.id === l.item).cost, uom: items.find((i) => i.id === l.item).uom, ...l })), source: 'ERP', notes: '', ...extra });
    const pos = [
      P('PO-77812', 'ula', 'V-100', 'P21 SO 55120', '2026-09-30', '2026-10-05', 'Open', [{ item: 'CH-1003', ord: 24, rec: 0, bin: 'A-03-04' }, { item: 'CH-1006', ord: 12, rec: 0, bin: 'A-01-04' }], { wh: 'ULA-MAIN' }),
      P('PO-77790', 'ula', 'V-110', 'P21 SO 55088', '2026-09-26', '2026-10-03', 'Backordered', [{ item: 'CH-1002', ord: 20, rec: 12, bin: 'A-01-01' }], { wh: 'ULA-MAIN' }),
      P('PO-77755', 'ula', 'V-110', 'P21 SO 55011', '2026-09-20', '2026-09-28', 'Complete', [{ item: 'CH-1007', ord: 24, rec: 24, bin: 'A-02-05' }], { wh: 'ULA-MAIN' }),
      P('PO-77701', 'ula', 'V-120', 'P21 SO 54902', '2026-08-18', '2026-08-25', 'Stale', [{ item: 'CH-1004', ord: 8, rec: 0, bin: 'A-02-03' }], { wh: 'ULA-MAIN', notes: 'Vendor confirmed back-order; no ship date' }),
      P('PO-60231', 'chi', 'V-130', 'P21 PO 60231', '2026-09-29', '2026-10-06', 'Open', [{ item: 'CH-1004', ord: 12, rec: 0, bin: 'R1-01' }, { item: 'CH-1005', ord: 30, rec: 0, bin: 'R1-02' }], { wh: 'CHI-01' }),
      P('PO-60219', 'chi', 'V-130', 'P21 PO 60219', '2026-09-24', '2026-10-01', 'Complete', [{ item: 'CH-1002', ord: 16, rec: 16, bin: 'R1-01' }], { wh: 'CHI-01' }),
      P('PO-60198', 'chi', 'V-130', 'P21 PO 60198', '2026-09-10', '2026-09-17', 'Void', [{ item: 'CH-1007', ord: 12, rec: 0, bin: 'R1-04' }], { wh: 'CHI-01', notes: 'Duplicate of PO-60201' }),
      P('PO-61104', 'mxl', 'V-140', 'P21 PO 61104', '2026-09-30', '2026-10-07', 'Open', [{ item: 'CH-1001', ord: 24, rec: 0, bin: 'B-02' }], { wh: 'MXL-01' }),
      P('PO-88437', 'gm', 'V-100', 'Sage PO 88437', '2026-10-02', '2026-10-09', 'Open', [{ item: 'CH-1003', ord: 12, rec: 0, bin: 'WZ-C07' }], { wh: 'WZV-01', dept: 'Maintenance' }),
      P('PO-88431', 'gm', 'V-100', 'Sage PO 88431', '2026-09-29', '2026-10-04', 'Backordered', [{ item: 'CH-1001', ord: 30, rec: 18, bin: 'WZ-C05' }, { item: 'CH-1006', ord: 12, rec: 0, bin: 'WZ-C02' }], { wh: 'WZV-01', dept: 'Body Shop' }),
      P('PO-88422', 'gm', 'V-110', 'Sage PO 88422', '2026-09-30', '2026-10-07', 'Open', [{ item: 'CH-1005', ord: 40, rec: 0, bin: 'WZ-C01' }], { wh: 'WZV-01', dept: 'Paint Shop' }),
      P('PO-88410', 'gm', 'V-110', 'Sage PO 88410', '2026-09-24', '2026-10-03', 'Complete', [{ item: 'CH-1002', ord: 24, rec: 24, bin: 'WZ-C06' }], { wh: 'WZV-01', dept: 'General Assembly', received: '2026-10-03' }),
      P('PO-88402', 'gm', 'V-100', 'Sage PO 88402', '2026-09-18', '2026-09-26', 'Complete', [{ item: 'CH-1003', ord: 24, rec: 24, bin: 'WZ-C07' }], { wh: 'WZV-01', dept: 'Paint Shop', received: '2026-09-26' }),
      P('PO-50010', 'std', 'V-110', 'Sage PO 50010', '2026-09-29', '2026-10-06', 'Open', [{ item: 'CH-1003', ord: 12, rec: 0, bin: 'S-02' }], { wh: 'STD-WH1' }),
      P('PO-90012', 'boe', 'V-100', 'Sage PO 90012', '2026-10-01', '2026-10-06', 'Open', [{ item: 'CH-1011', ord: 6, rec: 0, bin: 'SL-01-01' }], { wh: 'BOE-STL' }),
      P('PO-70440', 'slp', 'V-130', 'P21 PO 70440', '2026-10-01', '2026-10-08', 'Open', [{ item: 'CH-1008', ord: 110, rec: 0, bin: 'W2-03' }], { wh: 'SLP-01' }),
    ];

    /* ── Warehouse transfer orders ─────────────────────────────────── */
    const transfers = [
      { id: 'TO-1021', fromSite: 'slp', fromWh: 'SLP-01', toSite: 'chi', toWh: 'CHI-01', created: '2026-10-04 11:00', status: 'In transit', carrier: 'Estafeta · 7745 1102', lines: [{ item: 'CH-1003', lot: null, qty: 12, toBin: 'R1-01', rec: 0 }], hist: [{ k: 'Created', who: 'Rafael Medina', when: '2026-10-04 11:00' }, { k: 'Shipped', who: 'Chemico SLP-01', when: '2026-10-04 11:20' }] },
      { id: 'TO-1018', fromSite: 'slp', fromWh: 'SLP-01', toSite: 'mxl', toWh: 'MXL-01', created: '2026-09-30 09:00', status: 'Received', carrier: 'Estafeta · 7745 0987', lines: [{ item: 'CH-1005', lot: null, qty: 20, toBin: 'B-03', rec: 20 }], hist: [{ k: 'Created', who: 'Rafael Medina', when: '2026-09-30 09:00' }, { k: 'Shipped', who: 'Chemico SLP-01', when: '2026-09-30 10:00' }, { k: 'Received', who: 'Chemico MXL-01', when: '2026-10-01 15:10' }] },
      { id: 'TO-1023', fromSite: 'ula', fromWh: 'ULA-MAIN', toSite: 'ula', toWh: 'ULA-ANNEX', created: '2026-10-05 07:50', status: 'Draft', carrier: 'Internal', lines: [{ item: 'CH-1005', lot: null, qty: 4, toBin: 'N-01-02', rec: 0 }], hist: [{ k: 'Created', who: 'Karen Holt', when: '2026-10-05 07:50' }] },
    ];
    // in-transit stock for TO-1021 left SLP already: pick lot
    transfers[0].lines[0].lot = lots.find((l) => l.site === 'slp' && l.item === 'CH-1003').sys;
    transfers[0].lines[0].mfrLot = lots.find((l) => l.site === 'slp' && l.item === 'CH-1003').mfrLot;

    /* ── Cycle counts ──────────────────────────────────────────────── */
    const counts = [
      { id: 'CC-0412', site: 'ula', scope: 'Cabinet', target: 'A-02 · Paint', bins: ['A-02-01', 'A-02-02', 'A-02-03', 'A-02-04', 'A-02-05', 'A-02-06'], freq: 'Weekly', due: '2026-10-05', who: 'Marcus Reed', counted: '2026-10-05 06:10', status: 'Counted' },
      { id: 'CC-0413', site: 'ula', scope: 'Cabinet', target: 'A-01 · Machining', bins: ['A-01-01', 'A-01-02', 'A-01-03', 'A-01-04', 'A-01-05', 'A-01-06'], freq: 'Monthly', due: '2026-10-09', who: 'Marcus Reed', status: 'Scheduled' },
      { id: 'CC-0414', site: 'ula', scope: 'Item', target: 'CH-1004 · Primer, epoxy', items: ['CH-1004'], freq: 'Quarterly', due: '2026-10-14', who: 'Unassigned', status: 'Scheduled' },
      { id: 'CC-0501', site: 'gm', scope: 'Cabinet', target: 'WZ-C01 → WZ-C04 · Paint & Body', bins: ['WZ-C01', 'WZ-C02', 'WZ-C03', 'WZ-C04'], freq: 'Weekly', due: '2026-10-05', who: 'Tom Becker', counted: '2026-10-05 07:40', status: 'Closed' },
      { id: 'CC-0502', site: 'gm', scope: 'Cabinet', target: 'WZ-C05 → WZ-C08 · Assembly & Maint.', bins: ['WZ-C05', 'WZ-C06', 'WZ-C07', 'WZ-C08'], freq: 'Weekly', due: '2026-10-08', who: 'Tom Becker', status: 'Scheduled' },
    ];
    counts.forEach((c) => { c.bins = c.bins || []; c.items = c.items || []; });
    const lotOf = (site, item) => (lots.find((l) => l.site === site && l.item === item) || {}).sys;
    const countLines = [
      { id: 'CL-1', cc: 'CC-0412', site: 'ula', bin: 'A-02-02', item: 'CH-1004', lot: lotOf('ula', 'CH-1004'), exp: 3, cnt: 3, status: 'match' },
      { id: 'CL-2', cc: 'CC-0412', site: 'ula', bin: 'A-02-03', item: 'CH-1004', lot: lots.filter((l) => l.site === 'ula' && l.item === 'CH-1004')[1].sys, exp: 10, cnt: 7, status: 'pending' },
      { id: 'CL-3', cc: 'CC-0412', site: 'ula', bin: 'A-02-04', item: 'CH-1005', lot: lotOf('ula', 'CH-1005'), exp: 4, cnt: 4, status: 'match' },
      { id: 'CL-4', cc: 'CC-0412', site: 'ula', bin: 'A-02-05', item: 'CH-1007', lot: lotOf('ula', 'CH-1007'), exp: 20, cnt: 19, status: 'auto' },
      { id: 'CL-5', cc: 'CC-0412', site: 'ula', bin: 'A-02-06', item: 'CH-1007', lot: lotOf('ula', 'CH-1007'), exp: 1, cnt: 3, status: 'pending' },
      { id: 'CL-11', cc: 'CC-0501', site: 'gm', bin: 'WZ-C01', item: 'CH-1005', lot: lotOf('gm', 'CH-1005'), exp: 36, cnt: 30, status: 'usage' },
      { id: 'CL-12', cc: 'CC-0501', site: 'gm', bin: 'WZ-C02', item: 'CH-1006', lot: lotOf('gm', 'CH-1006'), exp: 21, cnt: 17, status: 'usage' },
      { id: 'CL-13', cc: 'CC-0501', site: 'gm', bin: 'WZ-C03', item: 'CH-1007', lot: lotOf('gm', 'CH-1007'), exp: 12, cnt: 12, status: 'match' },
    ];
    const lastCount = { 'ula|A-02-01': '2026-10-05', 'ula|A-02-02': '2026-10-05', 'ula|A-02-03': '2026-10-05', 'ula|A-02-04': '2026-10-05', 'ula|A-02-05': '2026-10-05', 'ula|A-02-06': '2026-10-05', 'ula|A-01-01': '2026-09-08', 'ula|A-01-02': '2026-09-08', 'ula|A-01-03': '2026-09-08', 'ula|A-01-04': '2026-09-08', 'ula|A-03-01': '2026-08-14', 'ula|A-03-02': '2026-08-14', 'gm|WZ-C01': '2026-10-05', 'gm|WZ-C02': '2026-10-05', 'gm|WZ-C03': '2026-10-05', 'gm|WZ-C04': '2026-10-05', 'gm|WZ-C05': '2026-09-28', 'gm|WZ-C06': '2026-09-28', 'gm|WZ-C07': '2026-09-28', 'gm|WZ-C08': '2026-09-28' };

    /* ── Needs review (scanner records the server rejected) ────────── */
    const reviews = [
      { id: 'NR-0931', site: 'ula', type: 'Move', item: 'CH-1002', lot: lotOf('ula', 'CH-1002'), from: 'A-01-02', to: 'A-02-01', qty: 4, issue: 'Stock already moved by another user — source bin now holds 1.75', user: 'Marcus Reed', device: 'ZB-TC58-0142', scan: '2026-10-05 06:42', sync: '2026-10-05 07:15', status: 'open' },
      { id: 'NR-0932', site: 'ula', type: 'Issue', item: 'CH-1004', lot: lotOf('ula', 'CH-1004'), from: 'A-02-02', to: 'Paint', qty: 1, issue: 'Lot expired 2026-09-28 — issue held', user: 'Marcus Reed', device: 'ZB-TC58-0142', scan: '2026-10-05 06:58', sync: '2026-10-05 07:15', status: 'open' },
    ];

    /* ── Transactions (history) ────────────────────────────────────── */
    const T = (ts, type, item, m, from, to, qty, user, src, site, extra = {}) => {
      const l = lots.find((x) => x.site === site && x.item === item && x.mfrLot === m);
      return { ts, type, item, lot: l ? l.sys : '', from, to, qty, user, src, site, reason: '', ref: '', notes: [], status: 'Posted', ...extra };
    };
    const txns = [
      T('2026-10-05 06:58', 'Issue', 'CH-1004', 'L2509-061', 'A-02-02', 'Paint', -1, 'Marcus Reed', 'Scanner', 'ula', { status: 'Needs review' }),
      T('2026-10-05 06:31', 'Putaway', 'CH-1001', 'L2606-207', 'STG-01', 'A-03-02', 18, 'Marcus Reed', 'Scanner', 'ula'),
      T('2026-10-04 15:12', 'Transfer', 'CH-1005', 'L2602-044', 'A-01-03', 'A-02-04', 4, 'Marcus Reed', 'Scanner', 'ula'),
      T('2026-10-04 11:40', 'Receipt', 'CH-1003', 'L2604-150', 'PO-77790', 'A-03-04', 24, 'Marcus Reed', 'Web', 'ula', { ref: 'PO-77790' }),
      T('2026-10-04 09:00', 'Adjustment', 'CH-1007', 'L2608-009', 'A-02-06', '—', -1, 'Karen Holt', 'Web', 'ula', { reason: 'Damaged', notes: [{ who: 'Karen Holt', when: '2026-10-04 09:05', text: 'Can dented on delivery and leaking. Removed from A-02-06.', file: 'IMG_2210.jpg' }] }),
      T('2026-10-03 13:45', 'Ship', 'CH-1005', 'L2602-044', 'R1-02', 'SO-24497', -8, 'CHI-01 dock', 'Web', 'chi', { ref: 'SO-24497' }),
      T('2026-10-03 10:10', 'Receipt', 'CH-1002', 'L2601-033', 'PO-60219', 'R1-01', 16, 'Chemico CHI-01', 'Web', 'chi', { ref: 'PO-60219' }),
      T('2026-10-02 15:00', 'Ship', 'CH-1006', 'L2411-171', 'S-04', 'SO-40108', -4, 'STD dock', 'Web', 'std', { ref: 'SO-40108' }),
      T('2026-10-02 09:30', 'Receipt', 'CH-1001', 'L2606-207', 'PO-61090', 'B-02', 24, 'Chemico MXL-01', 'Web', 'mxl', { ref: 'PO-61090' }),
      T('2026-10-04 11:20', 'Transfer out', 'CH-1003', 'L2604-150', 'SLP-01 · W1-02', 'TO-1021 → CHI-01', -12, 'Chemico SLP-01', 'Web', 'slp', { ref: 'TO-1021' }),
      T('2026-10-03 08:05', 'Receipt', 'CH-1005', 'L2602-044', 'PO-61122', 'W2-01', 40, 'Chemico SLP-01', 'Web', 'slp', { ref: 'PO-61122' }),
      T('2026-10-05 07:40', 'Count usage', 'CH-1005', 'L2602-044', 'WZ-C01', 'Paint Shop', -6, 'Tom Becker', 'Count', 'gm', { ref: 'CC-0501' }),
      T('2026-10-05 07:40', 'Count usage', 'CH-1006', 'L2411-171', 'WZ-C02', 'Paint Shop', -4, 'Tom Becker', 'Count', 'gm', { ref: 'CC-0501' }),
      T('2026-10-03 13:05', 'Putaway', 'CH-1002', 'L2601-033', 'STG-01', 'WZ-C06', 24, 'Tom Becker', 'Web', 'gm'),
      T('2026-10-03 10:20', 'Receipt', 'CH-1002', 'L2601-033', 'PO-88410', 'STG-01', 24, 'Tom Becker', 'Web', 'gm', { ref: 'PO-88410' }),
      T('2026-09-28 07:30', 'Count usage', 'CH-1007', 'L2608-009', 'WZ-C03', 'Body Shop', -8, 'Tom Becker', 'Count', 'gm'),
      T('2026-09-28 07:30', 'Count usage', 'CH-1001', 'L2606-207', 'WZ-C05', 'General Assembly', -5, 'Tom Becker', 'Count', 'gm'),
      T('2026-09-28 07:30', 'Count usage', 'CH-1005', 'L2602-044', 'WZ-C01', 'Paint Shop', -10, 'Tom Becker', 'Count', 'gm'),
      T('2026-09-28 07:30', 'Count usage', 'CH-1003', 'L2604-150', 'WZ-C07', 'Maintenance', -3, 'Tom Becker', 'Count', 'gm'),
      T('2026-09-26 11:00', 'Receipt', 'CH-1003', 'L2604-150', 'PO-88402', 'STG-01', 24, 'Tom Becker', 'Web', 'gm', { ref: 'PO-88402' }),
      T('2026-09-22 10:00', 'Issue', 'CH-1002', 'L2601-033', 'A-01-01', 'Machining', -2.25, 'Marcus Reed', 'Scanner', 'ula', { cc: 'CC-4410' }),
      T('2026-09-15 10:00', 'Issue', 'CH-1005', 'L2602-044', 'A-01-03', 'Machining', -6, 'Marcus Reed', 'Scanner', 'ula', { cc: 'CC-4410' }),
      T('2026-09-10 09:00', 'Issue', 'CH-1003', 'L2604-150', 'A-03-04', 'Assembly', -8, 'Marcus Reed', 'Scanner', 'ula', { cc: 'CC-4430' }),
      T('2026-09-03 14:00', 'Receipt', 'CH-1002', 'L2601-033', 'PO-77610', 'A-01-01', 12, 'Marcus Reed', 'Web', 'ula', { ref: 'PO-77610' }),
    ].map((t, i) => ({ id: 'T' + String(1000 + i), ...t }));

    /* ── Audit log ─────────────────────────────────────────────────── */
    const audit = [
      ['2026-10-05 08:12', 'Ana Lucía Torres', 'chi', 'Order', 'SO-24520', 'Requisition drafted for Paint Line 2', ''],
      ['2026-10-05 07:15', 'Marcus Reed', 'ula', 'Sync', 'ZB-TC58-0142', 'Scanner synced 14 scans · 12 synced, 2 need review', ''],
      ['2026-10-05 06:58', 'Marcus Reed', 'ula', 'Stock movement', 'CH-1004', 'Issue scanned offline · A-02-02 → Paint', ''],
      ['2026-10-05 06:31', 'Marcus Reed', 'ula', 'Override', 'A-03-05', 'Putaway of CH-1001 to non-approved bin A-03-05', 'Cold storage full during delivery'],
      ['2026-10-05 06:10', 'Marcus Reed', 'ula', 'Cycle count', 'CC-0412', 'Cabinet A-02 counted · 2 variances over 5%', ''],
      ['2026-10-04 16:20', 'Karen Holt', 'ula', 'Lot field change', 'L2411-171', 'Test date 2026-04-02 → 2026-05-02', 'Retest passed'],
      ['2026-10-04 10:05', 'Luis Ortega', 'chi', 'Approval', 'SO-24511', 'Supervisor 1 approved', 'OK for weekend shift'],
      ['2026-10-04 07:30', 'System', 'std', 'Order', 'SO-40112', 'Kiosk requisition released', ''],
      ['2026-10-03 14:00', 'Dana Whitfield', 'ula', 'Config change', 'ULA', 'Custom report builder turned on', ''],
      ['2026-10-02 12:20', 'Luis Ortega', 'mxl', 'Approval', 'SO-31199', 'Supervisor 1 approved · under Tier 2 threshold', ''],
      ['2026-10-05 07:40', 'Tom Becker', 'gm', 'Cycle count', 'CC-0501', 'Cabinets WZ-C01 → C04 counted · 10 units of usage posted to Paint Shop', ''],
      ['2026-10-03 13:05', 'Tom Becker', 'gm', 'Stock movement', 'CH-1002', 'Put away 24 from STG-01 → WZ-C06', ''],
      ['2026-10-03 10:20', 'Tom Becker', 'gm', 'Stock movement', 'PO-88410', 'Receipt posted into staging · sent to Sage', ''],
      ['2026-10-01 09:00', 'Dana Whitfield', 'gm', 'Config change', 'Wentzville', 'Order status turned on · customer users notified by dashboard only', ''],
    ].map((a, i) => ({ id: 'A' + (1000 + i), ts: a[0], user: a[1], site: a[2], type: a[3], ref: a[4], detail: a[5], reason: a[6] }));

    /* ── Reports, schedules, alerts, inbox ─────────────────────────── */
    const savedReports = [
      { id: 'R-01', site: 'ula', name: 'Paint usage by cost center', base: 'usage', fields: ['Item', 'Description', 'Cost center', 'Qty used', 'Value'], dept: 'Paint', period: 'Last 30 days', owner: 'Karen Holt', shared: 'Site Supervisor' },
      { id: 'R-02', site: 'gm', name: 'Weekly count usage', base: 'usage', fields: ['Item', 'Department', 'Qty used'], dept: 'All', period: 'Last 7 days', owner: 'Tom Becker', shared: 'Only me' },
    ];
    const schedules = [
      { id: 'SC-01', site: 'ula', report: 'Expiring lots (≤ 30 days)', freq: 'Weekly · Monday 06:00', format: 'PDF', to: 'karen.holt@chemico.com', last: '2026-09-28 06:00', next: '2026-10-12 06:00', active: true },
      { id: 'SC-02', site: 'gm', report: 'Weekly count usage', freq: 'Weekly · Friday 15:00', format: 'Excel', to: 'chem@gm.example', last: '2026-10-02 15:00', next: '2026-10-09 15:00', active: true },
    ];
    const alerts = [
      { id: 'AL-01', site: 'ula', name: 'Lot expires within 30 days', rule: 'expiry', value: 30, to: 'Site Supervisor', channel: 'Email + in-app', active: true },
      { id: 'AL-02', site: 'ula', name: 'Bin below minimum', rule: 'belowMin', value: 0, to: 'Site Buyer', channel: 'In-app', active: true },
      { id: 'AL-03', site: 'gm', name: 'Count variance over 5%', rule: 'variance', value: 5, to: 'Site Supervisor', channel: 'Email + in-app', active: true },
    ];
    const inbox = [
      { id: 'N-1', site: 'ula', ts: '2026-10-05 06:00', kind: 'alert', title: 'CH-1001 lot ULA-000101 expires 2026-10-15', body: 'Customer expiry in 10 days · 6 EA in A-03-01', to: 'Site Supervisor', read: false, link: 'lots' },
      { id: 'N-2', site: 'ula', ts: '2026-10-05 07:15', kind: 'review', title: '2 scanner records need review', body: 'From ZB-TC58-0142 · Marcus Reed', to: 'Site Supervisor', read: false, link: 'review' },
      { id: 'N-3', site: 'chi', ts: '2026-10-04 15:41', kind: 'approval', title: 'SO-24518 waiting for Tier 1', body: 'Paint Line 1 · $1,560', to: 'Supervisor · Tier 1', read: false, link: 'approvals' },
      { id: 'N-4', site: 'gm', ts: '2026-10-05 07:41', kind: 'alert', title: 'Count usage posted · Paint Shop', body: '10 units charged to GM-PS from CC-0501', to: 'Site Supervisor', read: true, link: 'counts' },
      { id: 'N-5', site: 'ula', ts: '2026-09-28 06:00', kind: 'report', title: 'Scheduled report sent: Expiring lots', body: 'PDF to karen.holt@chemico.com', to: 'Site Supervisor', read: true, link: 'reports' },
    ];

    /* ── Automated programs, ERP queue, integrations ───────────────── */
    const jobs = [
      { id: 'J-01', name: 'Nightly ERP item & vendor sync', schedule: 'Daily 02:00', last: '2026-10-05 02:00', lastResult: 'OK · 11 items, 5 vendors', next: '2026-10-06 02:00', status: 'OK', active: true },
      { id: 'J-02', name: 'Expiry status refresh & alerts', schedule: 'Daily 05:30', last: '2026-10-05 05:30', lastResult: 'OK · 4 lots flagged', next: '2026-10-06 05:30', status: 'OK', active: true },
      { id: 'J-03', name: 'Stale PO check (no receipt in 30 days)', schedule: 'Daily 06:00', last: '2026-10-05 06:00', lastResult: 'OK · 1 PO marked stale', next: '2026-10-06 06:00', status: 'OK', active: true },
      { id: 'J-04', name: 'Scheduled reports dispatcher', schedule: 'Every 15 min', last: '2026-10-05 08:45', lastResult: 'OK · 0 due', next: '2026-10-05 09:00', status: 'OK', active: true },
      { id: 'J-05', name: 'P21 receipt push (Mexico)', schedule: 'Every 30 min', last: '2026-10-05 08:30', lastResult: 'Failed · P21 API timeout after 30 s', next: '2026-10-05 09:00', status: 'Failed', active: true },
      { id: 'J-06', name: 'Database backup (IT managed)', schedule: 'Daily 01:00', last: '2026-10-05 01:00', lastResult: 'OK · restore only through IT ticket', next: '2026-10-06 01:00', status: 'OK', active: true },
    ];
    const erpQueue = [
      { id: 'Q-5001', site: 'ula', flow: 'poToSo', ref: 'PO-77812', type: 'Sales order', erp: 'P21', created: '2026-09-30 10:02', status: 'Sent', msg: 'P21 SO 55120', amount: 1149.6, gl: '5100-ULA' },
      { id: 'Q-5002', site: 'chi', flow: 'r2r', ref: 'PO-60219', type: 'Receipt', erp: 'P21', created: '2026-10-03 10:11', status: 'Sent', msg: 'P21 receipt 88120', amount: 316.8, gl: '5100-MX' },
      { id: 'Q-5003', site: 'mxl', flow: 'r2r', ref: 'PO-61090', type: 'Receipt', erp: 'P21', created: '2026-10-02 09:31', status: 'Error', msg: 'P21 API timeout after 30 s', amount: 753.6, gl: '5100-MX' },
      { id: 'Q-5004', site: 'slp', flow: 'r2r', ref: 'PO-61122', type: 'Receipt', erp: 'P21', created: '2026-10-03 08:06', status: 'Blocked', msg: 'Validation: GL account is empty', amount: 608, gl: '' },
      { id: 'Q-5005', site: 'gm', flow: 'poToPo', ref: 'PO-88437', type: 'Purchase order', erp: 'Sage', created: '2026-10-02 11:00', status: 'Sent', msg: 'Sage PO 88437', amount: 469.2, gl: '5100-GM' },
      { id: 'Q-5006', site: 'std', flow: 'r2r', ref: 'ADJ-0042', type: 'Adjustment', erp: 'Sage', created: '2026-10-01 16:00', status: 'Blocked', msg: 'Validation: amount is $0.00', amount: 0, gl: '5100-DEM' },
    ];

    /* ── Hierarchy (tiered setup) ──────────────────────────────────── */
    const tiers = [
      { id: 't-chem', label: 'Chemico', kind: 'Company', parent: null },
      { id: 't-ula', label: 'ULA', kind: 'Account', parent: 't-chem', site: 'ula' },
      { id: 't-mx', label: 'Mexico program', kind: 'Account', parent: 't-chem' },
      { id: 't-chi', label: 'Chihuahua Plant', kind: 'Customer', parent: 't-mx', site: 'chi' },
      { id: 't-mxl', label: 'Mexicali Plant', kind: 'Customer', parent: 't-mx', site: 'mxl' },
      { id: 't-slp', label: 'SLP Warehouse', kind: 'Warehouse', parent: 't-mx', site: 'slp' },
      { id: 't-boe', label: 'Boeing St. Louis', kind: 'Account', parent: 't-chem', site: 'boe' },
      { id: 't-gm', label: 'GM', kind: 'Account', parent: 't-chem', site: 'gm' },
      { id: 't-std', label: 'Standard Site (demo)', kind: 'Account', parent: 't-chem', site: 'std' },
    ];

    const lotFields = [{ key: 'viscosity', label: 'Viscosity (cP)' }, { key: 'coa', label: 'Certificate of analysis #' }];
    const usage30 = { 'CH-1001': 18, 'CH-1002': 12.5, 'CH-1003': 22, 'CH-1004': 14, 'CH-1005': 40, 'CH-1006': 14, 'CH-1007': 26, 'CH-1008': 120, 'CH-1010': 30, 'CH-1009': 2, 'CH-1011': 6, 'CH-1012': 10 };
    const usageF = { ula: 1, chi: 0.8, mxl: 0.6, slp: 1.5, std: 0.5, boe: 0.4, gm: 1.2 };

    return {
      v: 6, binTypes, programs, erpItems, erpHolds: [], cutover: { map: cutMap, done: '' }, sites, warehouses, costCenters, vendors, customers, items, bins, lots, inv, binMM, whMM, approved, users, groups, roles, permList, mods, modules, settings,
      orders, pos, transfers, counts, countLines, lastCount, reviews, txns, audit, savedReports, schedules, alerts, inbox, jobs, erpQueue, tiers, lotFields, usage30, usageF,
      returns: [], unpostReqs: [{ id: 'UP-01', site: 'ula', txn: 'T1004', reason: 'Wrong can recorded — the leaking can was from A-02-05', by: 'Marcus Reed', when: '2026-10-05 07:30', status: 'Pending' }],
      seq: { po: 77900, so: 24600, to: 1030, cc: 520, adj: 50, rt: 10, kit: 10, txn: 2000, rq: 7720 },
      scannerQueue: [], views: [], catalog: {},
    };
  };
})();
