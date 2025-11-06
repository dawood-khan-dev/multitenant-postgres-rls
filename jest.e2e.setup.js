// E2E Test Setup
// Load environment variables for test database
require('dotenv').config();

// Ensure we have both required database URLs
if (!process.env.DATABASE_DML_URL) {
  throw new Error('DATABASE_DML_URL environment variable is required for E2E tests. This should be the app_user connection with RLS enforcement.');
}

if (!process.env.DATABASE_DDL_URL) {
  throw new Error('DATABASE_DDL_URL environment variable is required for E2E tests. This should be the migrator user connection for cleanup operations.');
}

// Set test environment flags
process.env.NODE_ENV = 'test';

// Global test setup
beforeAll(async () => {
  console.log('🚀 Starting E2E test suite...');
  console.log('📊 Database DML URL (app_user):', process.env.DATABASE_DML_URL?.replace(/:[^:]*@/, ':***@'));
  console.log('🔧 Database DDL URL (migrator):', process.env.DATABASE_DDL_URL?.replace(/:[^:]*@/, ':***@'));
  console.log('🛡️  Testing with dual-user approach: migrator for cleanup, app_user for RLS validation');
});

afterAll(async () => {
  console.log('✅ E2E test suite completed');
});