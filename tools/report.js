#!/usr/bin/env node
// Prints sample puzzles for each level, with what they contain, so the climb can be checked by eye:
//   node tools/report.js [samples per level, default 3]
'use strict';
const M = require('../fables-core/music/model.js');
const G = require('../gen/ear.js');

const n = Number(process.argv[2] ?? 3);
for (let level = 1; level <= 7; level++) {
  const lv = G.LEVELS[level];
  console.log(`\n== Level ${level} (${G.LEVEL_NAMES[level]}): ${lv.bars} bars, ${lv.choices} choices, ${lv.tempo} bpm, intro: ${lv.intro}`);
  const tally = {};
  for (let k = 1; k <= 200; k++) {
    const p = G.puzzle(`report:${level}:${k}`, level);
    for (const d of p.distractors) tally[d.type] = (tally[d.type] ?? 0) + 1;
    if (k > n) continue;
    const s = G.stored(p, `report-${k}`);
    console.log(`  #${k} ${M.keyName(p.key)}, ${M.timeName(p.time)}; features: ${s.meta.features.join(', ')}`);
    console.log(`     answer   ${s.choices[p.answer]}`);
    p.choices.forEach((c, i) => { if (i !== p.answer) console.log(`     ${p.distractors[i > p.answer ? i - 1 : i].type.padEnd(9)}${M.encode(c)}`); });
    console.log(`     moral: ${s.moral}`);
  }
  console.log(`  distractor types over 200 puzzles: ${JSON.stringify(tally)}`);
}
