# Coverage — requirements → unified prototype

Every row from the gap analysis, with where it now lives. **Built** = works in the demo. **Simulated** = the screen and flow work; the outside system is faked. **Later** = out of scope for this demo by the client's own phasing. **Confirm** = needs a client decision.

## A. Client requirements (Next Gen CMIS)

| Area | Requirement | Status | Where |
|---|---|---|---|
| Roles | One role per person per site, direct or by site group | Built | Users & roles → People / Person / Site groups |
| Roles | Permission matrix by screen and action | Built | Users & roles → Roles & permissions |
| Roles | Site Manager limited to own sites, can grant only lower roles | Built | Users & roles (Site Supervisor) |
| Roles | Create custom roles | Built | Users & roles → Roles → New role (copy from an existing role) |
| Roles | Kiosk role | Built | Role *Customer Kiosk*: portal and order status only |
| Roles | Report Viewer role | Built | Role *Report Viewer* (Sam Whitaker, Boeing) |
| Roles | Cost center per customer user, kept on each order | Built | Users & roles → People (cost center column); orders carry it |
| Roles | Site Buyer cannot adjust stock | Built | Role *Site Buyer* (Helen Park, ULA) |
| Roles | Two-tier customer approval | Built | Approvals; Site configuration (approvers, threshold) |
| Items | ERP is system of record; CMIS item links to one ERP item | Built | Items → Edit (ERP item, link locked once used) |
| Items | UOM list converting to one standard UOM, UOM per function | Built | Items → UOMs |
| Items | Allowed vendors, primary from ERP | Built | Items → Vendors |
| Items | Sage → P21 cutover with aliases | Built | ERP flag per item; customer parts; Integrations |
| Items | Container description and size, expiry-required flag, manufacturer, MPN, barcode | Built | Items → Edit |
| Items | Hazmat and SDS through Sphera | Simulated | Items → Hazmat & SDS (Pull from Sphera); Reports → Hazmat inventory |
| Items | Customer part numbers, searchable | Built | Items → Customer parts; top search; portal shows them |
| Lots | Internal system lot on every receipt | Built | Receiving; Lots (system lot + manufacturer lot) |
| Lots | Barcode ItemCode~MfrLot~ExpDate | Built | Receiving label scan; top search; Quick actions → Scan a label; scanner |
| Lots | Manufacture, manufacturer expiry, customer expiry, test | Built | Lots → Update |
| Lots | Expiry change log with reason | Built | Lots → Change log |
| Lots | Days in system, days to expiry, ownership | Built | Lots list and lot drawer |
| Lots | Full lot history (incl. parent/child lots) | Built | Lot drawer → Full lot history; Reports → Lot traceability |
| Lots | Quantities to 4 decimal places | Built | Everywhere (e.g. 12.1667 GAL) |
| Bins | Area / section / level / position, bin barcode | Built | Bins → New bin |
| Bins | Quarantine and waste bins out of Available | Built | Bins → Bin types & rules; Inventory |
| Bins | Department / cost center per cabinet | Built | Bins |
| Bins | Allowed items per cabinet, warn or block — on every move | Built | Items → Storage; enforced on receive, putaway, move, scanner |
| Bins | Bin tags and point of use (Boeing) | Built | Bins (Boeing site, module Bin tags) |
| Stock | On hand, available, picked, on open pick, on PO, in transit | Built | Inventory → By item |
| Stock | Holds on bins and on lots | Built | Lots → Place hold; Expired & holds |
| Min/max | By item and warehouse | Built | Min/max & reorder → Min / max maintenance |
| Min/max | By bin (ULA) | Built | Bins → Bins under minimum; Reorder (bin level) |
| Min/max | Maintenance screen with usage and suggested values | Built | Min/max & reorder → Min / max maintenance |
| Min/max | Bulk reorder keeping the bin link | Built | Min/max & reorder → Create POs (one per vendor, bin on each line) |
| Min/max | ULA PO becomes an ERP sales order | Simulated | ERP queue (PO → SO flow) |
| Receiving | Receive to staging, then put away | Built | Site configuration; Receiving → Put away |
| Receiving | PO states open, partial, complete, void, stale | Built | Purchase orders → More |
| Receiving | Manufacturer lot, expiry, packing slip, cost at receipt | Built | Receiving dialog |
| Receiving | Receiving reports by vendor, item, date, department | Built | Receiving → Receipts; Reports → Receiving report |
| Orders | Customer usage view, same everywhere | Built | Reports → Usage by department; Analytics |
| Orders | Outbound order draft → approved → picked → shipped | Built | Outbound orders |
| Orders | Portal catalog by department, approved items per department | Built | Customer portal → Catalog & access |
| Orders | Enter an order on behalf of a customer | Built | Outbound → New order → Order on behalf of |
| Orders | Past orders and one-click reorder (GM) | Built | Customer portal → My orders → Reorder |
| Counts | Count records, approve or recount variances | Built | Cycle counts; Approvals |
| Counts | Count as usage by department (GM) | Built | Cycle counts (Wentzville) |
| Counts | Cabinet-first count with last-count date (ULA) | Built | Cycle counts → Cabinets; scanner → Count |
| Counts | Create and schedule counts | Built | Cycle counts → New count |
| Moves | Bin-to-bin transfer | Built | Quick actions; Transactions; scanner |
| Moves | Warehouse-to-warehouse transfer | Built | Warehouse transfers |
| Moves | Adjustment with reason, note, attachment, audit | Built | Quick actions → Adjust; Transactions |
| Moves | Limit who can adjust and by how much | Built | Role permission + site adjustment limit |
| Moves | Expired: isolate, recertify, discard | Built | Expired & holds |
| Moves | Downpacking (P2) | Built | Kits & repack → Downpacking |
| UX | Sort, filter, export, columns, saved views on every grid | Built | Every table (shared data table) |
| UX | Home work queue | Built | Dashboard (customizable) |
| Scanner | Zebra Android, barcode and QR | Simulated | `scanner.html` |
| Scanner | Offline download, record, sync, status | Built | `scanner.html` (offline queue, safe retry, Needs review) |
| Scanner | RFID serial tracking (Boeing) | Simulated | Scanner → RFID read; serials on lots |
| Reports | Standard report list | Built | Reports (16 reports) |
| Reports | Charts and Power BI | Built / Simulated | Analytics; Power BI area |
| Reports | Scheduled reports and alerts (P2) | Simulated delivery | Reports → Scheduled; Inbox & alerts → Alert rules |
| Reports | ERP reports | Simulated | Reports → ERP reports |
| Reports | Water system analytics | Later | Client document marks it as a later phase |
| Platform | Live, beta and demo environments | Built | Environment menu; System & jobs |
| Integration | Sage FTP and P21 API | Simulated | Integrations |
| Integration | PO automation per account, ERP flag | Built / Simulated | Site configuration (flows); Items (ERP flag) |
| Integration | Clearspider migration | Simulated | Integrations → Clearspider migration |
| Coolant | Coolant data capture (CMIS analysis) | Built | Reports → Coolant analysis (prototype module, unchanged) |

