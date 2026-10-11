/**
 * Demo seed for the Haylay Inventory demo. All records are fictional and labelled
 * as demo data. Run with `npm run db:seed` (idempotent: refuses to run twice) or
 * `npm run db:seed -- --force` to wipe the demo database and reload it.
 *
 * Demo account passwords come from DEMO_SEED_PASSWORD in .env (never committed).
 */
import "dotenv/config";
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { prisma } from "../src/lib/db";
import { nextEmployeeNumber, nextInvoiceNumber, nextProjectCode, nextQuotationNumber } from "../src/lib/numbering";
import { resolveApproverRole } from "../src/domain/leave-policy";

const force = process.argv.includes("--force");
const PASSWORD = process.env.DEMO_SEED_PASSWORD;
if (!PASSWORD || PASSWORD === "change-me") {
  console.error("Set DEMO_SEED_PASSWORD in .env before seeding.");
  process.exit(1);
}

const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const ts = (iso: string) => new Date(iso);

async function wipe() {
  // Order respects foreign keys.
  await prisma.activityLog.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.invoiceItem.deleteMany();
  await prisma.invoice.deleteMany();
  await prisma.deliverable.deleteMany();
  await prisma.project.deleteMany();
  await prisma.quotationItem.deleteMany();
  await prisma.quotation.deleteMany();
  await prisma.enquiry.deleteMany();
  await prisma.client.deleteMany();
  await prisma.service.deleteMany();
  await prisma.leaveRequest.deleteMany();
  await prisma.attendance.deleteMany();
  await prisma.leaveApprovalPolicy.deleteMany();
  await prisma.leaveType.deleteMany();
  await prisma.employee.deleteMany();
  await prisma.department.deleteMany();
  await prisma.designation.deleteMany();
  await prisma.counter.deleteMany();
  await prisma.session.deleteMany();
  await prisma.account.deleteMany();
  await prisma.verification.deleteMany();
  await prisma.user.deleteMany();
}

