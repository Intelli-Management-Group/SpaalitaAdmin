// Runs the test suite with coverage and writes reports/test-report.html and reports/test-cases.csv
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { defects, modules } from './testCases.mjs';

// Windows: a lower-case drive letter in the working directory makes coverage list every file twice
const root = realpathSync.native(process.cwd());
const out = path.join(root, 'reports');
const resultsFile = path.join(out, 'results.json');
mkdirSync(out, { recursive: true });
rmSync(resultsFile, { force: true });

const run = spawnSync(process.execPath, [
  path.join(root, 'node_modules', 'vitest', 'vitest.mjs'), 'run', '--silent',
  '--reporter=default', '--reporter=json', `--outputFile=${resultsFile}`,
  '--coverage', '--coverage.reporter=json-summary', '--coverage.reporter=html',
  '--coverage.reportOnFailure=true',
], { cwd: root, stdio: 'inherit' });

const results = JSON.parse(readFileSync(resultsFile, 'utf8'));
const coverage = JSON.parse(readFileSync(path.join(root, 'coverage', 'coverage-summary.json'), 'utf8'));
rmSync(resultsFile);

const tests = results.testResults.flatMap((file) =>
  file.assertionResults.map((a) => ({
    name: a.fullName,
    file: file.name.replace(/\\/g, '/').split('/tests/')[1],
    status: a.status,
    // An expected-to-fail test "passes" while its defect is still present
    knownBug: a.fullName.includes('KNOWN BUG'),
    error: a.failureMessages?.[0]?.split('\n')[0] ?? '',
  })));

const used = new Set();
const cases = modules.flatMap(([module, prefix, list]) =>
  list.map(([feature, steps, expected, patterns], i) => {
    const matched = patterns.flatMap((p) => {
      const found = tests.filter((t) => new RegExp(p).test(t.name));
      if (!found.length) throw new Error(`${module} / ${feature}: no automated test matches ${p}`);
      return found;
    });
    matched.forEach((t) => used.add(t));
    let status = 'Pass';
    if (!patterns.length) status = 'Not run';
    else if (matched.some((t) => t.status !== 'passed' || t.knownBug)) status = 'Fail';
    return {
      id: `${prefix}-${String(i + 1).padStart(2, '0')}`, module, feature, steps, expected, status,
      type: patterns.length ? 'Automated' : 'Manual', count: matched.length,
    };
  }));

const unmapped = tests.filter((t) => !used.has(t));
if (unmapped.length) console.warn(`Automated tests not linked to a test case:\n  ${unmapped.map((t) => t.name).join('\n  ')}`);

const tally = (list) => ({
  total: list.length,
  pass: list.filter((c) => c.status === 'Pass').length,
  fail: list.filter((c) => c.status === 'Fail').length,
  notRun: list.filter((c) => c.status === 'Not run').length,
});
const summary = tally(cases);
const unexpected = tests.filter((t) => t.status === 'failed');
const knownBugTests = tests.filter((t) => t.knownBug && t.status === 'passed');

const csvCell = (v) => `"${String(v).replace(/"/g, '""')}"`;
const csv = [
  ['Test case ID', 'Module', 'Functionality', 'Steps', 'Expected result', 'Type', 'Status', 'Tester', 'Remarks'],
  ...cases.map((c) => [c.id, c.module, c.feature, c.steps, c.expected, c.type, c.status, '', '']),
].map((row) => row.map(csvCell).join(',')).join('\r\n');
writeFileSync(path.join(out, 'test-cases.csv'), '\uFEFF' + csv);

const h = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const table = (head, rows) =>
  `<div class="scroll"><table><thead><tr>${head.map((x) => `<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
const tr = (cells) => `<tr>${cells.map((c) => `<td>${c}</td>`).join('')}</tr>`;
const badge = (s) => `<span class="badge ${s.replace(' ', '')}">${s}</span>`;
const card = (n, label) => `<div class="card"><b>${n}</b><span>${label}</span></div>`;

const files = Object.entries(coverage)
  .filter(([file]) => file !== 'total')
  .map(([file, m]) => ({ file: path.relative(root, file).replace(/\\/g, '/'), ...m }))
  .sort((a, b) => a.file.localeCompare(b.file));
// Nothing in the running app imports these
const unused = /(aboutApi|newsApi|OrderContext|constants\/orderConstants|mockBookingPolicies|mockGiftCards|mockMonthlySpecials|mockUsers|services\/index)\./;

