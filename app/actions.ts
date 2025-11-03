'use server';

import { type Item } from '@prisma/client';
import { multiTenantDb } from './lib/multi-tenant-db';
import { revalidatePath } from 'next/cache';

export async function addItem(tenantId: string, item: Omit<Item, 'tenantId' | 'id'>) {
  console.log('Adding item for tenant:', tenantId);
  await multiTenantDb.forTenant(tenantId).run(async (prisma) => {
    return prisma.item.create({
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
  return await multiTenantDb.forTenant(tenantId).run(async (prisma) => {
    return prisma.item.findMany({
      orderBy: {
        name: 'asc',
      },
    });
  });
}

export async function updateItem(tenantId: string, itemId: string, item: Omit<Item, 'tenantId' | 'id'>) {
  console.log('Updating item for tenant:', tenantId, 'item ID:', itemId);
  await multiTenantDb.forTenant(tenantId).run(async (prisma) => {
    return prisma.item.update({
      where: { id: itemId },
      data: {
        ...item,
        tenantId: tenantId,
      },
    });
  });
  revalidatePath('/');
}

export async function deleteItem(tenantId: string, itemId: string) {
  console.log('Deleting item for tenant:', tenantId, 'item ID:', itemId);
  await multiTenantDb.forTenant(tenantId).run(async (prisma) => {
    return prisma.item.delete({
      where: { id: itemId },
    });
  });
  revalidatePath('/');
}
