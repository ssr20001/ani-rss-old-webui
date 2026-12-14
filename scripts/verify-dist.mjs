import {access, readFile} from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'
import {createPluginManifest} from './webui-manifest.mjs'

const distDir = path.resolve(process.argv[2] ?? 'dist')
await access(path.join(distDir, 'index.html'))

const originalEntry = await readFile(path.join(distDir, 'original.html'), 'utf8')
const originalAssets = [...originalEntry.matchAll(/\b(?:src|href)=['"]\.\/(original\/[^'"?#]+)/g)]
    .map(([, asset]) => asset)
if (!originalAssets.some(asset => asset.endsWith('.js')) || !originalAssets.some(asset => asset.endsWith('.css'))) {
    throw new Error('dist/original.html does not reference the bundled original UI')
}
await Promise.all(originalAssets.map(asset => access(path.join(distDir, asset))))

const manifestPath = path.join(distDir, 'plugin.json')
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
const normalized = createPluginManifest(manifest)

if (JSON.stringify(manifest) !== JSON.stringify(normalized)) {
    throw new Error('dist/plugin.json contains unsupported fields or unnormalized values')
}
await access(path.join(distDir, 'bgm-oauth-callback.html'))

console.log(`Verified ${manifest.repo} WebUI plugin ${manifest.version} (${manifest.filename})`)
