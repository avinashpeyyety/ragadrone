/*
  SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
  Required Notice: Copyright © 2026 Avinash Peyyety (https://avinashpeyyety.github.io/ragadrone/)
*/
// Raga Drone — Western Classical Starter Repertoire (Bach & Mozart)
(function (global) {
  "use strict";

  const INSTRUMENTS = [
    { id: "harpsichord", label: "Harpsichord (Baroque 8′+4′)" },
    { id: "fortepiano", label: "Fortepiano (Classical Hammer)" },
    { id: "strings", label: "Chamber Strings" },
    { id: "flute", label: "Transverse Flute" },
    { id: "organ", label: "Chamber Pipe Organ" },
  ];

  const CATALOG = [
    {
      id: "bach-wtc1-prelude-c",
      title: "Prelude in C major, BWV 846",
      composer: "Johann Sebastian Bach",
      catalogue: "BWV 846",
      era: "Baroque",
      defaultInstrument: "harpsichord",
      allowedInstruments: ["harpsichord", "fortepiano", "organ"],
      key: "C major",
    },
    {
      id: "bach-minuet-g",
      title: "Minuet in G major, BWV Anh. 114",
      composer: "Johann Sebastian Bach",
      catalogue: "BWV Anh. 114",
      era: "Baroque",
      defaultInstrument: "harpsichord",
      allowedInstruments: ["harpsichord", "fortepiano", "flute"],
      key: "G major",
    },
    {
      id: "bach-jesu-joy",
      title: "Jesu, Joy of Man's Desiring, BWV 147",
      composer: "Johann Sebastian Bach",
      catalogue: "BWV 147",
      era: "Baroque",
      defaultInstrument: "harpsichord",
      allowedInstruments: ["harpsichord", "organ", "fortepiano", "strings"],
      key: "G major",
    },
    {
      id: "bach-air-g",
      title: "Air on the G String, BWV 1068",
      composer: "Johann Sebastian Bach",
      catalogue: "BWV 1068",
      era: "Baroque",
      defaultInstrument: "harpsichord",
      allowedInstruments: ["harpsichord", "strings", "fortepiano"],
      key: "D major",
    },
    {
      id: "bach-invention-1",
      title: "Invention No. 1 in C major, BWV 772",
      composer: "Johann Sebastian Bach",
      catalogue: "BWV 772",
      era: "Baroque",
      defaultInstrument: "harpsichord",
      allowedInstruments: ["harpsichord", "fortepiano"],
      key: "C major",
    },
    {
      id: "mozart-k545-allegro",
      title: "Piano Sonata No. 16 in C, K. 545 (I. Allegro)",
      composer: "Wolfgang Amadeus Mozart",
      catalogue: "K. 545",
      era: "Classical",
      defaultInstrument: "fortepiano",
      allowedInstruments: ["fortepiano", "harpsichord"],
      key: "C major",
    },
    {
      id: "mozart-rondo-alla-turca",
      title: "Rondo alla Turca (Sonata K. 331, III)",
      composer: "Wolfgang Amadeus Mozart",
      catalogue: "K. 331",
      era: "Classical",
      defaultInstrument: "fortepiano",
      allowedInstruments: ["fortepiano", "harpsichord"],
      key: "A minor",
    },
    {
      id: "mozart-eine-kleine",
      title: "Eine kleine Nachtmusik, K. 525 (I. Allegro)",
      composer: "Wolfgang Amadeus Mozart",
      catalogue: "K. 525",
      era: "Classical",
      defaultInstrument: "fortepiano",
      allowedInstruments: ["fortepiano", "strings", "harpsichord"],
      key: "G major",
    },
    {
      id: "mozart-k265-variations",
      title: "Variations on 'Ah! vous dirai-je, maman', K. 265",
      composer: "Wolfgang Amadeus Mozart",
      catalogue: "K. 265",
      era: "Classical",
      defaultInstrument: "fortepiano",
      allowedInstruments: ["fortepiano", "harpsichord"],
      key: "C major",
    },
  ];

  global.RagaClassicalRepertoire = {
    INSTRUMENTS,
    CATALOG,
    getById(id) {
      return CATALOG.find((w) => w.id === id) || null;
    },
  };
})(typeof window !== "undefined" ? window : globalThis);
