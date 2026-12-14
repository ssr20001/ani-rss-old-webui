import {defineConfig} from 'vite'
import vue from '@vitejs/plugin-vue'
import path from 'path'
import AutoImport from 'unplugin-auto-import/vite'
import Components from 'unplugin-vue-components/vite'
import {ElementPlusResolver} from 'unplugin-vue-components/resolvers'
import compression from 'vite-plugin-compression'
import {readFileSync} from 'node:fs'
import {createPluginManifest} from './scripts/webui-manifest.mjs'

let serverHost = process.env['SERVER_HOST'];

let dirname = import.meta.dirname;
let packageJson = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))

let webUIManifest = createPluginManifest({
    id: packageJson.name,
    name: 'ANI-RSS Old WebUI',
    author: 'ssr20001',
    description: 'ANI-RSS 旧版界面，支持切换到随包新版界面',
    owner: 'ssr20001',
    repo: packageJson.name,
    version: packageJson.version,
    filename: `${packageJson.name}.jar`,
    minVersion: '4.0.0',
    homepage: 'https://github.com/ssr20001/ani-rss-old-webui'
})

let webUIManifestPlugin = () => ({
    name: 'ani-rss-webui-manifest',
    generateBundle() {
        this.emitFile({
            type: 'asset',
            fileName: 'plugin.json',
            source: `${JSON.stringify(webUIManifest, null, 2)}\n`
        })
    }
})

export default defineConfig({
    base: './',
    server: {
        port: 37789,
        proxy: {
            '/api': {
                target: serverHost ? serverHost : 'http://127.0.0.1:7789',
                changeOrigin: true,
                secure: false
            }
        }
    },
    plugins: [
        webUIManifestPlugin(),
        vue({
            template: {compilerOptions: {isCustomElement: tag => tag === 'movi-player'}}
        }),
        AutoImport({
            imports: ['vue'],
            resolvers: [ElementPlusResolver()]
        }),
        Components({
            resolvers: [ElementPlusResolver({
                importStyle: 'css',
            })]
        }),
        compression({
            // 输出压缩日志
            verbose: true,
            // 是否禁用压缩
            disable: false,
            // 对超过10KB的文件进行压缩
            threshold: 10240,
            // 使用gzip压缩
            algorithm: 'gzip',
            // 压缩后文件的扩展名
            ext: '.gz'
        }),
    ],
    resolve: {
        alias: {
            '@': path.resolve(dirname, './src/')
        }
    },
    build: {
        chunkSizeWarningLimit: 1024,
        rollupOptions: {
            input: {
                main: path.resolve(dirname, 'index.html'),
                bgmOauthCallback: path.resolve(dirname, 'bgm-oauth-callback.html')
            },
            output: {
                codeSplitting: {
                    groups: [
                        {
                            name: 'vue',
                            test: /node_modules[\\/](vue|@vueuse[\\/]core|@vicons[\\/]fa)/,
                        },
                        {
                            name: 'utils',
                            test: /node_modules[\\/](js-md5|markdown-it|markdown-it-github-alerts)/,
                        },
                        {
                            name: 'element-icon',
                            test: /node_modules[\\/](@element-plus[\\/]icons-vue)/,
                        },
                        {
                            name: 'movi-player',
                            test: /node_modules[\\/]movi-player/,
                        },
                        {
                            name: 'shiki',
                            test: /node_modules[\\/]shiki/,
                        },
                        {
                            name: 'element-plus',
                            test: /node_modules[\\/]element-plus/
                        }
                    ]
                },
                chunkFileNames: () => {
                    return `assets/[name]-[hash].js`;
                }
            }
        },
        minify: 'terser',
        terserOptions: {
            compress: {
                drop_console: false,
                drop_debugger: true,
            }
        }
    }
})
