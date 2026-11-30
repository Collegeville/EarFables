/*!
 * EarFables: the melody and distractor generator. The same code builds the daily bank (Node) and
 * makes Unlimited puzzles on demand in the browser, so a seed always gives the same puzzle.
 * © 2026 Michael A. Heroux. MIT License (code).
 *
 * Melodies are written in scale degrees (`rel`, counted from the tonic in the octave around C4 to
 * B4, so 7 is the tonic an octave up) and only spelled as pitches at the end. All melodies are
 * generated; no real song or tune is used.
 */
(function (root, factory) {
  const M = typeof module === 'object' && module.exports ? require('../fables-core/music/model.js') : root.FablesMusic;
  const api = factory(M);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.EarFablesGen = api;
})(typeof window !== 'undefined' ? window : globalThis, function (M) {
  'use strict';

  const GEN_VERSION = 1; // bump when a change to this file changes puzzles; Unlimited puzzles restart
  const SALT = 'earfables-key-1';
  const LO = 60; // C4: the lowest note, one ledger line below the staff
  const HI = 79; // G5

  // ---------------------------------------------------------------- the weekly climb
  // Level 1 is Monday, 6 is Saturday, 7 the Sunday capstone. A starting point, to tune with data.
  const LEVELS = {
    1: { bars: 4, keys: [['C', 'major']], meters: [[4, 4]], cells: { q: 6, h: 3 }, moves: { 1: 8, 0: 1 }, choices: 3, tempo: 76, intro: 'arpeggio', distractors: { transpose: 3, ending: 2, contour: 2 } },
    2: { bars: 4, keys: [['C', 'major'], ['G', 'major'], ['F', 'major']], meters: [[4, 4]], cells: { q: 5, h: 3, w: 1 }, moves: { 1: 8, 2: 2, 0: 1 }, choices: 3, tempo: 80, intro: 'arpeggio', distractors: { transpose: 2, ending: 2, contour: 2 } },
    3: { bars: 4, fifths: 2, meters: [[4, 4], [3, 4]], cells: { q: 5, h: 2, ee: 3 }, moves: { 1: 7, 2: 3, 0: 1 }, choices: 4, tempo: 84, intro: 'chord', distractors: { contour: 2, leap: 2, swap: 2, rhythm: 2, transpose: 1 } },
    4: { bars: 6, fifths: 3, meters: [[4, 4], [3, 4]], cells: { q: 5, h: 2, ee: 3, hd: 1 }, moves: { 1: 6, 2: 3, 3: 2, 4: 1, 0: 1 }, choices: 4, tempo: 88, intro: 'chord', distractors: { leap: 2, swap: 2, rhythm: 2, contour: 1, ending: 1 } },
    5: { bars: 6, fifths: 4, meters: [[4, 4], [3, 4], [2, 4]], cells: { q: 4, h: 2, ee: 3, hd: 1, qde: 3 }, moves: { 1: 5, 2: 3, 3: 2, 4: 2, 5: 1, 0: 1 }, choices: 4, tempo: 92, intro: 'chord', distractors: { leap: 2, swap: 2, rhythm: 2, step: 1 } },
    6: { bars: 8, fifths: 4, minor: true, meters: [[4, 4], [3, 4], [2, 4]], cells: { q: 4, h: 2, ee: 3, hd: 1, qde: 2 }, moves: { 1: 5, 2: 3, 3: 2, 4: 2, 5: 1, 0: 1 }, accidentals: true, choices: 5, tempo: 96, intro: 'tonic', distractors: { step: 2, leap: 2, swap: 2, rhythm: 2 } },
    7: { bars: 8, fifths: 5, minor: true, meters: [[4, 4], [3, 4], [6, 8]], cells: { q: 4, h: 2, ee: 3, hd: 1, qde: 2, dq: 2, qe: 3, eq: 1, eee: 3 }, moves: { 1: 5, 2: 3, 3: 2, 4: 2, 5: 1, 7: 0.5, 0: 1 }, accidentals: true, chromatic: true, ties: true, choices: 5, tempo: 100, intro: 'count', distractors: { step: 3, swap: 2, rhythm: 2, leap: 1 } },
  };
  const LEVEL_NAMES = { 1: 'Monday', 2: 'Tuesday', 3: 'Wednesday', 4: 'Thursday', 5: 'Friday', 6: 'Saturday', 7: 'Sunday capstone' };

  // ---------------------------------------------------------------- rhythm
  // Cells fill a bar a beat at a time, each written the standard way where it may start.
  const SIMPLE = {
    q: { beats: 1, durs: [1] },
    ee: { beats: 1, durs: [0.5, 0.5] },
    h: { beats: 2, durs: [2], ok: (s, len) => (len === 4 ? s % 2 === 0 || s === 1 : true) },
    hd: { beats: 3, durs: [3], ok: (s, len) => s === 0 || (len === 4 && s === 1) },
    w: { beats: 4, durs: [4], ok: (s) => s === 0 },
    qde: { beats: 2, durs: [1.5, 0.5], ok: (s, len) => !(len === 4 && s === 1) },
  };
  const COMPOUND = {
    dq: { beats: 1.5, durs: [1.5] },
    qe: { beats: 1.5, durs: [1, 0.5] },
    eq: { beats: 1.5, durs: [0.5, 1] },
    eee: { beats: 1.5, durs: [0.5, 0.5, 0.5] },
    hd: { beats: 3, durs: [3], ok: (s) => s === 0 },
  };

  function barRhythm(r, lv, time, { last = false } = {}) {
    const len = M.barLength(time);
    const table = M.compound(time) ? COMPOUND : SIMPLE;
    const weights = Object.entries(lv.cells).filter(([c]) => table[c]);
    for (let tries = 0; tries < 60; tries++) {
      const durs = [];
      let s = 0;
      // The last bar ends on a long note the level uses (a half, dotted half or whole; a dotted
      // quarter in 6/8; a quarter will do in 2/4).
      const longs = Object.keys(lv.cells).filter((c) => table[c] && table[c].durs.length === 1).map((c) => table[c].durs[0])
        .filter((d) => d >= (M.compound(time) ? 1.5 : time[0] === 2 ? 1 : 2));
      while (s < len - 1e-9) {
        const rem = len - s;
        if (last && longs.includes(rem) && (s > 0 || r.chance(0.3))) { durs.push(rem); s = len; break; }
        const fits = weights.filter(([c]) => table[c].beats <= rem + 1e-9 && (!table[c].ok || table[c].ok(s, len)));
        if (!fits.length) break;
        const cell = r.weighted(fits);
        durs.push(...table[cell].durs);
        s += table[cell].beats;
      }
      if (Math.abs(s - len) > 1e-9) continue;
      if (last && !longs.includes(durs[durs.length - 1])) continue;
      let at = 0;
      const bar = durs.map((dur) => { const e = { start: at, dur }; at += dur; return e; });
      if (M.notationProblems(bar.map((e) => ({ ...e, name: 'C4', midi: 60 })), time).length) continue;
      return bar;
    }
    return null;
  }

  // ---------------------------------------------------------------- pitch
  // The model puts tonics from G to B in octave 3; the melodies sit an octave up, in octave 4.
  const homeOf = (key) => (M.LETTERS.indexOf(key.tonic[0]) <= 3 ? 0 : 7);
  const pitchOf = (key, rel, chroma = 0) => M.degreePitch(key, homeOf(key) + rel, chroma);
  const midiOf = (key, rel, chroma) => pitchOf(key, rel, chroma).midi;

  // Which degrees the melody may use: inside B3 to G5 and about an octave and a half around the tonic.
  function degreeRange(key) {
    const ok = [];
    for (let rel = -5; rel <= 10; rel++) {
      const m = midiOf(key, rel, 0);
      if (m >= LO && m <= HI) ok.push(rel);
    }
    const lo = Math.max(ok[0], -3);
    return [lo, Math.min(ok[ok.length - 1], lo + 11)];
  }

  // A walk through scale degrees: mostly steps; a leap of a fourth or more turns back by step;
  // never three leaps in a row the same way. Ends on the tonic, reached by step.
  function walk(r, lv, count, [lo, hi], start) {
    const moves = Object.entries(lv.moves).flatMap(([d, w]) => (Number(d) === 0 ? [[0, w]] : [[Number(d), w / 2], [-Number(d), w / 2]]));
    for (let tries = 0; tries < 200; tries++) {
      const rels = [start];
      let ok = true;
      for (let i = 1; i < count - 2; i++) {
        const prev = rels[i - 1];
        const last = i >= 2 ? prev - rels[i - 2] : 0;
        let options = moves.filter(([d]) => prev + d >= lo && prev + d <= hi);
        if (Math.abs(last) >= 3) options = options.filter(([d]) => Math.abs(d) === 1 && Math.sign(d) === -Math.sign(last));
        if (i >= 3) {
          const a = rels[i - 1] - rels[i - 2];
          const b = rels[i - 2] - rels[i - 3];
          if (Math.abs(a) >= 2 && Math.abs(b) >= 2 && Math.sign(a) === Math.sign(b)) options = options.filter(([d]) => !(Math.abs(d) >= 2 && Math.sign(d) === Math.sign(a)));
        }
        // Lean toward the tonic near the end, so the last step lands.
        const left = count - 2 - i;
        if (left <= 3) {
          const target = Math.abs(prev - 7) < Math.abs(prev) && 7 <= hi ? 7 : 0;
          options = options.map(([d, w]) => [d, Math.abs(prev + d - target) < Math.abs(prev - target) ? w * 3 : w]);
        }
        if (!options.length) { ok = false; break; }
        rels.push(prev + r.weighted(options));
      }
      if (!ok) continue;
      if (count >= 2) {
        const prev = rels[rels.length - 1];
        const final = Math.abs(prev - 7) < Math.abs(prev) && 7 <= hi ? 7 : 0;
        const pen = [final + 1, final - 1].filter((p) => p >= lo && p <= hi).sort((a, b) => Math.abs(a - prev) - Math.abs(b - prev))[0];
        if (pen == null || Math.abs(pen - prev) > 4) continue;
        if (count >= 3) rels.push(pen);
        rels.push(final);
      }
      if (rels.length !== count) continue;
      if (musicProblems(rels.map((rel) => ({ rel })), lo, hi).length) continue;
      return rels;
    }
    return null;
  }

  // Contour rules, also used to check finished melodies: in range, leaps of a fourth or more turn
  // back by step, no three leaps in a row the same way, and the melody ends on the tonic.
  function musicProblems(notes, lo, hi) {
    const p = [];
    const rels = notes.map((n) => n.rel);
    if (rels.some((x) => x < lo || x > hi)) p.push('out of range');
    for (let i = 1; i < rels.length - 1; i++) {
      const a = rels[i] - rels[i - 1];
      const b = rels[i + 1] - rels[i];
      if (Math.abs(a) >= 3 && !(Math.abs(b) === 1 && Math.sign(b) === -Math.sign(a)) && b !== 0) p.push(`leap at ${i} not resolved`);
    }
    for (let i = 3; i < rels.length; i++) {
      const d = [rels[i] - rels[i - 1], rels[i - 1] - rels[i - 2], rels[i - 2] - rels[i - 3]];
      if (d.every((x) => Math.abs(x) >= 2) && new Set(d.map(Math.sign)).size === 1) p.push(`three leaps one way at ${i}`);
    }
    if (rels.length && rels[rels.length - 1] % 7 !== 0) p.push('does not end on the tonic');
    return p;
  }

  // ---------------------------------------------------------------- a whole melody
  function melody(r, level) {
    const lv = LEVELS[level];
    const [tonic, mode] = lv.keys ? r.pick(lv.keys) : [null, lv.minor && r.chance(0.4) ? 'minor' : 'major'];
    const key = tonic ? M.makeKey(tonic, mode) : M.keyByFifths(r.int(-lv.fifths, lv.fifths), mode);
    const time = r.pick(lv.meters);
    const range = degreeRange(key);
    const n = lv.bars;
    // Phrase plan: which bars repeat an earlier bar's rhythm (and, for the opening idea, pitches).
    const plan = n === 8 ? [0, 1, 2, 3, 0, 1, 6, 7] : n === 6 ? [0, 1, 2, 0, 4, 5] : [0, 1, r.chance(0.6) ? 0 : 2, 3];
    const rhythms = [];
    for (let b = 0; b < n; b++) {
      if (plan[b] !== b) { rhythms.push(rhythms[plan[b]].map((e) => ({ ...e }))); continue; }
      const bar = barRhythm(r, lv, time, { last: b === n - 1 });
      if (!bar) return null;
      rhythms.push(bar);
    }
    // Pitches: one walk, then the opening idea comes back where the plan repeats bars 1-2 (8 bars).
    const count = rhythms.reduce((s, bar) => s + bar.length, 0);
    const start = r.pick([0, 2, 4, 4, 7].filter((x) => x >= range[0] && x <= range[1] - 2));
    const rels = walk(r, lv, count, range, start);
    if (!rels) return null;
    let k = 0;
    const bars = rhythms.map((bar) => bar.map((e) => ({ ...e, rel: rels[k++], chroma: 0, tie: false })));
    if (n === 8) {
      const len0 = bars[0].length + bars[1].length;
      const opening = [...bars[0], ...bars[1]].map((e) => e.rel);
      const repeat = [...bars[4], ...bars[5]];
      if (repeat.length === len0) repeat.forEach((e, i) => { e.rel = opening[i]; });
    }
    const notes = bars.flat();
    // Saturday and Sunday: an accidental now and then (a raised leading tone in minor at the
    // cadence; in major, a raised fourth leading up to the fifth).
    if (lv.accidentals) {
      if (key.mode === 'minor' && r.chance(0.7)) {
        const pen = notes[notes.length - 2];
        if (((pen.rel % 7) + 7) % 7 === 6) pen.chroma = 1;
      }
      for (let i = 0; i < notes.length - 1; i++) {
        if (key.mode === 'major' && ((notes[i].rel % 7) + 7) % 7 === 3 && notes[i + 1].rel === notes[i].rel + 1 && r.chance(0.5)) notes[i].chroma = 1;
      }
    }
    // Sunday: a chromatic passing tone, splitting a note that moves a whole step.
    if (lv.chromatic) {
      for (const bar of bars) {
        for (let i = 0; i < bar.length - 1; i++) {
          const a = bar[i];
          const b = bar[i + 1];
          const gap = midiOf(key, b.rel, b.chroma) - midiOf(key, a.rel, a.chroma);
          if (Math.abs(b.rel - a.rel) === 1 && Math.abs(gap) === 2 && a.dur === 1 && a.chroma === 0 && !a.tie && r.chance(0.35)) {
            const up = gap > 0;
            bar.splice(i, 1, { ...a, dur: 0.5 }, { ...a, start: a.start + 0.5, dur: 0.5, chroma: up ? 1 : -1, passing: true });
            break;
          }
        }
      }
    }
    // Sunday: a note held over one barline.
    if (lv.ties && r.chance(0.6)) {
      const b = r.int(0, n - 3);
      const end = bars[b][bars[b].length - 1];
      const next = bars[b + 1][0];
      if (end.dur <= 1 && next && !end.passing && next.dur <= 2) { next.rel = end.rel; next.chroma = end.chroma; end.tie = true; }
    }
    return { key, time, tempo: lv.tempo, bars, range, level };
  }

  // Spell a degree-based melody as a Piece.
  function toPiece(mel) {
    return {
      key: mel.key, time: mel.time, tempo: mel.tempo,
      bars: mel.bars.map((bar) => bar.map((e) => ({ ...pitchOf(mel.key, e.rel, e.chroma), start: e.start, dur: e.dur, tie: !!e.tie }))),
    };
  }

  // ---------------------------------------------------------------- distractors
  // Each changes one thing, from hardest to hear (a note a step off) to easiest (a whole bar moved).
  const copy = (mel) => ({ ...mel, bars: mel.bars.map((bar) => bar.map((e) => ({ ...e }))) });
  const playable = (e, prev) => !(prev && prev.tie); // a tied continuation is not its own note
  const DISTRACT = {
    step(mel, r, bar) {
      const m = copy(mel);
      const notes = m.bars[bar].map((e, i) => ({ e, i })).filter(({ e, i }) => playable(e, i ? m.bars[bar][i - 1] : bar ? m.bars[bar - 1].at(-1) : null) && !e.tie && !(bar === m.bars.length - 1 && i === m.bars[bar].length - 1));
      if (!notes.length) return null;
      const { e } = r.pick(notes);
      e.rel += r.pick([-1, 1]);
      e.chroma = 0;
      return m;
    },
    leap(mel, r, bar) {
      const m = copy(mel);
      const notes = m.bars[bar].filter((e, i) => !e.tie && !(i === 0 && bar && m.bars[bar - 1].at(-1).tie));
      if (!notes.length) return null;
      const e = r.pick(notes);
      e.rel += r.pick([-4, -3, -2, 2, 3, 4]);
      e.chroma = 0;
      return m;
    },
    swap(mel, r, bar) {
      const m = copy(mel);
      const b = m.bars[bar];
      const pairs = b.map((e, i) => i).filter((i) => i + 1 < b.length && b[i].rel !== b[i + 1].rel && !b[i].tie && !b[i + 1].tie && !(i === 0 && bar && m.bars[bar - 1].at(-1).tie));
      if (!pairs.length) return null;
      const i = r.pick(pairs);
      [b[i].rel, b[i + 1].rel] = [b[i + 1].rel, b[i].rel];
      [b[i].chroma, b[i + 1].chroma] = [b[i + 1].chroma, b[i].chroma];
      return m;
    },
    contour(mel, r, bar) {
      const m = copy(mel);
      const b = m.bars[bar];
      if (b.length < 3 || b.some((e) => e.tie) || (bar && m.bars[bar - 1].at(-1).tie)) return null;
      const pivot = b[0].rel;
      b.forEach((e) => { e.rel = pivot - (e.rel - pivot); e.chroma = 0; });
      if (b.filter((e, i) => e.rel !== mel.bars[bar][i].rel).length < 2) return null;
      return m;
    },
    rhythm(mel, r, bar) {
      const m = copy(mel);
      const b = m.bars[bar];
      if (b.some((e) => e.tie) || (bar && m.bars[bar - 1].at(-1).tie) || bar === m.bars.length - 1) return null;
      const lv = LEVELS[mel.level];
      for (let t = 0; t < 30; t++) {
        const nb = barRhythm(r, lv, mel.time);
        if (nb && nb.length === b.length && nb.some((e, i) => e.start !== b[i].start)) {
          m.bars[bar] = nb.map((e, i) => ({ ...b[i], start: e.start, dur: e.dur }));
          return m;
        }
      }
      return null;
    },
    transpose(mel, r, bar) {
      const m = copy(mel);
      if (bar === m.bars.length - 1 || m.bars[bar].some((e) => e.tie) || (bar && m.bars[bar - 1].at(-1).tie)) return null;
      const d = r.pick([-2, -1, 1, 2]);
      m.bars[bar].forEach((e) => { e.rel += d; e.chroma = 0; });
      return m;
    },
    ending(mel, r) {
      const m = copy(mel);
      const last = m.bars[m.bars.length - 1];
      const fin = last[last.length - 1];
      const easy = mel.level <= 2;
      const to = r.pick([2, 4, -3].map((x) => fin.rel - (fin.rel % 7) + x));
      if (easy && last.length >= 2) {
        const pen = last[last.length - 2];
        pen.rel = to + (r.chance(0.5) ? 1 : -1);
        pen.chroma = 0;
      }
      fin.rel = to;
      fin.chroma = 0;
      return m;
    },
  };
  const WHAT = {
    step: (b) => `a note in bar ${b + 1} moved up or down a step`,
    leap: (b) => `a note in bar ${b + 1} jumped to a different note`,
    swap: (b) => `two notes in bar ${b + 1} traded places`,
    contour: (b) => `bar ${b + 1} turned upside down`,
    rhythm: (b) => `bar ${b + 1} kept its notes in a new rhythm`,
    transpose: (b) => `bar ${b + 1} moved up or down`,
    ending: () => 'the ending changed',
  };

  // ---------------------------------------------------------------- the morals
  // At least twenty, chosen by what the wrong choices changed.
  const MORALS = {
    step: ['A step is the smallest change you can hear. Listen to each note, not just the shape.', 'Neighbors are easy to mix up. Sing the note in your head, then check the score.', 'When two scores look alike, the answer is in the one note that differs.', 'Small steps hide in plain sight. Follow the line note by note.'],
    leap: ['Big jumps sound big. Check which notes leap and how far.', 'Intervals have a sound: a third sings, a fifth rings. Learn them by ear.', 'A leap lands somewhere. Hear where, then find it on the page.', 'Count the lines and spaces a jump crosses.'],
    swap: ['Order matters. The same notes in a new order are a new tune.', 'Up then down is not down then up. Listen for the order.', 'When the notes are right but the tune is wrong, check their order.'],
    contour: ['Contour first, then intervals.', 'Follow the shape: up, down, or level. The page shows it too.', 'Trace the tune with your hand as it plays. The score draws the same line.', 'Melodies have a shape. Match the shape before the details.'],
    rhythm: ['The notes can be right and the rhythm wrong. Hear both.', 'Long and short is half of a melody. Read the note values too.', 'Tap along: the rhythm on the page should match your tapping.'],
    transpose: ['Listen for where each bar starts. A bar moved up sounds brighter.', 'Higher on the page, higher in the ear.', 'A whole bar can shift and keep its shape. Check where it sits.'],
    ending: ['Listen for where it lands.', 'The last bar usually gives it away.', 'Most tunes come home to the tonic. Hear whether this one does.'],
    general: ['Hear it once for the shape and once for the details.', 'Read ahead while you listen. Your eyes and ears check each other.', 'Fewer listens means the tune stayed in your head. That is the skill.'],
  };
  const HARDNESS = ['step', 'leap', 'swap', 'rhythm', 'contour', 'transpose', 'ending'];

  // ---------------------------------------------------------------- a puzzle
  // { level, key, time, tempo, choices: [Piece], answer, distractors: [{ type, bar }], intro }
  function puzzle(seed, level) {
    const lv = LEVELS[level];
    const checks = {
      ...M.choiceChecks(),
      musical: (c) => {
        const p = musicProblems(c.melody.bars.flat().filter((e, i, all) => !(i && all[i - 1].tie) && !e.passing), c.melody.range[0], c.melody.range[1]);
        return p.length ? p[0] : null;
      },
      ranges: (c) => (c.choices.every((p) => p.bars.flat().every((e) => e.midi >= LO - 3 && e.midi <= HI + 2)) ? null : 'a choice leaves the staff'),
    };
    const made = M.generate(`${seed}`, (r) => {
      const mel = melody(r, level);
      if (!mel) return null;
      const used = new Set();
      const distractors = [];
      const versions = [];
      const types = Object.entries(lv.distractors);
      for (let t = 0; t < 40 && versions.length < lv.choices - 1; t++) {
        const type = r.weighted(types);
        const bar = type === 'ending' ? mel.bars.length - 1 : r.int(0, mel.bars.length - 1);
        const sig = `${type}:${bar}`;
        if (used.has(sig) || (type === 'ending' && distractors.some((d) => d.type === 'ending'))) continue;
        const v = DISTRACT[type](mel, r, bar);
        if (!v) continue;
        if (v.bars.flat().some((e) => e.rel < mel.range[0] - 1 || e.rel > mel.range[1] + 1)) continue;
        const piece = toPiece(v);
        // Each distractor differs from the answer and from the others, to the ear.
        const key = JSON.stringify(M.heardShape(piece));
        if (key === JSON.stringify(M.heardShape(toPiece(mel))) || versions.some((p) => JSON.stringify(M.heardShape(p)) === key)) continue;
        used.add(sig);
        distractors.push({ type, bar });
        versions.push(piece);
      }
      if (versions.length < lv.choices - 1) return null;
      const answerPiece = toPiece(mel);
      const order = r.shuffle([...Array(lv.choices).keys()]);
      const all = [answerPiece, ...versions];
      return {
        melody: mel,
        choices: order.map((i) => all[i]),
        answer: order.indexOf(0),
        distractors: order.filter((i) => i > 0).map((i) => distractors[i - 1]),
      };
    }, checks);
    const { melody: mel, choices, answer, distractors } = made;
    const home = homeOf(mel.key);
    const triad = [0, 2, 4].map((d) => pitchOf(mel.key, d).midi);
    const intro = lv.intro === 'arpeggio'
      ? [...triad.map((midi, i) => ({ at: i, dur: 1, midi })), { at: 3, dur: 2, midi: triad }]
      : lv.intro === 'chord' ? [{ at: 0, dur: 2, midi: triad }]
        : lv.intro === 'tonic' ? [{ at: 0, dur: 2, midi: triad[0] }] : [];
    void home;
    return { level, key: mel.key, time: mel.time, tempo: mel.tempo, choices, answer, distractors, intro };
  }

  const pickLine = (list, id) => list[M.hashText(`${id}:moral`) % list.length];
  function moralFor(distractors, id) {
    const types = distractors.map((d) => d.type).sort((a, b) => HARDNESS.indexOf(a) - HARDNESS.indexOf(b));
    const pool = M.hashText(`${id}:general`) % 5 === 0 ? MORALS.general : MORALS[types[0]];
    return pickLine(pool, id);
  }
  function explanationFor(distractors) {
    const parts = distractors.map((d) => WHAT[d.type](d.bar));
    return `Each wrong choice changed one thing: ${parts.length > 1 ? `${parts.slice(0, -1).join('; ')}; and ${parts.at(-1)}` : parts[0]}.`;
  }

  // The stored form of a puzzle, as in the bank and as Unlimited makes it: scores as text, the
  // answer hidden under the salt, and what the game needs to play and explain it.
  function stored(p, id) {
    return {
      level: p.level,
      key: [p.key.tonic, p.key.mode],
      time: p.time,
      tempo: p.tempo,
      intro: p.intro,
      maxAttempts: p.choices.length - 1,
      choices: p.choices.map(M.encode),
      k: M.hideAnswer(p.answer, p.choices.length, id, SALT),
      meta: { distractors: p.distractors.map((d) => `${d.type}:${d.bar + 1}`), features: features(p) },
      explanation: explanationFor(p.distractors),
      moral: moralFor(p.distractors, id),
    };
  }
  function features(p) {
    const f = new Set([`${p.choices[0].bars.length} bars`, M.timeName(p.time), `${M.keyName(p.key)}`]);
    for (const e of p.choices[p.answer].bars.flat()) {
      if (e.tie) f.add('tie');
      if (e.dur === 0.5) f.add('eighths');
      if ([1.5, 3].includes(e.dur)) f.add('dots');
      if (e.dur === 0.25) f.add('sixteenths');
      if (M.parsePitch(e.name).alter !== M.signatureAlter(p.key, e.name[0])) f.add('accidentals');
    }
    return [...f];
  }

  // Back from the stored form, for the browser.
  function load(s) {
    const key = M.makeKey(s.key[0], s.key[1]);
    return { key, time: s.time, tempo: s.tempo, choices: s.choices.map((t) => M.decode(t, { key, time: s.time, tempo: s.tempo })) };
  }
  const answerOf = (s, id) => M.revealAnswer(s.k, s.choices.length, id, SALT);

  // ---------------------------------------------------------------- Unlimited, on demand
  const UNLIMITED_SEED = 'earfables-unlimited-1';
  const levelOf = (n) => ((n - 1) % 7) + 1;
  const idOf = (n) => `ef-u-${n}`;
  const serialOf = (id) => { const m = /^ef-u-(\d+)$/.exec(id); return m ? Number(m[1]) : null; };
  function unlimited(n) {
    const id = idOf(n);
    const level = levelOf(n);
    return { id, serial: n, concept: 'melody', level, difficulty: level, puzzleVersion: GEN_VERSION, ...stored(puzzle(`${UNLIMITED_SEED}:${n}`, level), id) };
  }

  // Skills (FablesCore's Stats) group puzzles by the most distinctive thing in them to hear and
  // read, taken from each puzzle's features: the rarer, more telling ones first.
  const CONCEPTS = [
    ['compound', '6/8 time', (f) => f.includes('6/8')],
    ['ties', 'Ties', (f) => f.includes('tie')],
    ['accidentals', 'Accidentals', (f) => f.includes('accidentals')],
    ['minor', 'Minor keys', (f) => f.some((x) => / minor$/.test(x))],
    ['dots', 'Dotted rhythms', (f) => f.includes('dots')],
    ['eighths', 'Eighth notes', (f) => f.includes('eighths')],
    ['basics', 'Quarters and halves', () => true],
  ];
  const CONCEPT_LABELS = Object.fromEntries(CONCEPTS.map(([id, label]) => [id, label]));
  const conceptOf = (p) => (p?.meta?.features ? CONCEPTS.find(([, , has]) => has(p.meta.features))[0] : null);

  return { GEN_VERSION, LEVELS, LEVEL_NAMES, MORALS, CONCEPT_LABELS, conceptOf, melody, toPiece, puzzle, stored, load, answerOf, musicProblems, unlimited, levelOf, idOf, serialOf };
});
