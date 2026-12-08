// Mutation testing (harness docs/verification.md §2): runs once per spec, at
// its close, never in CI. Each spec lists its logic modules in `mutate`;
// override with `npm run mutate -- --mutate <glob>`.
/** @type {import('@stryker-mutator/api/core').PartialStrykerOptions} */
export default {
  testRunner: 'vitest',
  vitest: { configFile: 'vitest.config.ts' },
  // Spec 87: contact consent and the platform login URL.
  mutate: ['src/lib/contact-form.ts', 'src/lib/app-login.ts'],
  coverageAnalysis: 'perTest',
  reporters: ['clear-text', 'progress', 'html'],
  htmlReporter: { fileName: 'reports/mutation/index.html' },
  thresholds: { high: 100, low: 95, break: null },
  tempDirName: '.stryker-tmp',
};
