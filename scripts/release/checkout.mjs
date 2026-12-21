import { execFileSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { mergeLogArguments, parseMergeLog } from './changelog.mjs';

const rootFolder = join(import.meta.dirname, '..', '..');

const findPackageFilePath = (packageName, fileName) =>
{
  return join(rootFolder, 'packages', packageName, fileName);
};

const loadOptionalText = async (path) =>
{
  try
  {
    return await readFile(path, 'utf8');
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

// null when the package has no changelog yet.
export const loadChangelog = async (packageName) =>
{
  return await loadOptionalText(findPackageFilePath(packageName, 'CHANGELOG.md'));
};

export const saveChangelog = async (packageName, changelog) =>
{
  await writeFile(findPackageFilePath(packageName, 'CHANGELOG.md'), changelog);
};

// { name, version }, or null when the package has no manifest.
export const loadManifest = async (packageName) =>
{
  const manifestText = await loadOptionalText(findPackageFilePath(packageName, 'rattlebell.json'));

  if (manifestText === null)
  {
    return null;
  }

  const manifest = JSON.parse(manifestText);

  if (typeof manifest.name !== 'string' || typeof manifest.version !== 'string')
  {
    throw new Error(`packages/${packageName}/rattlebell.json lacks a name or a version.`);
  }

  return { name: manifest.name, version: manifest.version };
};

// The newest first.
export const loadMergedPullRequests = () =>
{
  return parseMergeLog(execFileSync('git', mergeLogArguments, { cwd: rootFolder, encoding: 'utf8' }));
};
