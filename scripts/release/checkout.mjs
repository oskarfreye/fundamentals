import { execFileSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { mergeLogArguments, parseMergeLog } from './changelog.mjs';

const rootFolder = join(import.meta.dirname, '..', '..');

const findPackageFilePath = (packageName, fileName) =>
{
  return join(rootFolder, 'packages', packageName, fileName);
};

// null when the package has no changelog yet.
export const loadChangelog = async (packageName) =>
{
  try
  {
    return await readFile(findPackageFilePath(packageName, 'CHANGELOG.md'), 'utf8');
  }
  catch (e)
  {
    if (e.code === 'ENOENT')
    {
      return null;
    }

    throw e;
  }
};

export const saveChangelog = async (packageName, changelog) =>
{
  await writeFile(findPackageFilePath(packageName, 'CHANGELOG.md'), changelog);
};

export const loadManifestVersion = async (packageName) =>
{
  const manifest = JSON.parse(await readFile(findPackageFilePath(packageName, 'rattlebell.json'), 'utf8'));

  if (typeof manifest.version !== 'string')
  {
    throw new Error(`packages/${packageName}/rattlebell.json has no version.`);
  }

  return manifest.version;
};

// The newest first.
export const loadMergedPullRequests = () =>
{
  return parseMergeLog(execFileSync('git', mergeLogArguments, { cwd: rootFolder, encoding: 'utf8' }));
};
