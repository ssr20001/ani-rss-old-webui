import {cp, mkdtemp, rename, rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import path from 'node:path'
import {spawnSync} from 'node:child_process'
import {verifyDist} from './verify-dist.mjs'

const distDir = path.resolve(process.argv[2] ?? 'dist')
const manifest = await verifyDist(distDir)
const staging = await mkdtemp(path.join(process.env.PI_SCRATCH_DIR ?? tmpdir(), 'ani-rss-webui-'))
const jar = process.env.JAVA_HOME
    ? path.join(process.env.JAVA_HOME, 'bin', process.platform === 'win32' ? 'jar.exe' : 'jar') : 'jar'

function runJar(args) {
    const result = spawnSync(jar, args, {encoding: 'utf8'})
    if (result.error) throw new Error('无法运行 jar，请安装 JDK 并设置 JAVA_HOME 或将 jar 加入 PATH。', {cause: result.error})
    if (result.status !== 0) throw new Error(`jar failed: ${result.stderr || result.stdout}`)
    return result.stdout
}

try {
    const resources = path.join(staging, 'META-INF/resources')
    // Copy bytes unchanged; never include an earlier JAR in the next package.
    await cp(distDir, resources, {
        recursive: true,
        filter: source => !source.endsWith('.jar')
    })
    await rename(path.join(resources, 'plugin.json'), path.join(staging, 'plugin.json'))
    const artifact = path.join(distDir, manifest.filename)
    await rm(artifact, {force: true})
    runJar(['--create', '--file', artifact, '--no-manifest', '-C', staging, '.'])
    const entries = new Set(runJar(['--list', '--file', artifact]).trim().split(/\r?\n/))
    for (const entry of ['plugin.json', 'META-INF/resources/index.html', 'META-INF/resources/original.html', 'META-INF/resources/bgm-oauth-callback.html']) {
        if (!entries.has(entry)) throw new Error(`JAR is missing ${entry}`)
    }
    if (entries.has('META-INF/resources/plugin.json') || [...entries].some(entry => entry.endsWith('.jar'))) {
        throw new Error('JAR contains a misplaced plugin.json or nested JAR')
    }
    console.log(`Packaged ${artifact}`)
} finally {
    await rm(staging, {recursive: true, force: true})
}
