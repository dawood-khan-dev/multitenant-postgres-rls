import { PrismaClient } from '@prisma/client';

export class E2ETestDatabase {
  private static instance: E2ETestDatabase;
  private appPrisma: PrismaClient;    // app_user - for RLS testing
  private adminPrisma: PrismaClient;  // migrator - for cleanup/setup

  private constructor() {
    // Validate required environment variables
    const dmlUrl = process.env.DATABASE_DML_URL;
    const ddlUrl = process.env.DATABASE_DDL_URL;
    
    if (!dmlUrl) {
      throw new Error('DATABASE_DML_URL environment variable is required for E2E tests. This should be the app_user connection with RLS enforcement.');
    }
    
    if (!ddlUrl) {
      throw new Error('DATABASE_DDL_URL environment variable is required for E2E tests. This should be the migrator user connection for cleanup operations.');
    }
    
    // App user connection - RLS enforced (for actual testing)
    this.appPrisma = new PrismaClient({
      datasources: {
        db: {
          url: dmlUrl
        }
      }
    });

    // Admin user connection - can bypass RLS (for cleanup/setup)
    this.adminPrisma = new PrismaClient({
      datasources: {
        db: {
          url: ddlUrl
        }
      }
    });
  }

  static getInstance(): E2ETestDatabase {
    if (!this.instance) {
      this.instance = new E2ETestDatabase();
    }
    return this.instance;
  }

  /**
   * Get the app user Prisma client for RLS-enforced operations
   */
  getRawClient(): PrismaClient {
    return this.appPrisma;
  }

  /**
   * Set tenant context in the current session (app user)
   */
  async setTenantContext(tenantId: string): Promise<void> {
    await this.appPrisma.$executeRaw`SELECT set_config('app.tenant_id', ${tenantId}, true)`;
  }

  /**
   * Clear tenant context from the current session (app user)
   */
  async clearTenantContext(): Promise<void> {
    await this.appPrisma.$executeRaw`SELECT set_config('app.tenant_id', '', true)`;
  }

  /**
   * Get current tenant context from session within transaction
   */
  async getCurrentTenantContextInTransaction(tenantId: string): Promise<string | null> {
    return this.appPrisma.$transaction(async (tx) => {
      await tx.$executeRawUnsafe(`SET LOCAL app.tenant_id = '${tenantId}'`);
      const result = await tx.$queryRaw<[{ current_setting: string }]>`
        SELECT current_setting('app.tenant_id', true) as current_setting
      `;
      const setting = result[0]?.current_setting;
      return setting && setting !== '' ? setting : null;
    });
  }

  /**
   * Get current tenant context from session (legacy method for session tests)
   */
  async getCurrentTenantContext(): Promise<string | null> {
    const result = await this.appPrisma.$queryRaw<[{ current_setting: string }]>`
      SELECT current_setting('app.tenant_id', true) as current_setting
    `;
    const setting = result[0]?.current_setting;
    return setting && setting !== '' ? setting : null;
  }

  /**
   * Clean up all test data from the database (admin user - can bypass RLS)
   */
  async cleanup(): Promise<void> {
    // Use admin connection to clean up test data (bypasses RLS)
    // Add retry logic for cleanup in case of concurrent operations
    let attempts = 0;
    const maxAttempts = 3;
    
    while (attempts < maxAttempts) {
      try {
        await this.adminPrisma.$executeRaw`DELETE FROM "items" WHERE "tenantId" LIKE 'test_%'`;
        break; // Success, exit retry loop
      } catch (error) {
        attempts++;
        if (attempts >= maxAttempts) {
          throw new Error(`Failed to cleanup after ${maxAttempts} attempts: ${error}`);
        }
        // Wait a bit before retrying
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }
  }

  /**
   * Seed test data for a specific tenant using the multiTenantDb approach
   */
  async seedTenantData(tenantId: string, items: Array<{ name: string; quantity: number }>): Promise<void> {
    // Use transaction-based approach like the real implementation with retry logic
    let attempts = 0;
    const maxAttempts = 3;
    
    while (attempts < maxAttempts) {
      try {
        await this.appPrisma.$transaction(async (tx) => {
          // Set tenant context using SET LOCAL (same as real implementation)
          await tx.$executeRawUnsafe(`SET LOCAL app.tenant_id = '${tenantId}'`);
          
          for (const item of items) {
            await tx.item.create({
              data: {
                ...item,
                tenantId
              }
            });
          }
        }, {
          // Add transaction timeout and retry options
          maxWait: 10000, // 10 seconds max wait
          timeout: 30000, // 30 seconds timeout
        });
        break; // Success, exit retry loop
      } catch (error) {
        attempts++;
        if (attempts >= maxAttempts) {
          throw new Error(`Failed to seed data for tenant ${tenantId} after ${maxAttempts} attempts: ${error}`);
        }
        // Wait a bit before retrying
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }
  }

  /**
   * Execute a function within a tenant context using transaction (like real app)
   */
  async withTenantContext<T>(tenantId: string, operation: (tx: any) => Promise<T>): Promise<T> {
    return this.appPrisma.$transaction(async (tx) => {
      // Set tenant context using SET LOCAL (same as real implementation)  
      await tx.$executeRawUnsafe(`SET LOCAL app.tenant_id = '${tenantId}'`);
      return operation(tx);
    });
  }

  /**
   * Execute raw SQL query for testing purposes (app user)
   */
  async executeRaw(sql: string, params: any[] = []): Promise<any> {
    return this.appPrisma.$executeRawUnsafe(sql, ...params);
  }

  /**
   * Query raw SQL for testing purposes (app user)
   */
  async queryRaw<T = any>(sql: string, params: any[] = []): Promise<T> {
    return this.appPrisma.$queryRawUnsafe(sql, ...params);
  }

  /**
   * Close both database connections
   */
  async disconnect(): Promise<void> {
    await this.appPrisma.$disconnect();
    await this.adminPrisma.$disconnect();
  }
}

// Export singleton instance
export const testDb = E2ETestDatabase.getInstance();