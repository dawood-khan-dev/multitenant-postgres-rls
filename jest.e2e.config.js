const nextJest = require('next/jest')

const createJestConfig = nextJest({
  dir: './',
})

const e2eJestConfig = {
  displayName: 'E2E Tests',
  testEnvironment: 'node',
  testMatch: [
    '<rootDir>/__tests__/e2e/**/*.test.{js,ts,tsx}'
  ],
  setupFilesAfterEnv: ['<rootDir>/jest.e2e.setup.js'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/app/$1'
  },
  // Longer timeout for database operations
  testTimeout: 30000,
  // Run tests serially to avoid database conflicts
  maxWorkers: 1,
  // Don't collect coverage for E2E tests
  collectCoverage: false,
  // Clear mocks between tests
  clearMocks: true,
  resetMocks: true,
  restoreMocks: true
}

module.exports = createJestConfig(e2eJestConfig)