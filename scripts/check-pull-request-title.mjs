import { formatPullRequestTitleFailure, parsePullRequestTitle } from './release/pull-request-title.mjs';

if (process.argv.length !== 3)
{
  throw new Error('Run it as node scripts/check-pull-request-title.mjs <title>.');
}

const parse = parsePullRequestTitle(process.argv[2]);

if (!parse.isAccepted)
{
  console.log(`::error::${formatPullRequestTitleFailure(parse.failure)}`);
  process.exitCode = 1;
}
