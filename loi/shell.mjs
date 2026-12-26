// The part of the app that stays inside the .exe. Keep it small: changing it means a full download.
// Raise SHELL when content starts to need something that older .exe files do not have.
import * as electron from 'electron'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chooseContent } from './content.mjs'

const SHELL = 1
const { app, dialog } = electron
const data = process.env.DOAN_DATA || join(app.getPath('appData'), 'Doan Hay')
app.setPath('userData', data)

// Not awaited: Electron only becomes ready once this file has finished loading.
if (app.requestSingleInstanceLock()) void open()
else app.exit()

async function open() {
  const bundled = app.isPackaged ? join(process.resourcesPath, 'content') : join(import.meta.dirname, 'content')
  const content = existsSync(join(bundled, 'version.json'))
    ? chooseContent({ bundled: { version: JSON.parse(readFileSync(join(bundled, 'version.json'), 'utf8')).version, path: bundled }, folder: join(data, 'ban-cap-nhat'), shell: SHELL })
    : null
  try {
    const { start } = await import(pathToFileURL(join(content.path, 'main.js')).href)
    await start({ electron, shell: SHELL, version: content.version, folder: content.path, data, updates: join(data, 'ban-cap-nhat'), opened: content.opened })
  } catch (error) {
    console.error(error)
    content?.failed()
    if (content?.downloaded) app.relaunch()
    else dialog.showErrorBox('Đoạn Hay chưa mở được', String(error?.message ?? error))
    app.exit(1)
  }
}
