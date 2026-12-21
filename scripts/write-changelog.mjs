import {
  findUnreleasedEntries,
  formatChangelogHead,
  formatChangelogSection,
  hasChangelogSection,
  insertChangelogSection,
} from './release/changelog.mjs';
import { loadChangelog, loadManifest, loadMergedPullRequests, saveChangelog } from './release/checkout.mjs';

const refuse = (message) =>
{
  console.error(`write-changelog.mjs: ${message}`);
  process.exit(1);
};

if (process.argv.length !== 3)
{
  refuse('usage: node scripts/write-changelog.mjs <name>, with the folder name of the package');
}

const packageName = process.argv[2];

// The rule of a package folder, as scripts/check-tag.sh holds it; it also keeps the paths below inside packages/.
if (!/^[a-z0-9_]+$/u.test(packageName))
{
  refuse(`${packageName} names no package folder: <name> takes a-z, 0-9 and _ only`);
}

const manifest = await loadManifest(packageName);

if (manifest === null)
{
  refuse(`packages/${packageName}/rattlebell.json does not exist`);
}

const changelogPath = `packages/${packageName}/CHANGELOG.md`;
const changelog = (await loadChangelog(packageName)) ?? formatChangelogHead(manifest.name);
const entries = findUnreleasedEntries({
  changelog: changelog,
  mergedPullRequests: loadMergedPullRequests(),
  packageName: packageName,
});
const section = formatChangelogSection({ version: manifest.version, entries: entries, crateName: manifest.name });

if (!hasChangelogSection(changelog, manifest.version))
{
  console.log(section);
  await saveChangelog(packageName, insertChangelogSection(changelog, section));
}
else if (entries.length === 0)
{
  console.log(
    `${changelogPath} holds the section of ${manifest.version} and names every merged pull request of the package the changelog reads, so nothing was written.`,
  );
}
else
{
  console.log(section);
  console.log('');
  console.log(
    `${changelogPath} already holds the section of ${manifest.version}, so nothing was written. Above stands what it does not name yet: copy those lines by hand.`,
  );
  process.exitCode = 1;
}
