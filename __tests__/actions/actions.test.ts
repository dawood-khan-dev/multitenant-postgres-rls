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
import { revalidatePath } from 'next/cache';

const mockRun = jest.fn();
const mockForTenant = multiTenantDb.forTenant as jest.Mock;
const mockRevalidatePath = revalidatePath as jest.Mock;

// Set up mock to return our mockRun function
mockForTenant.mockReturnValue({ run: mockRun });

describe('Server Actions - CRUD Operations', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockForTenant.mockReturnValue({ run: mockRun });
  });

  describe('addItem', () => {
    it('should create a new item for the specified tenant', async () => {
      const mockItem = { name: 'Test Item', quantity: 5 };
      const tenantId = 'tenant-123';
      
      mockRun.mockImplementation(async (callback) => {
        return callback({
          item: {
            create: jest.fn().mockResolvedValue({ id: '1', ...mockItem, tenantId })
          }
        });
      });

      await addItem(tenantId, mockItem);

      expect(mockForTenant).toHaveBeenCalledWith(tenantId);
      expect(mockRun).toHaveBeenCalled();
      expect(mockRevalidatePath).toHaveBeenCalledWith('/');
    });

    it('should handle errors during item creation', async () => {
      const mockItem = { name: 'Test Item', quantity: 5 };
      const tenantId = 'tenant-123';
      
      mockRun.mockRejectedValue(new Error('Database error'));

      await expect(addItem(tenantId, mockItem)).rejects.toThrow('Database error');
      expect(mockForTenant).toHaveBeenCalledWith(tenantId);
    });
  });

  describe('getItems', () => {
    it('should retrieve all items for the specified tenant', async () => {
      const tenantId = 'tenant-123';
      const mockItems = [
        { id: '1', name: 'Item 1', quantity: 3, tenantId },
        { id: '2', name: 'Item 2', quantity: 7, tenantId }
      ];

      mockRun.mockImplementation(async (callback) => {
        return callback({
          item: {
            findMany: jest.fn().mockResolvedValue(mockItems)
          }
        });
      });

      const result = await getItems(tenantId);

      expect(result).toEqual(mockItems);
      expect(mockForTenant).toHaveBeenCalledWith(tenantId);
      expect(mockRun).toHaveBeenCalled();
    });

    it('should return empty array when no items exist', async () => {
      const tenantId = 'tenant-123';

      mockRun.mockImplementation(async (callback) => {
        return callback({
          item: {
            findMany: jest.fn().mockResolvedValue([])
          }
        });
      });

      const result = await getItems(tenantId);

      expect(result).toEqual([]);
      expect(mockForTenant).toHaveBeenCalledWith(tenantId);
    });
  });

  describe('updateItem', () => {
    it('should update an existing item for the specified tenant', async () => {
      const tenantId = 'tenant-123';
      const itemId = 'item-456';
      const updateData = { name: 'Updated Item', quantity: 10 };
      const mockUpdatedItem = { id: itemId, ...updateData, tenantId };

      mockRun.mockImplementation(async (callback) => {
        return callback({
          item: {
            update: jest.fn().mockResolvedValue(mockUpdatedItem)
          }
        });
      });

      await updateItem(tenantId, itemId, updateData);

      expect(mockForTenant).toHaveBeenCalledWith(tenantId);
      expect(mockRun).toHaveBeenCalled();
      expect(mockRevalidatePath).toHaveBeenCalledWith('/');
    });

    it('should handle errors during item update', async () => {
      const tenantId = 'tenant-123';
      const itemId = 'non-existent-item';
      const updateData = { name: 'Updated Item', quantity: 10 };
      
      mockRun.mockRejectedValue(new Error('Item not found'));

      await expect(updateItem(tenantId, itemId, updateData)).rejects.toThrow('Item not found');
      expect(mockForTenant).toHaveBeenCalledWith(tenantId);
    });
  });

  describe('deleteItem', () => {
    it('should delete an existing item for the specified tenant', async () => {
      const tenantId = 'tenant-123';
      const itemId = 'item-456';
      const mockDeletedItem = { id: itemId };

      mockRun.mockImplementation(async (callback) => {
        return callback({
          item: {
            delete: jest.fn().mockResolvedValue(mockDeletedItem)
          }
        });
      });

      await deleteItem(tenantId, itemId);

      expect(mockForTenant).toHaveBeenCalledWith(tenantId);
      expect(mockRun).toHaveBeenCalled();
      expect(mockRevalidatePath).toHaveBeenCalledWith('/');
    });

    it('should handle errors during item deletion', async () => {
      const tenantId = 'tenant-123';
      const itemId = 'non-existent-item';
      
      mockRun.mockRejectedValue(new Error('Item not found'));

      await expect(deleteItem(tenantId, itemId)).rejects.toThrow('Item not found');
      expect(mockForTenant).toHaveBeenCalledWith(tenantId);
    });
  });
});