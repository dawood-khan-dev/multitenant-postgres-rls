'use server';

import { type Item } from '@prisma/client';
import { db } from './lib/tenantDb';
import { revalidatePath } from 'next/cache';

export async function addItem(tenantId: string, item: Omit<Item, 'tenantId' | 'id'>) {
  console.log('Adding item for tenant:', tenantId);
  await db.tenant(tenantId).run(async (tx) => {
    return tx.item.create({
      data: {
        ...item,
        tenantId: tenantId,
      },
    });
  });
  revalidatePath('/');
}

export async function getItems(tenantId: string): Promise<Item[]> {
  console.log('Fetching items for tenant:', tenantId);
  return await db.tenant(tenantId).run(async (tx) => {
    return tx.item.findMany({
      orderBy: {
        name: 'asc',
      },
    });
  });
}
