// Builds the playground: compiles playground/ (Yaegi plus a precompiled
// Iridium) to WebAssembly and puts what the browser needs into
// public/playground/rt/, beside the theme. Like the sandbox, Iridium is a
// private module, so this runs locally and its output is committed.
//
//   npm run playground
//
// Iridium's own CSS/JS come from public/static/assets/, which npm run sandbox
// writes; both builds must use the same Iridium version.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = path.resolve(import.meta.dirname, '..');
const SRC = path.join(ROOT, 'playground');
const RT = path.join(ROOT, 'public/playground/rt');
const ENV = { ...process.env, GOFLAGS: '-mod=mod', GOPRIVATE: 'github.com/goiridium/*' };
const go = (args, env = {}) => execFileSync('go', args, { cwd: SRC, env: { ...ENV, ...env }, encoding: 'utf8', maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'inherit'] });

const t0 = Date.now();
fs.mkdirSync(RT, { recursive: true });
go(['vet', './...']);
const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'iridium-playground-')), 'playground.wasm');
go(['build', '-trimpath', '-ldflags=-s -w', '-o', tmp, './cmd/playground'], { GOOS: 'js', GOARCH: 'wasm' });
const wasm = fs.readFileSync(tmp);
fs.rmSync(path.dirname(tmp), { recursive: true });
// Pages caps a file at 25 MiB, so ship it gzipped; sw.js inflates it while compiling
const gz = zlib.gzipSync(wasm, { level: 9 });
const name = `playground.${createHash('sha256').update(gz).digest('hex').slice(0, 10)}.wasm.gz`;
for (const f of fs.readdirSync(RT)) if (/^playground\..+\.wasm\.gz$/.test(f) && f !== name) fs.rmSync(path.join(RT, f));
fs.writeFileSync(path.join(RT, name), gz);
fs.copyFileSync(path.join(go(['env', 'GOROOT']).trim(), 'lib/wasm/wasm_exec.js'), path.join(RT, 'wasm_exec.js'));
// the editor's completions: Iridium's API as the visitor's code sees it
fs.writeFileSync(path.join(RT, 'completions.json'), go(['run', './cmd/completions']));
const [, irVersion] = go(['list', '-m', '-f', '{{.Dir}}\n{{.Version}}', 'github.com/goiridium/iridium']).trim().split('\n');
// the worker and the page's half of it, from the Iridium WASM plugin; build.js
// names this build, so that a new one is a new worker to the browser
const plugin = go(['list', '-m', '-f', '{{.Dir}}', 'github.com/goiridium/iridium-wasm']).trim();
for (const f of ['worker.js', 'start.js']) fs.writeFileSync(path.join(RT, f), fs.readFileSync(path.join(plugin, 'worker', f)));
fs.writeFileSync(path.join(RT, 'build.js'), `self.IRIDIUM_BUILD = ${JSON.stringify({ wasm: name, size: gz.length, iridium: irVersion })};\n`);
fs.writeFileSync(path.join(RT, 'manifest.json'), JSON.stringify({ wasm: name, iridium: irVersion, size: gz.length, raw: wasm.length }, null, 2) + '\n');
const mb = n => (n / 1048576).toFixed(1) + ' MB';
console.log(`playground: Iridium ${irVersion}, ${mb(wasm.length)} wasm → ${mb(gz.length)} gzipped (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
