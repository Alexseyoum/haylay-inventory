/**
 * Demo seed for Haylay Inventory & Sales. All records are fictional. Run with
 * `npm run db:seed` (refuses to run twice) or `npm run db:seed -- --force` to wipe
 * the demo database and reload it.
 *
 * Demo account passwords come from DEMO_SEED_PASSWORD in .env (never committed).
 */
import "dotenv/config";
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { prisma } from "../src/lib/db";
import { nextSaleNumber } from "../src/lib/numbering";

const force = process.argv.includes("--force");
const PASSWORD = process.env.DEMO_SEED_PASSWORD;
if (!PASSWORD || PASSWORD === "change-me") {
  console.error("Set DEMO_SEED_PASSWORD in .env before seeding.");
  process.exit(1);
}

const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const ts = (iso: string) => new Date(iso);

type Role = "OWNER" | "SALES";
type MovementType = "RECEIVE" | "ADJUST" | "TRANSFER_OUT" | "TRANSFER_IN" | "SALE";
type PaymentMethod = "CASH" | "BANK_TRANSFER" | "MOBILE_MONEY";

async function wipe() {
  // Order respects foreign keys.
  await prisma.activityLog.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.saleItem.deleteMany();
  await prisma.stockMovement.deleteMany();
  await prisma.sale.deleteMany();
  await prisma.stockLevel.deleteMany();
  await prisma.expense.deleteMany();
  await prisma.customer.deleteMany();
  await prisma.item.deleteMany();
  await prisma.itemColumn.deleteMany();
  await prisma.counter.deleteMany();
  await prisma.session.deleteMany();
  await prisma.account.deleteMany();
  await prisma.verification.deleteMany();
  await prisma.user.deleteMany();
  await prisma.location.deleteMany();
}

async function createUser(name: string, email: string, role: Role, shopId: string | null = null) {
  const id = randomUUID();
  const now = new Date();
  await prisma.user.create({
    data: {
      id,
      name,
      email,
      emailVerified: true,
      role,
      shopId,
      active: true,
      createdAt: now,
      updatedAt: now,
      accounts: {
        create: {
          id: randomUUID(),
          accountId: id,
          providerId: "credential",
          password: await hashPassword(PASSWORD!),
          createdAt: now,
          updatedAt: now,
        },
      },
    },
  });
  return id;
}

// Running balances per item+location so the ledger and the cached levels agree.
const balances = new Map<string, number>();

async function move(args: {
  itemId: string;
  locationId: string;
  type: MovementType;
  quantity: number;
  unitCost?: number;
  note?: string;
  transferRef?: string;
  saleId?: string;
  createdById: string;
  createdAt: Date;
}) {
  const key = `${args.itemId}:${args.locationId}`;
  const balance = (balances.get(key) ?? 0) + args.quantity;
  if (balance < 0) throw new Error(`Seed would make stock negative for ${key}`);
  balances.set(key, balance);
  await prisma.stockMovement.create({
    data: {
      itemId: args.itemId,
      locationId: args.locationId,
      type: args.type,
      quantity: args.quantity,
      balanceAfter: balance,
      unitCost: args.unitCost,
      note: args.note,
      transferRef: args.transferRef,
      saleId: args.saleId,
      createdById: args.createdById,
      createdAt: args.createdAt,
    },
  });
  await prisma.stockLevel.upsert({
    where: { itemId_locationId: { itemId: args.itemId, locationId: args.locationId } },
    create: { itemId: args.itemId, locationId: args.locationId, quantity: balance },
    update: { quantity: balance },
  });
}

async function transfer(itemId: string, from: string, to: string, quantity: number, createdById: string, createdAt: Date, note: string) {
  const transferRef = randomUUID();
  await move({ itemId, locationId: from, type: "TRANSFER_OUT", quantity: -quantity, transferRef, note, createdById, createdAt });
  await move({ itemId, locationId: to, type: "TRANSFER_IN", quantity, transferRef, note, createdById, createdAt });
}

