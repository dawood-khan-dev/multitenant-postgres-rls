/**
 * Multi-Tenant Database Wrapper for PostgreSQL Row Level Security (RLS)
 * 
 * This module provides a clean abstraction for working with multi-tenant data
 * in PostgreSQL using Row Level Security (RLS). It ensures that all database
 * operations are automatically scoped to the specified tenant.
 * 
 * Key Features:
 * - Automatic tenant context setting via PostgreSQL session variables
 * - Transaction-based isolation to prevent tenant data leakage
 * - Type-safe wrapper around Prisma Client
 * - Easy integration with Next.js Server Actions
 * 
 * @example
 * ```typescript
 * import { multiTenantDb } from '@/app/lib/multi-tenant-db';
 * 
 * // All operations within this block are automatically scoped to 'tenant_01'
 * const items = await multiTenantDb.forTenant('tenant_01').run(async (prisma) => {
 *   return prisma.item.findMany();
 * });
 * ```
 */

import { Prisma, PrismaClient } from '@prisma/client';

// Global Prisma instance - configured with DML URL for runtime operations
const prisma = new PrismaClient({
  datasources: {
    db: {
      url: process.env.DATABASE_DML_URL,
    },
  },
});

/**
 * Executes a database operation within a specific tenant context.
 * 
 * This function:
 * 1. Starts a database transaction
 * 2. Sets the PostgreSQL session variable 'app.tenant_id' to the specified tenant
 * 3. Executes the provided handler function with the transaction client
 * 4. Ensures RLS policies automatically filter data by tenant
 * 
 * @param tenantId - The tenant identifier (must match your RLS policy expectations)
 * @param handler - Function that performs database operations using the transaction client
 * @returns Promise resolving to the handler's return value
 */
async function withTenantContext<T>(
  tenantId: string,
  handler: (tx: Prisma.TransactionClient) => Promise<T>
): Promise<T> {
  // Validate tenant ID to prevent potential issues
  if (!tenantId || typeof tenantId !== 'string') {
    throw new Error('Invalid tenant ID provided');
  }

  return prisma.$transaction(async (tx) => {
    // Set the tenant context for this transaction
    // This session variable is used by the RLS policy to filter rows
    await tx.$executeRawUnsafe(`SET LOCAL app.tenant_id = '${tenantId}'`);
    
    // Optional: Verify the tenant context is set correctly (useful for debugging)
    // const val = await tx.$queryRawUnsafe(`SELECT current_setting('app.tenant_id', true) AS tenant`);
    // console.log("Current tenant context:", JSON.stringify(val, null, 2));
    
    // Execute the user's database operations within the tenant context
    return handler(tx);
  }, {
    // Optional: Configure transaction timeout
    maxWait: 10000, // 10 seconds
    timeout: 30000, // 30 seconds
  });
}

/**
 * Multi-tenant database interface
 * 
 * Provides a fluent API for executing tenant-scoped database operations.
 */
export const multiTenantDb = {
  /**
   * Create a tenant-scoped database context
   * 
   * @param tenantId - The tenant identifier
   * @returns Object with `run` method for executing operations
   */
  forTenant: (tenantId: string) => ({
    /**
     * Execute database operations within the tenant context
     * 
     * @param fn - Function that performs database operations
     * @returns Promise resolving to the function's return value
     */
    run: <T>(fn: (tx: Prisma.TransactionClient) => Promise<T>) =>
      withTenantContext(tenantId, fn),
  }),
};

/**
 * Legacy alias for backward compatibility
 * @deprecated Use `multiTenantDb` instead
 */
export const db = multiTenantDb;

/**
 * Direct access to the Prisma client for non-tenant operations
 * 
 * Use this for operations that don't require tenant scoping,
 * such as system-level queries or tenant management.
 */
export { prisma };

