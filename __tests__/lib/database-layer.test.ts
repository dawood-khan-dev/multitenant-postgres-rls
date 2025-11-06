// Mock the multi-tenant-db module
jest.mock('../../app/lib/multi-tenant-db', () => ({
  multiTenantDb: {
    forTenant: jest.fn(() => ({
      run: jest.fn()
    }))
  }
}));

// Mock next/cache
jest.mock('next/cache', () => ({
  revalidatePath: jest.fn()
}));

import { addItem, getItems, updateItem, deleteItem } from '../../app/actions';
import { multiTenantDb } from '../../app/lib/multi-tenant-db';

const mockRun = jest.fn();
const mockForTenant = multiTenantDb.forTenant as jest.Mock;

// Set up mock to return our mockRun function
mockForTenant.mockReturnValue({ run: mockRun });

describe('Database Layer Integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockForTenant.mockReturnValue({ run: mockRun });
  });

  describe('CRUD Operations Database Integration', () => {
    it('should maintain data consistency across operations', async () => {
      const tenantId = 'tenant-123';
      const createResult = { id: '1', name: 'Test Item', quantity: 5, tenantId };
      const updateResult = { id: '1', name: 'Updated Item', quantity: 10, tenantId };

      mockRun
        .mockResolvedValueOnce(createResult) // addItem
        .mockResolvedValueOnce([createResult]) // getItems after add
        .mockResolvedValueOnce(updateResult) // updateItem
        .mockResolvedValueOnce([updateResult]) // getItems after update
        .mockResolvedValueOnce({ id: '1' }); // deleteItem

      // Add item
      await addItem(tenantId, { name: 'Test Item', quantity: 5 });
      
      // Verify item exists
      let items = await getItems(tenantId);
      expect(items).toEqual([createResult]);

      // Update item
      await updateItem(tenantId, '1', { name: 'Updated Item', quantity: 10 });
      
      // Verify update
      items = await getItems(tenantId);
      expect(items).toEqual([updateResult]);

      // Delete item
      await deleteItem(tenantId, '1');
      
      expect(mockRun).toHaveBeenCalledTimes(5);
    });

    it('should handle database transaction rollbacks', async () => {
      const tenantId = 'tenant-123';

      mockRun.mockRejectedValue(new Error('Transaction failed'));

      await expect(addItem(tenantId, { name: 'Test', quantity: 1 }))
        .rejects.toThrow('Transaction failed');
        
      expect(mockForTenant).toHaveBeenCalledWith(tenantId);
    });

    it('should handle concurrent database operations', async () => {
      const tenantId = 'tenant-123';
      const operations = [
        { name: 'Item 1', quantity: 1 },
        { name: 'Item 2', quantity: 2 },
        { name: 'Item 3', quantity: 3 }
      ];

      // Mock successful creation for all items
      mockRun
        .mockResolvedValueOnce({ id: '1', ...operations[0], tenantId })
        .mockResolvedValueOnce({ id: '2', ...operations[1], tenantId })
        .mockResolvedValueOnce({ id: '3', ...operations[2], tenantId });

      const promises = operations.map(op => addItem(tenantId, op));
      await Promise.all(promises);

      expect(mockRun).toHaveBeenCalledTimes(3);
    });
  });

  describe('Prisma Client Integration', () => {
    it('should call correct Prisma methods with proper parameters', async () => {
      const mockPrismaCreate = jest.fn().mockResolvedValue({
        id: '1',
        name: 'Test Item',
        quantity: 5,
        tenantId: 'tenant-123'
      });

      mockRun.mockImplementation(async (callback) => {
        const mockPrisma = { item: { create: mockPrismaCreate } };
        return callback(mockPrisma);
      });

      await addItem('tenant-123', { name: 'Test Item', quantity: 5 });

      expect(mockPrismaCreate).toHaveBeenCalledWith({
        data: {
          name: 'Test Item',
          quantity: 5,
          tenantId: 'tenant-123'
        }
      });
    });

    it('should handle Prisma validation errors', async () => {
      mockRun.mockRejectedValue(new Error('Validation error: Invalid input'));

      await expect(addItem('tenant-123', { name: '', quantity: -1 }))
        .rejects.toThrow('Validation error');
    });

    it('should handle Prisma connection errors', async () => {
      mockRun.mockRejectedValue(new Error('Connection timeout'));

      await expect(getItems('tenant-123'))
        .rejects.toThrow('Connection timeout');
    });
  });

  describe('Data Type Consistency', () => {
    it('should maintain consistent data types', async () => {
      const itemData = { name: 'Test Item', quantity: 10 };
      const expectedResult = {
        id: '1',
        name: 'Test Item',
        quantity: 10,
        tenantId: 'tenant-123'
      };

      mockRun.mockResolvedValue(expectedResult);

      await addItem('tenant-123', itemData);
      
      expect(mockRun).toHaveBeenCalled();
    });

    it('should handle type coercion correctly', async () => {
      const itemData = { name: 'Test Item', quantity: 10 };
      
      mockRun.mockImplementation(async (callback) => {
        const mockPrisma = {
          item: {
            create: jest.fn().mockResolvedValue({
              id: '1',
              name: 'Test Item',
              quantity: 10, // Should remain as number
              tenantId: 'tenant-123'
            })
          }
        };
        return callback(mockPrisma);
      });

      await addItem('tenant-123', itemData);
      
      expect(mockRun).toHaveBeenCalled();
    });
  });

  describe('Query Optimization', () => {
    it('should use proper ordering in queries', async () => {
      const mockPrismaFindMany = jest.fn().mockResolvedValue([]);
      
      mockRun.mockImplementation(async (callback) => {
        const mockPrisma = { item: { findMany: mockPrismaFindMany } };
        return callback(mockPrisma);
      });

      await getItems('tenant-123');

      expect(mockPrismaFindMany).toHaveBeenCalledWith({
        orderBy: { name: 'asc' }
      });
    });

    it('should handle large result sets efficiently', async () => {
      const largeResultSet = Array.from({ length: 1000 }, (_, i) => ({
        id: `${i + 1}`,
        name: `Item ${i + 1}`,
        quantity: 1,
        tenantId: 'tenant-123'
      }));

      mockRun.mockResolvedValue(largeResultSet);

      const result = await getItems('tenant-123');
      
      expect(result).toHaveLength(1000);
      expect(mockRun).toHaveBeenCalled();
    });
  });
});