// [partNumber, partName, itemCode, Amharic name, brand, purchasePrice, sellingPrice, addisWh, mekeleWh, toAddisShop, toMekeleShop]
const ITEMS: Array<[string, string, string, string, string, number, number, number, number, number, number]> = [
  ["HL-BRG-6204", "Wheel bearing 6204", "1001", "ባሪንግ 6204", "SKF", 350, 520, 120, 80, 40, 30],
  ["HL-BRK-COR", "Brake pad set (Corolla)", "1002", "ፍሬን ፓድ", "Bosch", 1800, 2600, 40, 25, 12, 8],
  ["HL-FLT-OIL1", "Oil filter", "1003", "የዘይት ማጣሪያ", "Toyota", 420, 650, 200, 120, 60, 40],
  ["HL-FLT-AIR1", "Air filter", "1004", "የአየር ማጣሪያ", "Denso", 600, 900, 90, 60, 30, 20],
  ["HL-SPK-NGK", "Spark plug", "1005", "ሻማ", "NGK", 180, 300, 300, 200, 100, 80],
  ["HL-BLT-FAN", "Fan belt", "1006", "የፋን ቀበቶ", "Gates", 450, 700, 70, 50, 20, 15],
  ["HL-CLT-PLT", "Clutch plate", "1007", "ክላች ፕሌት", "Exedy", 3200, 4500, 18, 12, 5, 4],
  ["HL-SHK-FRT", "Shock absorber (front)", "1008", "ሾክ አብዞርበር", "KYB", 2900, 4200, 24, 16, 8, 6],
  ["HL-BLB-H4", "Headlight bulb H4", "1009", "የፊት መብራት አምፑል", "Osram", 150, 260, 150, 100, 50, 40],
  ["HL-OIL-5W30", "Engine oil 5W-30 (4 L)", "1010", "የሞተር ዘይት", "Total", 1400, 1950, 80, 60, 30, 20],
  ["HL-HOS-RAD", "Radiator hose", "1011", "የራዲያተር ቱቦ", "Gates", 520, 800, 45, 30, 15, 10],
  ["HL-BAT-70", "Battery 12V 70Ah", "1012", "ባትሪ", "Exide", 7800, 10500, 15, 10, 5, 3],
  ["HL-TRE-01", "Tie rod end", "1013", "ታይ ሮድ", "555", 650, 950, 60, 40, 20, 12],
  ["HL-WPR-20", "Wiper blade 20 inch", "1014", "ዋይፐር", "Bosch", 280, 450, 100, 70, 40, 30],
];

interface SeedItem {
  id: string;
  partName: string;
  itemCode: string;
  purchasePrice: number;
  sellingPrice: number;
}

