const required = (name, value) => {
    const normalized = String(value ?? '').trim()
    if (!normalized) throw new Error(`${name} is required`)
    return normalized
}

export const normalizeVersion = value => required('version', value).replace(/^v/i, '')

// ANI-RSS PluginService reads plugin.json from the JAR root.
export const createPluginManifest = ({id, name, author, description, owner, repo, version, filename, minVersion, homepage}) => {
    const manifest = {
        id: required('id', id),
        name: required('name', name),
        author: required('author', author),
        description: required('description', description),
        owner: required('owner', owner),
        repo: required('repo', repo),
        version: normalizeVersion(version),
        filename: required('filename', filename),
        minVersion: normalizeVersion(minVersion),
        homepage: required('homepage', homepage),
        type: 'webui',
        tags: ['WebUI']
    }
    if (!/^[^/\\]+\.jar$/i.test(manifest.filename) || manifest.filename.includes('..')) {
        throw new Error('filename must be a plain filename and end with .jar')
    }
    return manifest
}
