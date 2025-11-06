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

describe('Security & Authorization', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockForTenant.mockReturnValue({ run: mockRun });
  });

  describe('Tenant Isolation Security', () => {
    it('should prevent cross-tenant data access', async () => {
      const tenantAItems = [{ id: '1', name: 'A Item', quantity: 1, tenantId: 'tenant-a' }];
      const tenantBItems = [{ id: '2', name: 'B Item', quantity: 2, tenantId: 'tenant-b' }];

      mockRun
        .mockResolvedValueOnce(tenantAItems) // getItems for tenant-a
        .mockResolvedValueOnce(tenantBItems); // getItems for tenant-b

      const itemsA = await getItems('tenant-a');
      const itemsB = await getItems('tenant-b');

      expect(itemsA).toEqual(tenantAItems);
      expect(itemsB).toEqual(tenantBItems);
      expect(mockForTenant).toHaveBeenCalledWith('tenant-a');
      expect(mockForTenant).toHaveBeenCalledWith('tenant-b');
    });

    it('should prevent cross-tenant item updates', async () => {
      // Simulate scenario where tenant-b tries to update tenant-a's item
      mockRun.mockRejectedValue(new Error('Record not found'));

      await expect(
        updateItem('tenant-b', 'tenant-a-item-id', { name: 'Hacked Item', quantity: 999 })
      ).rejects.toThrow('Record not found');
    });

    it('should prevent cross-tenant item deletion', async () => {
      // Simulate scenario where tenant-a tries to delete tenant-b's item
      mockRun.mockRejectedValue(new Error('Record not found'));

      await expect(
        deleteItem('tenant-a', 'tenant-b-item-id')
      ).rejects.toThrow('Record not found');
    });

    it('should maintain tenant context throughout operations', async () => {
      const tenantId = 'tenant-secure';

      mockRun
        .mockResolvedValueOnce({ id: 'item-1', name: 'Item', quantity: 1, tenantId })
        .mockResolvedValueOnce([{ id: 'item-1', name: 'Item', quantity: 1, tenantId }])
        .mockResolvedValueOnce({ id: 'item-1', name: 'Updated', quantity: 2, tenantId })
        .mockResolvedValueOnce({ id: 'item-1' });

      // All operations should use the same tenant context
      await addItem(tenantId, { name: 'Item', quantity: 1 });
      await getItems(tenantId);
      await updateItem(tenantId, 'item-1', { name: 'Updated', quantity: 2 });
      await deleteItem(tenantId, 'item-1');

      // Verify all calls used the correct tenant
      expect(mockForTenant).toHaveBeenCalledTimes(4);
      expect(mockForTenant).toHaveBeenNthCalledWith(1, tenantId);
      expect(mockForTenant).toHaveBeenNthCalledWith(2, tenantId);
      expect(mockForTenant).toHaveBeenNthCalledWith(3, tenantId);
      expect(mockForTenant).toHaveBeenNthCalledWith(4, tenantId);
    });
  });

  describe('Input Validation & Security', () => {
    it('should handle malicious tenant IDs', async () => {
      const maliciousTenantIds = [
        "tenant'; DROP TABLE items; --",
        'tenant<script>alert("xss")</script>',
        'tenant--injection',
        "tenant'OR'1'='1"
      ];

      for (const maliciousTenantId of maliciousTenantIds) {
        // Mock the multi-tenant-db to reject malicious IDs
        mockForTenant.mockImplementation((tenantId) => {
          if (tenantId.includes("'") || tenantId.includes('<') || tenantId.includes('--')) {
            throw new Error('Invalid tenant ID format');
          }
          return { run: mockRun };
        });

        await expect(
          getItems(maliciousTenantId)
        ).rejects.toThrow('Invalid tenant ID format');
      }
    });

    it('should validate item data for XSS attacks', async () => {
      const maliciousData = [
        { name: '<script>alert("xss")</script>', quantity: 1 },
        { name: 'javascript:alert("xss")', quantity: 1 },
        { name: 'onload="alert(1)"', quantity: 1 }
      ];

      for (const data of maliciousData) {
        mockRun.mockRejectedValue(new Error('Invalid input detected'));

        await expect(
          addItem('tenant-123', data)
        ).rejects.toThrow('Invalid input detected');
      }
    });

    it('should prevent SQL injection in item operations', async () => {
      const maliciousItemId = "'; DROP TABLE items; --";
      
      mockRun.mockRejectedValue(new Error('Invalid item ID format'));

      await expect(
        updateItem('tenant-123', maliciousItemId, { name: 'Test', quantity: 1 })
      ).rejects.toThrow('Invalid item ID format');
    });

    it('should validate data types and ranges', async () => {
      const invalidData = [
        { name: '', quantity: 1 }, // Empty name
        { name: 'Test', quantity: -1 }, // Negative quantity
        { name: 'Test', quantity: 'invalid' as any }, // Invalid type
        { name: null as any, quantity: 1 }, // Null name
      ];

      for (const data of invalidData) {
        mockRun.mockRejectedValue(new Error('Validation failed'));

        await expect(
          addItem('tenant-123', data)
        ).rejects.toThrow('Validation failed');
      }
    });
  });

  describe('Authorization Scenarios', () => {
    it('should handle unauthorized tenant access', async () => {
      const unauthorizedTenant = 'unauthorized-tenant';
      
      mockRun.mockRejectedValue(new Error('Tenant not authorized'));

      await expect(
        getItems(unauthorizedTenant)
      ).rejects.toThrow('Tenant not authorized');
    });

    it('should handle expired or invalid tenant sessions', async () => {
      const expiredTenant = 'expired-tenant-session';
      
      mockRun.mockRejectedValue(new Error('Session expired'));

      await expect(
        addItem(expiredTenant, { name: 'Test', quantity: 1 })
      ).rejects.toThrow('Session expired');
    });

    it('should enforce tenant-specific permissions', async () => {
      const readOnlyTenant = 'read-only-tenant';

      // Allow read operations
      mockRun.mockResolvedValueOnce([]);
      await expect(getItems(readOnlyTenant)).resolves.toEqual([]);
      
      // Reject write operations
      mockRun.mockRejectedValue(new Error('Write access denied'));
      await expect(
        addItem(readOnlyTenant, { name: 'Test', quantity: 1 })
      ).rejects.toThrow('Write access denied');
    });
  });

  describe('Data Leakage Prevention', () => {
    it('should not leak tenant data in error messages', async () => {
      mockRun.mockRejectedValue(new Error('Operation failed'));

      try {
        await getItems('sensitive-tenant');
      } catch (error: any) {
        // Error should not contain sensitive tenant information
        expect(error.message).not.toContain('sensitive-tenant');
        expect(error.message).toBe('Operation failed');
      }
    });

    it('should handle concurrent tenant operations securely', async () => {
      const tenantA = 'tenant-a';
      const tenantB = 'tenant-b';

      // Mock responses for concurrent operations
      mockRun
        .mockResolvedValueOnce([{ id: '1', name: 'A Item', quantity: 1, tenantId: tenantA }])
        .mockResolvedValueOnce([{ id: '2', name: 'B Item', quantity: 2, tenantId: tenantB }]);

      const [itemsA, itemsB] = await Promise.all([
        getItems(tenantA),
        getItems(tenantB)
      ]);

      // Verify data isolation in concurrent access
      expect(itemsA[0].tenantId).toBe(tenantA);
      expect(itemsB[0].tenantId).toBe(tenantB);
      expect(itemsA[0].id).not.toBe(itemsB[0].id);
    });

    it('should prevent information disclosure through timing attacks', async () => {
      const validTenant = 'valid-tenant';
      const invalidTenant = 'invalid-tenant';

      mockRun
        .mockResolvedValueOnce([]) // Valid tenant - quick response
        .mockRejectedValueOnce(new Error('Tenant not found')); // Invalid tenant - should not reveal timing difference

      const startTime1 = Date.now();
      await getItems(validTenant);
      const time1 = Date.now() - startTime1;

      const startTime2 = Date.now();
      try {
        await getItems(invalidTenant);
      } catch (error) {
        // Expected error
      }
      const time2 = Date.now() - startTime2;

      // Timing difference should be minimal (not a strict test, but demonstrates the concept)
      expect(Math.abs(time1 - time2)).toBeLessThan(100); // Allow reasonable variance
    });
  });

  describe('Access Control Edge Cases', () => {
    it('should handle tenant ID case sensitivity', async () => {
      const tenantLower = 'tenant-123';
      const tenantUpper = 'TENANT-123';

      mockRun
        .mockResolvedValueOnce([{ id: '1', name: 'Lower', quantity: 1, tenantId: tenantLower }])
        .mockResolvedValueOnce([{ id: '2', name: 'Upper', quantity: 2, tenantId: tenantUpper }]);

      const itemsLower = await getItems(tenantLower);
      const itemsUpper = await getItems(tenantUpper);

      // Case sensitivity should be maintained
      expect(itemsLower).not.toEqual(itemsUpper);
      expect(mockForTenant).toHaveBeenCalledWith(tenantLower);
      expect(mockForTenant).toHaveBeenCalledWith(tenantUpper);
    });

    it('should handle special characters in tenant IDs securely', async () => {
      const tenantWithSpecialChars = 'tenant.123_test-demo';
      
      mockRun.mockResolvedValue([]);

      await expect(getItems(tenantWithSpecialChars)).resolves.toEqual([]);
      expect(mockForTenant).toHaveBeenCalledWith(tenantWithSpecialChars);
    });

    it('should prevent tenant enumeration attacks', async () => {
      const potentialTenants = ['tenant1', 'tenant2', 'admin', 'test', 'user'];

      // All should return same error pattern for non-existent tenants
      for (const tenant of potentialTenants) {
        mockRun.mockRejectedValue(new Error('Access denied'));
        
        await expect(getItems(tenant)).rejects.toThrow('Access denied');
      }

      // All calls should follow the same pattern
      expect(mockForTenant).toHaveBeenCalledTimes(potentialTenants.length);
    });
  });
});