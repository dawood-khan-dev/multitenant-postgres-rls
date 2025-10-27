'use server';

import { PrismaClient, type Item } from '@prisma/client';
import { revalidatePath } from 'next/cache';

const prisma = new PrismaClient();

export async function addItem(item: Omit<Item, 'id'>) {
  await prisma.item.create({
    data: {
      name: item.name,
      quantity: item.quantity,
    },
  });
  
  revalidatePath('/');
}

export async function getItems(): Promise<Item[]> {
  return await prisma.item.findMany({
    orderBy: {
      name: 'asc',
    },
  });
}
