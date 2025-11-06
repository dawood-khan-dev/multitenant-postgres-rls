import { type Item } from '@prisma/client'

export const createMockItem = (overrides: Partial<Item> = {}): Item => ({
  id: 'mock-item-id',
  name: 'Mock Item',
  quantity: 10,
  tenantId: 'mock-tenant',
  ...overrides
})

export const createMockItems = (count: number, tenantId: string): Item[] => {
  return Array.from({ length: count }, (_, index) => 
    createMockItem({
      id: `item-${index + 1}`,
      name: `Item ${index + 1}`,
      quantity: (index + 1) * 10,
      tenantId
    })
  )
}

export const waitForAsyncAction = async (action: () => Promise<any>) => {
  await action()
  // Allow for any state updates to complete
  await new Promise(resolve => setTimeout(resolve, 0))
}

// Mock helper functions
export const setupMockPrisma = () => ({
  $executeRaw: jest.fn(),
  $transaction: jest.fn(),
  item: {
    create: jest.fn(),
    findMany: jest.fn(),
    update: jest.fn(),
    delete: jest.fn()
  }
})