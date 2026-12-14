<template>
  <el-form @submit.prevent label-width="auto" class="proxy-page">
    <el-card shadow="never" class="proxy-panel">
      <template #header>
        <div class="proxy-heading">
          <div class="proxy-title">
            <strong>网络代理</strong>
            <el-tag :type="props.config.proxy ? 'success' : 'info'" size="small">
              {{ props.config.proxy ? '已启用' : '未启用' }}
            </el-tag>
          </div>
          <el-switch v-model="props.config.proxy" aria-label="启用代理"/>
        </div>
      </template>
      <div class="proxy-fields">
        <el-form-item label="协议类型">
          <el-select v-model="proxyType" :disabled="!props.config.proxy">
            <el-option label="HTTP" value="HTTP"/>
            <el-option label="SOCKS" value="SOCKS"/>
          </el-select>
        </el-form-item>
        <el-form-item label="主机 / IP">
          <el-input v-model.trim="props.config.proxyHost" :disabled="!props.config.proxy" placeholder="192.168.0.x"
                    clearable/>
        </el-form-item>
        <el-form-item label="端口">
          <el-input-number v-model="props.config.proxyPort" :disabled="!props.config.proxy" :min="1" :max="65535"
                           class="full-width"/>
        </el-form-item>
        <el-form-item label="用户名">
          <el-input v-model="props.config.proxyUsername" :disabled="!props.config.proxy" placeholder="可留空"
                    prefix-icon="User" autocomplete="new-password"/>
        </el-form-item>
        <el-form-item label="密码">
          <el-input v-model="props.config.proxyPassword" :disabled="!props.config.proxy" placeholder="可留空"
                    prefix-icon="Key" type="password" show-password autocomplete="new-password"/>
        </el-form-item>
      </div>
      <el-form-item label="代理列表" class="proxy-list-field">
        <el-input v-model="props.config.proxyList" :disabled="!props.config.proxy" type="textarea"
                  :autosize="{ minRows: 3, maxRows: 6 }" placeholder="每行一个域名，例如 mikanani.me"/>
      </el-form-item>
    </el-card>

    <el-card shadow="never" class="proxy-panel">
      <template #header>
        <div class="proxy-heading">
          <div class="proxy-title">
            <strong>连通性测试</strong>
            <el-tag v-if="testedCount" :type="okCount === testedCount ? 'success' : 'warning'" size="small">
              {{ okCount }} / {{ testedCount }} 可达
            </el-tag>
          </div>
          <el-button type="primary" size="small" icon="Refresh" :loading="testingAll" :disabled="anyTesting"
                     @click="testAllSites">测试全部</el-button>
        </div>
      </template>
      <div class="proxy-sites">
        <div v-for="site in sites" :key="site.url" class="proxy-site">
          <div class="proxy-site-heading">
            <div class="proxy-site-address">
              <strong>{{ site.label }}</strong>
              <small :title="site.url">{{ site.url }}</small>
            </div>
            <div class="proxy-site-actions">
              <el-button text size="small" icon="RefreshRight" :loading="site.state === 'testing'"
                         :disabled="testingAll" :aria-label="`测试 ${site.label}`" @click="testSite(site)"/>
              <el-button v-if="site.custom" text size="small" icon="Close"
                         :disabled="testingAll || site.state === 'testing'" :aria-label="`移除 ${site.label}`"
                         @click="removeSite(site)"/>
            </div>
          </div>
          <div class="proxy-site-result" aria-live="polite">
            <el-tag size="small" :type="statusTypes[site.state]">
              {{ site.status ? `HTTP ${site.status}` : statusLabels[site.state] }}
            </el-tag>
            <el-text v-if="site.time !== null" size="small"
                     :type="site.time < 300 ? 'success' : site.time < 1000 ? 'warning' : 'danger'">
              {{ site.time }} ms
            </el-text>
          </div>
          <p v-if="site.error" class="proxy-site-error">{{ site.error }}</p>
        </div>
      </div>
      <div class="proxy-custom">
        <el-input v-model.trim="customUrl" clearable aria-label="自定义测试网址"
                  placeholder="自定义网址，例如 https://example.com" :disabled="testingAll"
                  @keydown.enter.prevent="addAndTestCustom"/>
        <el-button bg text icon="Plus" :disabled="!customUrl || testingAll" @click="addAndTestCustom">
          添加并测试
        </el-button>
      </div>
    </el-card>
  </el-form>
</template>

<script setup>
import {computed, ref} from 'vue'
import {ElMessage} from 'element-plus'
import {testProxy} from '@/js/http.js'
import {base64Encode} from '@/js/global.js'

