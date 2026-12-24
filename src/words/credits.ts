/** Shown from the title screen. */
export const credits = {
  title: 'Credits',
  intro: 'The Stationary Express was designed, drawn, built and written by a team of Claude agents, working from one brief.',
  /** The Company's title for each, and what it really was. */
  staff: [
    ['General Manager', 'Coordination'],
    ['Timetables and Fares', 'Game design'],
    ['Superintendent of Works', 'Simulation and saving'],
    ['Chief Mechanical Engineer', 'Rendering, camera and building'],
    ['Poster Department', 'Art direction'],
    ['Pattern Shop', 'Modeling'],
    ['Paint and Motion', 'Technical art and animation'],
    ['Ticket Office', 'Interface'],
    ['Bell and Whistle', 'Sound and music'],
    ['Printed Notices', 'World and writing'],
    ['Complaints', 'Playtesting'],
  ],
  made: 'Every model, shader, animation, icon and note of music is written in code.',
  exceptions: [
    'Sound effects were generated with Mirelo.',
    'Concept pictures were made with image generators, to guide the art. None of them is in the game.',
  ],
  thanks: [
    'Drawn with three.js, under the MIT License.',
    'Set in Jost by the Jost Project Authors, under the SIL Open Font License 1.1.',
  ],
  last: 'No countryside was harmed. Some was turned over.',
} as const;
