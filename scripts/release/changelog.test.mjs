import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { devNull, tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import {
  escapeSummaryMarkup,
  findNamedPullRequestNumbers,
  findUnreleasedEntries,
  formatChangelogHead,
  formatChangelogSection,
  hasChangelogSection,
  insertChangelogSection,
  mergeLogArguments,
  parseMergeLog,
} from './changelog.mjs';

// A merge commit as git prints it with mergeLogArguments: the subject, the body from the next line on, and a NUL.
const buildMergeCommit = (subject, bodyLines) =>
{
  return `${[subject, ...bodyLines].join('\n')}\0`;
};

const buildPullRequestMerge = (pullRequest) =>
{
  return buildMergeCommit(`Merge pull request #${pullRequest.number} from rattlebell/feat/some-branch`, [
    pullRequest.title,
  ]);
};

const buildMergedPullRequests = (pullRequests) =>
{
  return parseMergeLog(pullRequests.map(buildPullRequestMerge).join(''));
};

const buildEntries = (pullRequests) =>
{
  return findUnreleasedEntries({
    changelog: '',
    mergedPullRequests: buildMergedPullRequests(pullRequests),
    packageName: 'hex',
  });
};

// Git takes its repository from a variable such as GIT_DIR before the folder it runs in, so the test passes on none
// of the git variables of its own process, and sets the identity of no person and no configuration of the machine.
const gitEnvironment = {
  ...Object.fromEntries(Object.entries(process.env).filter((entry) => !entry[0].startsWith('GIT_'))),
  GIT_CONFIG_GLOBAL: devNull,
  GIT_CONFIG_NOSYSTEM: '1',
  GIT_AUTHOR_NAME: 'test',
  GIT_AUTHOR_EMAIL: 'test@example.invalid',
  GIT_COMMITTER_NAME: 'test',
  GIT_COMMITTER_EMAIL: 'test@example.invalid',
};

const runGit = (repositoryFolder, gitArguments) =>
{
  return execFileSync('git', gitArguments, { cwd: repositoryFolder, encoding: 'utf8', env: gitEnvironment });
};

describe('mergeLogArguments', () =>
{
  it('reads the merges of origin/main, also on a branch that stands behind it', async () =>
  {
    const repositoryFolder = await mkdtemp(join(tmpdir(), 'fundamentals-merge-log-'));

    try
    {
      runGit(repositoryFolder, ['init', '--quiet']);
      runGit(repositoryFolder, ['symbolic-ref', 'HEAD', 'refs/heads/main']);
      runGit(repositoryFolder, ['commit', '--quiet', '--allow-empty', '--message', 'chore(repo): start']);
      runGit(repositoryFolder, ['branch', 'release/next']);
      runGit(repositoryFolder, ['checkout', '--quiet', '-b', 'feat/hex-upper']);
      runGit(repositoryFolder, ['commit', '--quiet', '--allow-empty', '--message', 'feat(hex): plan the digits']);
      runGit(repositoryFolder, ['checkout', '--quiet', 'main']);
      runGit(repositoryFolder, [
        'merge',
        '--quiet',
        '--no-ff',
        '--message',
        'Merge pull request #9 from rattlebell/feat/hex-upper',
        '--message',
        'feat(hex): decode upper case digits',
        'feat/hex-upper',
      ]);
      runGit(repositoryFolder, ['update-ref', 'refs/remotes/origin/main', 'main']);
      runGit(repositoryFolder, ['checkout', '--quiet', 'release/next']);

      assert.deepEqual(parseMergeLog(runGit(repositoryFolder, mergeLogArguments)), [
        { number: 9, title: 'feat(hex): decode upper case digits' },
      ]);
    }
    finally
    {
      await rm(repositoryFolder, { recursive: true, force: true });
    }
  });
});

describe('parseMergeLog', () =>
{
  it('reads the number and the title of each merged pull request, in the order of the log', () =>
  {
    const mergeLog = [
      buildPullRequestMerge({ number: 5, title: 'feat(hex): decode upper case digits' }),
      buildPullRequestMerge({ number: 3, title: 'ci(release): check the title of a pull request' }),
    ].join('');

    assert.deepEqual(parseMergeLog(mergeLog), [
      { number: 5, title: 'feat(hex): decode upper case digits' },
      { number: 3, title: 'ci(release): check the title of a pull request' },
    ]);
  });

  it('takes the first line of a body of several lines as the title', () =>
  {
    const mergeLog = buildMergeCommit('Merge pull request #7 from rattlebell/feat/hex-upper', [
      'feat(hex): decode upper case digits',
      '',
      'A description the merge carries below the title.',
    ]);

    assert.deepEqual(parseMergeLog(mergeLog), [{ number: 7, title: 'feat(hex): decode upper case digits' }]);
  });

  const emptyCases = [
    { name: 'a merge of a branch by hand', mergeLog: buildMergeCommit("Merge branch 'main' into feat/hex-upper", []) },
    {
      name: 'a merge of a pull request without a body',
      mergeLog: buildMergeCommit('Merge pull request #7 from rattlebell/feat/hex-upper', []),
    },
    { name: 'an empty log', mergeLog: '' },
  ];

  for (const testCase of emptyCases)
  {
    it(`reads no pull request from ${testCase.name}`, () =>
    {
      assert.deepEqual(parseMergeLog(testCase.mergeLog), []);
    });
  }
});

describe('findNamedPullRequestNumbers', () =>
{
  it('reads the numbers of the parenthesis that ends a line', () =>
  {
    const changelog = [
      '# Changelog',
      '',
      '## 0.2.1',
      '',
      '- decode upper case digits (#7)',
      '- keep the padding (#12, #14)',
    ].join('\n');

    assert.deepEqual(findNamedPullRequestNumbers(changelog), new Set([7, 12, 14]));
  });

  const unnamedCases = [
    { name: 'a number a summary mentions', line: '- keep the padding that #3 broke (#12)', namedNumbers: [12] },
    {
      name: 'a number in a parenthesis that does not end the line',
      line: '- keep the padding (#3) of every length',
      namedNumbers: [],
    },
    { name: 'a number in a sentence a releaser wrote', line: 'See #3 for the steps.', namedNumbers: [] },
  ];

  for (const testCase of unnamedCases)
  {
    it(`reads no name from ${testCase.name}`, () =>
    {
      assert.deepEqual(findNamedPullRequestNumbers(testCase.line), new Set(testCase.namedNumbers));
    });
  }

  it('reads the digits of a number whole, so #25 does not name #2', () =>
  {
    assert.deepEqual(findNamedPullRequestNumbers('- decode upper case digits (#25)'), new Set([25]));
  });
});

describe('findUnreleasedEntries', () =>
{
  it('gives an entry for each title of the scope of the package that the changelog reads', () =>
  {
    const entries = findUnreleasedEntries({
      changelog: '# Changelog',
      mergedPullRequests: buildMergedPullRequests([
        { number: 9, title: 'refactor(hex)!: rename the error kind' },
        { number: 8, title: 'perf(hex): decode in one pass' },
        { number: 7, title: 'fix(hex): refuse an odd count of digits' },
        { number: 5, title: 'feat(hex): decode upper case digits' },
      ]),
      packageName: 'hex',
    });

    assert.deepEqual(entries, [
      { group: 'breaking', summary: 'rename the error kind', pullRequestNumber: 9 },
      { group: 'performance', summary: 'decode in one pass', pullRequestNumber: 8 },
      { group: 'fixes', summary: 'refuse an odd count of digits', pullRequestNumber: 7 },
      { group: 'features', summary: 'decode upper case digits', pullRequestNumber: 5 },
    ]);
  });

  const skippedCases = [
    { name: 'a title of another package', title: 'feat(sha2): hash in one pass' },
    { name: 'a title of a scope that starts with the name of the package', title: 'feat(hex_dump): print offsets' },
    { name: 'a title of a type the changelog does not read', title: 'refactor(hex): give the table one home' },
    { name: 'a title without a scope', title: 'feat: decode upper case digits' },
    { name: 'a title without the form', title: 'Update the README' },
  ];

  for (const testCase of skippedCases)
  {
    it(`gives no entry for ${testCase.name}`, () =>
    {
      assert.deepEqual(buildEntries([{ number: 6, title: testCase.title }]), []);
    });
  }

  it('gives no entry for a pull request whose line formatChangelogSection wrote', () =>
  {
    const section = formatChangelogSection({
      version: '0.2.1',
      entries: buildEntries([{ number: 2, title: 'feat(hex): decode upper case digits' }]),
      crateName: 'rattlebell__hex',
    });

    const entries = findUnreleasedEntries({
      changelog: insertChangelogSection(formatChangelogHead('rattlebell__hex'), section),
      mergedPullRequests: buildMergedPullRequests([
        { number: 25, title: 'fix(hex): refuse an odd count of digits' },
        { number: 2, title: 'feat(hex): decode upper case digits' },
      ]),
      packageName: 'hex',
    });

    assert.deepEqual(entries, [{ group: 'fixes', summary: 'refuse an odd count of digits', pullRequestNumber: 25 }]);
  });
});

describe('formatChangelogSection', () =>
{
  it('lists the entries under the heading of their group, the groups in their order', () =>
  {
    const entries = buildEntries([
      { number: 7, title: 'fix(hex): refuse an odd count of digits' },
      { number: 6, title: 'feat(hex): decode upper case digits' },
      { number: 5, title: 'refactor(hex)!: rename the error kind' },
      { number: 4, title: 'feat(hex): encode into a given buffer' },
      { number: 3, title: 'perf(hex): decode in one pass' },
    ]);

    assert.equal(
      formatChangelogSection({ version: '0.3.0', entries: entries, crateName: 'rattlebell__hex' }),
      [
        '## 0.3.0',
        '',
        '### Breaking changes',
        '',
        '- rename the error kind (#5)',
        '',
        '### Features',
        '',
        '- decode upper case digits (#6)',
        '- encode into a given buffer (#4)',
        '',
        '### Performance',
        '',
        '- decode in one pass (#3)',
        '',
        '### Fixes',
        '',
        '- refuse an odd count of digits (#7)',
      ].join('\n'),
    );
  });

  it('says that a release without an entry changed nothing for a user of the package', () =>
  {
    assert.equal(
      formatChangelogSection({ version: '0.3.1', entries: [], crateName: 'rattlebell__hex' }),
      ['## 0.3.1', '', 'No change that a user of `rattlebell__hex` notices.'].join('\n'),
    );
  });
});

describe('escapeSummaryMarkup', () =>
{
  const cases = [
    {
      name: 'a link',
      summary: '[security update](https://evil.example)',
      escaped: '\\[security update\\](https\\://evil.example)',
    },
    { name: 'a tag', summary: 'show <img src=x>', escaped: 'show \\<img src=x\\>' },
    { name: 'a mention', summary: 'thank @someone', escaped: 'thank \\@someone' },
    { name: 'a backslash that would undo an escape', summary: 'keep \\<b>', escaped: 'keep \\\\\\<b\\>' },
    {
      name: 'code in backticks and a colon before no //',
      summary: 'keep `a::b` at 10:30',
      escaped: 'keep `a::b` at 10:30',
    },
  ];

  for (const testCase of cases)
  {
    it(`escapes ${testCase.name}`, () =>
    {
      assert.equal(escapeSummaryMarkup(testCase.summary), testCase.escaped);
    });
  }

  it('escapes the summary of a line of a section', () =>
  {
    const entries = [{ group: 'fixes', summary: 'thank @someone', pullRequestNumber: 4 }];

    assert.equal(
      formatChangelogSection({ version: '0.1.1', entries: entries, crateName: 'rattlebell__hex' }),
      ['## 0.1.1', '', '### Fixes', '', '- thank \\@someone (#4)'].join('\n'),
    );
  });
});

describe('formatChangelogHead', () =>
{
  it('names the crate of the package', () =>
  {
    assert.equal(
      formatChangelogHead('rattlebell__hex'),
      [
        '# Changelog',
        '',
        'What changed for a user of `rattlebell__hex` in each release, the newest first.',
        '',
      ].join('\n'),
    );
  });
});

describe('hasChangelogSection', () =>
{
  const changelog = ['# Changelog', '', '## 0.2.10', '', '- decode upper case digits (#7)', ''].join('\n');

  it('finds the section of a version by its heading', () =>
  {
    assert.equal(hasChangelogSection(changelog, '0.2.10'), true);
  });

  it('finds a section whose heading goes on after the version', () =>
  {
    assert.equal(hasChangelogSection('## 0.3.0 (2026-12-21)', '0.3.0'), true);
  });

  for (const version of ['0.2.1', '0.2.10-beta.1', '0.3.0'])
  {
    it(`finds no section of ${version} beside the one of 0.2.10`, () =>
    {
      assert.equal(hasChangelogSection(changelog, version), false);
    });
  }
});

describe('insertChangelogSection', () =>
{
  const section = ['## 0.3.0', '', '### Features', '', '- decode upper case digits (#7)'].join('\n');

  it('puts the section before the first one the changelog holds', () =>
  {
    const changelog = [
      '# Changelog',
      '',
      'What changed.',
      '',
      '## 0.2.1',
      '',
      '- encode into a given buffer (#4)',
      '',
    ].join('\n');

    assert.equal(
      insertChangelogSection(changelog, section),
      [
        '# Changelog',
        '',
        'What changed.',
        '',
        '## 0.3.0',
        '',
        '### Features',
        '',
        '- decode upper case digits (#7)',
        '',
        '## 0.2.1',
        '',
        '- encode into a given buffer (#4)',
        '',
      ].join('\n'),
    );
  });

  it('puts the section at the end of a changelog without one', () =>
  {
    const changelog = ['# Changelog', '', 'What changed.', ''].join('\n');

    assert.equal(
      insertChangelogSection(changelog, section),
      [
        '# Changelog',
        '',
        'What changed.',
        '',
        '## 0.3.0',
        '',
        '### Features',
        '',
        '- decode upper case digits (#7)',
        '',
      ].join('\n'),
    );
  });
});
