import {access, readFile} from 'node:fs/promises'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
import {createPluginManifest} from './webui-manifest.mjs'

export async function verifyDist(directory = 'dist') {
    const distDir = path.resolve(directory)
    const manifest = JSON.parse(await readFile(path.join(distDir, 'plugin.json'), 'utf8'))
    const normalized = createPluginManifest(manifest)
    if (JSON.stringify(manifest) !== JSON.stringify(normalized)) {
        throw new Error('dist/plugin.json contains unsupported fields or unnormalized values')
    }

    for (const entry of ['index.html', 'original.html', 'bgm-oauth-callback.html']) {
        const html = await readFile(path.join(distDir, entry), 'utf8')
        const assets = [...html.matchAll(/<(?:script|link)\b[^>]*?\b(?:src|href)=["']([^"']+)["']/gi)]
            .map(([, asset]) => asset)
        for (const asset of assets) {
            if (/^(?:https?:|data:|\/\/)/i.test(asset)) continue
            if (!asset.startsWith('./')) throw new Error(`${entry}: asset must use a relative ./ path: ${asset}`)
            const filename = asset.split(/[?#]/)[0].slice(2)
            if (filename.startsWith('api/')) continue // Served dynamically by ANI-RSS.
            const target = path.resolve(distDir, filename)
            if (!target.startsWith(`${distDir}${path.sep}`)) throw new Error(`${entry}: asset escapes dist: ${asset}`)
            await access(target)
        }
        if (entry === 'original.html' && !['.js', '.css'].every(extension =>
            assets.some(asset => asset.startsWith('./original/') && asset.split(/[?#]/)[0].endsWith(extension)))) {
            throw new Error('dist/original.html does not reference the bundled original UI')
        }
    }

    const pwa = JSON.parse(await readFile(path.join(distDir, 'manifest.json'), 'utf8'))
    for (const icon of pwa.icons ?? []) {
        if (!icon.src.startsWith('./')) throw new Error(`PWA icon must use a relative ./ path: ${icon.src}`)
        await access(path.join(distDir, icon.src))
    }
    console.log(`Verified ${manifest.repo} WebUI plugin ${manifest.version} (${manifest.filename})`)
    return manifest
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
    await verifyDist(process.argv[2])
}
