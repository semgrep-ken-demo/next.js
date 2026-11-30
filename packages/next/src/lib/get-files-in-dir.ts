import { join, resolve } from 'path'
import fs from 'fs/promises'
import type { Dirent, StatsBase } from 'fs'

export async function getFilesInDir(path: string): Promise<Set<string>> {
  const dir = await fs.opendir(path)
  const results = new Set<string>()
  const baseDirResolved = resolve(path)

  for await (const file of dir) {
    let resolvedFile: Dirent | StatsBase<number> = file

    if (file.isSymbolicLink()) {
      const filePath = join(baseDirResolved, file.name)
      if (!filePath.startsWith(baseDirResolved + '/')) {
        continue
      }
      resolvedFile = await fs.stat(filePath)
    }

    if (resolvedFile.isFile()) {
      results.add(file.name)
    }
  }

  return results
}
