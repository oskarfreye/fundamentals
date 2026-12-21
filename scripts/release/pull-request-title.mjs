const pullRequestTitleTypes = [
  'feat',
  'fix',
  'perf',
  'refactor',
  'test',
  'ci',
  'chore',
  'docs',
  'build',
  'style',
  'revert',
  'release',
];

// Exactly one scope: the changelog of a package takes a title by its scope, so a list such as hex,sha2 has no form
// here. A scope admits what a package folder admits, and the hyphen of a part such as node-24.
const titlePattern = /^(?<type>[a-z]+)(?:\((?<scope>[a-z0-9_-]+)\))?(?<breaking>!)?: (?<summary>\S.*)$/u;

// Gives { isAccepted: true, title: { type, scope, isBreaking, summary } }, or { isAccepted: false, failure } with
// the failure 'not-conventional', 'type-unknown', or 'scope-missing'.
export const parsePullRequestTitle = (title) =>
{
  const groups = titlePattern.exec(title)?.groups ?? {};

  if (groups.type === undefined || groups.summary === undefined)
  {
    return { isAccepted: false, failure: 'not-conventional' };
  }

  if (!pullRequestTitleTypes.includes(groups.type))
  {
    return { isAccepted: false, failure: 'type-unknown' };
  }

  if (groups.scope === undefined)
  {
    return { isAccepted: false, failure: 'scope-missing' };
  }

  return {
    isAccepted: true,
    title: {
      type: groups.type,
      scope: groups.scope,
      isBreaking: groups.breaking !== undefined,
      summary: groups.summary,
    },
  };
};

export const formatPullRequestTitleFailure = (failure) =>
{
  switch (failure)
  {
    case 'not-conventional':
      return 'The title is no Conventional Commit of the form <type>(<scope>): <summary> with one scope in lower case, such as fix(hex): refuse an odd count of digits.';
    case 'type-unknown':
      return `The type of the title is none of ${pullRequestTitleTypes.join(', ')}.`;
    case 'scope-missing':
      return 'The title names no scope: write <type>(<scope>): <summary>, with the name of the package as the scope when a user of that package notices the change, else with the part the change works on, such as ci, release, or tests.';
    default:
      throw new Error(`No text for the failure ${failure}.`);
  }
};
