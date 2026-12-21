import {
  findUnreleasedChanges,
  formatChangelogHead,
  formatChangelogSection,
  hasChangelogSection,
  insertChangelogSection,
} from './release/changelog.mjs';
import { loadChangelog, loadManifest, loadMergedPullRequests, saveChangelog } from './release/checkout.mjs';

const refuse = (message) =>
{
  console.error(`write-changelog.mjs: ${message}`);
  process.exitCode = 1;
};

const formatManifestFailure = (packageName, failure) =>
{
  switch (failure)
  {
    case 'manifest-missing':
      return `packages/${packageName}/rattlebell.json does not exist`;
    case 'manifest-malformed':
      return `packages/${packageName}/rattlebell.json is no JSON object with a name and a version`;
    default:
      throw new Error(`No text for the failure ${failure}.`);
  }
};

const writeChangelog = async () =>
{
  if (process.argv.length !== 3)
  {
    refuse('usage: node scripts/write-changelog.mjs <name>, with the folder name of the package');

    return;
  }

  const packageName = process.argv[2];

  // The rule of a package folder, as scripts/check-tag.sh holds it; it also keeps the paths below inside packages/.
  if (!/^[a-z0-9_]+$/u.test(packageName))
  {
    refuse(`${packageName} names no package folder: <name> takes a-z, 0-9 and _ only`);

    return;
  }

  const manifestLoad = await loadManifest(packageName);

  if (!manifestLoad.isLoaded)
  {
    refuse(formatManifestFailure(packageName, manifestLoad.failure));

    return;
  }

  const manifest = manifestLoad.manifest;
  const changelogPath = `packages/${packageName}/CHANGELOG.md`;
  const changelog = (await loadChangelog(packageName)) ?? formatChangelogHead(manifest.name);
  const changes = findUnreleasedChanges({
    changelog: changelog,
    mergedPullRequests: loadMergedPullRequests(),
    packageName: packageName,
  });
  const section = formatChangelogSection({
    version: manifest.version,
    entries: changes.entries,
    crateName: manifest.name,
  });

  if (!hasChangelogSection(changelog, manifest.version))
  {
    console.log(section);
    await saveChangelog(packageName, insertChangelogSection(changelog, section));
  }
  else if (changes.entries.length > 0)
  {
    console.log(section);
    console.log('');
    console.log(
      `${changelogPath} already holds the section of ${manifest.version}, so nothing was written. Above stands what it does not name yet: copy those lines by hand.`,
    );
    process.exitCode = 1;
  }
  else if (changes.pullRequestsToWriteByHand.length === 0)
  {
    console.log(
      `${changelogPath} holds the section of ${manifest.version} and names every merged pull request of the package the changelog reads, so nothing was written.`,
    );
  }

  for (const pullRequest of changes.pullRequestsToWriteByHand)
  {
    console.log('');
    console.log(
      `#${pullRequest.number} ${pullRequest.title}: its summary holds a mark of Markdown, so it got no line. Write its line into the section of ${manifest.version} by hand, without the marks and ending in (#${pullRequest.number}), so that the next run takes it as released.`,
    );
    process.exitCode = 1;
  }
};

await writeChangelog();