## B. FlowTrac functions (user manual) — logic kept, screens redesigned

| Area | FlowTrac function | Status | Where |
|---|---|---|---|
| Home | Dashboard widgets | Built | Dashboard → Customize |
| Home | Memorized dashboard per user | Built | Dashboard choices saved per person |
| Home | Quick screens (receive, pick, move, adjust) | Built | Quick actions |
| Home | Help menu and report a problem | Built | Help (top bar) |
| Home | English / Spanish | Built | Language switch |
| Products | Product list, search, filter, export | Built | Items |
| Products | Create and edit products | Built | Items → New item / Edit |
| Products | UOM conversions | Built | Items → UOMs |
| Products | Kits and packages, build, part out | Built | Kits & repack |
| Products | Product activity drill-down | Built | Items → Stock & activity |
| Products | Import from spreadsheet | Built | Import & labels |
| Locations | Warehouse and bin maintenance | Built | Bins |
| Locations | Print bin and product labels | Built | Bins → Print labels; Lots → Label; Import & labels |
| Inventory | Stock by product, bin, lot | Built | Inventory |
| Inventory | Point in Time | Built | Point in time |
| Inventory | Lot and serial tracking | Built | Lots (serials on Boeing syringes) |
| Inventory | Expiry tracking and Discard Expired | Built | Expired & holds |
| Inventory | Below Min and reorder | Built | Min/max & reorder |
| Receiving | Create and edit POs | Built | Purchase orders |
| Receiving | Receive against a PO | Built | Receiving |
| Receiving | Receive without a PO | Built | Receiving / Quick actions |
| Receiving | Put away | Built | Receiving → Put away; scanner |
| Moves | Bin-to-bin move | Built | Quick actions; scanner |
| Moves | Transfer orders between warehouses | Built | Warehouse transfers |
| Moves | Adjust up / down with reason | Built | Quick actions → Adjust |
| Moves | Unpost / void | Built | Transactions → Request unpost → Approvals |
| Orders | Create sales / pick orders | Built | Outbound → New order |
| Orders | Pick, pack, ship | Built | Outbound → Start picking (FEFO pick list, print) → Confirm shipment |
| Orders | Returns | Built | Returns |
| Orders | Customer and vendor maintenance | Built | Customers & vendors |
| Counts | Count plans and scheduled counts | Built | Cycle counts |
| Counts | Count entry and variance posting | Built | Cycle counts; scanner |
| Reports | Standard reports | Built | Reports |
| Reports | Saved views / memorized reports | Built | Saved views on every table; custom report builder |
| Reports | Charts | Built | Analytics |
| Reports | Scheduled / e-mailed reports | Simulated delivery | Reports → Scheduled |
| Reports | Export Excel, CSV, PDF | Built | Every table and report |
| Admin | Users, roles, permissions | Built | Users & roles |
| Admin | Company and site settings | Built | Site configuration; Tiered setup |
| Admin | Transaction log and audit | Built | Transactions; Audit log |
| Admin | ERP sync queue with errors | Built | Integrations → ERP queue |
| Admin | Automated programs and status | Built | System & jobs |
| Admin | Database snapshots and backup | Built (info only) | System & jobs → Backups (no restore button by design) |
| Admin | Xero, QuickBooks, Shopify, ShipStation | Out of scope (Chemico, 8 Dec: Sage and P21 only) | Integrations → Other FlowTrac connectors |
| Scanner | Mobile scanner | Built | `scanner.html` |

