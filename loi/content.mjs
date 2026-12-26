// Decides which version of the app the .exe opens: the one it came with, or a newer one downloaded since.
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const parts = version => /^(\d+)\.(\d+)\.(\d+)$/.exec(version)?.slice(1).map(Number)

export function newer(version, than) {
  const left = parts(version), right = parts(than)
  if (!left || !right) return false
  const at = left.findIndex((part, index) => part !== right[index])
  return at >= 0 && left[at] > right[at]
}

const readJson = file => { try { return JSON.parse(readFileSync(file, 'utf8')) } catch { return null } }

export function chooseContent({ bundled, folder, shell }) {
  const stateFile = join(folder, 'state.json')
  const versions = join(folder, 'versions')
  const state = { bad: [], trying: '', tries: 0, ...readJson(stateFile) }
  const save = () => { mkdirSync(folder, { recursive: true }); writeFileSync(stateFile, JSON.stringify(state)) }
  // Opened twice without ever showing its window: go back to the version before.
  if (state.tries >= 2) { state.bad.push(state.trying); state.trying = ''; state.tries = 0; save() }

  let names = []
  try { names = readdirSync(versions) } catch { /* Nothing has been downloaded yet. */ }
  let chosen = { ...bundled, downloaded: false }
  for (const name of names) {
    const info = readJson(join(versions, name, 'version.json'))
    if (info?.version !== name || info.shell > shell || state.bad.includes(name) || !newer(name, chosen.version)) continue
    chosen = { version: name, path: join(versions, name), downloaded: true }
  }
  if (chosen.downloaded) {
    state.tries = state.trying === chosen.version ? state.tries + 1 : 1
    state.trying = chosen.version
    save()
  }
  return {
    ...chosen,
    /** The window is showing: this version works, and older downloads can go. */
    opened() {
      if (!chosen.downloaded) return
      state.trying = ''; state.tries = 0; save()
      for (const name of names) if (parts(name) && name !== chosen.version && !newer(name, chosen.version)) rmSync(join(versions, name), { recursive: true, force: true })
    },
    failed() {
      if (!chosen.downloaded) return
      state.bad.push(chosen.version); state.trying = ''; state.tries = 0; save()
    },
  }
}
