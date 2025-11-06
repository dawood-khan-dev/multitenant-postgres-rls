import { testDb } from './database-setup';
import { multiTenantDb } from '../../app/lib/multi-tenant-db';

describe('Concurrent Tenant Access (E2E)', () => {
  beforeAll(async () => {
    await testDb.cleanup();
  });

  afterEach(async () => {
    await testDb.cleanup();
    await testDb.clearTenantContext();
  });

  afterAll(async () => {
    await testDb.cleanup();
    await testDb.disconnect();
  });

  describe('Multi-Tenant Concurrent Operations', () => {
    it('should maintain tenant isolation during concurrent operations', async () => {
      const tenantA = 'test_concurrent_a';
      const tenantB = 'test_concurrent_b';
      const tenantC = 'test_concurrent_c';

      // Perform concurrent operations for different tenants
      const [resultA, resultB, resultC] = await Promise.all([
        multiTenantDb.forTenant(tenantA).run(async (prisma) => {
          await prisma.item.create({
            data: { name: 'Concurrent Item A', quantity: 10, tenantId: tenantA }
          });
          return prisma.item.findMany();
        }),
        
        multiTenantDb.forTenant(tenantB).run(async (prisma) => {
          await prisma.item.create({
            data: { name: 'Concurrent Item B', quantity: 20, tenantId: tenantB }
          });
          return prisma.item.findMany();
        }),
        
        multiTenantDb.forTenant(tenantC).run(async (prisma) => {
          await prisma.item.create({
            data: { name: 'Concurrent Item C', quantity: 30, tenantId: tenantC }
          });
          return prisma.item.findMany();
        })
      ]);

      // Verify each tenant only sees their own data
      expect(resultA).toHaveLength(1);
      expect(resultA[0].tenantId).toBe(tenantA);
      expect(resultA[0].name).toBe('Concurrent Item A');

      expect(resultB).toHaveLength(1);
      expect(resultB[0].tenantId).toBe(tenantB);
      expect(resultB[0].name).toBe('Concurrent Item B');

      expect(resultC).toHaveLength(1);
      expect(resultC[0].tenantId).toBe(tenantC);
      expect(resultC[0].name).toBe('Concurrent Item C');
    });

    it('should handle concurrent read operations safely', async () => {
      const tenant = 'test_concurrent_reads';
      
      // Seed some data and wait for completion
      await testDb.seedTenantData(tenant, [
        { name: 'Read Item 1', quantity: 5 },
        { name: 'Read Item 2', quantity: 15 },
        { name: 'Read Item 3', quantity: 25 }
      ]);

      // Add a small delay to ensure data is fully committed
      await new Promise(resolve => setTimeout(resolve, 100));

      // Perform multiple concurrent reads with retries
      const readPromises = Array.from({ length: 5 }, async () => {
        let attempts = 0;
        const maxAttempts = 3;
        
        while (attempts < maxAttempts) {
          try {
            const result = await multiTenantDb.forTenant(tenant).run(async (prisma) => {
              return prisma.item.findMany({
                orderBy: { name: 'asc' }
              });
            });
            
            // Ensure we got the expected data before returning
            if (result.length === 3) {
              return result;
            }
            
            attempts++;
            if (attempts < maxAttempts) {
              await new Promise(resolve => setTimeout(resolve, 50)); // Small delay before retry
            }
          } catch (error) {
            attempts++;
            if (attempts >= maxAttempts) throw error;
            await new Promise(resolve => setTimeout(resolve, 50));
          }
        }
        
        throw new Error('Failed to read data after retries');
      });

      const results = await Promise.all(readPromises);

      // All reads should return the same data
      results.forEach((items, index) => {
        expect(items).toHaveLength(3);
        expect(items.every((item: any) => item.tenantId === tenant)).toBe(true);
        
        // Verify the items are properly ordered
        expect(items[0].name).toBe('Read Item 1');
        expect(items[1].name).toBe('Read Item 2');
        expect(items[2].name).toBe('Read Item 3');
      });

      // Verify consistency across all concurrent reads by comparing essential properties
      const firstResult = results[0];
      results.slice(1).forEach((result, index) => {
        expect(result).toHaveLength(firstResult.length);
        result.forEach((item: any, itemIndex: number) => {
          const firstItem = firstResult[itemIndex];
          expect(item.name).toBe(firstItem.name);
          expect(item.quantity).toBe(firstItem.quantity);
          expect(item.tenantId).toBe(firstItem.tenantId);
          expect(item.id).toBe(firstItem.id);
        });
      });
    });

    it('should handle concurrent write operations safely', async () => {
      const tenant = 'test_concurrent_writes';

      // Perform concurrent write operations
      const writePromises = Array.from({ length: 3 }, (_, index) =>
        multiTenantDb.forTenant(tenant).run(async (prisma) => {
          return prisma.item.create({
            data: {
              name: `Concurrent Write ${index + 1}`,
              quantity: (index + 1) * 10,
              tenantId: tenant
            }
          });
        })
      );

      const createdItems = await Promise.all(writePromises);

      // Verify all items were created successfully
      expect(createdItems).toHaveLength(3);
      createdItems.forEach((item, index) => {
        expect(item.tenantId).toBe(tenant);
        expect(item.name).toBe(`Concurrent Write ${index + 1}`);
        expect(item.quantity).toBe((index + 1) * 10);
      });

      // Verify final state in database
      const finalItems = await multiTenantDb.forTenant(tenant).run(async (prisma) => {
        return prisma.item.findMany({
          orderBy: { name: 'asc' }
        });
      });

      expect(finalItems).toHaveLength(3);
    });

    it('should prevent data leakage in high-concurrency scenarios', async () => {
      const tenants = Array.from({ length: 10 }, (_, i) => `test_leak_${i}`);
      
      // Create data for each tenant concurrently
      const createPromises = tenants.map(tenantId =>
        multiTenantDb.forTenant(tenantId).run(async (prisma) => {
          return prisma.item.create({
            data: {
              name: `${tenantId} Secret Data`,
              quantity: Math.floor(Math.random() * 100),
              tenantId
            }
          });
        })
      );

      await Promise.all(createPromises);

      // Verify each tenant can only access their own data
      const verifyPromises = tenants.map(tenantId =>
        multiTenantDb.forTenant(tenantId).run(async (prisma) => {
          const items = await prisma.item.findMany();
          return { tenantId, items };
        })
      );

      const results = await Promise.all(verifyPromises);

      results.forEach(({ tenantId, items }) => {
        expect(items).toHaveLength(1);
        expect(items[0].tenantId).toBe(tenantId);
        expect(items[0].name).toBe(`${tenantId} Secret Data`);
        
        // Ensure no data from other tenants
        expect(items.some(item => item.tenantId !== tenantId)).toBe(false);
      });
    });
  });

  describe('Transaction Isolation', () => {
    it('should maintain tenant isolation within transactions', async () => {
      const tenantA = 'test_tx_a';
      const tenantB = 'test_tx_b';

      // Run concurrent transactions
      const [txResultA, txResultB] = await Promise.all([
        multiTenantDb.forTenant(tenantA).run(async (prisma) => {
          // Simulate a multi-step transaction
          const item1 = await prisma.item.create({
            data: { name: 'TX Item A1', quantity: 10, tenantId: tenantA }
          });
          
          const item2 = await prisma.item.create({
            data: { name: 'TX Item A2', quantity: 20, tenantId: tenantA }
          });

          return prisma.item.findMany();
        }),

        multiTenantDb.forTenant(tenantB).run(async (prisma) => {
          // Simulate a multi-step transaction
          const item1 = await prisma.item.create({
            data: { name: 'TX Item B1', quantity: 30, tenantId: tenantB }
          });
          
          const item2 = await prisma.item.create({
            data: { name: 'TX Item B2', quantity: 40, tenantId: tenantB }
          });

          return prisma.item.findMany();
        })
      ]);

      // Verify transaction isolation
      expect(txResultA).toHaveLength(2);
      expect(txResultA.every(item => item.tenantId === tenantA)).toBe(true);
      expect(txResultA.some(item => item.name.includes('A'))).toBe(true);
      expect(txResultA.some(item => item.name.includes('B'))).toBe(false);

      expect(txResultB).toHaveLength(2);
      expect(txResultB.every(item => item.tenantId === tenantB)).toBe(true);
      expect(txResultB.some(item => item.name.includes('B'))).toBe(true);
      expect(txResultB.some(item => item.name.includes('A'))).toBe(false);
    });

    it('should handle transaction rollbacks without affecting other tenants', async () => {
      const tenantA = 'test_rollback_a';
      const tenantB = 'test_rollback_b';

      // Create initial data for tenant B
      await multiTenantDb.forTenant(tenantB).run(async (prisma) => {
        await prisma.item.create({
          data: { name: 'Stable Item B', quantity: 100, tenantId: tenantB }
        });
      });

      // Attempt a transaction for tenant A that will fail
      try {
        await multiTenantDb.forTenant(tenantA).run(async (prisma) => {
          await prisma.item.create({
            data: { name: 'Will Rollback', quantity: 50, tenantId: tenantA }
          });
          
          // Force an error to trigger rollback
          throw new Error('Simulated transaction failure');
        });
      } catch (error: any) {
        // Expected to fail
        expect(error.message).toBe('Simulated transaction failure');
      }

      // Verify tenant A has no data (rollback worked)
      const tenantAItems = await multiTenantDb.forTenant(tenantA).run(async (prisma) => {
        return prisma.item.findMany();
      });
      expect(tenantAItems).toHaveLength(0);

      // Verify tenant B's data is unaffected
      const tenantBItems = await multiTenantDb.forTenant(tenantB).run(async (prisma) => {
        return prisma.item.findMany();
      });
      expect(tenantBItems).toHaveLength(1);
      expect(tenantBItems[0].name).toBe('Stable Item B');
    });
  });
});