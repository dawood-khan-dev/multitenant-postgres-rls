# End-to-End RLS Testing

This directory contains end-to-end tests that validate PostgreSQL Row Level Security (RLS) enforcement with real database operations.

## Test Categories

### 1. RLS Enforcement Tests (`rls-enforcement.test.ts`)
- **Basic Tenant Isolation**: Verifies tenants can only access their own data
- **Cross-Tenant Protection**: Ensures unauthorized access attempts are blocked
- **Session Management**: Tests tenant context setting and retrieval
- **Edge Cases**: Handles invalid tenant IDs and error scenarios

### 2. Concurrent Access Tests (`concurrent-access.test.ts`)
- **Multi-Tenant Operations**: Tests simultaneous operations across tenants
- **Transaction Isolation**: Verifies database transaction behavior
- **High Concurrency**: Stress tests with multiple concurrent operations
- **Rollback Safety**: Ensures failed transactions don't affect other tenants

## Prerequisites

### Database Setup
1. **Test Database**: Ensure you have a PostgreSQL test database configured
2. **Environment Variables**: Set up `.env` with test database URLs:
   ```env
   DATABASE_DDL_URL="postgresql://migrator:migrator_pwd@localhost:5432/test_rls"
   DATABASE_SHADOW_URL="postgresql://migrator:migrator_pwd@localhost:5432/test_rls_shadow"
   ```
3. **RLS Policies**: Run Prisma migrations to apply RLS policies:
   ```bash
   npm run prisma:migrate
   ```

### Required Permissions
The test database user needs:
- `SELECT`, `INSERT`, `UPDATE`, `DELETE` on tables
- `EXECUTE` on functions (for setting session variables)
- Access to `current_setting()` and `set_config()` functions

## Running E2E Tests

### Individual Test Commands
```bash
# Run all E2E tests
npm run test:e2e

# Run E2E tests in watch mode
npm run test:e2e:watch

# Run specific test file
npm run test:e2e -- rls-enforcement.test.ts

# Run both unit and E2E tests
npm run test:all
```

### Test Configuration
- **Timeout**: 30 seconds per test (database operations can be slow)
- **Workers**: Single worker to prevent database conflicts
- **Cleanup**: Automatic cleanup after each test
- **Isolation**: Tests run serially to avoid race conditions

## Test Structure

### Database Setup Utilities
```typescript
// Set tenant context
await testDb.setTenantContext('tenant-123');

// Execute within tenant context
await testDb.withTenantContext('tenant-123', async () => {
  // Your database operations here
});

// Clean up test data
await testDb.cleanup();
```

### Test Data Management
- **Tenant Prefixes**: All test tenants use `test_` prefix for easy cleanup
- **Automatic Cleanup**: Tests clean up their data automatically
- **Isolation**: Each test starts with a clean database state

## Key Test Scenarios

### ✅ Tenant Isolation Validation
```typescript
// Create data for two tenants
await seedTenantData('tenant_a', [/* items */]);
await seedTenantData('tenant_b', [/* items */]);

// Verify tenant A only sees tenant A data
const itemsA = await withTenantContext('tenant_a', () => 
  prisma.item.findMany()
);
expect(itemsA.every(item => item.tenantId === 'tenant_a')).toBe(true);
```

### 🚫 Cross-Tenant Access Prevention
```typescript
// Try to access tenant A data while in tenant B context
await setTenantContext('tenant_b');
const unauthorizedAccess = await prisma.item.findMany();
expect(unauthorizedAccess).toHaveLength(0); // RLS blocks access
```

### 🔄 Concurrent Operations
```typescript
// Multiple tenants operating simultaneously
const [resultA, resultB, resultC] = await Promise.all([
  multiTenantDb.forTenant('tenant_a').run(/* operations */),
  multiTenantDb.forTenant('tenant_b').run(/* operations */),
  multiTenantDb.forTenant('tenant_c').run(/* operations */)
]);
// Each result contains only that tenant's data
```

## Security Validations

### RLS Policy Enforcement
- ✅ **SELECT**: Users only see their tenant's data
- ✅ **INSERT**: Users can only create data for their tenant
- ✅ **UPDATE**: Users can only modify their tenant's data
- ✅ **DELETE**: Users can only delete their tenant's data

### Session Security
- ✅ **Context Isolation**: Session variables are properly isolated
- ✅ **No Bypass**: RLS policies cannot be circumvented
- ✅ **Error Handling**: Invalid tenant contexts are handled safely

### Data Integrity
- ✅ **Concurrent Safety**: No data corruption under concurrent load
- ✅ **Transaction Isolation**: Failed transactions don't affect other tenants
- ✅ **Rollback Safety**: Transaction rollbacks work correctly

## Debugging E2E Tests

### Common Issues
1. **Database Connection**: Verify `DATABASE_DDL_URL` is correct
2. **RLS Policies**: Ensure migrations have been applied
3. **Permissions**: Check database user has required permissions
4. **Test Data**: Cleanup may have failed, check for leftover data

### Diagnostic Commands
```sql
-- Check current tenant context
SELECT current_setting('app.tenant_id', true);

-- View RLS policies
SELECT * FROM pg_policies WHERE tablename = 'items';

-- Check test data
SELECT "tenantId", COUNT(*) FROM items 
WHERE "tenantId" LIKE 'test_%' 
GROUP BY "tenantId";
```

### Environment Verification
```bash
# Test database connection
npx prisma db pull

# Verify RLS policies are applied
npx prisma studio
```

## Expected Results

When all tests pass, you can be confident that:

1. **PostgreSQL RLS is properly configured** and enforcing tenant isolation
2. **Multi-tenant operations are secure** and cannot access cross-tenant data
3. **Concurrent access patterns work safely** without data leakage
4. **Error handling is robust** and doesn't compromise security
5. **The application stack correctly integrates** with database-level security

This provides **real-world validation** that goes beyond mocked unit tests to ensure your multi-tenant architecture is secure at the database level.