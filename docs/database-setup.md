# Database Setup and Migration Patterns

This document provides detailed guidance on database configuration and migration patterns for the multi-tenant RLS implementation.

## Database User Configuration

### User Roles and Permissions

The application uses two distinct database users with different permission levels:

#### 1. migrator (Administrative User)
```sql
-- Schema modification permissions
GRANT CREATE, USAGE ON SCHEMA public TO migrator;
GRANT CREATE ON DATABASE your_database TO migrator;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO migrator;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO migrator;

-- RLS bypass for migrations
ALTER USER migrator SET row_security = off;
```

#### 2. app_user (Runtime User)
```sql
-- Limited runtime permissions
GRANT USAGE ON SCHEMA public TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_user;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO app_user;

-- RLS enforcement
ALTER USER app_user SET row_security = on;
```

## Migration Workflow

### Standard Migration Process

For every new table/model, follow this two-step migration pattern:

#### Step 1: Create Table Migration
```bash
# Add your model to prisma/schema.prisma first
npx prisma migrate dev --name create_table_items
```

This generates a migration like:
```sql
-- CreateTable
CREATE TABLE "items" (
    "tenantId" TEXT NOT NULL,
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    CONSTRAINT "items_pkey" PRIMARY KEY ("id")
);
```

#### Step 2: Enable RLS Migration
```bash
# Create empty migration for RLS policies
npx prisma migrate dev --create-only --name enable_rls_items
```

Fill the empty migration with RLS commands:
```sql
-- Enable RLS on the table
ALTER TABLE public."items" ENABLE ROW LEVEL SECURITY;

-- Create tenant isolation policy
CREATE POLICY items_tenant_isolation
  ON public."items"
  USING ("tenantId" = current_setting('app.tenant_id'))
  WITH CHECK ("tenantId" = current_setting('app.tenant_id'));
```

#### Step 3: Apply RLS Migration
```bash
npx prisma migrate dev
```

### RLS Policy Templates

#### Basic Tenant Isolation Policy
```sql
CREATE POLICY {table}_tenant_isolation
  ON public."{table}"
  USING ("tenantId" = current_setting('app.tenant_id'))
  WITH CHECK ("tenantId" = current_setting('app.tenant_id'));
```

#### Read-Only Policy (for reference tables)
```sql
CREATE POLICY {table}_tenant_read
  ON public."{table}"
  FOR SELECT
  USING ("tenantId" = current_setting('app.tenant_id'));
```

#### Admin Access Policy (for system operations)
```sql
CREATE POLICY {table}_admin_access
  ON public."{table}"
  FOR ALL
  TO admin_role
  USING (true)
  WITH CHECK (true);
```

## Schema Design Patterns

### Required Column Structure

**Every table must follow this pattern:**

```prisma
model YourModel {
  tenantId String  // MANDATORY: First column for RLS
  id       String  @id @default(cuid())
  // ... your business columns
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  
  @@map("your_table")
}
```

### Indexing Strategy

Create compound indexes with `tenantId` first:

```sql
-- Primary access patterns
CREATE INDEX idx_items_tenant_id ON items (tenantId, id);
CREATE INDEX idx_items_tenant_name ON items (tenantId, name);
CREATE INDEX idx_items_tenant_created ON items (tenantId, createdAt);

-- For sorting and filtering
CREATE INDEX idx_items_tenant_updated ON items (tenantId, updatedAt DESC);
```

### Foreign Key Considerations

When referencing between tenant tables:

```prisma
model Order {
  tenantId   String
  id         String @id @default(cuid())
  customerId String
  
  // Foreign key should include tenantId for consistency
  customer Customer @relation(fields: [tenantId, customerId], references: [tenantId, id])
  
  @@map("orders")
}

model Customer {
  tenantId String
  id       String @id @default(cuid())
  name     String
  
  orders Order[]
  
  @@unique([tenantId, id])
  @@map("customers")
}
```

## Testing RLS Policies

### Verification Script

Create a test script to verify tenant isolation:

```sql
-- Test data setup
SET app.tenant_id = 'tenant_01';
INSERT INTO items (tenantId, id, name, quantity) VALUES ('tenant_01', gen_random_uuid(), 'Item 1', 10);

SET app.tenant_id = 'tenant_02';
INSERT INTO items (tenantId, id, name, quantity) VALUES ('tenant_02', gen_random_uuid(), 'Item 2', 20);

-- Verification queries
SET app.tenant_id = 'tenant_01';
SELECT COUNT(*) FROM items; -- Should return 1

SET app.tenant_id = 'tenant_02';
SELECT COUNT(*) FROM items; -- Should return 1

-- Cross-tenant test (should fail)
SET app.tenant_id = 'tenant_01';
UPDATE items SET name = 'Modified' WHERE tenantId = 'tenant_02'; -- Should affect 0 rows
```

### Automated Testing

Include in your test suite:

```typescript
// Test tenant isolation
describe('Tenant Isolation', () => {
  test('should not see other tenant data', async () => {
    // Create data for tenant_01
    await multiTenantDb.forTenant('tenant_01').run(async (prisma) => {
      await prisma.item.create({ data: { tenantId: 'tenant_01', name: 'Item 1', quantity: 10 }});
    });
    
    // Query from tenant_02 should return empty
    const items = await multiTenantDb.forTenant('tenant_02').run(async (prisma) => {
      return prisma.item.findMany();
    });
    
    expect(items).toHaveLength(0);
  });
});
```

## Common Migration Issues

### Problem: RLS Not Applied
**Symptoms**: Seeing data from all tenants
**Solution**: Verify RLS is enabled and policies exist
```sql
-- Check RLS status
SELECT schemaname, tablename, rowsecurity 
FROM pg_tables 
WHERE schemaname = 'public';

-- Check policies
SELECT schemaname, tablename, policyname, cmd, qual 
FROM pg_policies 
WHERE schemaname = 'public';
```

### Problem: Permission Errors
**Symptoms**: Migration fails with permission denied
**Solution**: Ensure migrator user has sufficient privileges
```sql
-- Grant missing permissions
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO migrator;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO migrator;
```

### Problem: Session Variable Not Set
**Symptoms**: Empty results for valid tenants
**Solution**: Verify session variable is being set
```sql
-- Debug session variable
SELECT current_setting('app.tenant_id', true) AS current_tenant;
```

## Performance Optimization

### Query Analysis

Monitor query performance with tenant filtering:

```sql
-- Analyze query plans
EXPLAIN (ANALYZE, BUFFERS) 
SELECT * FROM items WHERE name LIKE 'test%';

-- Check if RLS policies are efficient
EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)
SELECT * FROM items;
```

### Index Monitoring

Track index usage:

```sql
-- Index usage statistics
SELECT schemaname, tablename, indexname, idx_scan, idx_tup_read, idx_tup_fetch
FROM pg_stat_user_indexes 
WHERE schemaname = 'public'
ORDER BY idx_scan DESC;
```

This migration pattern ensures consistent tenant isolation while maintaining performance and security.