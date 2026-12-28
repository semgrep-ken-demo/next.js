import path from 'path'
import isDockerFunction from 'next/dist/compiled/is-docker'

export function getStorageDirectory(distDir: string): string | undefined {
  const isLikelyEphemeral = isDockerFunction()

  if (isLikelyEphemeral) {
    return undefined
  }
  if (distDir.indexOf('..') !== -1) {
    throw new Error('Invalid distDir: path traversal detected')
  }
  return path.join(distDir, 'cache')
}
