'use strict';
// EarFables: every puzzle the generator can make passes every check, level by level; the bank is
// exactly what the builder makes and hides its answers; Unlimited is endless and repeatable.
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const Fables = require('../fables-core/fables.js');
const M = require('../fables-core/music/model.js');
const G = require('../gen/ear.js');
const { build } = require('../tools/build-bank.js');

const ROOT = join(__dirname, '..');
const PER_LEVEL = Number(process.env.PUZZLES_PER_LEVEL ?? 1000);

// What each level may use, from the spec's table.
const ALLOWED = {
  1: { durs: [1, 2, 4], meters: ['4/4'], fifths: 0, minor: false, ties: false },
  2: { durs: [1, 2, 4], meters: ['4/4'], fifths: 1, minor: false, ties: false },
  3: { durs: [0.5, 1, 2], meters: ['4/4', '3/4'], fifths: 2, minor: false, ties: false },
  4: { durs: [0.5, 1, 2, 3], meters: ['4/4', '3/4'], fifths: 3, minor: false, ties: false },
  5: { durs: [0.5, 1, 1.5, 2, 3], meters: ['4/4', '3/4', '2/4'], fifths: 4, minor: false, ties: false },
  6: { durs: [0.5, 1, 1.5, 2, 3], meters: ['4/4', '3/4', '2/4'], fifths: 4, minor: true, ties: false },
  7: { durs: [0.5, 1, 1.5, 2, 3], meters: ['4/4', '3/4', '6/8'], fifths: 5, minor: true, ties: true },
};

for (let level = 1; level <= 7; level++) {
  test(`level ${level}: ${PER_LEVEL} generated puzzles all pass every check`, () => {
    const lv = G.LEVELS[level];
    const ok = ALLOWED[level];
    const checks = M.choiceChecks();
    const seen = { keys: new Set(), meters: new Set(), answers: new Set() };
    for (let k = 0; k < PER_LEVEL; k++) {
      const p = G.puzzle(`property:${level}:${k}`, level);
      const where = `level ${level} puzzle ${k}`;
      assert.equal(p.choices.length, lv.choices, where);
      assert.equal(p.distractors.length, lv.choices - 1, where);
      for (const [name, check] of Object.entries(checks)) assert.equal(check(p), null, `${where}: ${name}`);
      for (const d of p.distractors) assert.ok(d.type in lv.distractors, `${where}: ${d.type} is not a level ${level} distractor`);
      const answer = p.choices[p.answer];
      assert.equal(answer.bars.length, lv.bars, where);
      assert.ok(ok.meters.includes(M.timeName(p.time)), `${where}: meter ${M.timeName(p.time)}`);
      assert.ok(Math.abs(p.key.fifths) <= ok.fifths, `${where}: key ${M.keyName(p.key)}`);
      if (!ok.minor) assert.equal(p.key.mode, 'major', where);
      // The melody: allowed note values, a singable range, and home to the tonic at the end.
      const notes = answer.bars.flat();
      for (const e of notes) assert.ok(ok.durs.includes(e.dur) || (level >= 2 && e.dur === 4 && lv.cells.w) || e.dur === M.barLength(p.time), `${where}: a ${e.dur}`);
      if (!ok.ties) assert.ok(!notes.some((e) => e.tie), `${where}: a tie`);
      const midis = notes.map((e) => e.midi);
      assert.ok(Math.min(...midis) >= 60 && Math.max(...midis) <= 79, `${where}: range ${Math.min(...midis)}-${Math.max(...midis)}`);
      assert.ok(Math.max(...midis) - Math.min(...midis) <= 19, `${where}: span`);
      const last = notes[notes.length - 1];
      assert.equal((M.parsePitch(last.name).midi - M.parsePitch(`${p.key.tonic}4`).midi + 120) % 12, 0, `${where}: ends on the tonic`);
      // Every choice is in the same key and meter, so the player reads rather than guesses the key.
      for (const c of p.choices) {
        assert.deepEqual([c.key, c.time], [p.key, p.time], where);
      }
      // The stored form gives back the same scores and the same answer.
      const id = `t-${level}-${k}`;
      const s = G.stored(p, id);
      assert.deepEqual(G.load(s).choices.map(M.encode), p.choices.map(M.encode), where);
      assert.equal(G.answerOf(s, id), p.answer, where);
      assert.ok(!('answer' in s), where);
      seen.keys.add(M.keyName(p.key));
      seen.meters.add(M.timeName(p.time));
      seen.answers.add(p.answer);
    }
    assert.equal(seen.answers.size, lv.choices, 'the answer lands in every position');
    if (level >= 3) assert.ok(seen.keys.size >= 3, 'several keys');
    assert.equal(seen.meters.size, ok.meters.length, 'every meter of the level appears');
  });
}

