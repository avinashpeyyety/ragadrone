/*
  SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
  Required Notice: Copyright © 2026 Avinash Peyyety (https://avinashpeyyety.github.io/ragadrone/)
*/
// Raga Drone — Sacred Chants & Sahasranamas Repertoire Catalog
(function (global) {
  "use strict";

  const GROUPS = [
    {
      id: "all",
      label: "All Chants",
      accent: "vedic",
      subtitle: "Complete launch collection",
    },
    {
      id: "vedic",
      label: "Vedic",
      accent: "vedic",
      subtitle: "Rigveda & Upanishadic mantras",
    },
    {
      id: "adi-shankaracharya",
      label: "Adi Shankaracharya",
      accent: "adi-shankaracharya",
      subtitle: "Advaita stotras & hymns",
    },
    {
      id: "markandeya",
      label: "Markandeya",
      accent: "markandeya",
      subtitle: "Sage Markandeya & Markandeya Purana",
    },
    {
      id: "puranic-devi",
      label: "Puranic & Devi",
      accent: "puranic-devi",
      subtitle: "Devi Mahatmyam & Shakta stotras",
    },
    {
      id: "sahasranamas",
      label: "Sahasranamas & Great Mantras",
      accent: "sahasranamas",
      subtitle: "Thousand-name litanies & solar/devotional hymns",
    },
  ];

  // Maha Mrityunjaya is stored once (chants/texts/maha-mrityunjaya.json) and tagged under both Vedic and Markandeya.
  const CATALOG = [
    {
      id: "gayatri-mantra",
      title: { deva: "गायत्री महामन्त्रः", iast: "Gāyatrī Mahāmantraḥ", en: "Gayatri Mantra" },
      primaryGroup: "vedic",
      groups: ["vedic"],
      attributedTo: "Rishi Vishwamitra (Rigveda 3.62.10)",
      era: "Vedic",
      verseCount: 1,
      audioStatus: "pending",
    },
    {
      id: "maha-mrityunjaya",
      title: { deva: "महामृत्युञ्जय मन्त्रः", iast: "Mahāmṛtyuñjaya Mantraḥ", en: "Maha Mrityunjaya Mantra" },
      primaryGroup: "vedic",
      groups: ["vedic", "markandeya"],
      attributedTo: "Rishi Vasishtha / Sage Markandeya (Rigveda 7.59.12)",
      era: "Vedic · Markandeya",
      verseCount: 2,
      audioStatus: "pending",
    },
    {
      id: "nirvana-shatakam",
      title: { deva: "निर्वाणषट्कम्", iast: "Nirvāṇaṣaṭkam", en: "Nirvana Shatakam" },
      primaryGroup: "adi-shankaracharya",
      groups: ["adi-shankaracharya"],
      attributedTo: "Adi Shankaracharya",
      era: "8th c. CE",
      verseCount: 6,
      audioStatus: "pending",
    },
    {
      id: "bhaja-govindam",
      title: { deva: "भज गोविन्दम् (मोहमुद्गरः)", iast: "Bhaja Govindam (Mohamudgaraḥ)", en: "Bhaja Govindam" },
      primaryGroup: "adi-shankaracharya",
      groups: ["adi-shankaracharya"],
      attributedTo: "Adi Shankaracharya",
      era: "8th c. CE",
      verseCount: 12,
      audioStatus: "pending",
    },
    {
      id: "dakshinamurthy-stotram",
      title: { deva: "श्रीदक्षिणामूर्तिस्तोत्रम्", iast: "Śrī Dakṣiṇāmūrti Stotram", en: "Dakshinamurthy Stotram" },
      primaryGroup: "adi-shankaracharya",
      groups: ["adi-shankaracharya"],
      attributedTo: "Adi Shankaracharya",
      era: "8th c. CE",
      verseCount: 10,
      audioStatus: "pending",
    },
    {
      id: "argala-stotram",
      title: { deva: "अर्गलास्तोत्रम्", iast: "Argalā Stotram", en: "Argala Stotram" },
      primaryGroup: "puranic-devi",
      groups: ["puranic-devi", "markandeya"],
      attributedTo: "Sage Markandeya (Devi Mahatmyam Anga)",
      era: "Markandeya Purana",
      verseCount: 12,
      audioStatus: "pending",
    },
    {
      id: "vishnu-sahasranama",
      title: { deva: "श्रीविष्णुसहस्रनामस्तोत्रम्", iast: "Śrī Viṣṇu Sahasranāma Stotram", en: "Vishnu Sahasranama" },
      primaryGroup: "sahasranamas",
      groups: ["sahasranamas"],
      attributedTo: "Mahabharata (Anushasana Parva · Bhishma)",
      era: "Itihasa",
      verseCount: 18,
      audioStatus: "pending",
    },
    {
      id: "lalitha-sahasranama",
      title: { deva: "श्रीललितासहस्रनामस्तोत्रम्", iast: "Śrī Lalitā Sahasranāma Stotram", en: "Lalitha Sahasranama" },
      primaryGroup: "sahasranamas",
      groups: ["sahasranamas", "puranic-devi"],
      attributedTo: "Brahmanda Purana (Vagdevatas)",
      era: "Puranic",
      verseCount: 18,
      audioStatus: "pending",
    },
    {
      id: "aditya-hridayam",
      title: { deva: "आदित्यहृदयम्", iast: "Āditya Hṛdayam", en: "Aditya Hridayam" },
      primaryGroup: "sahasranamas",
      groups: ["sahasranamas"],
      attributedTo: "Sage Agastya (Valmiki Ramayana · Yuddha Kanda)",
      era: "Itihasa",
      verseCount: 10,
      audioStatus: "pending",
    },
    {
      id: "hanuman-chalisa",
      title: { deva: "श्रीहनुमानचालीसा", iast: "Śrī Hanumān Cālīsā", en: "Hanuman Chalisa" },
      primaryGroup: "sahasranamas",
      groups: ["sahasranamas"],
      attributedTo: "Goswami Tulsidas",
      era: "16th c. CE (Awadhi)",
      verseCount: 12,
      audioStatus: "pending",
    },
  ];

  global.RagaChantsRepertoire = {
    GROUPS,
    CATALOG,
    getById(id) {
      return CATALOG.find((c) => c.id === id) || null;
    },
    filterByGroup(groupId) {
      if (!groupId || groupId === "all") return CATALOG.slice();
      return CATALOG.filter((c) => Array.isArray(c.groups) && c.groups.includes(groupId));
    },
  };
})(typeof window !== "undefined" ? window : globalThis);
