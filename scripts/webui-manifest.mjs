const required = (name, value) => {
    const normalized = String(value ?? '').trim()
    if (!normalized) throw new Error(`${name} is required`)
    return normalized
}

export const normalizeVersion = value => {
    const version = required('version', value).replace(/^v/i, '')
    const number = '(?:0|[1-9]\\d*)'
    const identifier = '(?:0|[1-9]\\d*|\\d*[A-Za-z-][0-9A-Za-z-]*)'
    if (!new RegExp(`^${number}\\.${number}\\.${number}(?:-${identifier}(?:\\.${identifier})*)?(?:\\+[0-9A-Za-z-]+(?:\\.[0-9A-Za-z-]+)*)?$`).test(version)) {
        throw new Error('version must be a valid semantic version (X.Y.Z)')
    }
    return version
}

// Required fields follow https://docs.wushuo.top/dev/plugin#webui-plugin.
// ANI-RSS also supports optional identity, homepage and category metadata.
export const createPluginManifest = metadata => {
    const manifest = {}
    for (const field of ['id', 'name', 'author', 'description', 'owner', 'repo', 'version', 'filename', 'minVersion', 'homepage']) {
        if (['id', 'author', 'homepage'].includes(field) && metadata[field] == null) continue
        manifest[field] = ['version', 'minVersion'].includes(field)
            ? normalizeVersion(metadata[field]) : required(field, metadata[field])
    }
    if (metadata.type != null && metadata.type !== 'webui') {
        throw new Error('type must be webui')
    }
    manifest.type = 'webui'
    const tags = metadata.tags ?? ['WebUI']
    if (!Array.isArray(tags) || tags.some(tag => typeof tag !== 'string' || !tag.trim())) {
        throw new Error('tags must be an array of non-empty strings')
    }
    manifest.tags = tags.map(tag => tag.trim())
    if (!/^[^/\\:*?"<>|\x00-\x1f]+\.jar$/.test(manifest.filename) || manifest.filename.includes('..')) {
        throw new Error('filename must be a plain filename and end with .jar')
    }
    return manifest
}
