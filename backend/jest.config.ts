import type { Config } from 'jest';

const config: Config = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  rootDir: '.',
  testMatch: ['<rootDir>/tests/**/*.test.ts'],
  moduleNameMapper: {
    '^@common/(.*)$': '<rootDir>/src/common/$1',
    '^@modules/(.*)$': '<rootDir>/src/modules/$1',
    '^@config/(.*)$': '<rootDir>/src/config/$1',
  },
  setupFilesAfterEnv: ['<rootDir>/tests/teardown.ts'],
  setupFiles: ['<rootDir>/tests/setup.ts'],
  coverageDirectory: '<rootDir>/coverage',
  collectCoverageFrom: [
    'src/modules/**/*.service.ts',
    '!src/**/*.d.ts',
    '!src/**/index.ts',
  ],
  coverageThreshold: {
    global: {
      statements: 80,
      lines: 80,
      functions: 80,
      branches: 70,
    },
  },
  transform: {
    '^.+\\.(ts|js)$': ['ts-jest', {
      tsconfig: {
        strict: true,
      },
      // Type-checking is performed by `tsc --noEmit` in CI, not during test runs.
      // Disabling diagnostics prevents pre-existing TS errors in non-test files from
      // causing safeRegister to silently swallow exceptions and skip route registration.
      diagnostics: false,
    }],
  },
  // Allow ts-jest to transform ESM-only packages that use `export` syntax
  transformIgnorePatterns: [
    '/node_modules/(?!(@scure|@otplib|@noble|otplib)/)',
  ],
  testTimeout: 30000,
};

export default config;
