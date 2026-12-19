import {ElLoading, ElMessage} from 'element-plus'
import {authorization} from '@/js/global.js'
import * as http from '@/js/http.js'

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

// 不经过鉴权与全局错误提示，避免服务离线期间反复弹窗。
const probePing = async (timeoutMs = 3000) => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    try {
        const res = await fetch(`api/ping?_=${Date.now()}`, {
            method: 'GET', cache: 'no-store', signal: controller.signal
        })
        if (!res.ok) return {ok: false, instanceId: ''}
        const json = await res.json()
        return {
            ok: json?.code >= 200 && json?.code < 300,
            instanceId: typeof json?.data === 'string' ? json.data : ''
        }
    } catch {
        return {ok: false, instanceId: ''}
    } finally {
        clearTimeout(timer)
    }
}

/** 等待新进程恢复；不能把仍在延迟退出的旧进程当作重启完成。 */
export const waitForRestart = async ({
    previousInstanceId = '',
    text = '正在重启 ANI-RSS，等待服务恢复…',
    initialDelayMs = 2000,
    intervalMs = 1500,
    timeoutMs = 120000,
    clearAuth = true
} = {}) => {
    const loading = ElLoading.service({lock: true, text, background: 'rgba(15, 23, 42, 0.55)'})
    const deadline = Date.now() + timeoutMs
    let sawDisconnect = false
    try {
        await sleep(initialDelayMs)
        while (Date.now() < deadline) {
            const {ok, instanceId} = await probePing()
            if (!ok) {
                sawDisconnect = true
            } else {
                const isNewInstance = previousInstanceId && instanceId && instanceId !== previousInstanceId
                const recoveredAfterDown = sawDisconnect && (!previousInstanceId || !instanceId || instanceId !== previousInstanceId)
                if (isNewInstance || recoveredAfterDown) {
                    if (clearAuth) authorization.value = ''
                    loading.setText('服务已恢复，正在刷新页面…')
                    await sleep(300)
                    location.reload()
                    return true
                }
            }
            await sleep(intervalMs)
        }
        ElMessage.error('等待服务重启超时，请手动刷新页面检查服务状态')
        return false
    } finally {
        loading.close()
    }
}

/** 执行更新或重启操作，失败消息不进入重启等待。 */
export const runAndWaitForRestart = async (action, {
    text = '正在重启 ANI-RSS，等待服务恢复…',
    fallbackMessage = '正在重启服务…',
    shouldWait = () => true,
    ...waitOptions
} = {}) => {
    const {ok, instanceId} = await probePing(2000)
    const res = await action()
    if (!shouldWait(res)) {
        if (res?.message) ElMessage.error(res.message)
        return false
    }
    ElMessage.success(res?.message || fallbackMessage)
    return waitForRestart({previousInstanceId: ok ? instanceId : '', text, ...waitOptions})
}

export const restartService = (options = {}) => runAndWaitForRestart(http.restart, options)
