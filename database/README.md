# Database Setup Instructions

This directory contains SQL scripts that must be executed by a database administrator before running the application.

## Prerequisites

- PostgreSQL database server
- Database administrator access
- Target database already created

## Setup Process

### 1. Run Admin Setup Script

Execute the `admin-setup.sql` script as a database administrator:

```bash
psql -h localhost -U postgres -d your_database -f database/admin-setup.sql
```

This script will:
- Create the `migrator` user for schema migrations
- Create the `app_user` for runtime operations
- Grant appropriate permissions to each user
- Set up RLS enforcement for the application user

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and update the database credentials:

```bash
cp .env.example .env
```

Update the connection strings in `.env` with your actual database details.

### 3. Run Prisma Migrations

After the admin setup is complete, developers can run Prisma migrations:

```bash
npm run prisma:migrate
```

## User Roles

- **migrator**: Administrative user for schema changes and migrations
- **app_user**: Restricted user for application runtime with RLS enforcement

## Security Notes

- The `app_user` has RLS enforced and cannot bypass tenant isolation
- The `migrator` user should only be used for schema migrations, not runtime operations
- Always test RLS policies in a development environment first