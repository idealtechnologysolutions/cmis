# Chemico CMIS — Unified prototype

Last updated: 8 Dec 2026 — merged prototype (FlowTrac manual features, Sprint 1 v6 rules, Web v9 safeguards).

Front-end demo for client approval. It merges three sources into one app:

- the CMIS prototype (web v8, Sprint 1 item maintenance, scanner, coolant analysis),
- every FlowTrac function from the user manual, rebuilt in the prototype's design (logic and flow kept, old screens not copied),
- the Next Gen CMIS client requirements (ULA, Mexico, Boeing, GM Wentzville).

There is no server. Data lives in the browser and can be reset at any time.

## Open it

| File | What it is |
|---|---|
| `index.html` | The web app. Double-click to open — no install, no server. |
| `scanner.html` | The handheld scanner (simulated Zebra TC-series), offline-first. Opens from the web app's sidebar. |
| `modules/coolant-analysis.html` | The prototype's coolant analysis module, unchanged. Shown inside the web app under Reports → Coolant analysis. |
| `dist/` | Single-file copies of `index.html` and `scanner.html` (everything inlined) for e-mailing. Keep `dist/modules/` next to them for coolant analysis. |

Works in current Chrome, Edge and Firefox. The demo date is fixed at **2026-10-05** so expiry, due dates and ages stay meaningful.

## How to demo it

1. Sign in: pick a site, pick a person, click **Sign in with Microsoft**.
2. Use the **person menu** (top right, your name) to switch person — each role sees different screens — and the **site picker** in the top bar to switch site (each site has different modules).
3. **Help** (top bar) → *Help for this screen* gives short how-tos; *Show tips on every screen* keeps the tips visible; *Report a problem* logs a problem with severity (listed under Setup → System & jobs).
4. The environment menu (top bar, admins) switches between **Live**, **Beta** and **Demo** — each keeps its own data.
5. **EN / ES** in the top bar switches language. Spanish covers the sign-in, customer portal, kiosk, order status, order details and all table controls.
6. Help → About this prototype → **Reset demo data**.

### Usability features

- **Compact header:** title and site on one line, so data shows without scrolling.
- **My work:** the top of the sidebar lists the screens each role uses most; the other groups fold open and closed.
- **Tips on first visit:** each screen explains itself once (“Got it” hides it); the ⓘ next to the title brings it back.
- **Plain words for customers:** customer and kiosk roles see “Lot number”, “Supplier lot”, “Unit”, “On order” instead of internal terms, and staff-only columns are hidden.
- **Fewer columns on smaller screens:** optional columns start hidden below 1500 px wide; all are under Columns.

Good starting points:

| Story | Person · site | Where |
|---|---|---|
| Two-tier approval (Mexico) | Ana Lucía Torres → Luis Ortega → Gabriela Ríos · Chihuahua | Customer portal → Approvals → Outbound |
| Approved bins, block/warn (ULA) | Karen Holt · ULA | Quick actions → Move; Receiving |
| System lots and label scan | Marcus Reed · ULA | Receiving → Receive (scan `CH-1003~L2610-044~2027-10-01`) |
| Count-based usage (GM) | Tom Becker · Wentzville | Cycle counts |
| Portal reorder (GM) | Jordan Alvarez · Wentzville | Customer portal → My orders → Reorder |
| Bin tags, RFID, serials (Boeing) | Marcus Reed · Boeing | Bins; scanner → RFID read |
| Expired stock, recertify, discard | Dana Whitfield · any | Expired & holds |
| Unpost with approval | Marcus Reed requests, Karen Holt approves · ULA | Transactions → open a row → Request unpost |
| Scanner offline + sync | Marcus Reed · ULA | `scanner.html` → go Offline, scan, go Online, Sync |

## What is real and what is simulated

**Real in the demo:** every screen, form, rule and calculation; role and site access; saved views; exports to Excel (.xlsx), CSV and PDF; label sheets; import of Excel/CSV files with row checks; the scanner's offline queue and safe re-sync.

**Simulated:** ERP sync (Sage FTP, P21 API), Sphera, Power BI, e-mail delivery (messages land in the in-app Inbox), Microsoft sign-in, scanner hardware and the RFID reader.

## Source layout

