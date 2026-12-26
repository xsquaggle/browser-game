/**
 * What a new player learns, on notes that the conductor passes on. The conductor knows that the train stands still, and
 * must not be overheard, so nobody says any of this aloud. `todo` is what to do, or what is so, in six words at most.
 * `why` has sixteen, and must be true at the moment at which the note is shown. See docs/voice.md.
 */
export interface Lesson {
  /** When it is shown. For whoever wires it up, not for the player. */
  readonly when: string;
  readonly todo: string;
  readonly why: string;
}

/** The first shift, in the order in which it is taught. */
export const lessons = {
  crank: {
    when: 'In the carriage, a few seconds after the game has begun, while nothing has moved.',
    todo: 'Turn the crank.',
    why: 'Hold the red knob and pull it all the way round.',
  },
  works: {
    when: 'The camera has drawn back, until the first machine can be paid for.',
    todo: 'The train never moves.',
    why: 'You make country go past it. The passengers think they are travelling, and pay.',
  },
  crimper: {
    when: 'The crane holds out the Crimper.',
    todo: 'Put it where the light falls.',
    why: 'Press to set it down. It folds blank ground into hills.',
  },
  hills: {
    when: 'The Crimper stands, and the second machine cannot be paid for yet.',
    todo: 'There goes your first hill.',
    why: 'Ground comes off the roll, and passes every machine on its way to the train.',
  },
  flocker: {
    when: 'The crane holds out the Flocker.',
    todo: 'Put this one nearer the train.',
    why: 'It lays grass on the hills, so it has to come after them.',
  },
  follow: {
    when: 'The first green hill is on its way to the window.',
    todo: 'Follow this hill to the window.',
    why: 'They pay when it goes past them, and not before.',
  },
  ticket: {
    when: 'The first green hill has been paid for, and the tickets lie on the page.',
    todo: 'Point at a ticket.',
    why: 'Every section of land earns one. It says what they paid, and why.',
  },
  seat: {
    when: 'The player has read a ticket.',
    todo: 'Take a seat.',
    why: 'See what they are paying for.',
  },
  back: {
    when: 'The player has taken that seat.',
    todo: 'Back to work when you like.',
    why: 'This window is all they ever see, and all they ever pay for.',
  },
  save: {
    when: 'The Shepherd cannot be paid for yet.',
    todo: 'Save up for the Shepherd.',
    why: 'Its ticket turns red as soon as you can pay.',
  },
  fetch: {
    when: 'The Shepherd can be paid for.',
    todo: 'Fetch the Shepherd.',
    why: 'Red means that you can pay. This brings it here.',
  },
  shepherd: {
    when: 'The Shepherd has been delivered, and stands nowhere yet.',
    todo: 'Put it after the Flocker.',
    why: 'Sheep need grass to stand on.',
  },
  repeat: {
    when: 'Two sections in a row looked the same, and the peg drums cannot be paid for yet.',
    todo: 'A torn ticket is a repeat.',
    why: 'The same view twice running pays half.',
  },
  drums: {
    when: 'The peg drums can be paid for.',
    todo: 'Buy the peg drums.',
    why: 'They let a machine rest, so that not every view is the same.',
  },
  peg: {
    when: 'The peg drums are there, and every peg is still in.',
    todo: 'Take out one Crimper peg.',
    why: 'Each column is one section of land. No peg, no hill.',
  },
  turns: {
    when: 'A peg is out, and some neighbouring columns are still the same.',
    todo: 'Make the views take turns.',
    why: 'No section should look like the one before it. Still alike: {n} of 8.',
  },
  change: {
    when: 'No two neighbouring columns are the same any more, but the window has not seen that yet.',
    todo: 'Your change is on its way.',
    why: 'It reaches the window in {n} seconds.',
  },
  rest: {
    when: 'The first section that was made differently has passed the window.',
    todo: 'The rest is yours.',
    why: 'Keep the views different. Their tickets say Nearly, and one day they will want to arrive.',
  },
} as const satisfies Record<string, Lesson>;

/** One note each, the first time that it matters. */
export const laterLessons = {
  muddle: {
    when: 'A section with three things or more on its grass has passed the window.',
    todo: 'Two things make a view.',
    why: 'A third spoils it. Above the muddled ticket, let one of the machines rest.',
  },
  slow: {
    when: 'A machine has missed cells for a while. {name} is the machine.',
    todo: 'The {name} cannot keep up.',
    why: 'A bitten peg is an unfinished section. Buy another, take out pegs, or run slower.',
  },
  faster: {
    when: 'The land goes faster than it ever could upstairs, for the first time.',
    todo: 'Faster is not always more.',
    why: 'Everything has less time, machines to work and trees to hold. More machines make it pay.',
  },
  steam: {
    when: 'All the steam is in use, and a larger boiler is on offer.',
    todo: 'The steam is used up.',
    why: 'Every machine takes one measure. A larger boiler has room for more machines.',
  },
  downstairs: {
    when: 'The Undercroft is open, and nothing stands down there.',
    todo: 'Drag the Crimper downstairs.',
    why: 'It costs nothing, and leaves room up here. Grass and sheep can stay.',
  },
  blank: {
    when: 'Something has been moved downstairs, and the ground between there and the window is still blank.',
    todo: 'New land is on its way.',
    why: 'You moved downstairs, so blank ground goes past first. It takes {n} seconds.',
  },
  shaft: {
    when: 'A shaft may be set to fast, and none is.',
    todo: 'Pull the lever of a shaft.',
    why: 'Every machine in that row then works twice as fast.',
  },
  lap: {
    when: 'After the splice, places that look as they did last time have begun to pass.',
    todo: 'Change the pegs every lap.',
    why: 'They remember. The same view in the same place pays half.',
  },
} as const satisfies Record<string, Lesson>;

export type LessonId = keyof typeof lessons | keyof typeof laterLessons;

/** Between lessons: what the player is saving for, and what it is good for. */
export const prospects = {
  next: 'Next: {name}',
  why: {
    shepherd: 'Sheep, for the hills.',
    'peg-drums': 'They let a machine rest.',
    planter: 'Trees, for a third kind of view.',
    undercroft: 'Room for many more machines.',
    'village-press': 'Houses. They pay best, and take longest to hold.',
    'mountain-strip': 'Behind any view, they raise its fare.',
  } as Readonly<Record<string, string>>,
} as const;

export const lessonCard = {
  from: 'From the conductor',
  skip: 'Skip the lessons',
  /** What is said when they have been skipped. */
  skipped: 'They are in the menu, under Lessons.',
  /** For the cross on a later note. */
  putAway: 'Put away',
} as const;

/** The page in the menu on which all of them can be read again. */
export const lessonPage = {
  title: 'Lessons',
  first: 'The first shift',
  later: 'Later on',
  /** In place of what has not come up yet. */
  notYet: 'More when it matters',
  again: 'Show the lessons again',
  shown: 'They begin with the next journey',
  /** In a note that names a machine, where it means any of them. */
  anyMachine: 'machine',
} as const;
