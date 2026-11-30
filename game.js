// EarFables: hear a melody, pick the score that matches. Built on FablesCore: this file supplies
// the settings, the drawing of each puzzle (with the core's music pick-the-score cards) and the
// checker. The melodies come from gen/ear.js, which also makes Unlimited puzzles on demand.

(function () {
  const G = window.EarFablesGen;
  const M = window.FablesMusic;
  const loaded = new Map();
  const load = (puzzle) => {
    if (!loaded.has(puzzle.id)) loaded.set(puzzle.id, G.load(puzzle));
    return loaded.get(puzzle.id);
  };
  const answerOf = (puzzle) => G.answerOf(puzzle, puzzle.of ?? puzzle.id);
  const listens = (puzzle) => M.listensFor(puzzle.id);
  const times = (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);

  Fables.start({
    game: {
      id: 'earfables',
      name: 'EarFables',
      tagline: 'Hear the tune, find the score',
      icon: 'icons/icon.svg',
      color: '#15803d',
      colorDark: '#86efac',
      year: 2026,
      maxAttempts: 4,
      url: 'https://collegeville.github.io/EarFables/',
      feedbackUrl: 'https://github.com/Collegeville/EarFables/issues/new?title=Puzzle%20{id}%20({serial})', // problem reports, from every puzzle
      version: window.EARFABLES_BANK.version, // stamped by the publish; none when opened from disk
      levelLabels: G.LEVEL_NAMES,
      // Skills in Stats, and Unlimited's heading (every Unlimited puzzle's concept is 'melody').
      conceptLabels: { ...G.CONCEPT_LABELS, melody: 'Melody' },
      help: `
        <h2>How to play</h2>
        <p>Press <strong>Play</strong> to hear a short melody. Below it are a few scores. One of them is the melody you heard; each of the others changes one thing. Choose the score that matches and press <strong>Check</strong>.</p>
        <ul>
          <li>Listen as often as you like. Fewer listens is better, and your count shows in your result.</li>
          <li>A wrong guess rules that score out, and you can try again. You have one try fewer than there are scores, so the last one is never a free win.</li>
          <li>Before the tune, a short sound tells you the key: a chord early in the week, just the home note on Saturday. On Sunday you hear only the count-in.</li>
          <li>After you finish, you can hear every choice and turn on <strong>Show each note as it plays</strong> to see how the wrong ones differ.</li>
        </ul>
        <p>Keyboard: <kbd>Space</kbd> plays or replays, <kbd>1</kbd> to <kbd>5</kbd> or the arrow keys choose a score, <kbd>Enter</kbd> checks.</p>
        <p>The week climbs: Monday is four bars in C major, moving by step, with three scores. Each day adds keys, meters, rhythms and leaps, and Saturday brings eight bars, minor keys and five scores. Sunday is the capstone: any key, 6/8 time, ties and chromatic notes.</p>
        <p>Every melody is generated, never taken from a real song, and every puzzle is checked by machine: exactly one score matches, every wrong score sounds different from the answer and from the others, and the notation is standard.</p>`,
      about: `
        <h2>Why these puzzles</h2>
        <p>EarFables is a daily puzzle about connecting what you hear with what is written. You hear a short melody and pick its score from a few that differ in one note, one rhythm or one bar.</p>
        <h2>Why now</h2>
        <p>AI can now write, arrange and transcribe music in seconds. Whether a score says what the music does is still a judgment someone has to make, by ear and by eye. Musicians who hear what they read, and read what they hear, can check that work and correct it.</p>
        <p>Contour first, then intervals.</p>
        <h2>What you'll learn</h2>
        <ol>
          <li><strong>Contour:</strong> the shape of a tune, up, down or level, and how it looks on the staff.</li>
          <li><strong>Intervals:</strong> steps and leaps, from the second to the octave, by sound and by sight.</li>
          <li><strong>Rhythm:</strong> note values, dots and ties, heard against the beat.</li>
          <li><strong>Keys and meters:</strong> major and minor, key signatures, and 2/4, 3/4, 4/4 and 6/8.</li>
          <li><strong>Phrases:</strong> how tunes repeat and answer themselves, and how they come home.</li>
        </ol>
        <h2>You need to hear it</h2>
        <p>EarFables is a listening game. A player who can't hear the audio can't play it, and there is no way around that which would not give the answer away. The scores themselves are described in words for screen readers once a puzzle is finished.</p>`,
    },

    bank: window.EARFABLES_BANK,

    // Skills in Stats: each puzzle's most distinctive feature (gen).
    conceptOf: G.conceptOf,

    unlimitedGenerator: {
      levels: [1, 2, 3, 4, 5, 6, 7],
      levelOf: G.levelOf,
      idOf: G.idOf,
      serialOf: G.serialOf,
      make: G.unlimited,
    },

    render(puzzle, area, play) {
      const p = load(puzzle);
      const answer = answerOf(puzzle);
      M.pickTheScore(area, {
        id: puzzle.id,
        choices: p.choices,
        piece: p.choices[answer],
        answer,
        play,
        sound: { voice: 'piano', countIn: true, intro: puzzle.intro },
        prompt: 'Listen, then choose the score that matches the melody.',
      });
    },

    check(puzzle, answer) {
      return answer === answerOf(puzzle) ? { correct: true, mark: 'hit' } : { correct: false, mark: 'miss' };
    },

    resultNote(puzzle, { screen }) {
      const n = listens(puzzle);
      return [
        Fables.el('p', { class: 'ef-listens' }, n ? `You listened ${times(n)}.` : 'You answered without listening.'),
        screen === 'results' && Fables.el('p', { class: 'ef-hear' }, 'Open the puzzle to hear each choice and how it differs.'),
      ].filter(Boolean);
    },

    shareNote(puzzle) {
      const n = listens(puzzle);
      return `🎧 ${n}`;
    },
  });
})();
