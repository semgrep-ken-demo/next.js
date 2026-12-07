import path from 'path'
import type { Dirent, Stats } from 'fs'
import { promises, constants } from 'fs'
import { Sema } from 'next/dist/compiled/async-sema'
import isError from './is-error'

const COPYFILE_EXCL = constants.COPYFILE_EXCL

function sanitizePath(p: string): string {
  if (p.indexOf('\0') !== -1) {
    throw new Error('Null bytes are not allowed in paths')
  }
  return path.normalize(p)
}

function ensureInsideDirectory(base: string, child: string): void {
  const resolved = path.resolve(child)
  if (resolved !== base && !resolved.startsWith(base + path.sep)) {
    throw new Error(`Path traversal detected: ${resolved} is outside of ${base}`)
  }
}

export async function recursiveCopy(
  source: string,
  dest: string,
  {
    concurrency = 32,
    overwrite = false,
    filter = () => true,
  }: {
    concurrency?: number
    overwrite?: boolean
    filter?(filePath: string): boolean
  } = {}
): Promise<void> {
  const cwdPath = process.cwd()
  const from = path.resolve(cwdPath, sanitizePath(source))
  const to = path.resolve(cwdPath, sanitizePath(dest))

  const sema = new Sema(concurrency)

  // deep copy the file/directory
  async function _copy(item: string, lstats?: Stats | Dirent): Promise<void> {
    const target = item.replace(from, to)

    await sema.acquire()

    if (!lstats) {
      // after lock on first run
      lstats = await promises.lstat(from)
    }

    // readdir & lstat do not follow symbolic links
    // if part is a symbolic link, follow it with stat
    let isFile = lstats.isFile()
    let isDirectory = lstats.isDirectory()
    if (lstats.isSymbolicLink()) {
      const stats = await promises.stat(item)
      isFile = stats.isFile()
      isDirectory = stats.isDirectory()
    }

    if (isDirectory) {
      try {
        await promises.mkdir(target, { recursive: true })
      } catch (err) {
        // do not throw `folder already exists` errors
        if (isError(err) && err.code !== 'EEXIST') {
          throw err
        }
      }
      sema.release()
      const files = await promises.readdir(item, { withFileTypes: true })
      await Promise.all(
        files.map((file) => {
          const childPath = path.join(item, sanitizePath(file.name))
          ensureInsideDirectory(from, childPath)
          return _copy(childPath, file)
        })
      )
    } else if (
      isFile &&
      // before we send the path to filter
      // we remove the base path (from) and replace \ by / (windows)
      filter(item.replace(from, '').replace(/\\/g, '/'))
    ) {
      await promises
        .copyFile(item, target, overwrite ? undefined : COPYFILE_EXCL)
        .catch((err) => {
          // if overwrite is false we shouldn't fail on EEXIST
          if (err.code !== 'EEXIST') {
            throw err
          }
        })
      sema.release()
    } else {
      sema.release()
    }
  }

  await _copy(from)
}
