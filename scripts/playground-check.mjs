// Writes every version of the playground's code (each step, and each "try"
// applied to the finished build) to a folder and builds them all natively
// with the playground runner, so a change to Iridium or to the script that
// breaks one shows up here instead of in a visitor's editor.
//
//   node scripts/playground-check.mjs
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..');
const ctx = {};
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'site/assets/playground-steps.js'), 'utf8'), ctx);
const { STEPS, TRIES } = ctx.PG;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pg-check-'));
const args = [];
const put = (name, v) => {
  fs.writeFileSync(path.join(dir, name + '.form.go'), v.form);
  fs.writeFileSync(path.join(dir, name + '.table.go'), v.table);
  args.push(path.join(dir, name + '.form.go') + ',' + path.join(dir, name + '.table.go'));
};
STEPS.forEach((s, i) => put(`step${i + 1}`, s));
const last = STEPS.at(-1);
let all = { form: last.form, table: last.table };
for (const t of TRIES) {
  const one = t.fn(last[t.file]);
  if (one == null) { console.log(`try ${t.id}: doesn't apply to the finished build`); process.exitCode = 1; continue; }
  const v = { ...last, [t.file]: one };
  if (t.id === 'typo') { put('expect-error-typo', v); continue; }
  put(`try-${t.id}`, v);
  all = { ...all, [t.file]: t.fn(all[t.file]) ?? all[t.file] };
}
put('try-all', all);
try {
  execFileSync('go', ['run', './cmd/smoke', ...args], { cwd: path.join(ROOT, 'playground'), stdio: 'inherit', env: { ...process.env, GOFLAGS: '-mod=mod', GOPRIVATE: 'github.com/goiridium/*' } });
} catch {
  process.exitCode = 1;
}
