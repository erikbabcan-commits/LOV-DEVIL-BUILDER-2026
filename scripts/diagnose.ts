/**
 * LOV-DEVIL BUILDER — jednotná diagnostika projektu.
 *
 * Spustí vrstvy kontrol (konfigurácia, typy, lint, hygiena kódu, závislosti,
 * testy, build) a vyprodukuje konsolidovaný report s pass/warn/fail/skip
 * a návratovým kódom vhodným pre CI.
 *
 * Použitie:
 *   npm run diagnose              # plná diagnostika (bez ťažkého e2e)
 *   npm run diagnose -- --fast    # rýchla (vynechá build a npm audit)
 *   npm run diagnose -- --only types,lint,hygiene
 *   npm run diagnose -- --skip tests,build
 *   npm run diagnose -- --no-tests
 *   npm run diagnose -- --strict  # aj WARN znamená neúspech (exit 1)
 *   npm run diagnose -- --json    # strojovo čitateľný výstup na stdout
 *
 * Len Node built-ins + spustenie už existujúcich nástrojov. Nič neinštaluje,
 * nič nemodifikuje, nespúšťa vstupné skripty projektov.
 */
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, relative, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { builtinModules } from 'node:module';

const ROOT = fileURLToPath(new URL('../', import.meta.url));

type Status = 'pass' | 'warn' | 'fail' | 'skip';
type Category = 'config' | 'types' | 'lint' | 'hygiene' | 'imports' | 'deps' | 'tests' | 'build';

interface Finding {
  level: 'warn' | 'fail';
  message: string;
  location?: string;
}
interface CheckResult {
  status: Status;
  summary: string;
  findings: Finding[];
  durationMs: number;
}
interface Check {
  id: string;
  title: string;
  category: Category;
  /** kritická kontrola: zlyhanie => exit 1 aj bez --strict */
  critical: boolean;
  run: () => CheckResult | Promise<CheckResult>;
}

// ---------- CLI ----------
const { values } = parseArgs({
  options: {
    fast: { type: 'boolean', default: false },
    strict: { type: 'boolean', default: false },
    json: { type: 'boolean', default: false },
    'no-tests': { type: 'boolean', default: false },
    only: { type: 'string' },
    skip: { type: 'string' },
    help: { type: 'boolean', default: false },
  },
  allowPositionals: false,
});

if (values.help) {
  console.log(
    'Usage: npm run diagnose -- [--fast] [--strict] [--json] [--no-tests] [--only a,b] [--skip a,b]\n' +
      'Kategórie: config, hygiene, imports, types, lint, deps, tests, build',
  );
  process.exit(0);
}

const onlySet = values.only ? new Set(values.only.split(',').map((s) => s.trim()).filter(Boolean)) : null;
const skipSet = new Set((values.skip ? values.skip.split(',') : []).map((s) => s.trim()).filter(Boolean));

// ---------- util ----------
const NO_COLOR = Boolean(process.env.NO_COLOR) || values.json;
const color = (c: string, s: string) => (NO_COLOR ? s : `\x1b[${c}m${s}\x1b[0m`);
const bold = (s: string) => color('1', s);
const dim = (s: string) => color('2', s);
const red = (s: string) => color('31', s);
const green = (s: string) => color('32', s);
const yellow = (s: string) => color('33', s);

const STATUS_ICON: Record<Status, string> = { pass: '✓', warn: '!', fail: '✗', skip: '–' };
const paintStatus = (s: Status) =>
  s === 'pass' ? green('PASS') : s === 'warn' ? yellow('WARN') : s === 'fail' ? red('FAIL') : dim('SKIP');

