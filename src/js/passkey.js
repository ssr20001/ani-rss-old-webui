/** Passkey (WebAuthn) 浏览器工具，适配 ANI-RSS 4.1.3。 */
export function getPasskeyUnsupportedReason() {
    if (typeof window === 'undefined') {
        return '当前环境不支持通行密钥'
    }
    const hostname = window.location.hostname
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname) || hostname.includes(':')) {
        return 'Passkey 仅支持通过 HTTPS 域名或 localhost 访问，不支持 IP 地址'
    }
    if (!window.isSecureContext) {
        return 'Passkey 需要在 HTTPS 或 localhost 安全上下文下使用'
    }
    if (typeof window.PublicKeyCredential === 'undefined' || !navigator.credentials ||
        typeof navigator.credentials.create !== 'function' || typeof navigator.credentials.get !== 'function') {
        return '当前浏览器不支持 WebAuthn 通行密钥'
    }
    return ''
}

function base64urlToBuffer(value) {
    const padding = '='.repeat((4 - (value.length % 4)) % 4)
    const raw = atob((value + padding).replace(/-/g, '+').replace(/_/g, '/'))
    return Uint8Array.from(raw, char => char.charCodeAt(0))
}

function bufferToBase64url(buffer) {
    const bytes = new Uint8Array(buffer)
    let binary = ''
    for (let i = 0; i < bytes.byteLength; i++) {
        binary += String.fromCharCode(bytes[i])
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function checkEnvironment() {
    const reason = getPasskeyUnsupportedReason()
    if (reason) throw new Error(reason)
}

export async function startPasskeyRegistration(options) {
    checkEnvironment()
    const publicKey = {
        ...options,
        challenge: base64urlToBuffer(options.challenge),
        user: {...options.user, id: base64urlToBuffer(options.user.id)},
        excludeCredentials: (options.excludeCredentials || []).map(item => ({
            ...item, id: base64urlToBuffer(item.id)
        }))
    }
    const credential = await navigator.credentials.create({publicKey})
    if (!credential) throw new Error('未获取到通行密钥凭据')
    const response = credential.response
    return {
        attestationObject: bufferToBase64url(response.attestationObject),
        clientDataJSON: bufferToBase64url(response.clientDataJSON),
        transports: typeof response.getTransports === 'function' ? response.getTransports() : []
    }
}

export async function startPasskeyAuthentication(options) {
    checkEnvironment()
    const publicKey = {
        ...options,
        challenge: base64urlToBuffer(options.challenge),
        allowCredentials: (options.allowCredentials || []).map(item => ({
            ...item, id: base64urlToBuffer(item.id)
        }))
    }
    const assertion = await navigator.credentials.get({publicKey})
    if (!assertion) throw new Error('未获取到通行密钥验证结果')
    const response = assertion.response
    return {
        credentialId: bufferToBase64url(assertion.rawId),
        authenticatorData: bufferToBase64url(response.authenticatorData),
        clientDataJSON: bufferToBase64url(response.clientDataJSON),
        signature: bufferToBase64url(response.signature),
        userHandle: response.userHandle ? bufferToBase64url(response.userHandle) : ''
    }
}

export function isPasskeyCancellation(error) {
    return error === 'cancel' || error === 'close' ||
        error?.name === 'NotAllowedError' || error?.name === 'AbortError'
}

export function formatPasskeyError(error) {
    switch (error?.name) {
        case 'NotAllowedError':
        case 'AbortError':
            return '已取消验证或操作超时'
        case 'InvalidStateError':
            return '当前设备已绑定过该通行密钥'
        case 'SecurityError':
            return '当前访问地址不符合 Passkey 安全要求（需 HTTPS 域名或 localhost）'
        case 'NotSupportedError':
            return '当前设备或浏览器不支持所请求的认证方式'
        default:
            return error?.message || '通行密钥操作失败'
    }
}
