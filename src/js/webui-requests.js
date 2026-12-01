// Both entrypoints use the same request handling when switching WebUI.
export function createWebUIRequests(timeoutMs = 5000) {
    const pending = new Set()
    let torrentsRequest
    let pause
    let resume
    let navigationTimer

    async function request(url, send) {
        while (pause) {
            await pause
        }
        const isTorrents = url === 'api/torrentsInfos'
        if (isTorrents && torrentsRequest) {
            return torrentsRequest
        }
        const result = Promise.resolve().then(send)
        pending.add(result)
        if (isTorrents) {
            torrentsRequest = result
        }
        try {
            return await result
        } finally {
            pending.delete(result)
            if (isTorrents) {
                torrentsRequest = undefined
            }
        }
    }

    function resumeRequests() {
        clearTimeout(navigationTimer)
        pause = undefined
        resume?.()
        resume = undefined
    }

    async function navigate(entry, location = window.location) {
        if (pause) {
            return
        }
        pause = new Promise(resolve => { resume = resolve })
        let drainTimer
        let navigating = false
        try {
            if (pending.size) {
                const drained = await Promise.race([
                    Promise.allSettled(pending).then(() => true),
                    new Promise(resolve => { drainTimer = setTimeout(() => resolve(false), timeoutMs) })
                ])
                if (!drained) {
                    return false
                }
            }
            location.assign(new URL(entry, location.href))
            navigating = true
            // The old document can still run timers while the new HTML is loading.
            // Resume if the browser stops navigation and leaves this document active.
            navigationTimer = setTimeout(resumeRequests, timeoutMs)
            return true
        } finally {
            clearTimeout(drainTimer)
            if (!navigating) {
                resumeRequests()
            }
        }
    }

    return {request, navigate, resumeRequests}
}

export const webUIRequests = createWebUIRequests()
if (typeof window !== 'undefined') {
    window.addEventListener('pageshow', event => {
        if (event.persisted) {
            webUIRequests.resumeRequests()
        }
    })
}