function sh(cmd: string, args: string[], timeoutMs: number) {
  const bin = join(ROOT, 'node_modules', '.bin', cmd);
  const executable = existsSync(bin) ? bin : cmd;
  const res = spawnSync(executable, args, {
    cwd: ROOT,
    encoding: 'utf8',
    timeout: timeoutMs,
    maxBuffer: 32 * 1024 * 1024,
    env: { ...process.env, CI: '1', FORCE_COLOR: '0', NO_COLOR: '1' },
  });
  const stdout = res.stdout ?? '';
  const stderr = res.stderr ?? '';
  const timedOut = res.error && (res.error as NodeJS.ErrnoException).code === 'ETIMEDOUT';
  return { code: res.status ?? (res.error ? 1 : 0), stdout, stderr, out: `${stdout}\n${stderr}`.trim(), timedOut };
}

function tail(text: string, lines = 15): string {
  const arr = text.split('\n').filter((l) => l.trim().length);
  return arr.slice(-lines).join('\n');
}

// ---------- zdrojové súbory (pre statické kontroly) ----------
const IGNORE_DIRS = new Set([
  'node_modules', '.git', 'dist', 'build', 'coverage', '.vite', '.turbo',
  'playwright-report', 'test-results', 'screenshots-react', 'playwright/.cache',
]);
const CODE_EXT = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs']);
const TEXT_EXT = new Set([...CODE_EXT, '.json', '.css', '.html', '.yml', '.yaml', '.md']);

function walk(dir: string, acc: string[] = []): string[] {
  let entries: ReturnType<typeof readdirSync>;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return acc;
  }
  for (const e of entries) {
    // skryté súbory/priečinky preskočiť, okrem .github (workflowy chceme skenovať)
    if (e.name.startsWith('.') && e.name !== '.github') continue;
    const full = join(dir, e.name);
    const rel = relative(ROOT, full);
    if (e.isDirectory()) {
      if (IGNORE_DIRS.has(e.name) || IGNORE_DIRS.has(rel) || rel.includes('tools/ci/build') || rel.includes('tools/ci/node_modules')) continue;
      walk(full, acc);
    } else if (e.isFile()) {
      acc.push(full);
    }
  }
  return acc;
}

const ALL_FILES = walk(ROOT);
function readText(file: string): string | null {
  try {
    if (statSync(file).size > 2 * 1024 * 1024) return null;
    return readFileSync(file, 'utf8');
  } catch {
    return null;
  }
}

// ================= KONTROLY =================

