# Architecture Overview

This document explains the multi-tenant architecture using PostgreSQL Row Level Security (RLS) and how it's implemented in this application.

## Multi-Tenancy Patterns

### Why Row Level Security (RLS)?

Row Level Security is a PostgreSQL feature that allows you to control access to rows in a table based on the user executing the query. This provides:

- **Database-level isolation**: Security enforced at the PostgreSQL level
- **Performance**: No application-level filtering needed
- **Simplicity**: Single database, single schema for all tenants
- **Consistency**: Cannot accidentally bypass tenant isolation

### Alternative Approaches

| Approach | Pros | Cons |
|----------|------|------|
| **Separate Databases** | Complete isolation | Resource overhead, complex migrations |
| **Separate Schemas** | Good isolation | Complex schema management |
| **Discriminator Column** | Simple | Relies on application-level filtering |
| **Row Level Security** | Balance of security and simplicity | Requires PostgreSQL knowledge |

## RLS Implementation

### Core Components

1. **Tenant Column Requirement**: Every table must have a `tenantId` column
2. **Session Variable**: `app.tenant_id` stores current tenant context
3. **RLS Policies**: Filter rows based on session variable
4. **User Separation**: Different users for migrations vs runtime

### Database Schema Requirements

**Critical**: Every model in your Prisma schema **must** include a `tenantId` field as the first column:

```prisma
model YourModel {
  tenantId String  // MANDATORY: Must be first column
  id       String @id @default(cuid())
  // ... other fields
  
  @@map("your_table")
}
```

### RLS Policy Pattern

For each table, apply this RLS pattern:

```sql
-- Enable RLS on the table
ALTER TABLE public."your_table" ENABLE ROW LEVEL SECURITY;

-- Create policy for tenant isolation
CREATE POLICY your_table_tenant_isolation
  ON public."your_table"
  USING ("tenantId" = current_setting('app.tenant_id'))
  WITH CHECK ("tenantId" = current_setting('app.tenant_id'));
```

**Note**: See [Database Setup Guide](./database-setup.md) for detailed migration workflows and policy templates.

## Application Architecture

### Multi-Tenant Database Wrapper

The `app/lib/multi-tenant-db.ts` file provides the core abstraction:

```typescript
// Automatic tenant scoping
const items = await multiTenantDb.forTenant('tenant_01').run(async (prisma) => {
  return prisma.item.findMany(); // Only returns tenant_01 items
});
```

### How It Works

1. **Transaction Start**: Begin PostgreSQL transaction
2. **Context Setting**: `SET LOCAL app.tenant_id = 'tenant_01'`
3. **Query Execution**: All queries automatically filtered by RLS
4. **Transaction End**: Context cleared automatically

### Security Benefits

- **Automatic Filtering**: No manual WHERE clauses needed
- **Injection Protection**: PostgreSQL handles tenant context securely
- **Fail-Safe**: Invalid tenant IDs result in empty results, not errors
- **Audit Trail**: Database logs show tenant context for all operations

## Performance Considerations

### Indexing Strategy

Create indexes that include the tenant column first:

```sql
-- Efficient for tenant-scoped queries
CREATE INDEX idx_items_tenant_name ON items (tenantId, name);
CREATE INDEX idx_items_tenant_created ON items (tenantId, createdAt);
```

### Connection Pooling

- Use separate connection pools for DDL vs DML operations
- Consider tenant-aware connection routing for high-scale scenarios
- Monitor connection usage per tenant

### Query Optimization

RLS policies add WHERE clauses to every query. Ensure:
- Proper indexing on `tenantId` columns
- Query plans include tenant filtering
- Regular ANALYZE to update table statistics

## Security Model

### User Roles

1. **migrator**: Schema changes and migrations only
2. **app_user**: Runtime operations with RLS enforcement

### Data Flow

```
Application → app_user → RLS Policies → Tenant-filtered Data
Migration   → migrator → Full Access  → Schema Changes
```

### Session Variables

PostgreSQL session variables provide secure tenant context:
- `SET LOCAL` ensures transaction-scoped isolation
- Cannot be bypassed by application code
- Automatically cleared on transaction end

## Error Handling

### Invalid Tenant IDs

- RLS policies return empty results for invalid tenants
- No errors thrown, ensuring graceful degradation
- Application should validate tenant existence at authentication layer

### Policy Violations

- INSERT/UPDATE with wrong tenantId fails policy check
- Explicit error messages for debugging
- Prevents accidental cross-tenant data writes

## Development Workflow

### Adding New Models

1. **Define Model**: Include `tenantId` as first column in Prisma schema
2. **Generate Migration**: `npx prisma migrate dev --name create_table_xyz`
3. **Create RLS Migration**: `npx prisma migrate dev --create-only --name enable_rls_xyz`
4. **Add RLS Policies**: Fill empty migration with RLS commands
5. **Apply Migration**: `npx prisma migrate dev`

### Testing Tenant Isolation

Always verify:
- Data created for one tenant is invisible to others
- Aggregate queries respect tenant boundaries
- Update/delete operations cannot affect other tenants

This architecture provides a robust foundation for multi-tenant applications while maintaining simplicity and leveraging PostgreSQL's built-in security features.