const props = defineProps(['config'])
const proxyType = computed({
  get: () => props.config.proxyType || 'HTTP',
  set: value => { props.config.proxyType = value }
})
const statusLabels = {idle: '未测试', testing: '测试中…', success: '可达', error: '连接失败'}
const statusTypes = {idle: 'info', testing: 'primary', success: 'success', error: 'danger'}
const createSite = (label, url, custom = false) => ({label, url, custom, state: 'idle', status: 0, time: null, error: ''})
const sites = ref([
  ['Mikan', 'https://mikanani.me'], ['Mikan TV', 'https://mikanime.tv'],
  ['Nyaa', 'https://nyaa.si'], ['ACG.RIP', 'https://acg.rip'],
  ['GitHub', 'https://github.com'], ['Google', 'https://www.google.com'],
  ['Bangumi', 'https://bgm.tv'], ['TMDB', 'https://www.themoviedb.org']
].map(([label, url]) => createSite(label, new URL(url).href)))
const customUrl = ref('')
const testingAll = ref(false)
const anyTesting = computed(() => sites.value.some(site => site.state === 'testing'))
const testedCount = computed(() => sites.value.filter(site => site.state === 'success' || site.state === 'error').length)
const okCount = computed(() => sites.value.filter(site => site.state === 'success').length)

const testSite = async site => {
  if (site.state === 'testing') return
  Object.assign(site, {state: 'testing', status: 0, time: null, error: ''})
  try {
    const {data} = await testProxy(base64Encode(site.url), props.config, {silent: true})
    const status = Number(data?.status)
    const time = Number(data?.time)
    site.status = Number.isInteger(status) && status >= 100 && status <= 599 ? status : 0
    site.time = data?.time != null && Number.isFinite(time) && time >= 0 ? time : null
    site.state = site.status >= 200 && site.status < 400 ? 'success' : 'error'
    if (site.state === 'error') site.error = data?.title || (site.status ? '站点未返回成功响应' : '未收到站点响应')
  } catch (error) {
    site.state = 'error'
    site.error = error?.message || '连接失败'
  }
}

const testAllSites = async () => {
  if (testingAll.value || anyTesting.value) return
  testingAll.value = true
  try {
    await Promise.all(sites.value.map(testSite))
  } finally {
    testingAll.value = false
  }
}

const addAndTestCustom = () => {
  const text = customUrl.value.trim()
  if (testingAll.value || !text) return
  let url
  try {
    url = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(text) ? text : `https://${text}`)
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new TypeError()
    url.hash = ''
  } catch {
    ElMessage.warning('请输入有效的 HTTP 或 HTTPS 网址（不要包含用户名或密码）')
    return
  }
  let site = sites.value.find(item => item.url === url.href)
  if (!site) {
    sites.value.push(createSite(url.hostname, url.href, true))
    site = sites.value.at(-1)
  }
  customUrl.value = ''
  testSite(site)
}

const removeSite = site => {
  if (!testingAll.value && site.custom && site.state !== 'testing') {
    sites.value = sites.value.filter(item => item !== site)
  }
}
</script>

<style scoped>
.proxy-page {
  display: flex;
  flex-direction: column;
  gap: 12px;
  max-height: min(500px, 55vh);
  overflow-y: auto;
  padding: 0 4px 4px;
}

.proxy-panel {
  flex-shrink: 0;
}

.proxy-panel :deep(.el-card__header), .proxy-panel :deep(.el-card__body) {
  padding: 12px;
}

.proxy-heading, .proxy-title, .proxy-site-heading, .proxy-site-result, .proxy-custom {
  display: flex;
  align-items: center;
  gap: 8px;
}

.proxy-heading, .proxy-site-heading {
  flex-wrap: wrap;
  justify-content: space-between;
}

.proxy-fields, .proxy-sites {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(240px, 100%), 1fr));
  gap: 8px 12px;
}

.proxy-list-field {
  margin-bottom: 0;
}

.proxy-site {
  min-width: 0;
  padding: 10px;
  border: 1px solid var(--el-border-color-light);
  border-radius: var(--el-border-radius-small);
  background: var(--el-fill-color-lighter);
}

.proxy-site-address {
  min-width: 0;
}

.proxy-site-address small {
  display: block;
  color: var(--el-text-color-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.proxy-site-actions {
  display: flex;
  flex-shrink: 0;
}

.proxy-site-actions .el-button + .el-button {
  margin-left: 0;
}

.proxy-site-result, .proxy-site-error {
  margin-top: 6px;
  font-size: 12px;
}

.proxy-site-error {
  color: var(--el-text-color-secondary);
  overflow-wrap: anywhere;
}

.proxy-custom {
  margin-top: 12px;
  flex-wrap: wrap;
}

.proxy-custom .el-input {
  flex: 1 1 220px;
  min-width: 0;
}
</style>