async function main() {
  const existing = await prisma.user.findFirst({ where: { role: "OWNER" } });
  if (existing && !force) {
    console.log("Database already seeded. Use `npm run db:seed -- --force` to wipe and reload the demo data.");
    return;
  }
  if (existing && force) {
    console.log("Wiping existing demo data...");
    await wipe();
  }

  console.log("Creating locations...");
  // Assumption to confirm with the client: one warehouse and one shop in each city.
  const addisWh = await prisma.location.create({ data: { name: "Addis Ababa Warehouse", type: "WAREHOUSE", city: "Addis Ababa", sortOrder: 1 } });
  const addisShop = await prisma.location.create({ data: { name: "Addis Ababa Shop", type: "SHOP", city: "Addis Ababa", sortOrder: 2 } });
  const mekeleWh = await prisma.location.create({ data: { name: "Mekele Warehouse", type: "WAREHOUSE", city: "Mekele", sortOrder: 3 } });
  const mekeleShop = await prisma.location.create({ data: { name: "Mekele Shop", type: "SHOP", city: "Mekele", sortOrder: 4 } });

  console.log("Creating users...");
  const owner = await createUser("Demo Owner", "owner@haylay.demo", "OWNER");
  const kidus = await createUser("Kidus Tesfaye", "sales.addis@haylay.demo", "SALES", addisShop.id);
  const selam = await createUser("Selam Berhe", "sales.mekele@haylay.demo", "SALES", mekeleShop.id);

  console.log("Creating item columns...");
  const columns: Array<{ key: string; label: string; type: "TEXT" | "NUMBER" | "DATE" | "MONEY" | "IMAGE"; builtIn: boolean; required?: boolean }> = [
    { key: "image", label: "Picture", type: "IMAGE", builtIn: true },
    { key: "partNumber", label: "Part number", type: "TEXT", builtIn: true, required: true },
    { key: "partName", label: "Part name", type: "TEXT", builtIn: true, required: true },
    { key: "itemCode", label: "Item code", type: "TEXT", builtIn: true, required: true },
    { key: "quantity", label: "Quantity", type: "NUMBER", builtIn: true },
    { key: "purchasePrice", label: "Purchase price", type: "MONEY", builtIn: true },
    { key: "sellingPrice", label: "Selling price", type: "MONEY", builtIn: true },
    { key: "name_am", label: "ስም (አማርኛ)", type: "TEXT", builtIn: false },
    { key: "brand", label: "Brand", type: "TEXT", builtIn: false },
  ];
  for (const [i, c] of columns.entries()) {
    await prisma.itemColumn.create({ data: { ...c, required: c.required ?? false, sortOrder: i + 1 } });
  }

  console.log("Creating items and stock...");
  const received = ts("2026-09-20T08:00:00.000Z");
  const moved = ts("2026-10-01T09:00:00.000Z");
  const items: Record<string, SeedItem> = {};
  for (const [partNumber, partName, itemCode, nameAm, brand, purchasePrice, sellingPrice, aWh, mWh, aShop, mShop] of ITEMS) {
    const item = await prisma.item.create({
      data: { partNumber, partName, itemCode, purchasePrice, sellingPrice, attributes: { name_am: nameAm, brand } },
    });
    items[itemCode] = { id: item.id, partName, itemCode, purchasePrice, sellingPrice };
    await move({ itemId: item.id, locationId: addisWh.id, type: "RECEIVE", quantity: aWh, unitCost: purchasePrice, note: "Opening stock", createdById: owner, createdAt: received });
    await move({ itemId: item.id, locationId: mekeleWh.id, type: "RECEIVE", quantity: mWh, unitCost: purchasePrice, note: "Opening stock", createdById: owner, createdAt: received });
    await transfer(item.id, addisWh.id, addisShop.id, aShop, owner, moved, "Stock for the shop");
    await transfer(item.id, mekeleWh.id, mekeleShop.id, mShop, owner, moved, "Stock for the shop");
  }

  console.log("Creating customers...");
  const abebe = await prisma.customer.create({ data: { name: "Abebe Garage", phone: "+251 911 000 111", address: "Bole, Addis Ababa" } });
  const mekeleTransport = await prisma.customer.create({ data: { name: "Mekele Transport PLC", phone: "+251 914 000 222", address: "Kedamay Weyane, Mekele" } });
  await prisma.customer.create({ data: { name: "ሰላም ጋራዥ", phone: "+251 912 000 333", address: "Megenagna, Addis Ababa" } });

  console.log("Creating sales and payments...");
  async function sale(opts: {
    shopId: string;
    sellerId: string;
    customerId?: string;
    date: string;
    at: string;
    lines: Array<[string, number]>;
    paid: number;
    method: PaymentMethod;
  }) {
    const number = await nextSaleNumber(prisma, d(opts.date).getUTCFullYear());
    const lines = opts.lines.map(([code, quantity], i) => {
      const it = items[code];
      return { itemId: it.id, description: `${it.partName} (${it.itemCode})`, quantity, unitPrice: it.sellingPrice, unitCost: it.purchasePrice, amount: quantity * it.sellingPrice, sortOrder: i };
    });
    const total = lines.reduce((s, l) => s + l.amount, 0);
    const fullyPaid = opts.paid >= total;
    const created = await prisma.sale.create({
      data: {
        number,
        shopId: opts.shopId,
        soldById: opts.sellerId,
        customerId: opts.customerId,
        status: fullyPaid ? "PAID" : "PARTIALLY_PAID",
        saleDate: d(opts.date),
        subtotal: total,
        discount: 0,
        total,
        amountPaid: opts.paid,
        createdAt: ts(opts.at),
        items: { create: lines },
      },
    });
    for (const l of lines) {
      await move({ itemId: l.itemId, locationId: opts.shopId, type: "SALE", quantity: -l.quantity, note: `Sale ${number}`, saleId: created.id, createdById: opts.sellerId, createdAt: ts(opts.at) });
    }
    if (opts.paid > 0) {
      await prisma.payment.create({
        data: { saleId: created.id, amount: opts.paid, method: opts.method, receivedOn: d(opts.date), note: fullyPaid ? "Paid at sale" : "Deposit at sale", recordedById: opts.sellerId, createdAt: ts(opts.at) },
      });
    }
    return { id: created.id, number, total };
  }

  async function laterPayment(saleId: string, amount: number, date: string, method: PaymentMethod, recordedById: string, total: number, paidSoFar: number) {
    await prisma.payment.create({ data: { saleId, amount, method, receivedOn: d(date), recordedById, createdAt: ts(`${date}T10:00:00.000Z`) } });
    const paid = paidSoFar + amount;
    await prisma.sale.update({ where: { id: saleId }, data: { amountPaid: paid, status: paid >= total ? "PAID" : "PARTIALLY_PAID" } });
  }

  const s1 = await sale({ shopId: addisShop.id, sellerId: kidus, date: "2026-10-03", at: "2026-10-03T07:40:00.000Z", lines: [["1005", 2], ["1003", 1]], paid: 1250, method: "CASH" });
  const s2 = await sale({ shopId: mekeleShop.id, sellerId: selam, customerId: mekeleTransport.id, date: "2026-10-05", at: "2026-10-05T08:15:00.000Z", lines: [["1012", 1], ["1006", 2]], paid: 5000, method: "BANK_TRANSFER" });
  await laterPayment(s2.id, 3000, "2026-10-09", "MOBILE_MONEY", selam, s2.total, 5000);
  const s3 = await sale({ shopId: addisShop.id, sellerId: kidus, customerId: abebe.id, date: "2026-10-07", at: "2026-10-07T11:05:00.000Z", lines: [["1002", 4]], paid: 4000, method: "CASH" });
  await laterPayment(s3.id, 6400, "2026-10-10", "CASH", kidus, s3.total, 4000);
  const s4 = await sale({ shopId: mekeleShop.id, sellerId: selam, date: "2026-10-10", at: "2026-10-10T13:30:00.000Z", lines: [["1014", 3], ["1009", 2]], paid: 1870, method: "CASH" });

  console.log("Creating expenses...");
  await prisma.expense.createMany({
    data: [
      { expenseDate: d("2026-10-02"), category: "Rent", description: "Addis Ababa shop rent, October", amount: 15000, method: "BANK_TRANSFER", locationId: addisShop.id, recordedById: owner },
      { expenseDate: d("2026-10-06"), category: "Transport", description: "Delivery of stock to Mekele", amount: 3500, method: "CASH", locationId: mekeleWh.id, recordedById: owner },
      { expenseDate: d("2026-10-08"), category: "Utilities", description: "Electricity, Addis Ababa warehouse", amount: 1200, method: "CASH", locationId: addisWh.id, recordedById: owner },
    ],
  });

  console.log("Creating activity log...");
  const log = (actorId: string, entity: string, entityId: string, action: string, summary: string, createdAt: string) =>
    prisma.activityLog.create({ data: { actorId, entity, entityId, action, summary, createdAt: ts(createdAt) } });
  await log(owner, "Location", addisWh.id, "created", "Locations set up: 2 warehouses and 2 shops", "2026-09-19T10:00:00.000Z");
  await log(owner, "Item", "seed", "received", `Opening stock received for ${ITEMS.length} items`, "2026-09-20T08:30:00.000Z");
  await log(owner, "Stock", "seed", "transferred", "Stock transferred from the warehouses to both shops", "2026-10-01T09:30:00.000Z");
  await log(owner, "User", kidus, "created", "User Kidus Tesfaye (Sales) assigned to Addis Ababa Shop", "2026-10-02T08:00:00.000Z");
  await log(owner, "User", selam, "created", "User Selam Berhe (Sales) assigned to Mekele Shop", "2026-10-02T08:05:00.000Z");
  await log(kidus, "Sale", s1.id, "created", `Sale ${s1.number} of ETB 1,250.00 at Addis Ababa Shop by Kidus Tesfaye`, "2026-10-03T07:41:00.000Z");
  await log(selam, "Sale", s2.id, "created", `Sale ${s2.number} of ETB 11,900.00 at Mekele Shop by Selam Berhe (ETB 6,900.00 outstanding)`, "2026-10-05T08:16:00.000Z");
  await log(kidus, "Sale", s3.id, "payment_recorded", `Payment of ETB 6,400.00 recorded against ${s3.number} by Kidus Tesfaye; fully paid`, "2026-10-10T10:00:00.000Z");
  await log(selam, "Sale", s4.id, "created", `Sale ${s4.number} of ETB 1,870.00 at Mekele Shop by Selam Berhe`, "2026-10-10T13:31:00.000Z");

  console.log("Seed complete.");
  console.log("Accounts: owner@haylay.demo (Owner), sales.addis@haylay.demo and sales.mekele@haylay.demo (Sales). Password: DEMO_SEED_PASSWORD from .env.");
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