### Added 7 Dec 2026 from the FlowTrac user manual (Ch00–Ch15)

| Area | FlowTrac function | Status | Where |
|---|---|---|---|
| Locations | Bin-type flags: on hand / available / transferable / receivable | Built | Bins → Bin types & rules (switches, audited) |
| Receiving | Order Authorization — POs over a limit need approval before the ERP | Built | Site configuration → PO approval; Approvals; PO drawer |
| Receiving | Damaged goods at receipt (Damaged bin) | Built | Receive dialog → Damaged qty + reason → quarantine bin |
| Products | Track By (quantity only / lot & quantity / serial) | Built | Items → Edit → Track by (locked once used) |
| Products | Stock type / Owned By (account-owned items) | Built | Items → Edit → Stock type; owner carried on new lots |
| Products | Alternate (interchange) part numbers | Built | Items → Edit → Alternate part numbers; top search |
| Products | Pop-up notes with attachment | Built | Items → Notes; shows on receive, move, issue, adjust, new order |
| Orders | Pick-account order limits (per order, per period) | Built | Items → Order limits; enforced on New order |
| Moves | Warehouse Transfer Needs | Built | Warehouse transfers → Suggested transfers → Create transfer |

### Merged 7 Dec 2026 from Sprint 1 Item Maintenance v6 and Web v9

