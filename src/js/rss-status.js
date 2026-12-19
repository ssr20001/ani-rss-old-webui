import {computed, ref} from 'vue'
import * as http from '@/js/http.js'

const DEFAULT_STATUS = {running: false, total: 0, completed: 0, currentTitle: ''}
export const rssStatus = ref({...DEFAULT_STATUS})
export const rssPercent = computed(() => {
    const total = Number(rssStatus.value.total) || 0
    const completed = Number(rssStatus.value.completed) || 0
    return total > 0 ? Math.max(0, Math.min(100, Math.round(completed / total * 100))) : 0
})

let pollTimer = null
let activeConsumers = 0
let inFlight = false
let generation = 0
let manualRefreshPending = false

const scheduleNextPoll = () => {
    clearTimeout(pollTimer)
    if (activeConsumers > 0 && !document.hidden) {
        pollTimer = setTimeout(fetchRssStatus, rssStatus.value.running ? 1000 : 10000)
    }
}

export const fetchRssStatus = async () => {
    if (inFlight || activeConsumers <= 0 || document.hidden) return rssStatus.value
    inFlight = true
    const currentGeneration = generation
    try {
        const res = await http.rssStatus({silent: true})
        // 界面卸载后的响应不能更新状态或重新启动轮询。
        if (currentGeneration !== generation || activeConsumers <= 0) return rssStatus.value
        const wasRunning = Boolean(rssStatus.value.running)
        rssStatus.value = {...DEFAULT_STATUS, ...(res?.data || {})}
        if (!rssStatus.value.running && (wasRunning || manualRefreshPending)) {
            manualRefreshPending = false
            window.$reLoadList?.()
        }
    } catch {
        // 服务断开或旧后端不支持时静默重试。
    } finally {
        inFlight = false
        scheduleNextPoll()
    }
    return rssStatus.value
}

const handleVisibilityChange = () => {
    clearTimeout(pollTimer)
    if (activeConsumers > 0 && !document.hidden) fetchRssStatus()
}

export const startRssStatusPolling = () => {
    activeConsumers++
    if (activeConsumers === 1) {
        document.addEventListener('visibilitychange', handleVisibilityChange)
        fetchRssStatus()
    }
}

export const stopRssStatusPolling = () => {
    activeConsumers = Math.max(0, activeConsumers - 1)
    if (activeConsumers === 0) {
        generation++
        clearTimeout(pollTimer)
        pollTimer = null
        document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
}

export const notifyRssRefreshStarted = () => {
    manualRefreshPending = true
    clearTimeout(pollTimer)
    if (activeConsumers > 0 && !document.hidden) pollTimer = setTimeout(fetchRssStatus, 250)
}
