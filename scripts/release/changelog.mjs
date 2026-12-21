import { parsePullRequestTitle, summaryMarkupPattern } from './pull-request-title.mjs';

// The groups in the order a section lists them. A breaking title goes to the group without a type, whatever its
// type, and a type no group names gives no entry.
const changelogGroups = [
  { name: 'breaking', heading: 'Breaking changes', type: null },
  { name: 'features', heading: 'Features', type: 'feat' },
  { name: 'performance', heading: 'Performance', type: 'perf' },
  { name: 'fixes', heading: 'Fixes', type: 'fix' },
];

const SECTION_HEADING_PREFIX = '## ';

// The merges of main as the checkout last fetched it, not those of HEAD: a release branch may stand behind main, and
// a pull request that merged since is part of the release all the same. -z ends each commit with a NUL, and %s%n%b
// prints its subject and, from the next line on, its body.
export const mergeLogArguments = ['log', '-z', '--first-parent', '--merges', '--format=%s%n%b', 'origin/main'];

const mergeSubjectPattern = /^Merge pull request #(?<number>[0-9]+) from \S+$/u;

// How a line of a section names its pull requests, as the parenthesis that ends it: formatNamedNumber writes the one
// of an entry, and the pattern reads it, and the list a releaser writes where one line takes up several pull
// requests, such as (#12, #14).
const namedNumbersPattern = /\((?<numbers>#[0-9]+(?:, #[0-9]+)*)\)$/u;

const formatNamedNumber = (pullRequestNumber) =>
{
  return `(#${pullRequestNumber})`;
};

// GitHub writes the title of a pull request as the first line of the body of its merge commit.
const parseMergeCommit = (commit) =>
{
  const lines = commit.split('\n');
  const numberText = mergeSubjectPattern.exec(lines[0])?.groups.number;
  const title = lines[1];

  if (numberText === undefined || title === undefined || title === '')
  {
    return null;
  }

  return { number: Number(numberText), title: title };
};

// mergeLog is the output of git with mergeLogArguments.
export const parseMergeLog = (mergeLog) =>
{
  return mergeLog.split('\0').flatMap((commit) =>
  {
    const mergedPullRequest = parseMergeCommit(commit);

    return mergedPullRequest === null ? [] : [mergedPullRequest];
  });
};

// A #<number> outside the parenthesis that ends a line names none, so a pull request that only a summary mentions
// still gets its own entry.
export const findNamedPullRequestNumbers = (changelog) =>
{
  const numbers = changelog.split('\n').flatMap((line) =>
  {
    const numbersText = namedNumbersPattern.exec(line)?.groups.numbers ?? '';

    return Array.from(numbersText.matchAll(/[0-9]+/gu), (match) => Number(match[0]));
  });

  return new Set(numbers);
};

const findChangelogGroup = (title) =>
{
  const group = title.isBreaking
    ? changelogGroups.find((candidate) => candidate.type === null)
    : changelogGroups.find((candidate) => candidate.type === title.type);

  return group?.name ?? null;
};

const toChangelogEntry = (params) =>
{
  const parse = parsePullRequestTitle(params.mergedPullRequest.title);

  if (!parse.isAccepted || parse.title.scope !== params.packageName)
  {
    return null;
  }

  const group = findChangelogGroup(parse.title);

  if (group === null)
  {
    return null;
  }

  return { group: group, summary: parse.title.summary, pullRequestNumber: params.mergedPullRequest.number };
};

// The merged pull requests of the package that the changelog does not name yet.
export const findUnreleasedEntries = (params) =>
{
  const namedNumbers = findNamedPullRequestNumbers(params.changelog);

  return params.mergedPullRequests.flatMap((mergedPullRequest) =>
  {
    const entry = namedNumbers.has(mergedPullRequest.number)
      ? null
      : toChangelogEntry({ mergedPullRequest: mergedPullRequest, packageName: params.packageName });

    return entry === null ? [] : [entry];
  });
};

// The text of a changelog that holds no section yet.
export const formatChangelogHead = (crateName) =>
{
  return [
    '# Changelog',
    '',
    `What changed for a user of \`${crateName}\` in each release, the newest first.`,
    '',
  ].join('\n');
};

const formatSectionHeading = (version) =>
{
  return `${SECTION_HEADING_PREFIX}${version}`;
};

// The writer also reads a title that never passed the check of its pull request, so it escapes what the check
// refuses, and the backslash, which would undo an escape.
export const escapeSummaryMarkup = (summary) =>
{
  return summary.replace(/\\/gu, '\\\\').replace(summaryMarkupPattern, '\\$&');
};

// Ends without a line break.
export const formatChangelogSection = (params) =>
{
  const heading = formatSectionHeading(params.version);

  if (params.entries.length === 0)
  {
    return [heading, `No change that a user of \`${params.crateName}\` notices.`].join('\n\n');
  }

  const groupBlocks = changelogGroups.flatMap((group) =>
  {
    const lines = params.entries
      .filter((entry) => entry.group === group.name)
      .map((entry) => `- ${escapeSummaryMarkup(entry.summary)} ${formatNamedNumber(entry.pullRequestNumber)}`);

    return lines.length === 0 ? [] : [`### ${group.heading}`, lines.join('\n')];
  });

  return [heading, ...groupBlocks].join('\n\n');
};

// A heading may go on after its version, such as with the date a releaser adds by hand.
export const hasChangelogSection = (changelog, version) =>
{
  const heading = formatSectionHeading(version);

  return changelog.split('\n').some((line) => line === heading || line.startsWith(`${heading} `));
};

// The newest section stands first: before the first section the changelog holds, else at its end.
export const insertChangelogSection = (changelog, section) =>
{
  const lines = changelog.split('\n');
  const firstSectionIndex = lines.findIndex((line) => line.startsWith(SECTION_HEADING_PREFIX));

  if (firstSectionIndex === -1)
  {
    return [changelog.trimEnd(), '', section, ''].join('\n');
  }

  return [...lines.slice(0, firstSectionIndex), section, '', ...lines.slice(firstSectionIndex)].join('\n');
};
