import {useColorMode, useDark, useDebounceFn, useEventListener, useLocalStorage} from "@vueuse/core";
import {ref} from "vue";

/**
 * 保存登录信息
 */
let rememberThePassword = useLocalStorage('rememberThePassword', {
    remember: false,
    username: '',
    password: ''
})

/**
 * 令牌
 */
const authorization = useLocalStorage('authorization', '')

/**
 * 主题管理
 */
const {store} = useColorMode()

/**
 * 最大内容宽度
 */
const maxContentWidth = useLocalStorage('max-content-width', 1600);

/**
 * 显示评分
 */
const showScore = useLocalStorage('show-score', true)

/**
 * 按星期展示
 */
const showWeek = useLocalStorage("show-week", true)

/**
 * 显示视频列表
 */
const showPlaylist = useLocalStorage('show-playlist', true)

/**
 * 显示更新时间
 */
const showLastDownloadTime = useLocalStorage("show-last-download-time", true);

/**
 * 雪花效果，与原版界面共用当前浏览器的偏好。
 */
const snowEffect = useLocalStorage('snow-effect', 'auto')

/**
 * 强调色
 */
const color = useLocalStorage('--el-color-primary', '#409eff')

/**
 * 改动强调色
 */
const colorChange = (v) => {
    const el = document.documentElement
    el.style.setProperty('--el-color-primary', v)
}

/**
 * 是否非移动设备
 */
const isNotMobile = ref(false)

/**
 * 主题初始化
 */
const initTheme = () => {
    /**
     * 夜间模式
     */
    useDark({
        onChanged: dark => {
            // 自动根据夜间模式修改沉浸式状态栏
            const meta = document.getElementById('themeColorMeta');
            if (meta) meta.content = dark ? '#000000' : '#ffffff';
        }
    })

    // 修改强调色
    colorChange(color.value)
}

/**
 * 布局初始化
 */
const initLayout = () => {
    let app = document.querySelector('#app');

    // 设置最大布局宽度
    maxContentWidth.value = Math.max(maxContentWidth.value, 1200)

    app
        .style.maxWidth = `${maxContentWidth.value}px`

    const el = document.documentElement
    el.style.setProperty('--max-content-width', `${maxContentWidth.value}px`)

    // 是否非移动设备
    isNotMobile.value = app.offsetWidth > 800
}

/**
 * 初始化
 */
const init = () => {
    initTheme()
    initLayout()
}

/**
 * 当页面大小变化时重新计算一下布局
 * 对方法做节流处理
 */
useEventListener(window, 'resize', useDebounceFn(initLayout, 500))

const base64Encode = s => {
    const encoder = new TextEncoder();
    const data = encoder.encode(s);
    return window.btoa(String.fromCharCode(...data));
}

const getBaseUrl = () => {
    const {protocol, host, pathname} = location
    return `${protocol}//${host}${pathname}`
}

const toApiUrl = (path, params) => {
    const url = new URL(getBaseUrl())
    url.pathname += path
    url.search = new URLSearchParams(params).toString()
    return url.toString();
}

const proxyImage = imgUrl => {
    return toApiUrl('api/proxyImage', {
        imgUrl: base64Encode(imgUrl),
        s: authorization.value
    })
}

const toApiFile = filename => {
    return toApiUrl('api/file', {
        filename: base64Encode(filename),
        s: authorization.value
    })
}

/**
 * 即时预览主题，保持在自定义 CSS 之前。
 */
const applyThemeUrl = (url = '', t = Date.now()) => {
    const existingLinks = Array.from(document.querySelectorAll(
        'link[data-ani-rss-theme], link[rel="stylesheet"][href*="/api/theme.css"]'
    ))
    const rawUrl = (url || '').trim()
    if (!rawUrl) {
        existingLinks.forEach(link => link.remove())
        return
    }

    const nextUrl = new URL(rawUrl, document.baseURI)
    nextUrl.searchParams.set('t', t ?? Date.now())
    if (existingLinks.length === 1 && existingLinks[0].href === nextUrl.href) return

    const nextLink = document.createElement('link')
    nextLink.rel = 'stylesheet'
    nextLink.href = nextUrl.href
    nextLink.dataset.aniRssTheme = 'true'
    const cleanup = () => existingLinks.forEach(link => link.remove())
    nextLink.addEventListener('load', cleanup, {once: true})
    nextLink.addEventListener('error', cleanup, {once: true})
    const customCssLink = document.querySelector('link[rel="stylesheet"][href*="/api/custom.css"]')
    if (customCssLink) customCssLink.before(nextLink)
    else document.head.appendChild(nextLink)
}

export {
    rememberThePassword,
    authorization,
    store,
    maxContentWidth,
    showScore,
    showWeek,
    showPlaylist,
    showLastDownloadTime,
    snowEffect,
    applyThemeUrl,
    color,
    colorChange,
    isNotMobile,
    init,
    initTheme,
    initLayout,
    base64Encode,
    toApiUrl,
    proxyImage,
    toApiFile,
    getBaseUrl
};
