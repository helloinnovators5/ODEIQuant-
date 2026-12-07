// Guards the requirements source text in docs/BLUEPRINT_SOURCE_TEXT.md.
//
// Word numbers lists at layout time, not at save time. A DOCX-to-text pass therefore inherits the
// running sequence from whatever list came before it: the first extraction of this blueprint began
// seven lists above 1 (9..20, 21..30, 31..48, 49..51, 52..60, 61..69 and 70..78). Those lists are
// cited by number elsewhere in the repository, so a silent renumbering corrupts requirements
// traceability while still looking like a faithful copy. This check fails if it happens again.
//
//   npm run verify:blueprint [-- <path>]
//
// Exit codes: 0 clean, 1 violations found, 2 the file could not be read.
import { readFileSync } from "node:fs";

const EXIT_OK = 0;
const EXIT_INVALID = 1;
const EXIT_UNREADABLE = 2;

const EXPECTED_PAGES = 39;

const target = process.argv[2] ?? "docs/BLUEPRINT_SOURCE_TEXT.md";

let text;
try {
  text = readFileSync(target, "utf8");
} catch (error) {
  process.stderr.write(`Cannot read ${target}: ${error instanceof Error ? error.message : error}\n`);
  process.exit(EXIT_UNREADABLE);
}

const lines = text.split(/\r?\n/);

const pageFurniture = /^<PARSED TEXT FOR PAGE: \d+ \/ \d+>$/;
const runningHeader = /^OIPTECH \| ODEI QUANT \| MASTER PLATFORM BLUEPRINT$/;
const confidentialityFooter = /^\s*CONFIDENTIAL WORKING BLUEPRINT/;
const pageMarker = /^<PARSED TEXT FOR PAGE: (\d+) \/ (\d+)>$/;
const numberedLine = /^\s{0,6}(\d{1,3})\.\s+\S/;
const sectionHeading = /^\d{1,2}(\.\d{1,3})? [A-Z].{0,110}$/;

const problems = [];

// 1. Page boundaries: all 39 pages present, in order, and declaring the same total.
const pages = [];
for (const line of lines) {
  const match = pageMarker.exec(line.trim());
  if (match) pages.push({ page: Number(match[1]), of: Number(match[2]) });
}
if (pages.length !== EXPECTED_PAGES) {
  problems.push(`found ${pages.length} page markers, expected ${EXPECTED_PAGES}`);
}
for (const [index, entry] of pages.entries()) {
  if (entry.page !== index + 1) problems.push(`page marker ${index + 1} is numbered ${entry.page}`);
  if (entry.of !== EXPECTED_PAGES) {
    problems.push(`page marker ${index + 1} declares a total of ${entry.of}`);
  }
}

// 2. List numbering: every list restarts at 1 and increments by 1.
//
// A list is a maximal run of numbered lines whose labels increment by exactly one, ended by
// unindented prose. Page breaks do not end a run: a wrapped item can span a boundary, and treating
// its continuation as the end of the list would misread the next item as the first of a new list.
// A section heading shares the "N. Title" shape with list items, but it is followed by prose, so it
// can only surface as a single-item run, which is ignored.
const runs = [];
let current = null;
let section = "(front matter)";

for (const [index, raw] of lines.entries()) {
  const line = raw.trimEnd();
  if (pageFurniture.test(line)) continue;
  if (runningHeader.test(line) || confidentialityFooter.test(line)) continue;

  const trimmed = line.trim();
  if (sectionHeading.test(trimmed) && trimmed.length < 120) section = trimmed;

  const match = numberedLine.exec(line);
  if (match) {
    const label = Number(match[1]);
    if (!current || label !== current.next) {
      current = { line: index + 1, start: label, count: 0, section };
      runs.push(current);
    }
    current.count += 1;
    current.next = label + 1;
    continue;
  }

  // Blank lines and indented continuations keep a run alive; unindented prose ends it. A heading is
  // followed by prose, so a heading can never extend a list run.
  if (trimmed !== "" && !/^\s{2,}\S/.test(line)) current = null;
}

for (const run of runs) {
  if (run.count < 2) continue;
  if (run.start === 1) continue;
  problems.push(
    `line ${run.line}: ${run.count}-item list starts at ${run.start}, not 1 — under "${run.section}"`,
  );
}

if (problems.length > 0) {
  process.stdout.write(`FAIL ${target}: ${problems.length} problem(s) in the preserved source text\n`);
  for (const problem of problems) process.stdout.write(`  ${problem}\n`);
  process.exit(EXIT_INVALID);
}

process.stdout.write(`PASS ${target}\n`);
process.stdout.write(`  ${EXPECTED_PAGES} page boundaries present and sequential\n`);
process.stdout.write(`  ${runs.length} numbered runs; every multi-item list starts at 1\n`);
process.exit(EXIT_OK);
