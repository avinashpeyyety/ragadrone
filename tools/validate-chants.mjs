#!/usr/bin/env node
/*
  SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
  Required Notice: Copyright © 2026 Avinash Peyyety (https://avinashpeyyety.github.io/ragadrone/)

  Validates all chants/texts/*.json files against the ragadrone-chant-v1 schema.
  Compatible with both Node >= 18 (`node tools/validate-chants.mjs`) and Deno (`deno run --allow-read tools/validate-chants.mjs`).
*/
import fs from "node:fs";
import path from "node:path";
import process from "node:process";

const VALID_KINDS = new Set([
  "dhyanam",
  "viniyoga",
  "verse",
  "refrain",
  "nama",
  "phalashruti",
  "shanti",
]);

const VALID_GROUPS = new Set([
  "vedic",
  "puranic-devi",
  "adi-shankaracharya",
  "markandeya",
  "sahasranamas",
]);

const textsDir = path.resolve(process.cwd(), "chants", "texts");
if (!fs.existsSync(textsDir)) {
  console.error(`FAIL: Missing directory ${textsDir}`);
  process.exit(1);
}

const files = fs
  .readdirSync(textsDir)
  .filter((f) => f.endsWith(".json"))
  .sort();

if (files.length === 0) {
  console.error("FAIL: No chant JSON files found in chants/texts/");
  process.exit(1);
}

let errors = 0;
let proofreadCount = 0;
const seenIds = new Set();

function fail(file, msg) {
  console.error(`  [ERROR] ${file}: ${msg}`);
  errors++;
}

for (const file of files) {
  const full = path.join(textsDir, file);
  let doc;
  try {
    doc = JSON.parse(fs.readFileSync(full, "utf8"));
  } catch (err) {
    fail(file, `Invalid JSON: ${err.message}`);
    continue;
  }

  if (doc.schema !== "ragadrone-chant-v1") {
    fail(file, `schema must be "ragadrone-chant-v1" (got ${JSON.stringify(doc.schema)})`);
  }
  const expectedId = file.replace(/\.json$/, "");
  if (doc.id !== expectedId) {
    fail(file, `id "${doc.id}" does not match filename "${expectedId}"`);
  }
  if (seenIds.has(doc.id)) {
    fail(file, `duplicate id "${doc.id}"`);
  }
  seenIds.add(doc.id);

  if (!doc.title || typeof doc.title !== "object") {
    fail(file, "missing title object");
  } else {
    for (const k of ["deva", "iast", "en"]) {
      if (typeof doc.title[k] !== "string" || !doc.title[k].trim()) {
        fail(file, `title.${k} must be a non-empty string`);
      }
    }
    if (doc.title.deva && doc.title.deva !== doc.title.deva.normalize("NFC")) {
      fail(file, "title.deva is not NFC normalized");
    }
  }

  if (!VALID_GROUPS.has(doc.group)) {
    fail(file, `invalid primary group "${doc.group}"`);
  }
  if (Array.isArray(doc.groups)) {
    for (const g of doc.groups) {
      if (!VALID_GROUPS.has(g)) fail(file, `invalid tag in groups: "${g}"`);
    }
  }

  if (typeof doc.attributedTo !== "string" || !doc.attributedTo.trim()) {
    fail(file, "attributedTo must be a non-empty string");
  }
  if (typeof doc.source !== "string" || !doc.source.trim()) {
    fail(file, "source must be a non-empty string");
  }
  if (typeof doc.proofread !== "boolean") {
    fail(file, "proofread must be a boolean");
  } else if (doc.proofread) {
    proofreadCount++;
  }

  if (!Array.isArray(doc.sections) || doc.sections.length === 0) {
    fail(file, "sections must be a non-empty array");
    continue;
  }

  const secIds = new Set();
  doc.sections.forEach((sec, idx) => {
    if (!sec.id || typeof sec.id !== "string") {
      fail(file, `sections[${idx}].id missing`);
    } else if (secIds.has(sec.id)) {
      fail(file, `duplicate section id "${sec.id}"`);
    } else {
      secIds.add(sec.id);
    }

    if (!VALID_KINDS.has(sec.kind)) {
      fail(file, `sections[${idx}].kind invalid: "${sec.kind}"`);
    }
    if (typeof sec.n !== "number" || !Number.isInteger(sec.n) || sec.n < 1) {
      fail(file, `sections[${idx}].n must be positive integer`);
    }
    if (!Array.isArray(sec.deva) || sec.deva.length === 0) {
      fail(file, `sections[${idx}].deva must be non-empty array`);
    } else {
      sec.deva.forEach((line, li) => {
        if (typeof line !== "string" || !line.trim()) {
          fail(file, `sections[${idx}].deva[${li}] empty`);
        } else if (line !== line.normalize("NFC")) {
          fail(file, `sections[${idx}].deva[${li}] not NFC normalized`);
        }
      });
    }
    if (!Array.isArray(sec.iast) || sec.iast.length === 0) {
      fail(file, `sections[${idx}].iast must be non-empty array`);
    }
    if (typeof sec.meaning !== "string" || !sec.meaning.trim()) {
      fail(file, `sections[${idx}].meaning must be non-empty string`);
    }
    if (sec.repeat !== undefined && (!Number.isInteger(sec.repeat) || sec.repeat < 1)) {
      fail(file, `sections[${idx}].repeat must be positive integer`);
    }
  });

  console.log(
    `  OK ${file.padEnd(28)} (${String(doc.sections.length).padStart(2)} sections, proofread=${doc.proofread})`
  );
}

console.log(
  `\nChant validation summary: ${files.length} files checked, ${proofreadCount} proofread, ${errors} error(s).`
);
process.exit(errors === 0 ? 0 : 1);
