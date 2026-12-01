import {access, cp, mkdtemp, readFile, rm, writeFile} from 'node:fs/promises'
import {createRequire} from 'node:module'
import {tmpdir} from 'node:os'
import path from 'node:path'
import {fileURLToPath, pathToFileURL} from 'node:url'

const upstreamDir = path.resolve(process.env.ANI_RSS_UI_DIR ?? fileURLToPath(new URL('../../ani-rss/ani-rss-ui/', import.meta.url)))
const distDir = path.resolve(process.argv[2] ?? 'dist')
const navigationFile = path.join(upstreamDir, 'src/view/home/MainLayoutView.vue')
const globalFile = path.join(upstreamDir, 'src/js/global.js')
const apiFile = path.join(upstreamDir, 'src/js/api.js')
const requestsModule = 'virtual:ani-rss-webui-requests'
const requestsFile = fileURLToPath(new URL('../src/js/webui-requests.js', import.meta.url))

function replaceOnce(source, pattern, replacement, label) {
    const matches = [...source.matchAll(new RegExp(pattern.source, `${pattern.flags}g`))]
    if (matches.length !== 1) {
        throw new Error(`原版 UI 的 ${label} 已变化（匹配到 ${matches.length} 处），请检查构建适配。`)
    }
    return source.replace(pattern, replacement)
}

function originalUIBridge() {
    let navigationPatched = false
    let baseUrlPatched = false
    let apiPatched = false
    return {
        name: 'ani-rss-original-ui-bridge',
        enforce: 'pre',
        resolveId(id) {
            if (id === requestsModule) return requestsFile
        },
        transform(source, id) {
            if (path.resolve(id) === navigationFile) {
                const template = replaceOnce(source, /<el-menu-item\s+index=(['"])\/home\1\s*>/,
                    homeItem => `<el-menu-item index="legacy-webui" :route="$route.fullPath"
            :disabled="webUISwitching" @click="returnToLegacyWebUI">
          <el-icon><ArrowLeft/></el-icon>
          <span>{{ webUISwitching ? '切换中…' : '旧版' }}</span>
        </el-menu-item>
        ${homeItem}`, '侧边栏首页项')
                navigationPatched = true
                return replaceOnce(template, /<script\s+setup\s*>/, `$&
import {ElMessage as webUIMessage} from 'element-plus'
import {webUIRequests} from '${requestsModule}'

const webUISwitching = ref(false)
const returnToLegacyWebUI = async () => {
  if (webUISwitching.value) return
  webUISwitching.value = true
  try {
    if (await webUIRequests.navigate('./') === false) {
      webUIMessage.warning('仍有请求未完成，请稍后再切换界面')
    }
  } catch {
    webUIMessage.error('无法切换界面，请重试')
  } finally {
    webUISwitching.value = false
  }
}
`, '侧边栏脚本')
            }
            if (path.resolve(id) === globalFile) {
                baseUrlPatched = true
                // The sibling HTML entry must not become part of an API or OAuth URL.
                return replaceOnce(source,
                    /const getBaseUrl\s*=\s*\(\)\s*=>\s*\{\s*const\s+\{\s*protocol,\s*host,\s*pathname\s*\}\s*=\s*location\s*;?\s*return\s*`\$\{protocol\}\/\/\$\{host\}\$\{pathname\}`\s*;?\s*\}/,
                    "const getBaseUrl = () => new URL('./', window.location.href).href", '接口基地址')
            }
            if (path.resolve(id) === apiFile) {
                const wrapped = replaceOnce(source,
                    /fetch\(url, \{\r?\n[\s\S]*?\r?\n    \}\)\s*\.then\(res => res\.json\(\)\)/,
                    request => `webUIRequests.request(url, () => ${request})`, 'API 响应读取')
                apiPatched = true
                return `import {webUIRequests} from '${requestsModule}'\n${wrapped}`
            }
        },
        generateBundle() {
            if (!navigationPatched || !baseUrlPatched || !apiPatched) {
                this.error('原版 UI 未加载预期的导航、接口基地址或请求模块，请检查构建适配。')
            }
        }
    }
}

function relocateEntry(html) {
    // Upstream is normally loaded from a directory. Our entry is an explicit HTML file.
    const redirect = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)]
        .filter(([, script]) => /location\.pathname\s*\+=\s*(['"])\/\1/.test(script))
    if (redirect.length !== 1) {
        throw new Error('原版 UI 的首页路径重定向已变化，请检查构建适配。')
    }
    html = html.replace(redirect[0][0], '')
    return html.replace(/<(?:script|link)\b[^>]*>/gi, tag => tag.replace(
        /\b(src|href)=(['"])(?:\.\/|\/)(?!\/)([^'"]+)\2/i,
        (_, attr, quote, asset) => {
            // Keep backend customizations and the default PWA start page shared.
            const shared = asset.startsWith('api/') || asset === 'manifest.json'
            return `${attr}=${quote}./${shared ? '' : 'original/'}${asset}${quote}`
        }
    ))
}

await access(path.join(distDir, 'index.html'))
const upstreamPackage = path.join(upstreamDir, 'package.json')
const viteEntry = await access(upstreamPackage)
    .then(() => createRequire(upstreamPackage).resolve('vite'))
    .catch(error => {
        throw new Error(`找不到原版前端或其 Vite 依赖：${upstreamDir}。请设置 ANI_RSS_UI_DIR 并先在该目录运行 pnpm install --frozen-lockfile。`, {cause: error})
    })
const {build} = await import(pathToFileURL(viteEntry).href)
const stagingDir = await mkdtemp(path.join(process.env.PI_SCRATCH_DIR ?? tmpdir(), 'ani-rss-original-'))
try {
    await build({
        root: upstreamDir,
        configFile: path.join(upstreamDir, 'vite.config.js'),
        base: './',
        plugins: [originalUIBridge()],
        build: {
            outDir: stagingDir,
            emptyOutDir: false,
            rollupOptions: {input: path.join(upstreamDir, 'index.html')}
        }
    })
    const entry = relocateEntry(await readFile(path.join(stagingDir, 'index.html'), 'utf8'))
    const assets = path.join(distDir, 'original')
    const excluded = new Set(['index.html', 'index.html.gz', 'api', 'manifest.json'])
    await rm(assets, {recursive: true, force: true})
    await cp(stagingDir, assets, {
        recursive: true,
        filter: source => !excluded.has(path.relative(stagingDir, source))
    })
    await writeFile(path.join(distDir, 'original.html'), entry)
    console.log(`已打包原版 UI：${upstreamDir}`)
} finally {
    await rm(stagingDir, {recursive: true, force: true})
}
