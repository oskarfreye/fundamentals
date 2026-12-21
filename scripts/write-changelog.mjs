import {
  findUnreleasedEntries,
  formatChangelogHead,
  formatChangelogSection,
  hasChangelogSection,
  insertChangelogSection,
} from './release/changelog.mjs';
import { loadChangelog, loadManifestVersion, loadMergedPullRequests, saveChangelog } from './release/checkout.mjs';

if (process.argv.length !== 3)
{
  throw new Error('Run it as node scripts/write-changelog.mjs <name>, with the folder name of the package.');
}

const packageName = process.argv[2];
const changelogPath = `packages/${packageName}/CHANGELOG.md`;
const version = await loadManifestVersion(packageName);
const changelog = (await loadChangelog(packageName)) ?? formatChangelogHead(packageName);
const entries = findUnreleasedEntries({
  changelog: changelog,
  mergedPullRequests: loadMergedPullRequests(),
  packageName: packageName,
});
const section = formatChangelogSection({ version: version, entries: entries, packageName: packageName });

if (!hasChangelogSection(changelog, version))
{
  console.log(section);
  await saveChangelog(packageName, insertChangelogSection(changelog, section));
}
else if (entries.length === 0)
{
  console.log(
    `${changelogPath} holds the section of ${version} and names every merged pull request of the package the changelog reads, so nothing was written.`,
  );
}
else
{
  console.log(section);
  console.log('');
  console.log(
    `${changelogPath} already holds the section of ${version}, so nothing was written. Above stands what it does not name yet: copy those lines by hand.`,
  );
  process.exitCode = 1;
}