async function createUser(name: string, email: string, role: "OWNER" | "MANAGER" | "HR" | "CREATIVE") {
  const id = randomUUID();
  const now = new Date();
  await prisma.user.create({
    data: {
      id,
      name,
      email,
      emailVerified: true,
      role,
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

  console.log("Creating users...");
  const owner = await createUser("Demo Owner", "owner@haylay.demo", "OWNER");
  const manager = await createUser("Dawit Alemu", "manager@haylay.demo", "MANAGER");
  const hr = await createUser("Meron Haile", "hr@haylay.demo", "HR");
  const hana = await createUser("Hana Girma", "hana@haylay.demo", "CREATIVE");
  const samuel = await createUser("Samuel Kebede", "samuel@haylay.demo", "CREATIVE");
  const yonas = await createUser("Yonas Tadesse", "yonas@haylay.demo", "CREATIVE");

  console.log("Creating departments, job titles and employees...");
  const dept = Object.fromEntries(
    await Promise.all(
      ["Management", "Client Service", "Creative", "Production", "Web & Systems", "Human Resources"].map(async (name) => [
        name,
        (await prisma.department.create({ data: { name } })).id,
      ]),
    ),
  ) as Record<string, string>;
  const desig = Object.fromEntries(
    await Promise.all(
      ["Creative Director", "Account Manager", "HR Officer", "Graphic Designer", "Video Editor", "Web Developer"].map(async (title) => [
        title,
        (await prisma.designation.create({ data: { title } })).id,
      ]),
    ),
  ) as Record<string, string>;

  const employees: Record<string, string> = {};
  const employeeRows: Array<[string, string, string, string, string, string, string, string | null]> = [
    // key, first, last, email, department, designation, joinDate, reportsTo key
    ["owner", "Demo", "Owner", "owner@haylay.demo", "Management", "Creative Director", "2021-03-01", null],
    ["manager", "Dawit", "Alemu", "manager@haylay.demo", "Client Service", "Account Manager", "2022-06-13", "owner"],
    ["hr", "Meron", "Haile", "hr@haylay.demo", "Human Resources", "HR Officer", "2023-01-09", "owner"],
    ["hana", "Hana", "Girma", "hana@haylay.demo", "Creative", "Graphic Designer", "2023-09-04", "manager"],
    ["samuel", "Samuel", "Kebede", "samuel@haylay.demo", "Production", "Video Editor", "2024-02-19", "manager"],
    ["yonas", "Yonas", "Tadesse", "yonas@haylay.demo", "Web & Systems", "Web Developer", "2025-05-05", "manager"],
  ];
  const userIds: Record<string, string> = { owner, manager, hr, hana, samuel, yonas };
  for (const [key, firstName, lastName, email, department, designation, joinDate, reportsTo] of employeeRows) {
    const employee = await prisma.$transaction(async (tx) =>
      tx.employee.create({
        data: {
          employeeNo: await nextEmployeeNumber(tx),
          firstName,
          lastName,
          email,
          phone: "+251 9" + String(10_000_000 + Math.floor(Math.random() * 89_999_999)).slice(0, 8),
          departmentId: dept[department],
          designationId: desig[designation],
          userId: userIds[key],
          reportsToId: reportsTo ? employees[reportsTo] : null,
          joinDate: d(joinDate),
          status: "ACTIVE",
        },
      }),
    );
    employees[key] = employee.id;
  }

  console.log("Creating service catalogue...");
  const svc: Record<string, string> = {};
  for (const [code, name, serviceLine, unit, unitPrice, description] of [
    ["BRAND-IDENTITY", "Brand Identity Package", "BRANDING", "each", "45000", "Logo system, colour palette, typography and brand guidelines document."],
    ["REEL", "Social Media Reel", "VIDEO_PRODUCTION", "reel", "6500", "Scripted, shot and edited short-form vertical video (up to 60 seconds)."],
    ["TVC-30", "TV Commercial (30s) Production", "TV_ADVERTISING", "each", "180000", "Concept, production and post-production of a 30-second television commercial."],
    ["DIGITAL-MONTHLY", "Monthly Digital Campaign Management", "DIGITAL_MARKETING", "month", "25000", "Planning, content calendar, ad management and monthly reporting."],
    ["WEB-BUILD", "Website Design and Build", "WEB_AND_SYSTEMS", "each", "120000", "Design and development of a responsive marketing website with CMS."],
  ] as const) {
    svc[code] = (await prisma.service.create({ data: { code, name, serviceLine, unit, unitPrice, description } })).id;
  }

  console.log("Creating clients and enquiries...");
  const sunrise = await prisma.client.create({
    data: { name: "Sunrise Coffee Roasters", type: "COMPANY", status: "ACTIVE", contactName: "Lidya Bekele", email: "lidya@sunrisecoffee.demo", phone: "+251 911 000 101", industry: "Food & Beverage", isDemo: true, notes: "Demo client. Specialty coffee roaster launching retail packaging." },
  });
  const peak = await prisma.client.create({
    data: { name: "Peak Fitness Studio", type: "COMPANY", status: "ACTIVE", contactName: "Abel Mekonnen", email: "abel@peakfitness.demo", phone: "+251 911 000 202", industry: "Health & Fitness", isDemo: true, notes: "Demo client. Two branches in Addis Ababa." },
  });
  const blueNile = await prisma.client.create({
    data: { name: "Blue Nile Textiles", type: "COMPANY", status: "PROSPECT", contactName: "Sara Wolde", email: "sara@bluenile.demo", phone: "+251 911 000 303", industry: "Manufacturing", isDemo: true, notes: "Demo prospect. Export-oriented textile manufacturer." },
  });

  const enqSunrise = await prisma.enquiry.create({
    data: { clientId: sunrise.id, title: "Rebrand and retail launch reels", serviceLine: "BRANDING", stage: "WON", source: "Instagram", brief: "New visual identity for retail packaging plus launch content for social media.", estimatedValue: "80000" },
  });
  const enqPeak = await prisma.enquiry.create({
    data: { clientId: peak.id, title: "TV commercial for new branch", serviceLine: "TV_ADVERTISING", stage: "QUOTED", source: "Referral", brief: "30-second commercial for the Bole branch opening, plus reels for social.", estimatedValue: "200000" },
  });
  const enqBlueNile = await prisma.enquiry.create({
    data: { clientId: blueNile.id, title: "Company website", serviceLine: "WEB_AND_SYSTEMS", stage: "QUALIFIED", source: "Website", brief: "Bilingual corporate website with product catalogue.", estimatedValue: "120000" },
  });
  await prisma.enquiry.create({
    data: { clientId: peak.id, title: "Monthly social media management", serviceLine: "DIGITAL_MARKETING", stage: "NEW", source: "Phone", brief: "Ongoing content and ads management for both branches.", estimatedValue: "25000" },
  });

  console.log("Creating quotations...");
  const qtn1 = await prisma.$transaction(async (tx) =>
    tx.quotation.create({
      data: {
        number: await nextQuotationNumber(tx, 2026),
        clientId: sunrise.id,
        enquiryId: enqSunrise.id,
        title: "Brand identity and launch reels",
        status: "ACCEPTED",
        issueDate: d("2026-08-18"),
        validUntil: d("2026-09-17"),
        subtotal: "84000",
        discount: "0",
        total: "84000",
        createdById: manager,
        sentAt: ts("2026-08-18T09:30:00Z"),
        acceptedAt: ts("2026-08-24T14:10:00Z"),
        acceptedById: manager,
        notes: "50% deposit on acceptance, balance on delivery of final files.",
        items: {
          create: [
            { serviceId: svc["BRAND-IDENTITY"], description: "Brand Identity Package", quantity: "1", unitPrice: "45000", amount: "45000", sortOrder: 0 },
            { serviceId: svc["REEL"], description: "Launch reels (6 x 45s)", quantity: "6", unitPrice: "6500", amount: "39000", sortOrder: 1 },
          ],
        },
      },
    }),
  );
  const qtn2 = await prisma.$transaction(async (tx) =>
    tx.quotation.create({
      data: {
        number: await nextQuotationNumber(tx, 2026),
        clientId: peak.id,
        enquiryId: enqPeak.id,
        title: "Bole branch opening commercial",
        status: "SENT",
        issueDate: d("2026-09-08"),
        validUntil: d("2026-10-08"),
        subtotal: "206000",
        discount: "6000",
        total: "200000",
        createdById: manager,
        sentAt: ts("2026-09-08T11:00:00Z"),
        notes: "Includes two shooting days and one round of revisions.",
        items: {
          create: [
            { serviceId: svc["TVC-30"], description: "TV Commercial (30s) Production", quantity: "1", unitPrice: "180000", amount: "180000", sortOrder: 0 },
            { serviceId: svc["REEL"], description: "Behind-the-scenes reels", quantity: "4", unitPrice: "6500", amount: "26000", sortOrder: 1 },
          ],
        },
      },
    }),
  );
  await prisma.$transaction(async (tx) =>
    tx.quotation.create({
      data: {
        number: await nextQuotationNumber(tx, 2026),
        clientId: blueNile.id,
        enquiryId: enqBlueNile.id,
        title: "Corporate website",
        status: "DRAFT",
        issueDate: d("2026-09-12"),
        validUntil: d("2026-10-12"),
        subtotal: "120000",
        discount: "0",
        total: "120000",
        createdById: owner,
        items: { create: [{ serviceId: svc["WEB-BUILD"], description: "Website Design and Build (bilingual)", quantity: "1", unitPrice: "120000", amount: "120000", sortOrder: 0 }] },
      },
    }),
  );

  console.log("Creating projects and deliverables...");
  const prj1 = await prisma.$transaction(async (tx) =>
    tx.project.create({
      data: {
        code: await nextProjectCode(tx),
        name: "Sunrise Coffee rebrand and launch",
        clientId: sunrise.id,
        quotationId: qtn1.id,
        status: "ACTIVE",
        description: "Brand identity refresh and six launch reels for the retail packaging launch.",
        startDate: d("2026-08-25"),
        dueDate: d("2026-10-15"),
        contractValue: "84000",
        managerId: manager,
      },
    }),
  );
  const deliverables1 = [
    { title: "Logo concepts (3 directions)", type: "BRANDING", status: "DONE", priority: "HIGH", assigneeId: hana, dueDate: "2026-09-05", startedAt: "2026-08-26T08:00:00Z", completedAt: "2026-09-04T16:20:00Z" },
    { title: "Brand guidelines document", type: "BRANDING", status: "IN_REVIEW", priority: "HIGH", assigneeId: hana, dueDate: "2026-09-19", startedAt: "2026-09-07T08:30:00Z" },
    { title: "Launch reel 1: roastery story", type: "REEL", status: "IN_PROGRESS", priority: "MEDIUM", assigneeId: samuel, dueDate: "2026-09-24", startedAt: "2026-09-10T09:00:00Z" },
    { title: "Launch reel 2: packaging reveal", type: "REEL", status: "TODO", priority: "MEDIUM", assigneeId: samuel, dueDate: "2026-10-01" },
    { title: "Launch landing page", type: "WEB", status: "TODO", priority: "LOW", assigneeId: yonas, dueDate: "2026-10-10" },
  ] as const;
  let order = 0;
  for (const dl of deliverables1) {
    await prisma.deliverable.create({
      data: {
        projectId: prj1.id,
        title: dl.title,
        type: dl.type,
        status: dl.status,
        priority: dl.priority,
        assigneeId: dl.assigneeId,
        dueDate: d(dl.dueDate),
        startedAt: "startedAt" in dl && dl.startedAt ? ts(dl.startedAt) : null,
        completedAt: "completedAt" in dl && dl.completedAt ? ts(dl.completedAt) : null,
        sortOrder: order++,
      },
    });
  }

  const prj2 = await prisma.$transaction(async (tx) =>
    tx.project.create({
      data: {
        code: await nextProjectCode(tx),
        name: "Peak Fitness opening campaign reels",
        clientId: peak.id,
        status: "COMPLETED",
        description: "Three reels for the studio's opening month promotion.",
        startDate: d("2026-07-14"),
        dueDate: d("2026-08-08"),
        completedAt: ts("2026-08-07T15:00:00Z"),
        contractValue: "19500",
        managerId: manager,
      },
    }),
  );
  order = 0;
  for (const title of ["Reel 1: studio tour", "Reel 2: trainer introductions", "Reel 3: member offer"]) {
    await prisma.deliverable.create({
      data: { projectId: prj2.id, title, type: "REEL", status: "DONE", priority: "MEDIUM", assigneeId: samuel, dueDate: d("2026-08-05"), startedAt: ts("2026-07-15T08:00:00Z"), completedAt: ts("2026-08-06T12:00:00Z"), sortOrder: order++ },
    });
  }

  console.log("Creating invoices and payments...");
  const inv1 = await prisma.$transaction(async (tx) =>
    tx.invoice.create({
      data: {
        number: await nextInvoiceNumber(tx, 2026),
        clientId: sunrise.id,
        projectId: prj1.id,
        quotationId: qtn1.id,
        status: "PARTIALLY_PAID",
        issueDate: d("2026-08-25"),
        dueDate: d("2026-09-30"),
        subtotal: "84000",
        discount: "0",
        total: "84000",
        amountPaid: "42000",
        issuedAt: ts("2026-08-25T10:00:00Z"),
        notes: "Deposit received; balance due on delivery.",
        items: {
          create: [
            { serviceId: svc["BRAND-IDENTITY"], description: "Brand Identity Package", quantity: "1", unitPrice: "45000", amount: "45000", sortOrder: 0 },
            { serviceId: svc["REEL"], description: "Launch reels (6 x 45s)", quantity: "6", unitPrice: "6500", amount: "39000", sortOrder: 1 },
          ],
        },
      },
    }),
  );
  await prisma.payment.create({
    data: { invoiceId: inv1.id, amount: "42000", method: "BANK_TRANSFER", reference: "CBE-TRF-778812", receivedOn: d("2026-08-27"), recordedById: manager, note: "50% deposit" },
  });
  await prisma.$transaction(async (tx) =>
    tx.invoice.create({
      data: {
        number: await nextInvoiceNumber(tx, 2026),
        clientId: peak.id,
        projectId: prj2.id,
        status: "ISSUED",
        issueDate: d("2026-08-08"),
        dueDate: d("2026-09-07"),
        subtotal: "19500",
        discount: "0",
        total: "19500",
        amountPaid: "0",
        issuedAt: ts("2026-08-08T09:00:00Z"),
        items: { create: [{ serviceId: svc["REEL"], description: "Opening campaign reels (3)", quantity: "3", unitPrice: "6500", amount: "19500", sortOrder: 0 }] },
      },
    }),
  );

  console.log("Creating HR: leave types, policy, leave requests, attendance...");
  const annual = await prisma.leaveType.create({ data: { name: "Annual Leave", annualEntitlementDays: 20, paid: true } });
  await prisma.leaveType.create({ data: { name: "Sick Leave", annualEntitlementDays: 10, paid: true } });
  await prisma.leaveType.create({ data: { name: "Unpaid Leave", annualEntitlementDays: 0, paid: false } });
  const policies = [
    { name: "Single day", upToDays: 1, approverRole: "HR" as const, sortOrder: 0 },
    { name: "Longer or consecutive days", upToDays: null, approverRole: "MANAGER" as const, sortOrder: 1 },
  ];
  for (const p of policies) await prisma.leaveApprovalPolicy.create({ data: p });

  await prisma.leaveRequest.create({
    data: {
      employeeId: employees.hana,
      leaveTypeId: annual.id,
      startDate: d("2026-09-10"),
      endDate: d("2026-09-10"),
      days: 1,
      reason: "Family event",
      status: "APPROVED",
      approverRole: resolveApproverRole(policies, 1),
      decidedById: hr,
      decidedAt: ts("2026-09-08T13:00:00Z"),
      decisionNote: "Approved. Enjoy!",
    },
  });
  await prisma.leaveRequest.create({
    data: {
      employeeId: employees.samuel,
      leaveTypeId: annual.id,
      startDate: d("2026-09-21"),
      endDate: d("2026-09-25"),
      days: 5,
      reason: "Annual leave, travelling to Bahir Dar",
      status: "PENDING",
      approverRole: resolveApproverRole(policies, 5),
    },
  });

  const workDays = ["2026-09-07", "2026-09-08", "2026-09-09", "2026-09-10", "2026-09-11"];
  for (const [key, empId] of Object.entries(employees)) {
    for (const day of workDays) {
      let status: "PRESENT" | "ABSENT" | "ON_LEAVE" | "HALF_DAY" | "REMOTE" = "PRESENT";
      if (key === "hana" && day === "2026-09-10") status = "ON_LEAVE";
      if (key === "yonas" && day === "2026-09-09") status = "REMOTE";
      if (key === "samuel" && day === "2026-09-11") status = "HALF_DAY";
      if (key === "owner" && day === "2026-09-08") status = "REMOTE";
      await prisma.attendance.create({ data: { employeeId: empId, date: d(day), status, markedById: hr } });
    }
  }

  console.log("Recording activity...");
  const log = (actorId: string, entity: string, entityId: string, action: string, summary: string, createdAt: string) =>
    prisma.activityLog.create({ data: { actorId, entity, entityId, action, summary, createdAt: ts(createdAt) } });
  await log(manager, "Quotation", qtn1.id, "accepted", `Quotation ${qtn1.number} accepted by Sunrise Coffee Roasters`, "2026-08-24T14:10:00Z");
  await log(manager, "Project", prj1.id, "created", `Project ${prj1.code} created from ${qtn1.number}`, "2026-08-24T14:12:00Z");
  await log(manager, "Payment", inv1.id, "recorded", `Payment of ETB 42,000.00 recorded against ${inv1.number}`, "2026-08-27T10:05:00Z");
  await log(hana, "Deliverable", prj1.id, "status", "Logo concepts (3 directions) marked Done", "2026-09-04T16:20:00Z");
  await log(manager, "Quotation", qtn2.id, "sent", `Quotation ${qtn2.number} sent to Peak Fitness Studio`, "2026-09-08T11:00:00Z");
  await log(hr, "LeaveRequest", employees.hana, "approved", "Leave request for Hana Girma (1 day) approved", "2026-09-08T13:00:00Z");

  console.log("\nSeed complete. Demo accounts (password from DEMO_SEED_PASSWORD):");
  for (const [email, role] of [
    ["owner@haylay.demo", "Owner"],
    ["manager@haylay.demo", "Account / Project Manager"],
    ["hr@haylay.demo", "HR"],
    ["hana@haylay.demo", "Creative (Graphic Designer)"],
    ["samuel@haylay.demo", "Creative (Video Editor)"],
    ["yonas@haylay.demo", "Creative (Web Developer)"],
  ]) {
    console.log(`  ${email.padEnd(24)} ${role}`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
