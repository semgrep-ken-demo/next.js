import { sep } from 'path'
import fs from 'fs/promises'
import type { Dirent, StatsBase } from 'fs'

export async function getFilesInDir(path: string): Promise<Set<string>> {
  const basePath = await fs.realpath(path)
  const dir = await fs.opendir(basePath)
  const results = new Set<string>()

  for await (const file of dir) {
    let resolvedFile: Dirent | StatsBase<number> = file

    if (file.isSymbolicLink()) {
      const target = basePath + sep + file.name
      const realTarget = await fs.realpath(target)
      if (!realTarget.startsWith(basePath + sep)) {
        continue
      }
      resolvedFile = await fs.stat(realTarget)
    }

    if (resolvedFile.isFile()) {
      results.add(file.name)
    }
  }

  return results
}