// --- config: validita JSON + referencie súborov zo scriptov ---
function checkConfig(): CheckResult {
  const start = Date.now();
  const findings: Finding[] = [];

  // 1) parse všetkých JSON súborov (tsconfig povoľuje komentáre -> strip)
  const jsonFiles = ALL_FILES.filter((f) => extname(f) === '.json' || extname(f) === '.jsonc');
  for (const f of jsonFiles) {
    const txt = readText(f);
    if (txt == null) continue;
    const rel = relative(ROOT, f);
    // Najprv prísny JSON; ak zlyhá a ide o JSONC (tsconfig/.jsonc, nie *.schema.json),
    // skús po odstránení komentárov. Tým sa vyhneme falošnej chybe pri validných súboroch.
    try {
      JSON.parse(txt);
      continue;
    } catch (strictErr) {
      const base = rel.split('/').pop() ?? '';
      const jsonc = extname(f) === '.jsonc' || (/^tsconfig(\.\w+)?\.json$/.test(base) && !base.endsWith('.schema.json'));
      if (jsonc) {
        const stripped = txt.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:"])\/\/[^\n]*$/gm, '$1');
        try {
          JSON.parse(stripped);
          continue;
        } catch {
          /* padne nižšie */
        }
      }
      findings.push({ level: 'fail', message: `Neplatný JSON: ${(strictErr as Error).message}`, location: rel });
    }
  }

  // 2) package.json skripty: každý odkazovaný .ts/.mjs/.config súbor musí existovať
  try {
    const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as { scripts?: Record<string, string> };
    const scripts = pkg.scripts ?? {};
    const refRe = /(?:^|\s)((?:scripts|server|tests|tools|src)\/[\w./-]+\.(?:ts|tsx|mjs|cjs|js))/g;
    for (const [name, body] of Object.entries(scripts)) {
      for (const m of body.matchAll(refRe)) {
        const p = m[1];
        if (!existsSync(join(ROOT, p))) {
          findings.push({ level: 'fail', message: `Skript "${name}" odkazuje na neexistujúci súbor`, location: p });
        }
      }
    }
  } catch (err) {
    findings.push({ level: 'fail', message: `package.json sa nedá spracovať: ${(err as Error).message}` });
  }

  // 3) tsconfig include cesty existujú
  try {
    const raw = readFileSync(join(ROOT, 'tsconfig.json'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const ts = JSON.parse(raw) as { include?: string[] };
    for (const inc of ts.include ?? []) {
      const base = inc.replace(/\/\*\*.*$/, '').replace(/\*.*$/, '');
      if (base && !existsSync(join(ROOT, base))) {
        findings.push({ level: 'warn', message: `tsconfig "include" cesta neexistuje`, location: inc });
      }
    }
  } catch {
    /* pokryté vyššie */
  }

  const fails = findings.filter((f) => f.level === 'fail').length;
  const warns = findings.length - fails;
  return {
    status: fails ? 'fail' : warns ? 'warn' : 'pass',
    summary: `${jsonFiles.length} JSON súborov overených, ${fails} chýb, ${warns} varovaní`,
    findings,
    durationMs: Date.now() - start,
  };
}

// --- hygiene: statický skener zdrojového kódu ---
function checkHygiene(): CheckResult {
  const start = Date.now();
  const findings: Finding[] = [];

  const conflictRe = /^(?:<{7}|={7}|>{7})(?:\s|$)/;
  const focusedRe = /\b(?:describe|it|test|bench)\.only\s*\(/;
  const debuggerRe = /(?:^|[^.\w])debugger\s*;?/;
  const skippedRe = /\b(?:describe|it|test)\.skip\s*\(|\bx(?:describe|it|test)\s*\(/;
  const tsNoCheckRe = /@ts-nocheck/;
  const tsIgnoreRe = /@ts-ignore/;
  const todoRe = /\b(?:TODO|FIXME|HACK|XXX)\b/;
  const secretRes: Array<[RegExp, string]> = [
    [/-----BEGIN (?:RSA |EC |OPENSSH |PGP )?PRIVATE KEY-----/, 'súkromný kľúč'],
    [/\bAKIA[0-9A-Z]{16}\b/, 'AWS access key'],
    [/\bsk_live_[0-9a-zA-Z]{16,}\b/, 'Stripe live secret'],
    [/\bghp_[0-9A-Za-z]{30,}\b/, 'GitHub token'],
    [/\bAIza[0-9A-Za-z_-]{30,}\b/, 'Google API key'],
    [/\bxox[baprs]-[0-9A-Za-z-]{10,}\b/, 'Slack token'],
  ];

  let todoCount = 0;
  let scanned = 0;

  for (const f of ALL_FILES) {
    const ext = extname(f);
    if (!TEXT_EXT.has(ext)) continue;
    const rel = relative(ROOT, f);
    const txt = readText(f);
    if (txt == null) continue;
    scanned++;
    const isCode = CODE_EXT.has(ext);
    const isTest = /(?:\.spec|\.test|\.chaos)\.[tj]sx?$/.test(rel) || rel.startsWith('tests/') || rel.includes('/tests/');
    const isFixture = rel.includes('fixtures') || /\.(?:example|sample|template)(?:\.\w+)?$/.test(rel);
    // Samotná diagnostika obsahuje detekčné vzory (debugger, @ts-ignore, …) ako dáta,
    // nie ako skutočný kód — preto ju z pattern-pravidiel vynecháme.
    const isSelf = rel === 'scripts/diagnose.ts';
    const lines = txt.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const loc = `${rel}:${i + 1}`;
      if (conflictRe.test(line)) {
        findings.push({ level: 'fail', message: 'Zvyšný git merge-conflict marker', location: loc });
      }
      if (!isCode || isSelf) continue;
      if (isTest && focusedRe.test(line)) {
        findings.push({ level: 'fail', message: 'Fokusovaný test (.only) — ostatné testy sa preskočia', location: loc });
      }
      if (debuggerRe.test(line)) {
        findings.push({ level: 'fail', message: 'Zabudnutý `debugger`', location: loc });
      }
      if (isTest && skippedRe.test(line)) {
        findings.push({ level: 'warn', message: 'Preskočený test (.skip / x*)', location: loc });
      }
      if (tsNoCheckRe.test(line)) {
        findings.push({ level: 'warn', message: '@ts-nocheck vypína typovú kontrolu celého súboru', location: loc });
      }
      if (tsIgnoreRe.test(line)) {
        findings.push({ level: 'warn', message: 'Preferuj @ts-expect-error pred @ts-ignore', location: loc });
      }
      if (todoRe.test(line)) todoCount++;
      // Tajomstvá hľadáme len v reálnom zdroji/konfigurácii. Testy a fixtures
      // zámerne obsahujú falošné vzorky (napr. secretRedaction.test.ts).
      if (!isTest && !isFixture) {
        for (const [re, label] of secretRes) {
          if (re.test(line)) {
            findings.push({ level: 'fail', message: `Možný zapísaný tajný údaj (${label})`, location: loc });
          }
        }
      }
    }
  }

  // git-tracked .env* súbory (tajomstvá nepatria do repozitára)
  const tracked = sh('git', ['ls-files'], 15_000);
  if (tracked.code === 0) {
    for (const line of tracked.stdout.split('\n')) {
      const base = line.split('/').pop() ?? '';
      if (/^\.env($|\.)/.test(base) && !/\.(example|sample|template)$/.test(base)) {
        findings.push({ level: 'fail', message: 'Súbor .env je verzovaný v gite (riziko úniku tajomstiev)', location: line.trim() });
      }
    }
  }

  if (todoCount) {
    findings.push({ level: 'warn', message: `${todoCount}× TODO/FIXME/HACK/XXX poznámka v kóde` });
  }

  const fails = findings.filter((f) => f.level === 'fail').length;
  const warns = findings.length - fails;
  return {
    status: fails ? 'fail' : warns ? 'warn' : 'pass',
    summary: `${scanned} súborov preskenovaných, ${fails} chýb, ${warns} varovaní`,
    findings,
    durationMs: Date.now() - start,
  };
}

// --- types: tsc --noEmit ---
function checkTypes(): CheckResult {
  const start = Date.now();
  const r = sh('tsc', ['--noEmit'], 300_000);
  const findings: Finding[] = [];
  if (r.timedOut) return { status: 'fail', summary: 'tsc timeout', findings: [{ level: 'fail', message: 'tsc prekročil časový limit' }], durationMs: Date.now() - start };
  if (r.code !== 0) {
    const errLines = r.out.split('\n').filter((l) => /error TS\d+/.test(l));
    for (const l of errLines.slice(0, 50)) findings.push({ level: 'fail', message: l.trim() });
    return { status: 'fail', summary: `${errLines.length} typových chýb`, findings, durationMs: Date.now() - start };
  }
  return { status: 'pass', summary: 'žiadne typové chyby', findings, durationMs: Date.now() - start };
}

// --- lint: eslint ---
function checkLint(): CheckResult {
  const start = Date.now();
  const r = sh('eslint', ['src', 'server', 'tests', '--format', 'json'], 300_000);
  const findings: Finding[] = [];
  if (r.timedOut) return { status: 'fail', summary: 'eslint timeout', findings: [{ level: 'fail', message: 'eslint prekročil časový limit' }], durationMs: Date.now() - start };
  let parsed: Array<{ filePath: string; messages: Array<{ severity: number; ruleId: string | null; message: string; line: number }> }> = [];
  try {
    const jsonStart = r.stdout.indexOf('[');
    parsed = JSON.parse(r.stdout.slice(jsonStart >= 0 ? jsonStart : 0));
  } catch {
    // eslint zlyhal ešte pred výstupom (napr. chyba konfigurácie)
    return { status: 'fail', summary: 'eslint sa nepodarilo spustiť', findings: [{ level: 'fail', message: tail(r.out, 10) }], durationMs: Date.now() - start };
  }
  let errors = 0;
  let warnings = 0;
  for (const file of parsed) {
    for (const m of file.messages) {
      const loc = `${relative(ROOT, file.filePath)}:${m.line}`;
      if (m.severity === 2) {
        errors++;
        if (errors <= 40) findings.push({ level: 'fail', message: `${m.ruleId ?? 'error'}: ${m.message}`, location: loc });
      } else {
        warnings++;
      }
    }
  }
  if (warnings) findings.push({ level: 'warn', message: `${warnings} lint varovaní` });
  return {
    status: errors ? 'fail' : warnings ? 'warn' : 'pass',
    summary: `${errors} chýb, ${warnings} varovaní`,
    findings,
    durationMs: Date.now() - start,
  };
}

// --- deps: npm ls (konzistencia stromu) + voliteľný audit ---
function checkDeps(fast: boolean): CheckResult {
  const start = Date.now();
  const findings: Finding[] = [];

  const ls = sh('npm', ['ls', '--all', '--json'], 120_000);
  try {
    const tree = JSON.parse(ls.stdout || '{}') as { problems?: string[] };
    const problems = tree.problems ?? [];
    for (const p of problems.slice(0, 40)) {
      const level: Finding['level'] = /missing|invalid|peer dep missing/i.test(p) ? 'fail' : 'warn';
      findings.push({ level, message: p });
    }
  } catch {
    if (ls.code !== 0) findings.push({ level: 'warn', message: 'npm ls neprešiel čisto: ' + tail(ls.out, 5) });
  }

  if (!fast) {
    const audit = sh('npm', ['audit', '--json'], 120_000);
    try {
      const a = JSON.parse(audit.stdout || '{}') as { metadata?: { vulnerabilities?: Record<string, number> } };
      const v = a.metadata?.vulnerabilities ?? {};
      const crit = (v.critical ?? 0) + (v.high ?? 0);
      const mod = (v.moderate ?? 0) + (v.low ?? 0);
      if (crit) findings.push({ level: 'fail', message: `${v.critical ?? 0} critical, ${v.high ?? 0} high zraniteľností (npm audit)` });
      if (mod) findings.push({ level: 'warn', message: `${v.moderate ?? 0} moderate, ${v.low ?? 0} low zraniteľností (npm audit)` });
    } catch {
      findings.push({ level: 'warn', message: 'npm audit sa nepodarilo (offline?) — preskočené' });
    }
  }

  const fails = findings.filter((f) => f.level === 'fail').length;
  const warns = findings.length - fails;
  return {
    status: fails ? 'fail' : warns ? 'warn' : 'pass',
    summary: fails || warns ? `${fails} chýb, ${warns} varovaní` : 'strom závislostí konzistentný',
    findings,
    durationMs: Date.now() - start,
  };
}

// --- tests: vitest run ---
function checkTests(): CheckResult {
  const start = Date.now();
  const r = sh('vitest', ['run', '--reporter=dot'], 420_000);
  const findings: Finding[] = [];
  if (r.timedOut) return { status: 'fail', summary: 'vitest timeout', findings: [{ level: 'fail', message: 'vitest prekročil časový limit' }], durationMs: Date.now() - start };
  const m = r.out.match(/Tests\s+(?:(\d+)\s+failed[^\n]*?)?\|?\s*(\d+)\s+passed[^\n]*\((\d+)\)/);
  if (r.code !== 0) {
    const failLines = r.out.split('\n').filter((l) => /(?:FAIL|×|✗)\s/.test(l) || /\bAssertionError\b/.test(l));
    for (const l of failLines.slice(0, 40)) findings.push({ level: 'fail', message: l.trim() });
    if (!findings.length) findings.push({ level: 'fail', message: tail(r.out, 20) });
    return { status: 'fail', summary: m ? `${m[1] ?? '?'} testov zlyhalo` : 'testy zlyhali', findings, durationMs: Date.now() - start };
  }
  return { status: 'pass', summary: m ? `${m[2]} testov prešlo` : 'všetky testy prešli', findings, durationMs: Date.now() - start };
}

// --- build: vite build ---
function checkBuild(): CheckResult {
  const start = Date.now();
  const r = sh('vite', ['build', '--logLevel', 'warn'], 420_000);
  const findings: Finding[] = [];
  if (r.timedOut) return { status: 'fail', summary: 'build timeout', findings: [{ level: 'fail', message: 'vite build prekročil časový limit' }], durationMs: Date.now() - start };
  if (r.code !== 0) {
    findings.push({ level: 'fail', message: tail(r.out, 25) });
    return { status: 'fail', summary: 'produkčný build zlyhal', findings, durationMs: Date.now() - start };
  }
  const warnLines = r.out.split('\n').filter((l) => /warning|\(!\)/i.test(l));
  for (const l of warnLines.slice(0, 15)) findings.push({ level: 'warn', message: l.trim() });
  return { status: warnLines.length ? 'warn' : 'pass', summary: warnLines.length ? `build OK, ${warnLines.length} varovaní` : 'produkčný build OK', findings, durationMs: Date.now() - start };
}

// --- imports: importované vs. deklarované závislosti ---
function checkImports(): CheckResult {
  const start = Date.now();
  const findings: Finding[] = [];

  let pkg: { dependencies?: Record<string, string>; devDependencies?: Record<string, string>; optionalDependencies?: Record<string, string>; peerDependencies?: Record<string, string> };
  try {
    pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
  } catch {
    return { status: 'fail', summary: 'package.json sa nedá spracovať', findings: [{ level: 'fail', message: 'neplatný package.json' }], durationMs: Date.now() - start };
  }
  const runtimeDeps = Object.keys(pkg.dependencies ?? {});
  const declared = new Set([
    ...runtimeDeps,
    ...Object.keys(pkg.devDependencies ?? {}),
    ...Object.keys(pkg.optionalDependencies ?? {}),
    ...Object.keys(pkg.peerDependencies ?? {}),
  ]);
  const builtins = new Set<string>();
  for (const b of builtinModules) {
    builtins.add(b);
    builtins.add('node:' + b);
  }
  // Hranice vnorených pod-projektov (vlastný package.json) — tie majú vlastné závislosti.
  const nestedRoots = ALL_FILES.filter((f) => f.endsWith('/package.json') && relative(ROOT, f) !== 'package.json').map(
    (f) => relative(ROOT, f).replace(/package\.json$/, ''),
  );

  // bare špecifikátor -> názov balíka (@scope/name alebo name), bez subpath
  const toPackage = (spec: string): string => {
    if (spec.startsWith('@')) return spec.split('/').slice(0, 2).join('/');
    return spec.split('/')[0];
  };
  const specRe = /(?:import\s+(?:[^'"]*?\s+from\s+)?|export\s+[^'"]*?\s+from\s+|require\s*\(\s*|import\s*\(\s*)['"]([^'"\n]+)['"]/g;

  const used = new Set<string>();
  const missing = new Map<string, string>(); // balík -> prvá lokalita
  const scannedTexts: string[] = []; // pre sekundárnu kontrolu dynamických importov

  for (const f of ALL_FILES) {
    if (!CODE_EXT.has(extname(f))) continue;
    const rel = relative(ROOT, f);
    if (rel === 'scripts/diagnose.ts') continue; // tento súbor obsahuje regex vzory ako dáta
    if (nestedRoots.some((r) => rel.startsWith(r))) continue; // pod-projekt s vlastným package.json
    const raw = readText(f);
    if (raw == null) continue;
    // odstráň komentáre, aby sme nematchovali zakomentované importy
    const txt = raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:"'`])\/\/[^\n]*$/gm, '$1');
    scannedTexts.push(txt);
    // Testy zámerne obsahujú fixture import reťazce (napr. čo sandbox spracúva);
    // reálne rozbité test-importy aj tak odhalí vrstva `tests`.
    const isTest = /(?:\.spec|\.test|\.chaos)\.[tj]sx?$/.test(rel) || rel.startsWith('tests/') || rel.includes('/tests/');
    for (const m of txt.matchAll(specRe)) {
      const spec = m[1];
      if (spec.startsWith('.') || spec.startsWith('/') || spec.startsWith('#') || spec.startsWith('@/') || spec.includes('${')) continue;
      if (spec.includes(':') && !spec.startsWith('node:')) continue; // vite virtuálne id (xxx:)
      if (builtins.has(spec) || builtins.has(toPackage(spec))) continue;
      const name = toPackage(spec);
      if (declared.has(name)) {
        used.add(name);
      } else if (!isTest && !missing.has(name)) {
        const idx = txt.slice(0, m.index).split('\n').length;
        missing.set(name, `${rel}:${idx}`);
      }
    }
  }

  for (const [name, loc] of missing) {
    findings.push({ level: 'fail', message: `Importovaný, no v package.json nedeklarovaný balík: ${name}`, location: loc });
  }
  for (const dep of runtimeDeps) {
    if (used.has(dep)) continue;
    // Niektoré závislosti sa načítajú dynamicky cez premennú (napr. import(modName)).
    // Ak sa presný názov vyskytne ako reťazcový literál, považujeme ju za použitú.
    const literal = new RegExp(`['"\`]${dep.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}['"\`]`);
    if (scannedTexts.some((t) => literal.test(t))) continue;
    findings.push({ level: 'warn', message: `Deklarovaná dependency sa nikde neimportuje: ${dep}` });
  }

  const fails = missing.size;
  const warns = findings.length - fails;
  return {
    status: fails ? 'fail' : warns ? 'warn' : 'pass',
    summary: `${used.size} balíkov použitých, ${fails} chýbajúcich, ${warns} nepoužitých`,
    findings,
    durationMs: Date.now() - start,
  };
}

// ---------- register ----------
const checks: Check[] = [
  { id: 'config', title: 'Konfigurácia a JSON', category: 'config', critical: true, run: checkConfig },
  { id: 'hygiene', title: 'Hygiena zdrojového kódu', category: 'hygiene', critical: true, run: checkHygiene },
  { id: 'imports', title: 'Importy vs. deklarované závislosti', category: 'imports', critical: true, run: checkImports },
  { id: 'types', title: 'TypeScript (tsc --noEmit)', category: 'types', critical: true, run: checkTypes },
  { id: 'lint', title: 'ESLint', category: 'lint', critical: true, run: checkLint },
  { id: 'deps', title: 'Závislosti (npm ls / audit)', category: 'deps', critical: false, run: () => checkDeps(Boolean(values.fast)) },
  { id: 'tests', title: 'Unit/integračné testy (vitest)', category: 'tests', critical: true, run: checkTests },
  { id: 'build', title: 'Produkčný build (vite)', category: 'build', critical: true, run: checkBuild },
];

function enabled(c: Check): boolean {
  if (onlySet && !onlySet.has(c.category) && !onlySet.has(c.id)) return false;
  if (skipSet.has(c.category) || skipSet.has(c.id)) return false;
  if (values['no-tests'] && c.category === 'tests') return false;
  if (values.fast && c.category === 'build') return false;
  return true;
}

// ---------- run ----------
async function main() {
  const t0 = Date.now();
  if (!values.json) {
    console.log(bold('\n🩺 LOV-DEVIL BUILDER — diagnostika projektu'));
    console.log(dim(`   koreň: ${ROOT}`));
    console.log(dim(`   režim: ${values.fast ? 'fast' : 'full'}${values.strict ? ' +strict' : ''}${values['no-tests'] ? ' (bez testov)' : ''}\n`));
  }

  const results: Array<{ check: Check; result: CheckResult }> = [];
  for (const check of checks) {
    if (!enabled(check)) {
      results.push({ check, result: { status: 'skip', summary: 'preskočené', findings: [], durationMs: 0 } });
      continue;
    }
    if (!values.json) process.stdout.write(dim(`   … ${check.title} `));
    const result = await check.run();
    results.push({ check, result });
    if (!values.json) {
      const secs = (result.durationMs / 1000).toFixed(1);
      process.stdout.write(`${paintStatus(result.status)} ${dim(`(${secs}s)`)}\n`);
    }
  }

  // súhrn
  const totals = { pass: 0, warn: 0, fail: 0, skip: 0 } as Record<Status, number>;
  for (const { result } of results) totals[result.status]++;
  const criticalFail = results.some((r) => r.result.status === 'fail' && r.check.critical);
  const anyFail = totals.fail > 0;
  const anyWarn = totals.warn > 0;

  if (values.json) {
    console.log(
      JSON.stringify(
        {
          ok: !criticalFail && !(values.strict && anyWarn),
          totals,
          durationMs: Date.now() - t0,
          checks: results.map(({ check, result }) => ({
            id: check.id,
            category: check.category,
            critical: check.critical,
            status: result.status,
            summary: result.summary,
            durationMs: result.durationMs,
            findings: result.findings,
          })),
        },
        null,
        2,
      ),
    );
  } else {
    console.log(bold('\n── Detaily ──'));
    for (const { check, result } of results) {
      if (result.status === 'skip') continue;
      const header = `${STATUS_ICON[result.status]} ${bold(check.title)} — ${result.summary}`;
      console.log('\n' + (result.status === 'fail' ? red(header) : result.status === 'warn' ? yellow(header) : green(header)));
      const shown = result.findings.slice(0, 30);
      for (const f of shown) {
        const tag = f.level === 'fail' ? red('FAIL') : yellow('WARN');
        console.log(`   ${tag} ${f.message}${f.location ? dim(' · ' + f.location) : ''}`);
      }
      if (result.findings.length > shown.length) {
        console.log(dim(`   … a ďalších ${result.findings.length - shown.length} nálezov`));
      }
    }

    console.log(bold('\n── Súhrn ──'));
    console.log(
      `   ${green('PASS ' + totals.pass)}   ${yellow('WARN ' + totals.warn)}   ${red('FAIL ' + totals.fail)}   ${dim('SKIP ' + totals.skip)}`,
    );
    console.log(dim(`   celkový čas: ${((Date.now() - t0) / 1000).toFixed(1)}s`));

    if (criticalFail) {
      console.log(red(bold('\n   ✗ Diagnostika našla kritické chyby — oprava je potrebná.')));
    } else if (anyFail) {
      console.log(yellow(bold('\n   ! Diagnostika našla nekritické zlyhania.')));
    } else if (anyWarn) {
      console.log(yellow(bold('\n   ! Diagnostika prešla s varovaniami.')));
    } else {
      console.log(green(bold('\n   ✓ Čisté — žiadne chyby ani varovania.')));
    }
    console.log(
      dim(
        '\n   Pozn.: viacvrstvová diagnostika zachytí drvivú väčšinu staticky zistiteľných\n' +
          '   chýb a nezrovnalostí. Behové a produktové chyby overujú e2e/chaos sady:\n' +
          '   `npm run test:e2e` a `npm run test:e2e:chaos`.',
      ),
    );
  }

  const failForExit = criticalFail || anyFail || (values.strict && anyWarn);
  process.exit(failForExit ? 1 : 0);
}

main().catch((err) => {
  console.error(red('Diagnostika spadla: ' + (err instanceof Error ? err.stack : String(err))));
  process.exit(2);
});
