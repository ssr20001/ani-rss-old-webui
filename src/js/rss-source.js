import api from '@/js/api.js'

export const SOURCE_META = {
    mikan: {title: 'Mikan', rssType: 'mikan', searchable: true},
    anibt: {title: 'AniBT', rssType: 'ani-bt', searchable: true},
    ag: {title: 'AnimeGarden', rssType: 'anime-garden', searchable: false}
}

export const normalizeSource = (source = 'mikan') => {
    const key = String(source).trim().toLowerCase().replace(/[-_]/g, '')
    if (key === 'anibt') return 'anibt'
    if (key === 'ag' || key === 'animegarden') return 'ag'
    return 'mikan'
}

// POST JSON, never put user text, season values or source IDs in query strings.
export const rssSourceList = (query = {}) => api.post('api/rssSource/list', {
    ...query, source: normalizeSource(query.source)
})
export const rssSourceGroups = (source, id) => api.post('api/rssSource/groups', {
    source: normalizeSource(source), id
})

export const extractMikanSearchText = (ani) => {
    if (typeof ani === 'string') return ani
    if (!ani) return ''
    try {
        const id = new URL(ani.url).searchParams.get('bangumiId')
        if (id) return `id: ${id}`
    } catch { /* Invalid or absent URLs fall back to title search. */ }
    const title = String(ani.mikanTitle || ani.title || '')
        .replace(/ ?\((19|20)\d{2}\)/g, '')
        .replace(/ ?\[tmdbid=(\d+)]/g, '').trim()
    return title.length > 2 ? title : ''
}

export const groupBgmUrl = group => group.bgmUrl ||
    (group.bgmId ? `https://bgm.tv/subject/${group.bgmId}` : '')

export const groupAnimeKey = group => {
    if (group.animeKey) return String(group.animeKey)
    if (group.bgmId) return String(group.bgmId)
    try {
        const params = new URL(group.rss).searchParams
        const id = params.get('bangumiId') || params.get('bgmId')
        if (id) return id
    } catch { /* Never merge unrelated groups under an empty ID. */ }
    return group.rss
}

export const groupSelections = selections => {
    const grouped = new Map()
    for (const group of selections) {
        const key = groupAnimeKey(group)
        if (!grouped.has(key)) grouped.set(key, [])
        if (!grouped.get(key).some(item => item.rss === group.rss)) grouped.get(key).push(group)
    }
    return [...grouped.values()]
}

export const selectionRules = groups => groups.flatMap(group =>
    (group.match || []).map(rule => `{{${group.name}}}:${rule}`))

export const makeRssRequest = (source, groups) => ({
    url: groups[0].rss,
    type: SOURCE_META[normalizeSource(source)].rssType,
    bgmUrl: groupBgmUrl(groups[0]),
    subgroup: groups[0].name,
    season: 1,
    offset: 0,
    title: '',
    exclude: [],
    totalEpisodeNumber: 0,
    match: selectionRules(groups),
    standbyRssList: groups.slice(1).map(group => ({label: group.name, url: group.rss, offset: 0}))
})
