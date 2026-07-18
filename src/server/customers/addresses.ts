import { and, eq } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "../auth/seed";
import { customerAddresses } from "../db/schema";

/**
 * Saved delivery addresses.
 *
 * Conveniences for future checkouts, always scoped to the owning customer. They
 * are never the address of a past order — those are snapshotted onto the order —
 * so editing or deleting one here cannot rewrite where a courier was sent.
 */

export const addressInputSchema = z
  .object({
    label: z.string().trim().max(40).optional(),
    recipientName: z.string().trim().min(2).max(120),
    phone: z.string().trim().min(6).max(20),
    line1: z.string().trim().min(3).max(200),
    line2: z.string().trim().max(200).optional(),
    area: z.string().trim().min(2).max(100),
    city: z.string().trim().min(2).max(100),
    postcode: z.string().trim().max(20).optional(),
    isDefault: z.boolean().optional(),
  })
  .strict();

export type AddressInput = z.infer<typeof addressInputSchema>;

export async function listAddresses(db: Db, customerId: string) {
  return db
    .select()
    .from(customerAddresses)
    .where(eq(customerAddresses.customerId, customerId))
    .orderBy(customerAddresses.isDefault);
}

export async function addAddress(
  db: Db,
  customerId: string,
  input: AddressInput,
  now: Date = new Date(),
): Promise<string> {
  return db.transaction(async (tx) => {
    // Only one default at a time. Setting a new default clears the others first.
    if (input.isDefault) {
      await tx
        .update(customerAddresses)
        .set({ isDefault: 0, updatedAt: now })
        .where(eq(customerAddresses.customerId, customerId));
    }
    const [row] = await tx
      .insert(customerAddresses)
      .values({
        customerId,
        label: input.label ?? null,
        recipientName: input.recipientName,
        phone: input.phone,
        line1: input.line1,
        line2: input.line2 ?? null,
        area: input.area,
        city: input.city,
        postcode: input.postcode ?? null,
        isDefault: input.isDefault ? 1 : 0,
        createdAt: now,
        updatedAt: now,
      })
      .returning({ id: customerAddresses.id });
    return row!.id;
  });
}

/** Delete an address — scoped so a customer can only remove their own. */
export async function deleteAddress(
  db: Db,
  customerId: string,
  addressId: string,
): Promise<void> {
  await db
    .delete(customerAddresses)
    .where(
      and(
        eq(customerAddresses.id, addressId),
        eq(customerAddresses.customerId, customerId),
      ),
    );
}
