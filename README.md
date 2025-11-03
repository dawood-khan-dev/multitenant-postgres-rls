# Multi-Tenant PostgreSQL with Row Level Security (RLS)

A complete Next.js application demonstrating secure multi-tenancy using PostgreSQL's Row Level Security (RLS) feature with Prisma ORM.

## 🎯 Overview

This project showcases how to implement true database-level multi-tenancy using PostgreSQL's Row Level Security, ensuring complete tenant isolation without application-level filtering. Data security is enforced at the PostgreSQL level, making it impossible to accidentally access data from other tenants.

## ✨ Key Features

- **Database-level Security**: RLS policies enforce tenant isolation at PostgreSQL level
- **Zero Application Filtering**: No manual WHERE clauses needed for tenant scoping
- **Transaction-based Context**: Automatic tenant context management
- **Type-safe Operations**: Full TypeScript support with Prisma
- **Production Ready**: Separate users for migrations vs runtime operations
- **Performance Optimized**: Efficient indexing strategies for multi-tenant queries

## 🏗️ Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Application   │    │  Multi-Tenant   │    │   PostgreSQL    │
│                 │    │   DB Wrapper    │    │   + RLS         │
├─────────────────┤    ├─────────────────┤    ├─────────────────┤
│ Next.js Actions │───▶│ Tenant Context  │───▶│ RLS Policies    │
│ Frontend UI     │    │ Session Mgmt    │    │ Tenant Isolation│
│ Type-safe APIs  │    │ Transaction     │    │ Automatic Filter│
└─────────────────┘    └─────────────────┘    └─────────────────┘
```

## 🚀 Quick Start

### Prerequisites
- PostgreSQL 12+, Node.js 18+, Database admin access

### Setup
```bash
# 1. Run admin setup (as DB admin)
psql -h localhost -U postgres -d your_database -f database/admin-setup.sql

# 2. Configure environment
cp .env.example .env
# Edit .env with your database credentials

# 3. Install and run
npm install
npm run prisma:generate
npm run prisma:migrate
npm run dev
```

Visit `http://localhost:3000` to see the demo.

**📖 For detailed setup instructions, see [Setup Guide](./docs/setup.md)**

## 💻 Usage Example

The core of this implementation is the multi-tenant database wrapper:

```typescript
import { multiTenantDb } from '@/app/lib/multi-tenant-db';

// All operations automatically scoped to tenant_01
const items = await multiTenantDb.forTenant('tenant_01').run(async (prisma) => {
  return prisma.item.findMany(); // Only returns tenant_01 data
});

// Create new item - automatically includes tenant context
await multiTenantDb.forTenant('tenant_01').run(async (prisma) => {
  return prisma.item.create({
    data: { tenantId: 'tenant_01', name: 'New Item', quantity: 5 }
  });
});
```

## 🔒 Security Model

Uses PostgreSQL Row Level Security with automatic tenant isolation:
- **Database-level enforcement**: Security handled by PostgreSQL, not application code
- **Session-based context**: `app.tenant_id` variable scopes all queries to specific tenant  
- **Separate users**: `migrator` for schema changes, `app_user` for runtime with RLS enforced

**📖 For detailed security architecture, see [Architecture Guide](./docs/architecture.md)**

## 📊 Database Schema Requirements

**Critical**: Every table must include `tenantId` as the first column:

```prisma
model YourModel {
  tenantId String  // MANDATORY: Required for RLS
  id       String @id @default(cuid())
  // ... your fields
}
```

**📖 For detailed migration patterns, see [Database Setup Guide](./docs/database-setup.md)**

## 📚 Documentation

- **[Setup Guide](./docs/setup.md)** - Step-by-step installation
- **[Architecture](./docs/architecture.md)** - RLS implementation details
- **[Database Setup](./docs/database-setup.md)** - Migration patterns and best practices
- **[Deployment](./docs/deployment.md)** - Production deployment guide

## 🔧 Project Structure

```
├── app/
│   ├── lib/
│   │   └── multi-tenant-db.ts    # Core multi-tenant wrapper
│   ├── actions.ts                # Example server actions
│   └── page.tsx                  # Demo application
├── database/
│   ├── admin-setup.sql           # Database user setup
│   └── README.md
├── docs/                         # Comprehensive documentation
├── prisma/
│   ├── schema.prisma            # Database schema
│   └── migrations/              # Including RLS migrations
└── .env.example                 # Environment template
```

## 🎯 Why This Approach?

| Approach | Security | Performance | Complexity | Scalability |
|----------|----------|-------------|------------|-------------|
| **RLS (This Project)** | ✅ DB-enforced | ✅ Efficient | ✅ Simple | ✅ Excellent |
| Separate Databases | ✅ Complete | ❌ Resource heavy | ❌ Complex | ❌ Poor |
| App-level Filtering | ❌ Error-prone | ✅ Good | ✅ Simple | ✅ Good |
| Separate Schemas | ✅ Good | ✅ Good | ❌ Complex | ✅ Good |

**📖 For detailed comparison and patterns, see [Architecture Guide](./docs/architecture.md)**

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Test with multiple tenants
4. Verify RLS policies work correctly
5. Submit a pull request

## 📄 License

MIT License - see [LICENSE](LICENSE) file for details.

---

**⭐ Star this repo if you found it helpful!**

This implementation provides a solid foundation for building secure, scalable multi-tenant applications with PostgreSQL and modern web frameworks.
