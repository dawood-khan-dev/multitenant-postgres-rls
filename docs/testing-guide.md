# Testing Guide

This project uses a dual testing approach: **Unit Tests** for fast feedback and **E2E Tests** for real database validation.

## 🧪 Test Commands

### Unit Tests (Fast - No Database)
```bash
npm test                    # Run unit tests only (default)
npm run test:unit          # Same as above  
npm run test:watch         # Watch mode for unit tests
npm run test:coverage      # Unit tests with coverage
npm run test:verbose       # Unit tests with detailed output
```

### E2E Tests (Database Required)
```bash
npm run test:e2e           # Run E2E tests with real PostgreSQL
npm run test:e2e:watch     # Watch mode for E2E tests
npm run test:e2e:verbose   # E2E tests with detailed output
npm run test:e2e:debug     # Maximum verbosity for debugging
```

### Specific Test Groups
```bash
npm run test:actions       # Test server actions only
npm run test:lib           # Test library functions only
npm run test:e2e:concurrent # Test concurrent operations only
```

### All Tests
```bash
npm run test:all           # Run both unit and E2E tests
npm run test:all:verbose   # Both with detailed output
```

## 🏗️ Test Structure

### Unit Tests (`__tests__/`)
- **Mock all external dependencies** (database, Prisma)
- **Fast execution** (< 2 seconds total)
- **Test business logic** without database complexity
- **Run in parallel** for speed

**Coverage:**
- ✅ Server Actions (`actions/`)
- ✅ Database Layer (`lib/database-layer.test.ts`)
- ✅ Multi-tenant Wrapper (`lib/multi-tenant-db.test.ts`)
- ✅ Security Validation (`lib/security.test.ts`)

### E2E Tests (`__tests__/e2e/`)
- **Real PostgreSQL database** with RLS policies
- **Slower execution** (~1-2 seconds per test)
- **Validate actual security** at database level
- **Run serially** to prevent conflicts

**Coverage:**
- ✅ RLS Policy Enforcement (`rls-enforcement.test.ts`)
- ✅ Concurrent Tenant Access (`concurrent-access.test.ts`)
- ✅ Database-level Security Validation

## 🔒 Security Testing

### What Unit Tests Validate
- Input validation and sanitization
- Proper error handling
- Business logic correctness
- API contract compliance

### What E2E Tests Validate
- **PostgreSQL RLS policies work correctly**
- **Tenant isolation at database level**
- **Cross-tenant access prevention**
- **SQL injection protection**
- **Concurrent operation safety**

## 🚀 Development Workflow

### For Development
```bash
npm run test:watch         # Keep unit tests running
npm run test:e2e:watch     # Keep E2E tests running (separate terminal)
```

### Before Commit
```bash
npm run test:all           # Ensure all tests pass
```

### For CI/CD
```bash
npm run test:ci            # Unit tests with coverage for CI
npm run test:e2e           # E2E tests for integration validation
```

## 🐛 Debugging Test Failures

### Unit Test Failures
- Check mocks are properly configured
- Verify test isolation (no shared state)
- Use `npm run test:verbose` for details

### E2E Test Failures
- Ensure database is running and accessible
- Check environment variables are set
- Use `npm run test:e2e:debug` for maximum details
- Run `npm run test:e2e:concurrent` for flaky concurrent tests

### Common Issues
- **"Failed to read data after retries"**: Database connection issue, check DATABASE_DML_URL
- **"Migration failed"**: Database permissions issue, check DATABASE_DDL_URL
- **Timeout errors**: Network latency, increase test timeout if needed

## 📊 Test Configuration

### Unit Tests (`jest.config.js`)
- **Test Environment**: Node.js
- **Excludes**: E2E tests (`__tests__/e2e/`)
- **Timeout**: Default (5 seconds)
- **Workers**: Parallel execution

### E2E Tests (`jest.e2e.config.js`)
- **Test Environment**: Node.js with real database
- **Includes**: Only E2E tests (`__tests__/e2e/`)
- **Timeout**: 30 seconds (database operations)
- **Workers**: Serial execution (`maxWorkers: 1`)

This dual approach ensures both **fast feedback** during development and **comprehensive security validation** for production confidence.