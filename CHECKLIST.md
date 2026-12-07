# CMIS prototype — checklist for every new version

Give this file, `COVERAGE.md` and `README.md` to every Claude session that changes the prototype.
Before a version is pushed or shown to Chemico, every line below must still be true, and all four test suites must pass.

```
python3 tests/e2e_flows.py           # 62 checks — core flows
python3 tests/e2e_flowtrac_gaps.py   # 40 checks — FlowTrac manual additions
python3 tests/e2e_sprint1_merge.py   # 35 checks — Sprint 1 v6 rules and Web v9 safeguards
python3 tests/review_vs_feature_summary.py  # 29 checks — 1,012 screen loads EN/ES + summary features
python3 tools/build_single.py        # rebuild dist/ after any change
```

## Inputs every session must be given

- Next Gen CMIS Requirements **v2.1** (not v2.0)
- FlowTrac procedures **F001–F014** and the requirements matrix (CMIS_Requirements.xlsx)
- FlowTrac user manual **Ch00–Ch15**
- Chemico's answers to the Sprint 1 review questions (Review 2)
- CMIS Requirements & Workflows doc and the Sprint Plan doc
- This repository as it is on GitHub — never an older download

## Rules that must not be lost

### Sprint 1 — items
- [ ] A CMIS item links to exactly one ERP item; all quantities are stored in the ERP Standard UOM.
- [ ] The ERP item is chosen from the ERP item master (no free typing); unknown codes are refused with suggestions.
- [ ] The ERP link is locked once the item has transactions. Only the Sage → P21 cutover can change it.
- [ ] Customer item codes are unique **within a program** (ULA · Aero, Mexico, Boeing, Wentzville · Auto, Standard).
- [ ] **Count and Pick share one UOM** (Chemico confirmed). Receive and Issue have their own.
- [ ] UOM conversions keep 4 decimals. Upload of UOMs is for Chemico Admins only.
- [ ] Expiry rules: earlier of the two, customer, manufacturer, receipt date + N days, entered at receipt, none.
- [ ] A system lot is always created at receipt, even when the manufacturer lot is optional.
- [ ] Track by: quantity only / lot & quantity / serial — locked once used.
- [ ] Stock type: Chemico stock or account owned (owner = customer, carried onto lots).
- [ ] Alternate part numbers, customer part numbers and pop-up notes are searchable / shown where the item is used.
- [ ] Allowed vendors stay **on hold (preview only) until Sprint 7**.
- [ ] ERP item sync: Sage by Excel upload twice a month, P21 on every change. A **Standard UOM change from the ERP is never applied** — it is held and Admins are alerted.
- [ ] Sage → P21 cutover: consolidation allowed, Standard UOM mismatch blocks the run, stored quantities never change.

### Receiving and purchasing
- [ ] One vendor per PO, **each item once per PO**.
- [ ] $0 cost lines blocked (site rule).
- [ ] POs above the site approval limit wait in Approvals and are not sent to the ERP until approved; reject needs a comment.
- [ ] Receiving more than is open on a PO shows a warning and is logged as an over-receipt.
- [ ] Damaged quantity at receipt needs a reason and goes to the quarantine bin (not available).
- [ ] Non-approved bin: Warn (reason) or Block per site.

### Stock
- [ ] Bin types carry four flags: on hand, available, can move out, can receive into. Changes are audited.
- [ ] FEFO allocation; expired and held stock is never picked, moved for use or adjusted down.
- [ ] Unpost / void = request + supervisor approval → reversal dated today.
- [ ] Below min = available + on PO + in transit < min. Past-due open POs are flagged on the reorder screen.
- [ ] Suggested transfers only within a site or out of SLP — consigned stock never moves between customers.

### Orders
- [ ] Requisitions: Tier 1, then Tier 2 above the site threshold; reject needs a comment.
- [ ] Customer order limits per item and site: per order and per rolling period.

### Admin
- [ ] Every action is in the audit log with who, when and the reason.
- [ ] ERP queue validates before sending ($0 amounts and empty GL accounts are blocked).
- [ ] Backups are restored by IT, never from a screen.

## How to hand back a new version
1. Run the four test suites and the build. All must pass.
2. Update `COVERAGE.md` and `README.md` (decisions taken where Chemico has not decided).
3. Push as a **pull request** with a short change list — not "Add files via upload" — so nothing already built is overwritten.