const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Spaalita Admin Panel: Test Report</title>
<style>
body{font:14px/1.5 system-ui,Segoe UI,sans-serif;color:#1d2430;max-width:1100px;margin:32px auto;padding:0 16px}
h1{margin-bottom:0}h2{margin-top:36px;border-bottom:2px solid #e3e7ee;padding-bottom:4px}.muted{color:#667085}
.cards{display:flex;gap:12px;flex-wrap:wrap}.card{border:1px solid #e3e7ee;border-radius:8px;padding:12px 20px;min-width:110px}
.card b{display:block;font-size:26px}.scroll{overflow-x:auto}table{border-collapse:collapse;width:100%}
th,td{border:1px solid #e3e7ee;padding:6px 9px;text-align:left;vertical-align:top}th{background:#f6f8fb}
.badge{padding:1px 8px;border-radius:10px;font-weight:600;white-space:nowrap}
.Pass{background:#dcf5e3;color:#13672f}.Fail{background:#fde3e1;color:#a4231a}.Notrun{background:#eef0f4;color:#566}
</style></head><body>
<h1>Spaalita Admin Panel: Test Report</h1>
<p class="muted">Run on ${new Date().toLocaleString('en-GB', { dateStyle: 'long', timeStyle: 'short' })}</p>

<h2>Summary</h2>
<div class="cards">${card(summary.total, 'test cases')}${card(summary.pass, 'passed')}${card(summary.fail, 'failed')}${summary.notRun ? card(summary.notRun, 'not run (manual)') : ''}</div>
<p>${tests.length} automated checks ran: ${tests.length - unexpected.length - knownBugTests.length} passed,
${knownBugTests.length} reproduced a known defect, ${unexpected.length} failed unexpectedly.
Code line coverage is <b>${coverage.total.lines.pct}%</b> (branches ${coverage.total.branches.pct}%).</p>
<p class="muted">Automated tests run in a simulated browser against a fake API. They do not check the live server,
real browsers, visual layout, image upload, rich text formatting or non-admin access. These are not covered by any test case.</p>

<h2>Results by module</h2>
${table(['Module', 'Cases', 'Passed', 'Failed', 'Not run'], modules.map(([m]) => {
  const t = tally(cases.filter((c) => c.module === m));
  return tr([h(m), t.total, t.pass, t.fail, t.notRun]);
}))}

<h2>Defects found</h2>
${!defects.length ? '<p>No open defects.</p>' : table(['ID', 'Severity', 'Module', 'Problem', 'Effect', 'File', 'In this run'], defects.map((d) =>
  tr([...d.slice(0, 6).map(h), knownBugTests.some((t) => t.name.includes(d[6])) ? 'Reproduced' : 'Not reproduced'])))}
${unexpected.length ? `<h2>Unexpected failures</h2><p>A failing test named KNOWN BUG means that defect appears to be fixed: change <code>it.fails</code> to <code>it</code>.</p>
${table(['Test', 'File', 'Error'], unexpected.map((t) => tr([h(t.name), h(t.file), h(t.error)])))}` : ''}

<h2>Test cases</h2>
${modules.map(([m]) => `<h3>${h(m)}</h3>${table(['ID', 'Functionality', 'Steps', 'Expected result', 'Type', 'Status'],
  cases.filter((c) => c.module === m).map((c) => tr([c.id, h(c.feature), h(c.steps), h(c.expected), c.type, badge(c.status)])))}`).join('')}

<h2>Code coverage by file</h2>
${table(['File', 'Lines %', 'Branches %', 'Functions %'], files.map((f) =>
  tr([h(f.file) + (unused.test(f.file) ? ' <span class="muted">(not used by the app)</span>' : ''), f.lines.pct, f.branches.pct, f.functions.pct])))}
</body></html>`;
writeFileSync(path.join(out, 'test-report.html'), html);

console.log(`\nTest cases: ${summary.total} | passed ${summary.pass} | failed ${summary.fail} | not run ${summary.notRun}`);
console.log(`Automated: ${tests.length} | unexpected failures ${unexpected.length} | known defects reproduced ${knownBugTests.length}`);
console.log(`Line coverage: ${coverage.total.lines.pct}%\nReports: ${path.join(out, 'test-report.html')}`);
process.exit(run.status ?? 1);
