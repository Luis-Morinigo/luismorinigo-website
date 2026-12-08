// Mutation testing (harness docs/verification.md §2): runs once per spec, at
// its close, never in CI. Each spec lists its logic modules in `mutate`;
// override with `npm run mutate -- --mutate <glob>`.
/** @type {import('@stryker-mutator/api/core').PartialStrykerOptions} */
export default {
  testRunner: 'vitest',
  vitest: { configFile: 'vitest.config.ts' },
  // Spec 86: contact endpoint modules.
  mutate: [
    'src/lib/contact-form.ts',
    'src/lib/contact-handler.ts',
    'src/lib/contact-mail.ts',
    'src/lib/rate-limit.ts',
    'src/lib/turnstile.ts',
    'src/lib/server-env.ts',
  ],
  coverageAnalysis: 'perTest',
  reporters: ['clear-text', 'progress', 'html'],
  htmlReporter: { fileName: 'reports/mutation/index.html' },
  thresholds: { high: 100, low: 95, break: null },
  tempDirName: '.stryker-tmp',
};
