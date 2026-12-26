// Checks the update package and unpacks it for the installer.
import { createHash } from 'node:crypto'
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { gunzipSync } from 'node:zlib'

const root = join(import.meta.dirname, '..')
const manifest = JSON.parse(readFileSync(join(root, 'goi', 'update.json'), 'utf8'))
const pack = readFileSync(join(root, 'goi', manifest.file))
if (createHash('sha256').update(pack).digest('hex') !== manifest.sha256) throw new Error('Gói cập nhật không khớp update.json')
const { version, shell, files } = JSON.parse(gunzipSync(pack))
if ('v' + version !== process.env.GITHUB_REF_NAME || version !== manifest.version) throw new Error('Số phiên bản không khớp: ' + version)
for (const [name, data] of Object.entries(files)) {
  const file = join(import.meta.dirname, 'content', name)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, Buffer.from(data, 'base64'))
}
writeFileSync(join(import.meta.dirname, 'content', 'version.json'), JSON.stringify({ version, shell }))
writeFileSync(join(root, 'notes.txt'), manifest.notes ?? '')
appendFileSync(process.env.GITHUB_ENV, 'VERSION=' + version + '\n')
