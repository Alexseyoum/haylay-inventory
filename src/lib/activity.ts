import type { Prisma } from "@/generated/prisma/client";

type Db = Prisma.TransactionClient;

export interface ActivityInput {
  actorId: string | null;
  entity: string;
  entityId: string;
  action: string;
  summary: string;
}

/** Appends an activity entry (used for the dashboard feed and record timelines). */
export async function logActivity(db: Db, input: ActivityInput): Promise<void> {
  await db.activityLog.create({ data: input });
}
