/**
 * Which folder of src/ may import from which. This is the architecture written as
 * data. Changing it is a design decision, so record the reason in docs/technical.md.
 */
import { posix } from 'node:path';
import { parseSync } from 'vite';

interface Rule {
  /** Other folders of src/ it may import from. Its own folder is always allowed. */
  folders: readonly string[];
  /** Packages it may import. */
  packages: readonly string[];
  /** If set, imports from other folders must go through these files. */
  entry?: readonly string[];
}

const RULES: Readonly<Record<string, Rule>> = {
  content: { folders: [], packages: [] },
  sim: { folders: ['content'], packages: [], entry: ['index.ts'] },
  storage: { folders: ['sim'], packages: [], entry: ['index.ts'] },
  words: { folders: ['sim', 'content'], packages: [], entry: ['index.ts'] },
  techart: { folders: ['content'], packages: ['three'] },
  models: { folders: ['techart'], packages: ['three'] },
  render: { folders: ['sim', 'content', 'models', 'techart'], packages: ['three'], entry: ['index.ts'] },
  interface: { folders: ['sim', 'content', 'models', 'render', 'storage', 'words'], packages: [], entry: ['index.ts'] },
  audio: { folders: ['sim', 'content', 'words'], packages: [], entry: ['index.ts'] },
  app: { folders: ['sim', 'content', 'render', 'interface', 'audio', 'storage', 'words'], packages: [] },
  dev: {
    folders: ['sim', 'content', 'models', 'techart', 'render', 'interface', 'audio', 'storage', 'words', 'app'],
    packages: ['three'],
  },
};

/** The one file that may load src/dev, behind a check that a production build removes. */
const DEV_LOADER = 'src/app/main.ts';

/** Would make two runs of the same commands differ, or reach around the type checks. */
const BANNED_IN_SIM: readonly [RegExp, string][] = [
  [/\bMath\s*\.\s*random\b/, 'Math.random (use nextRandom)'],
  [/\bDate\b/, 'Date (count ticks instead)'],
  [/\bperformance\b/, 'performance (count ticks instead)'],
  [/\bglobalThis\b/, 'globalThis'],
  [/\bIntl\b|\btoLocale\w*String\b|\blocaleCompare\b/, 'locale-dependent functions'],
];
/** Browsers round these differently in the last digit, which would part two runs for good. */
const INEXACT = /\bMath\s*\.\s*(a?(sin|cos|tan)h?|atan2|exp|expm1|log(10|1p|2)?|pow|hypot|cbrt)\b|\*\*/;
/** Geometry may use them, because the rules compare it with a margin and never save it. */
const MAY_BE_INEXACT = 'src/sim/path.ts';
const BANNED_COMMENTS = /@ts-(ignore|expect-error|nocheck)|<reference\s/;

/** Returns every rule that one source file breaks. `file` is relative to the repository root. */
export function findViolations(file: string, code: string): string[] {
  const folder = file.split('/')[1] ?? '';
  const isTest = file.endsWith('.test.ts');
  const rule = RULES[folder];
  if (!file.startsWith('src/') || !rule) return [`${file}: src/${folder} has no rule in scripts/lib/boundaries.ts`];

  const { module, comments, errors } = parseSync(file, code);
  if (errors.length > 0) return [`${file}: ${errors[0]?.message ?? 'does not parse'}`];

  const violations: string[] = [];
  const report = (text: string) => violations.push(`${file}: ${text}`);

  const fixed = [
    ...module.staticImports.map((i) => i.moduleRequest.value),
    ...module.staticExports.flatMap((e) => e.entries.flatMap((x) => x.moduleRequest?.value ?? [])),
  ];
  const dynamic = module.dynamicImports.map(({ moduleRequest: { start, end } }) => {
    const literal = /^(['"`])([^'"`$]*)\1$/.exec(code.slice(start, end));
    return literal?.[2] ?? null;
  });

  for (const specifier of new Set([...fixed, ...dynamic])) {
    if (specifier === null) {
      report('import() needs a plain string, so that it can be checked');
      continue;
    }
    if (!specifier.startsWith('.')) {
      const name = specifier.split('/')[0] ?? specifier;
      if (isTest && name === 'vitest') continue;
      if (!rule.packages.includes(name)) report(`src/${folder} may not import the package "${specifier}"`);
      continue;
    }
    const target = posix.join(posix.dirname(file), specifier);
    const [root, targetFolder = '', ...rest] = target.split('/');
    if (root === 'src' && targetFolder === folder) continue;
    if (targetFolder === 'dev' && file === DEV_LOADER && !fixed.includes(specifier)) continue;
    if (root !== 'src' || !rule.folders.includes(targetFolder)) {
      report(`src/${folder} may not import from ${root === 'src' ? `src/${targetFolder}` : target}`);
      continue;
    }
    const entry = RULES[targetFolder]?.entry;
    if (entry && folder !== 'dev' && !entry.includes(rest.join('/'))) {
      report(`import src/${targetFolder} through ${entry.join(' or ')}, not ${rest.join('/')}`);
    }
  }

  if ((folder === 'sim' || folder === 'content') && !isTest) {
    const bare = blank(code, comments);
    for (const [pattern, name] of BANNED_IN_SIM) if (pattern.test(bare)) report(`may not use ${name}`);
    if (file !== MAY_BE_INEXACT && INEXACT.test(bare)) report('may not use functions that browsers round differently');
    if (comments.some((c) => BANNED_COMMENTS.test(c.value))) report('may not switch off type checks');
  }
  return violations;
}

/** The code with its comments replaced by spaces. */
function blank(code: string, comments: readonly { start: number; end: number }[]): string {
  let result = code;
  for (const { start, end } of comments) {
    result = result.slice(0, start) + ' '.repeat(end - start) + result.slice(end);
  }
  return result;
}
