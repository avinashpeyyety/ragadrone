#!/usr/bin/env node
/*
  SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
  Required Notice: Copyright © 2026 Avinash Peyyety (https://avinashpeyyety.github.io/ragadrone/)

  Validates all classical/scores/*.json files against the ragadrone-score-v1 schema.
  Compatible with both Node >= 18 (`node tools/validate-scores.mjs`) and Deno (`deno run --allow-read tools/validate-scores.mjs`).
*/
import fs from "node:fs";
import path from "node:path";
import process from "node:process";

const VALID_INSTRUMENTS = new Set(["harpsichord", "fortepiano", "strings", "flute", "organ"]);

const scoresDir = path.resolve(process.cwd(), "classical", "scores");
if (!fs.existsSync(scoresDir)) {
  console.error(`FAIL: Missing directory ${scoresDir}`);
  process.exit(1);
}

const files = fs
  .readdirSync(scoresDir)
  .filter((f) => f.endsWith(".json"))
  .sort();

if (files.length === 0) {
  console.error("FAIL: No score JSON files found in classical/scores/");
  process.exit(1);
}

let errors = 0;
const seenIds = new Set();

function fail(file, msg) {
  console.error(`  [ERROR] ${file}: ${msg}`);
  errors++;
}

for (const file of files) {
  const full = path.join(scoresDir, file);
  let doc;
  try {
    doc = JSON.parse(fs.readFileSync(full, "utf8"));
  } catch (err) {
    fail(file, `Invalid JSON: ${err.message}`);
    continue;
  }

  if (doc.schema !== "ragadrone-score-v1") {
    fail(file, `schema must be "ragadrone-score-v1"`);
  }
  const expectedId = file.replace(/\.json$/, "");
  if (doc.id !== expectedId) {
    fail(file, `id "${doc.id}" does not match filename "${expectedId}"`);
  }
  if (seenIds.has(doc.id)) fail(file, `duplicate id "${doc.id}"`);
  seenIds.add(doc.id);

  for (const field of ["title", "composer", "catalogue", "era", "keySignature", "license"]) {
    if (typeof doc[field] !== "string" || !doc[field].trim()) {
      fail(file, `missing or empty string field "${field}"`);
    }
  }

  if (!VALID_INSTRUMENTS.has(doc.defaultInstrument)) {
    fail(file, `invalid defaultInstrument "${doc.defaultInstrument}"`);
  }
  if (!Array.isArray(doc.allowedInstruments) || doc.allowedInstruments.length === 0) {
    fail(file, "allowedInstruments must be non-empty array");
  } else if (!doc.allowedInstruments.includes(doc.defaultInstrument)) {
    fail(file, "defaultInstrument must be listed in allowedInstruments");
  }

  if (typeof doc.ppq !== "number" || doc.ppq <= 0) fail(file, "ppq must be positive number");
  if (typeof doc.tempoBpm !== "number" || doc.tempoBpm < 20 || doc.tempoBpm > 260) {
    fail(file, "tempoBpm out of range");
  }
  if (!Array.isArray(doc.timeSignature) || doc.timeSignature.length !== 2) {
    fail(file, "timeSignature must be [num, den]");
  }
  if (!doc.source || typeof doc.source !== "object" || !String(doc.source.license || "").trim()) {
    fail(file, "source provenance with license is required");
  }

  if (!Array.isArray(doc.tracks) || doc.tracks.length === 0) {
    fail(file, "tracks must be a non-empty array");
    continue;
  }

  let totalNotes = 0;
  let maxNoteEnd = 0;
  for (const tr of doc.tracks) {
    if (!tr.id || !tr.name) fail(file, "track missing id or name");
    if (!Array.isArray(tr.notes) || tr.notes.length === 0) {
      fail(file, `track "${tr.id}" has no notes`);
      continue;
    }
    let prevT = -1;
    tr.notes.forEach((n, idx) => {
      if (typeof n.t !== "number" || n.t < 0) fail(file, `${tr.id}[${idx}].t invalid`);
      if (n.t < prevT) fail(file, `${tr.id}[${idx}].t (${n.t}) is not sorted (prev ${prevT})`);
      prevT = n.t;
      if (typeof n.d !== "number" || n.d <= 0) fail(file, `${tr.id}[${idx}].d invalid`);
      if (typeof n.midi !== "number" || n.midi < 21 || n.midi > 108) {
        fail(file, `${tr.id}[${idx}].midi (${n.midi}) out of 21..108 range`);
      }
      if (typeof n.vel !== "number" || n.vel <= 0 || n.vel > 1) {
        fail(file, `${tr.id}[${idx}].vel (${n.vel}) out of (0,1] range`);
      }
      maxNoteEnd = Math.max(maxNoteEnd, n.t + n.d);
      totalNotes++;
    });
  }

  if (typeof doc.durationTicks !== "number" || doc.durationTicks < maxNoteEnd) {
    fail(file, `durationTicks (${doc.durationTicks}) < last note end (${maxNoteEnd})`);
  }

  console.log(
    `  OK ${file.padEnd(30)} (${String(totalNotes).padStart(3)} notes, ${doc.defaultInstrument}, ${doc.tempoBpm} BPM)`
  );
}

console.log(`\nScore validation summary: ${files.length} files checked, ${errors} error(s).`);
process.exit(errors === 0 ? 0 : 1);
