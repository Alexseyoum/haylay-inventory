# Haylay Inventory & Sales — requirements and decisions

Living document. Facts from the client are marked **client**, decisions taken by Alexander are marked **decision**, and things we do not know yet are under *Unknowns*. Update it whenever the client comments. The checkpoint log is in [PROGRESS.md](PROGRESS.md).

## The client

- **client** Haylay trades parts and goods from two warehouses and two shops in Addis Ababa and Mekele, on a manual system he wants to upgrade.
- **client** Full requirements are not available yet. We are building a demo; he will comment and features will be kept, changed or removed.
- **client** Two users for now: the **owner** and a **salesperson**.

## What the demo must show

### Sign in
- One sign-in page with a neutral "Inventory & Sales System" text mark (no previous-client branding).
- Credentials decide the role: OWNER lands on the owner dashboard, SALES on the shop view.

### Owner
- Item inventory table with: part number, part name, item code, quantity per location, purchase price, selling price, picture.
- Add, edit and delete items; upload a picture per item.
- Columns are his: he can **add** his own columns (text, number, date) and **rename** every column label, including built-in ones (e.g. "Quantity" → ብዛት), reorder them and delete custom ones. Labels and values accept Amharic and Tigrinya text.
- Locations are his too: add new shops and warehouses, rename them, change their city, deactivate ones no longer used, and choose which shop a salesperson belongs to.
- Stock control: receive stock into a warehouse, adjust, and transfer quantities from a warehouse to a shop. The shop's stock is what its salesperson may sell ("assign 20 of 50").
- Sees every sale, every payment, every customer balance and the real stock in all four locations.
- Reports: sales by day/shop/salesperson/item, payments by method, outstanding customer balances, gross margin (purchase vs selling price), simple cash book (payments in, expenses out).

### Salesperson
- Sees only the items and quantities of **their shop**.
- Records a sale (e.g. 10 bearings at 200 Birr), price defaulting to the item's selling price.
- Can sell on a payment plan: pick or create a customer, record the deposit, the sale shows the remaining balance; later payments are recorded against the sale. No due dates for the demo.
- Never sees purchase prices or margins.

## Decisions (2026-10-11)

- **decision** Keep the platform layer (auth, roles, server actions, money, numbering, activity log, UI kit, tests).
- **decision** Tag the bootstrap commit, then remove enquiries, projects/deliverables, HR and quotations from `main`. Reshape Client → Customer and Invoice + Payment → Sale + Payment instead of deleting them.
- **decision** Roles: OWNER, SALES. One salesperson per shop for now; a SALES user belongs to one shop. Keep the model open for per-person quotas later.
- **decision** Money in Birr (ETB) as Decimal(14,2), computed on the server only.
- **decision** Multi-location from day one: Location (WAREHOUSE | SHOP, city), stock level per item per location, append-only stock ledger. Locations are owner-managed (add, rename, change city, deactivate); the seed starts with a warehouse and a shop in each of Addis Ababa and Mekele as an assumption.
- **decision** Custom columns: one `ItemColumn` table holding built-in and custom columns (label, type, order, visibility); custom values live in a JSON `attributes` column on Item, validated server-side against the column definitions. No migrations needed when the owner adds a column.
- **decision** Owner item editing: edit dialog first; inline editing of quantity and custom cells as a later enhancement.
- **decision** "Accounting" for the demo means the Reports area plus a simple Expense record. No general ledger, no tax.
- **decision** Branding neutral until assets arrive. Ethiopic font bundled so Amharic/Tigrinya renders everywhere. Keyboards come from the OS.
- **decision** Images stored on local disk in a git-ignored folder on E:, served through an authenticated route, resized with sharp, 5 MB limit.
- **decision** Reference only: `E:\ERP with qoder\gold-shop-ERP` (Convex + Clerk) for the partial-payment and customer-balance flow. No code reuse; its float-based balances are not copied.

## Target data model (phase 1)

```
Role          OWNER | SALES
User          + shopId? (SALES belongs to one shop)
Location      name, type WAREHOUSE | SHOP, city, active
Item          partNumber, partName, itemCode (unique), purchasePrice, sellingPrice,
              imagePath?, attributes Json, active
ItemColumn    key, label, type TEXT|NUMBER|DATE|MONEY|IMAGE, builtIn, sortOrder, required, visible
StockLevel    itemId, locationId, quantity                      (cached)
StockMovement itemId, locationId, type RECEIVE|ADJUST|TRANSFER_OUT|TRANSFER_IN|SALE|SALE_REVERSAL,
              quantity (signed), note, transferRef?, createdById  (ledger = truth)
Customer      name, phone, address, notes
Sale          number SAL-2026-0001, shopId, soldById, customerId?, saleDate,
              total, amountPaid, status PAID|PARTIALLY_PAID|VOID, note
SaleItem      itemId, description, quantity, unitPrice, amount
Payment       saleId, amount, method CASH|BANK_TRANSFER|MOBILE_MONEY, reference, receivedOn, recordedById
Expense       date, category, description, amount, method, locationId?, recordedById
```

Built-in column keys: partNumber, partName, itemCode, quantity (derived from StockLevel), purchasePrice, sellingPrice, image. The owner may rename, reorder and hide them but not delete or retype them.

## Unknowns (ask the client)

- Several salespeople per shop? Do warehouses map to specific shops?
- Units of measure beyond "pieces"? Fractional quantities?
- Barcodes or labels needed? Receipt printing?
- May a salesperson sell below the selling price?
- Returns and exchanges?
- Expense categories he uses; whether he wants due dates on credit sales.
- Branding assets, colours, logo.

## Decisions taken during the build

- **decision** (checkpoint 6) A sale that is not fully paid at the counter requires a customer account. Walk-in sales are cash only.
- **decision** (checkpoint 6) Voiding a sale (owner only, reason required) returns the goods to the shop stock and records any money already received as a negative "refund" payment, so payment totals stay truthful without a separate refund feature.
- **decision** (checkpoint 6) A salesperson sees every customer and their total balance, but only the sales and payments of their own shop. Customers with any sale on record cannot be deleted.
- **decision** (checkpoint 5) Stock adjustments are entered as the counted quantity; the difference is what gets recorded, always with a reason.
- **decision** (checkpoint 3) Items that were ever sold can only be deactivated, never deleted; items never sold can be deleted together with their stock history.

## Unknowns added during the build

- Returns and refunds: the demo voids a whole sale and records the refund; partial returns would need their own flow.
- Receipt or invoice printing for the customer at the counter.
- Whether salespeople should be allowed to record expenses (petty cash) at their shop.
- Low-stock alerts: a reorder level per item and shop if the owner wants warnings.
