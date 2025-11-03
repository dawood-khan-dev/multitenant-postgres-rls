# Production Deployment Guide

This guide covers production deployment considerations for the multi-tenant PostgreSQL RLS application.

## Environment Configuration

### Production Environment Variables

```bash
# Production database URLs
DATABASE_DDL_URL="postgresql://migrator:secure_password@prod-db:5432/production_db"
DATABASE_SHADOW_URL="postgresql://migrator:secure_password@shadow-db:5432/shadow_db"
DATABASE_DML_URL="postgresql://app_user:secure_password@prod-db:5432/production_db"

# Additional production settings
NODE_ENV=production
DATABASE_SSL=true
```

### SSL Configuration

Enable SSL for production database connections:

```typescript
// prisma/schema.prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_DML_URL")
  shadowDatabaseUrl = env("DATABASE_SHADOW_URL")
  
  // Add for production SSL
  sslmode = "require"
}
```

## Database Setup

### Production Database Users

Create production users with minimal required permissions:

```sql
-- Create production users
CREATE USER prod_migrator WITH PASSWORD 'secure_migrator_password';
CREATE USER prod_app_user WITH PASSWORD 'secure_app_password';

-- Grant minimal required permissions
GRANT CREATE, USAGE ON SCHEMA public TO prod_migrator;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO prod_app_user;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO prod_app_user;

-- Ensure RLS enforcement
ALTER USER prod_app_user SET row_security = on;
ALTER USER prod_migrator SET row_security = off;
```

### Connection Pooling

Configure connection pooling for production:

```typescript
// Production Prisma configuration
const prisma = new PrismaClient({
  datasources: {
    db: {
      url: process.env.DATABASE_DML_URL,
    },
  },
  log: ['error', 'warn'],
  // Production connection pool settings
  datasourceConnections: {
    max: 10,
    min: 2,
    timeout: 30000,
    idleTimeout: 600000,
  },
});
```

### Database Monitoring

Set up monitoring for:

- Connection pool usage
- Query performance with RLS policies
- Tenant data distribution
- Lock contention

```sql
-- Monitor active connections
SELECT datname, usename, application_name, state, count(*)
FROM pg_stat_activity
WHERE datname = 'production_db'
GROUP BY datname, usename, application_name, state;

-- Monitor RLS policy performance
SELECT schemaname, tablename, n_tup_ins, n_tup_upd, n_tup_del, n_tup_hot_upd
FROM pg_stat_user_tables
WHERE schemaname = 'public';
```

## Deployment Strategies

### Blue-Green Deployment

1. **Blue Environment**: Current production
2. **Green Environment**: New version with migrations
3. **Migration Process**:
   - Apply migrations to green environment
   - Test RLS policies and data integrity
   - Switch traffic to green environment
   - Keep blue as rollback option

### Rolling Updates

For minimal downtime:

1. **Schema Migrations**: Apply during maintenance window
2. **RLS Updates**: Test thoroughly in staging first
3. **Application Updates**: Deploy incrementally

### Migration Checklist

Before production deployment:

- [ ] Test all RLS policies in staging environment
- [ ] Verify tenant isolation with production-like data
- [ ] Confirm migration rollback procedures
- [ ] Test connection pool behavior under load
- [ ] Validate monitoring and alerting

## Security Considerations

### Database Security

```sql
-- Revoke unnecessary permissions
REVOKE ALL ON SCHEMA information_schema FROM prod_app_user;
REVOKE ALL ON SCHEMA pg_catalog FROM prod_app_user;

-- Audit trail setup
CREATE TABLE audit_log (
    id SERIAL PRIMARY KEY,
    tenant_id TEXT,
    table_name TEXT,
    operation TEXT,
    old_values JSONB,
    new_values JSONB,
    user_name TEXT,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### Application Security

- Use environment variables for all sensitive configuration
- Implement proper authentication before setting tenant context
- Validate tenant access permissions at application level
- Audit tenant switching and data access patterns

### Network Security

- Use VPC/private networks for database connections
- Implement firewall rules restricting database access
- Enable database connection logging
- Use SSL/TLS for all connections

## Performance Optimization

### Index Strategy

Create production-optimized indexes:

```sql
-- Tenant-first compound indexes
CREATE INDEX CONCURRENTLY idx_items_tenant_performance 
ON items (tenantId, createdAt DESC, id);

-- Partial indexes for common queries
CREATE INDEX CONCURRENTLY idx_items_tenant_active
ON items (tenantId, updatedAt) 
WHERE status = 'active';
```

### Query Optimization

Monitor and optimize slow queries:

```sql
-- Enable query logging
ALTER SYSTEM SET log_min_duration_statement = 1000;
ALTER SYSTEM SET log_statement = 'all';

-- Analyze query patterns
SELECT query, calls, total_time, mean_time
FROM pg_stat_statements
WHERE query LIKE '%tenantId%'
ORDER BY mean_time DESC;
```

### Caching Strategy

Consider caching at multiple levels:

- **Application Level**: Cache frequently accessed tenant data
- **Database Level**: Use PostgreSQL query result caching
- **CDN Level**: Cache static tenant-specific assets

## Monitoring and Alerting

### Key Metrics

Monitor these production metrics:

- **Tenant Distribution**: Ensure balanced data distribution
- **Query Performance**: Monitor RLS policy overhead
- **Connection Usage**: Track pool utilization
- **Error Rates**: Monitor RLS policy violations

### Alert Thresholds

```yaml
# Example alerting thresholds
database_connections:
  warning: 70%
  critical: 90%

query_duration:
  warning: 1000ms
  critical: 5000ms

rls_violations:
  warning: 1/hour
  critical: 10/hour
```

### Health Checks

Implement comprehensive health checks:

```typescript
// Health check endpoint
app.get('/health', async (req, res) => {
  try {
    // Test database connectivity
    await multiTenantDb.forTenant('health_check').run(async (prisma) => {
      await prisma.$queryRaw`SELECT 1`;
    });
    
    res.status(200).json({ 
      status: 'healthy',
      timestamp: new Date().toISOString(),
      database: 'connected'
    });
  } catch (error) {
    res.status(503).json({ 
      status: 'unhealthy',
      error: error.message
    });
  }
});
```

## Backup and Recovery

### Backup Strategy

```bash
# Full database backup with point-in-time recovery
pg_dump -h prod-db -U postgres -d production_db -f backup_$(date +%Y%m%d).sql

# Tenant-specific backup (if needed)
pg_dump -h prod-db -U postgres -d production_db \
  --where="tenantId='specific_tenant'" \
  -f tenant_backup_$(date +%Y%m%d).sql
```

### Recovery Procedures

1. **Full Recovery**: Restore from complete backup
2. **Tenant Recovery**: Restore specific tenant data
3. **Point-in-Time Recovery**: Use WAL replay for specific timestamp

### Disaster Recovery

- Maintain database replicas across availability zones
- Test recovery procedures regularly
- Document rollback procedures for failed migrations
- Implement automated backup verification

This production deployment guide ensures a secure, performant, and maintainable multi-tenant application in production environments.