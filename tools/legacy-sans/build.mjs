#!/usr/bin/env node
// legacy Sans — rebuild everything with one command:   node tools/legacy-sans/build.mjs
// Steps: python venv → extract Overused data → port check → glyphs → fonts → font checks → kerning check → geometry QA.
// Pass --no-check to skip the checks after the fonts are written.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';

const here = new URL('.', import.meta.url).pathname;
const repo = new URL('../../', import.meta.url).pathname;
const py = here + '.venv/bin/python';
const check = !process.argv.includes('--no-check');
const run = (label, cmd, args) => {
  console.log(`\n── ${label}`);
  execFileSync(cmd, args, { cwd: here, stdio: 'inherit' });
};

if (!existsSync(py)) {
  run('python venv', 'python3', ['-m', 'venv', here + '.venv']);
  run('python packages', py, ['-m', 'pip', 'install', '-q', '-r', here + 'requirements.txt']);
}
run('extract Overused Grotesk (outlines, metrics, names, kerning)', py, [here + 'src/extract.py', repo + 'public/fonts/OverusedGrotesk-VF.woff2', here + 'data']);
if (check) run('port check (engine = lab v21 glyph())', 'node', [here + 'test/verify-port.mjs']);
run('glyphs (engine, per weight)', 'node', [here + 'src/glyphs.mjs']);
run('fonts (OTF + woff2)', py, [here + 'src/make_fonts.py', here]);
if (check) {
  run('font checks (fontTools, ots-sanitize, cmap)', py, [here + 'test/check_fonts.py', here]);
  run('kerning check (HarfBuzz)', py, [here + 'test/check_kern.py', here]);
  run('geometry QA', 'node', [here + 'test/qa.mjs']);
}
console.log('\ndone → tools/legacy-sans/fonts, reports in tools/legacy-sans/reports');
