import { db } from "./db";
import { hitCounter } from "@shared/schema";

export async function seed() {
  const existingCounters = await db.select().from(hitCounter);
  if (existingCounters.length > 0) return;

  await db.insert(hitCounter).values({ count: 0 });
}