test('the same seed always makes the same puzzle', () => {
  for (let level = 1; level <= 7; level++) {
    const a = G.puzzle(`again:${level}`, level);
    const b = G.puzzle(`again:${level}`, level);
    assert.deepEqual(a.choices.map(M.encode), b.choices.map(M.encode));
    assert.equal(a.answer, b.answer);
  }
});

test('the committed bank is exactly what the builder makes, and passes the core checks', () => {
  const sandbox = {};
  new Function('window', readFileSync(join(ROOT, 'puzzles/bank.js'), 'utf8'))(sandbox);
  const bank = sandbox.EARFABLES_BANK;
  assert.deepEqual(bank, JSON.parse(JSON.stringify(build())));
  assert.ok(Fables.validateBank(bank).ok, Fables.validateBank(bank).errors.join('\n'));
  assert.equal(bank.daily.length, 366);
  assert.deepEqual([bank.daily[0].date, bank.daily[0].level, bank.daily[1].capstone, bank.daily.at(-1).date], ['2026-11-28', 6, true, '2027-11-28']);
  for (const p of bank.daily) {
    const level = Fables.weekday(p.date) === 0 ? 7 : Fables.weekday(p.date);
    assert.equal(p.level, level, p.id);
    assert.equal(p.capstone, level === 7, p.id);
    assert.equal(p.maxAttempts, p.choices.length - 1, p.id);
    assert.ok(Number.isInteger(p.serial) && p.id === `ef-d-${String(p.serial).padStart(4, '0')}`);
    assert.ok(p.moral && p.explanation && !/choice \d/i.test(p.explanation), p.id);
  }
});

test('answers are not readable from the bank at a glance', () => {
  const bank = build();
  const stored = bank.daily.map((p) => p.k);
  const real = bank.daily.map((p) => G.answerOf(p, p.id));
  const same = stored.filter((k, i) => k === real[i]).length;
  assert.ok(same < bank.daily.length * 0.5, `the stored key equals the answer in ${same} of ${bank.daily.length}`);
  assert.ok(!JSON.stringify(bank).includes('"answer"'));
});

test('Unlimited: numbered without end, the same puzzle for the same number, levels in turn', () => {
  assert.deepEqual([1, 2, 7, 8, 15].map(G.levelOf), [1, 2, 7, 1, 1]);
  const a = G.unlimited(123);
  assert.deepEqual(a, G.unlimited(123));
  assert.equal(a.id, 'ef-u-123');
  assert.equal(G.serialOf(a.id), 123);
  assert.equal(G.serialOf('ef-d-0001'), null);
  assert.equal(a.level, G.levelOf(123));
  assert.ok(Fables.validateBank({ unlimited: [a] }).ok);
  const far = G.unlimited(99999);
  assert.equal(far.serial, 99999);
});

test('at least twenty morals, all different, and each puzzle gets one matched to its distractors', () => {
  const all = Object.values(G.MORALS).flat();
  assert.ok(all.length >= 20, `${all.length} morals`);
  assert.equal(new Set(all).size, all.length);
  const p = G.stored(G.puzzle('moral', 7), 'x-1');
  assert.ok(all.includes(p.moral));
});

test('every puzzle has a kind for Skills, with a label', () => {
  const bank = (() => { const s = {}; new Function('window', readFileSync(join(__dirname, '..', 'puzzles', 'bank.js'), 'utf8'))(s); return Object.values(s)[0]; })();
  const kinds = new Set();
  for (const p of [...bank.daily, ...Array.from({ length: 40 }, (_, i) => G.unlimited(i + 1))]) {
    const kind = G.conceptOf(p);
    assert.ok(G.CONCEPT_LABELS[kind], `${p.id}: ${kind}`);
    kinds.add(kind);
  }
  assert.ok(kinds.size >= 5, [...kinds].join());
});
