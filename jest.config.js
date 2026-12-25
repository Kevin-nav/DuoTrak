const nextJest = require('next/jest');

const createJestConfig = nextJest({ dir: './' });

/** @type {import('jest').Config} */
const customJestConfig = {
  setupFilesAfterEnv: ['<rootDir>/setupTests.ts'],
  testEnvironment: 'jest-environment-jsdom',
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' },
  testMatch: ['**/?(*.)+(spec|test).[jt]s?(x)'],
  testPathIgnorePatterns: ['/node_modules/', '/.next/', '/.worktrees/'],
  modulePathIgnorePatterns: ['<rootDir>/.worktrees/', '<rootDir>/.next/'],
};

module.exports = async () => {
  const config = await createJestConfig(customJestConfig)();
  // convex-test is published as an ES module only, so Jest converts it.
  config.transform = { 'node_modules.convex-test.dist': '<rootDir>/tests/convex/transform.js', ...config.transform };
  config.transformIgnorePatterns = ['/node_modules/(?!(convex-test)/)'];
  return config;
};
