import assert from 'node:assert/strict'
import test from 'node:test'
import {createPluginManifest, normalizeVersion} from '../scripts/webui-manifest.mjs'

const metadata = {
    id: 'ani-rss-old-webui', name: 'ANI-RSS Old WebUI', author: 'ssr20001',
    description: 'Legacy WebUI', owner: 'ssr20001', repo: 'ani-rss-old-webui',
    version: 'v1.0.4', filename: 'ani-rss-old-webui.jar', minVersion: '4.0.0',
    homepage: 'https://github.com/ssr20001/ani-rss-old-webui'
}

test('creates the ANI-RSS WebUI plugin manifest', () => {
    assert.deepEqual(createPluginManifest(metadata), {
        ...metadata, version: '1.0.4', type: 'webui', tags: ['WebUI']
    })
})

test('normalizes only the release tag prefix', () => {
    assert.equal(normalizeVersion('V3.2.19'), '3.2.19')
})

test('rejects invalid plugin filenames', () => {
    for (const filename of ['ani-rss-old-webui.zip', '../webui.jar', 'dir/webui.jar', 'dir\\webui.jar']) {
        assert.throws(() => createPluginManifest({...metadata, filename}), /end with \.jar/)
    }
})