| Area | Rule (source) | Status | Where |
|---|---|---|---|
| Items | Programs; customer item code unique within its program (v6) | Built | Items → Customer parts (program column, check per program) |
| Items | ERP item chosen from the ERP item master, read-only header, "not found" hint (v6) | Built | Items → New item / Edit |
| Items | ERP link locked once the item has transactions — only the cutover changes it (v6) | Built | Item save rule |
| Items | Count and Pick share one UOM (Chemico Review 2) | Built | Items → UOMs → "Pick and count" |
| Items | Upload UOMs — Admins only, 4-decimal conversions (v6) | Built | Items → UOMs → Upload UOMs |
| Items | Expiry rules: receipt date + N days, entered at receipt (v6 / F001) | Built | Items → Edit → Expiry used for status and FEFO |
| Items | Allowed vendors on hold until Sprint 7 (Chemico) | Preview only | Items → Vendors |
| Integrations | ERP item sync: Sage Excel upload twice a month, P21 on every change; Standard UOM change held + Admins alerted (v6) | Built (simulated) | Integrations → ERP item sync |
| Integrations | Sage → P21 cutover with consolidation, UOM check, stored qty unchanged (v6) | Built | Integrations → Sage → P21 cutover |
| Receiving | Over-receipt warning, logged on post (v9) | Built | Receive dialog; Audit log "Over-receipt" |
| Purchasing | One vendor per PO, each item once per PO (v9) | Built | PO save rule; Reorder combines lines |
| Reorder | Past-due open POs banner (v9) | Built | Min/max & reorder |
| Moves | Adjustment reasons Customer usage and Downpack (v9) | Built | Quick actions → Adjust |

## C. FlowTrac problems (Chapter 15 register) designed out

| FlowTrac problem | Severity | How the prototype prevents it | Check it |
|---|---|---|---|
| Automated programs silently stopped since 10/10/2022 | Critical | Job monitor with last run, result, next run, Run now, alert on failure | System & jobs (P21 receipt push shows Failed) |
| Restore button on database snapshots | Critical | No restore in the app; IT ticket only | System & jobs → Backups |
| Back-dating posted transactions | High | Time set by the system; fixes are reversals dated today | Transactions → Request unpost |
| Lot dates changed without a trail | High | Reason required, change log on the lot, audit entry | Lots → Update |
| Select All acts on other users' records | High | No bulk action across users; selection is per table page | — |
| Below Min uses different formulas | High | One rule: available + on PO + in transit < min, shown on screen | Min/max & reorder; Dashboard |
| Adjust Up with CASE12 posts the wrong quantity | High | Adjustments post in the standard UOM; receipts convert by UOM factor shown on the line | Quick actions → Adjust; Receiving |
| Anyone can delete others' saved views | High | Views have an owner; only the owner or an admin can delete | Any table → Views |
| Lots received at $0 cost | High | $0 cost blocked on items, PO lines and receipts (site rule) | Purchase orders; Receiving |
| Point in Time misreads the time of day | High | 24-hour time in the site time zone, compared as the same format | Point in time |
| Expired serial items missing from Discard Expired | High | Discard includes serials and closes them | Expired & holds (Boeing) |
| 383 $0 ERP syncs with empty GL | High | Records validated before the queue; Blocked list with Fix | Integrations → ERP queue |

The other 44 Medium / Low problems from the register are covered by the same shared components (one data table, one dialog style, one set of rules) and should become test cases for the SPA build.

## D. Chemico's answers of 10 Dec 2026

| Decision | Where | Test |
|---|---|---|
| ULA on P21, POs → P21 sales orders, issues only | Sites seed, ULA modules | `e2e_chemico_10dec.py` |
| No PO approval limit, no count approval, no damaged at receipt, no preset order limits | Site configuration (settings kept) | `e2e_chemico_10dec.py` |
| Kits / part out / downpacking and point in time off | Site modules `kits`, `pointInTime` | `e2e_chemico_10dec.py` |
| Item control per bin (Free / Restricted / Warning) | Bins → Edit; `Q.binControl` | `e2e_chemico_10dec.py`, `e2e_flows.py` |
| Backordered status, no split PO; ERP fees note | Purchase orders, Receiving | `e2e_chemico_10dec.py` |
| Costs off at US sites | Site configuration → Keep cost and price | `e2e_chemico_10dec.py`, `e2e_flows.py` |
| Count transaction type; count-ups follow bin control | Cycle counts | `e2e_chemico_10dec.py` |
| Reorder subtracts outbound still to pick | Min/max & reorder | `e2e_chemico_10dec.py` |
| Day-one reports; customer viewers see only those | Reports | `e2e_chemico_10dec.py` |
| Programs created as needed | Customers & vendors → Programs | `e2e_chemico_10dec.py` |
