import fs from 'node:fs';
import path from 'node:path';
import { BASE_URL, createTestContext, env, REPO_ROOT } from './helpers/testClient.mjs';
import { runAdminAndDatabaseTests } from './suites/adminAndDatabase.test.mjs';
import { runAuthTests } from './suites/auth.test.mjs';
import { runPatientAndDoctorTests } from './suites/patientAndDoctor.test.mjs';
import { runRbacAndDirectoryTests } from './suites/rbacAndDirectory.test.mjs';

const ctx = createTestContext();

console.log('========================================================================');
console.log('MedCentral DBMS — Automated Test Suite (TC01 – TC39)');
console.log(`Target API: ${BASE_URL} | Supabase: ${env.supabaseUrl}`);
console.log(`Started   : ${new Date().toISOString()}`);
console.log('========================================================================\n');

try {
  const authData = await runAuthTests(ctx);
  const dirData = await runRbacAndDirectoryTests(ctx, authData);
  const flowData = await runPatientAndDoctorTests(ctx, { ...authData, ...dirData });
  await runAdminAndDatabaseTests(ctx, { ...authData, ...dirData, ...flowData });
} finally {
  await ctx.cleanupAll();
  console.log('\nCleanup complete: all temporary test records removed.');
}

// Sort results cleanly by TC number (TC01..TC39)
ctx.results.sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));

const passed = ctx.results.filter((r) => r.status === 'PASS').length;
const partial = ctx.results.filter((r) => r.status === 'PARTIAL').length;
const failed = ctx.results.filter((r) => r.status === 'FAIL').length;

console.log('\n========================================================================');
console.log(`SUMMARY: Total=${ctx.results.length} | PASS=${passed} | PARTIAL=${partial} | FAIL=${failed}`);
console.log('========================================================================');

const resultsDir = path.join(REPO_ROOT, 'test', 'results');
fs.mkdirSync(resultsDir, { recursive: true });
const outFile = path.join(resultsDir, 'latest-results.json');
fs.writeFileSync(
  outFile,
  JSON.stringify(
    {
      timestamp: new Date().toISOString(),
      targetApi: BASE_URL,
      summary: { total: ctx.results.length, passed, partial, failed },
      results: ctx.results,
    },
    null,
    2
  )
);
console.log(`Saved JSON results to: ${outFile}`);

if (failed > 0) {
  process.exitCode = 1;
}
