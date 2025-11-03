# Setup Guide

This guide walks you through setting up the multi-tenant PostgreSQL application with Row Level Security (RLS).

## Prerequisites

- PostgreSQL 12+ database server
- Node.js 18+ and npm
- Database administrator access

## Step-by-Step Setup

### 1. Database Administrator Setup

**Important**: This step must be completed by a database administrator first.

Run the admin setup script to create the necessary database users:

```bash
psql -h localhost -U postgres -d your_database -f database/admin-setup.sql
```

This creates:
- `migrator` user for schema migrations
- `app_user` for runtime operations with RLS enforcement

### 2. Environment Configuration

Copy the environment template and configure your database connections:

```bash
cp .env.example .env
```

Edit the `.env` file with your actual database credentials. The file contains detailed comments explaining each variable.

### 3. Install Dependencies

```bash
npm install
```

### 4. Run Database Migrations

Generate Prisma client and run migrations:

```bash
npm run prisma:generate
npm run prisma:migrate
```

### 5. Start the Application

```bash
npm run dev
```

The application will be available at `http://localhost:3000`.

## Testing Tenant Isolation

1. Open the application in your browser
2. Select different tenants from the dropdown
3. Add items for different tenants
4. Verify that tenant data is properly isolated

## Troubleshooting

### Common Issues

**Migration Errors**: Ensure the `migrator` user has sufficient permissions and the database exists.

**RLS Not Working**: Check that:
- The `app_user` is being used for runtime operations
- RLS policies are correctly applied to all tables
- The `app.tenant_id` session variable is being set

**Connection Issues**: Verify:
- Database server is running
- Credentials in `.env` are correct
- Network connectivity to database server

### Logs

Check the application logs for tenant context information:
```bash
npm run dev
```

Look for log messages showing tenant operations and context switching.

## Next Steps

- Read [Architecture](./architecture.md) to understand the RLS implementation
- Check [Database Setup](./database-setup.md) for detailed migration patterns
- Review [Deployment](./deployment.md) for production considerations