```
index.html, scanner.html     pages (plain script tags, no build step)
css/broadsheet.css           Broadsheet design system — copied unchanged from the prototype
css/chemico-brand.css        Chemico brand layer — copied unchanged from the prototype
css/phosphor-duotone.css     Phosphor icons (duotone) — from the prototype
css/app.css                  layout and component classes, built only from the tokens above
fonts/, img/                 Jost, Source Serif 4, Phosphor, Chemico logo — from the prototype
js/vendor/                   React 18, htm, SheetJS (Excel), jsPDF + autotable (PDF)
js/core.js                   helpers: quantities to 4 decimals, dates, label parser, CSV
js/i18n.js                   Spanish text and plain wording for customer roles
js/data.js                   demo data (sites, items, bins, lots, orders, POs, users, roles …)
js/store.js                  the data store and every business rule (one place for all screens)
js/ui.js                     shared components: data table, dialogs, drawers, tabs, fields, exports
js/app.js                    sign-in, header, sidebar, page header, routing, help, problem report
js/help.js                   per-screen help tips
js/screens/overview.js       Dashboard, Inbox & alerts, Approvals
js/screens/items.js          Items (incl. Sprint 1), Kits & repack, Bins, Lots, label sheet
js/screens/inventory.js      Inventory, Point in time, Min/max & reorder, Expired & holds
js/screens/movements.js      Quick actions, Transactions, Warehouse transfers, Cycle counts, Needs review
js/screens/orders.js         Purchase orders, Receiving, Outbound, Returns, Order status, Customer portal
js/screens/reports.js        Reports, Analytics, Coolant analysis, Audit log
js/screens/setup.js          Site configuration, Tiered setup, Users & roles, Customers & vendors,
                             Import & labels, Integrations, System & jobs
js/scanner.js                the scanner app
modules/                     coolant analysis module from the prototype (unchanged) + its support files
tools/build_single.py        rebuilds dist/ (python3 tools/build_single.py)
tests/e2e_flows.py           62 end-to-end checks of the rules and flows (Playwright: python3 tests/e2e_flows.py)
tests/e2e_flowtrac_gaps.py   40 checks for the 7 Dec FlowTrac-manual additions (python3 tests/e2e_flowtrac_gaps.py)
tests/e2e_sprint1_merge.py   35 checks for the Sprint 1 v6 rules and Web v9 safeguards (python3 tests/e2e_sprint1_merge.py)
tests/review_vs_feature_summary.py  29 checks: every screen × person × site in EN and ES (1,012 loads) + features from the 5 Dec summary
CHECKLIST.md                 What every new version must keep — give it to each Claude session
COVERAGE.md                  every requirement → where it is in this prototype
```

All business rules live in `js/store.js` (actions `CMIS.A.*`, queries `CMIS.Q.*`), so the SPA team can read the intended behaviour in one file.

## Decisions taken where the client has not decided yet

| Open point | Choice in the demo | Where to change |
|---|---|---|
| Lot and expiry level (item vs customer + warehouse) | Item for all sites, Boeing set to customer + warehouse as an example | Site configuration |
| Transfer into a non-approved bin when the rule is Block | Blocked, same as receiving | Site configuration → Non-approved bin |
| Expiry used for status and FEFO | Per item: earlier of the two, customer, or manufacturer | Item → Edit |
| $0 cost on PO lines and receipts | Blocked | Site configuration |
| Unpost / void | Request + supervisor approval → reversal dated today | Site configuration |
| Adjustment limit | 50 units (and 10× that in value) per adjustment for non-supervisors | Site configuration |
| Xero, QuickBooks, Shopify, ShipStation | Not built — listed under Integrations to confirm | Integrations |
| Water system analytics | Later phase (client document) | — |
| PO approval limit | ULA $2,500; other sites off (0) | Site configuration → PO approval required above |
| Where damaged-at-receipt stock goes | The receiving warehouse's Quarantine / inspection bin, reason required | Receive dialog |
| Customer order limits | Example: CH-1002 at Chihuahua and Mexicali, 10 per order and 30 per 30 days | Items → Order limits |
| Suggested transfers | Only within a site or out of SLP (Chemico-owned) — consigned stock never moves between customers | Warehouse transfers |
| Programs | ULA · Aero; Mexico (Chihuahua, Mexicali, SLP); Boeing; Wentzville · Auto; Standard. Customer item codes are unique per program. The CMIS item key and lot prefixes stay per site. | `js/data.js` programs |
| ERP item master | Seeded from the items plus 5 unlinked ERP items to pick from | Integrations → ERP item sync |
| Cutover target | P21 item = the customer code; editable per item before the run | Integrations → Sage → P21 cutover |
