<template>
  <div class="plugin-page">
    <el-alert v-if="needRestart" title="插件已变更，需要重启 ANI-RSS 后生效" type="warning" :closable="false">
      <template #default>
        新安装、更新或卸载的插件将在服务重启后自动加载或移除。
        <el-button size="small" :loading="restarting" :disabled="busy" @click="restart">立即重启</el-button>
      </template>
    </el-alert>
    <div class="toolbar">
      <UploadView url="api/plugins/upload" :extensions="['jar']" :disabled="busy" :callback="uploaded">
        <template #default="{ uploading }">
          <el-button bg icon="Upload" :loading="uploading" :disabled="busy">上传插件</el-button>
        </template>
      </UploadView>
      <el-button bg icon="Refresh" :loading="loading" :disabled="busy" @click="load(true)">刷新插件源</el-button>
      <el-button v-if="sourcesSupported" bg icon="Setting" :disabled="busy" @click="sourceVisible = true">插件源</el-button>
      <el-button bg icon="Download" :loading="operation === 'all'" :disabled="busy || !updateCount" @click="updateAll">
        更新全部 ({{ updateCount }})
      </el-button>
      <el-text v-if="version" type="info">ANI-RSS v{{ version }}</el-text>
    </div>
    <div class="toolbar">
      <el-input v-model.trim="keyword" clearable placeholder="搜索插件、作者、简介或来源" class="search"/>
      <el-select v-model="filter" class="filter">
        <el-option label="全部" value="all"/>
        <el-option label="已安装" value="installed"/>
        <el-option label="可更新" value="update"/>
        <el-option label="WebUI" value="webui"/>
        <el-option label="下载器" value="download"/>
        <el-option label="通知" value="notification"/>
      </el-select>
      <el-select v-model="sortMode" class="filter" aria-label="插件排序方式">
        <el-option label="默认排序" value="default"/>
        <el-option label="名称排序" value="name"/>
      </el-select>
    </div>
    <el-skeleton v-if="loading" :rows="5" animated/>
    <template v-else>
      <el-empty v-if="!filtered.length" description="没有匹配的插件"/>
      <el-card v-for="item in filtered" :key="item.filename || item.id" shadow="never">
        <div class="toolbar identity">
          <el-text tag="b">{{ item.name || item.id || item.filename }}</el-text>
          <el-tag size="small">{{ typeLabel(item.type) }}</el-tag>
          <el-tag v-if="item.hasUpdate" type="warning" size="small">有更新</el-tag>
          <el-tag v-else-if="item.installed" type="success" size="small">已安装</el-tag>
          <el-tag v-if="item.compatible === false" type="danger" size="small">需要 ANI-RSS ≥ {{ item.minVersion }}</el-tag>
          <el-tag v-if="item.thirdParty" type="warning" size="small" :title="`来自第三方源：${item.sourceName || '第三方源'}`">{{ item.sourceName || '第三方源' }}</el-tag>
        </div>
        <el-text size="small" type="info">{{ item.author ? `@${item.author} · ` : '' }}{{ item.installedVersion || item.version || '?' }}<span v-if="item.hasUpdate"> → {{ item.version }}</span></el-text>
        <p>{{ item.description || '暂无简介' }}</p>
        <div class="toolbar">
          <el-tag v-for="tag in item.tags || []" :key="tag" size="small" type="info">{{ tag }}</el-tag>
          <el-button v-if="item.owner && item.repo && item.filename" bg size="small" :disabled="busy || item.compatible === false"
                     :loading="operation === `install:${item.filename}`" @click="install(item)">
            {{ item.hasUpdate ? '更新' : item.installed ? '重装' : '安装' }}
          </el-button>
          <el-button v-if="item.installed" bg size="small" type="danger" :disabled="busy"
                     :loading="operation === `delete:${item.filename}`" @click="remove(item)">卸载</el-button>
        </div>
      </el-card>
    </template>
    <PluginSourceDialogView v-model="sourceVisible" @saved="load(true)"/>
  </div>
</template>

<script setup>
import {computed, ref, watch} from 'vue'
import {ElMessage, ElMessageBox} from 'element-plus'
import UploadView from '@/view/custom/UploadView.vue'
import {restartService} from '@/js/restart.js'
import * as http from '@/js/http.js'
import PluginSourceDialogView from '@/view/config/PluginSourceDialogView.vue'

const props = defineProps({active: Boolean})
const loading = ref(false)
const operation = ref('')
const restarting = ref(false)
const needRestart = ref(false)
const sourceVisible = ref(false)
const confirmingInstall = ref(false)
const refreshPending = ref(false)
const items = ref([])
const version = ref('')
const keyword = ref('')
const filter = ref('all')
const PLUGIN_SORT_KEY = 'ani-rss-plugin-sort'
const sortMode = ref('default')
try { if (localStorage.getItem(PLUGIN_SORT_KEY) === 'name') sortMode.value = 'name' } catch {}
watch(sortMode, value => { try { localStorage.setItem(PLUGIN_SORT_KEY, value) } catch {} })
const busy = computed(() => loading.value || Boolean(operation.value) || restarting.value || sourceVisible.value || confirmingInstall.value)
const sourcesSupported = computed(() => {
  const match = version.value.match(/^v?(\d+)\.(\d+)\.(\d+)/)
  if (!match) return false
  const [, major, minor, patch] = match.map(Number)
  return major > 4 || (major === 4 && (minor > 1 || (minor === 1 && patch >= 3)))
})
const updateCount = computed(() => items.value.filter(p => p.installed && p.hasUpdate && p.compatible !== false).length)
const typeLabel = type => ({webui: 'WebUI', download: '下载器', notification: '通知'}[String(type).toLowerCase()] || type || '其他')
const filtered = computed(() => items.value.filter(item => {
  if (filter.value === 'installed' && !item.installed) return false
  if (filter.value === 'update' && !item.hasUpdate) return false
  if (!['all', 'installed', 'update'].includes(filter.value) && String(item.type).toLowerCase() !== filter.value) return false
  const q = keyword.value.toLowerCase()
  return !q || [item.id, item.name, item.author, item.description, item.filename, item.sourceName].some(value => String(value || '').toLowerCase().includes(q))
}).sort((a, b) => {
  if (Boolean(a.installed) !== Boolean(b.installed)) return a.installed ? -1 : 1
  if (sortMode.value !== 'name') return 0
  return String(a.name || a.id || '').localeCompare(String(b.name || b.id || ''), 'zh-CN', {
    numeric: true, sensitivity: 'base'
  })
}))

const load = async (refresh = false) => {
  if (loading.value) {
    if (refresh) refreshPending.value = true
    return
  }
  loading.value = true
  try {
    const res = await http.plugins(refresh)
    items.value = Array.isArray(res.data?.plugins) ? res.data.plugins : []
    version.value = res.data?.currentAniVersion || ''
  } catch {
    // API 模块已显示错误；保留现有列表供重试。
  } finally {
    loading.value = false
    if (refreshPending.value) {
      refreshPending.value = false
      await load(true)
    }
  }
}
const changed = async message => {
  needRestart.value = true
  ElMessage.success(message || '插件已变更，请重启 ANI-RSS 后生效')
  await load()
}
const uploaded = async res => {
  if (res?.code === 200) await changed(res.message)
  else ElMessage.error(res?.message || '插件上传失败')
}
const confirm = async (message, title) => {
  try {
    await ElMessageBox.confirm(message, title, {type: 'warning', confirmButtonText: '继续', cancelButtonText: '取消'})
    return true
  } catch { return false }
}
const install = async item => {
  if (busy.value || item.compatible === false) return
  confirmingInstall.value = true
  try {
    if (item.thirdParty && !item.installed && !await confirm(
        `「${item.name}」来自第三方插件源「${item.sourceName || '第三方源'}」。插件具有与 ANI-RSS 相同的系统权限，请确认信任该来源后再继续安装。`, '安装第三方插件')) return
    if (String(item.type).toLowerCase() === 'webui') {
      const other = items.value.find(p => p.installed && String(p.type).toLowerCase() === 'webui' && p.filename !== item.filename)
      if (other && !await confirm(`安装「${item.name}」会替换「${other.name}」，重启后生效。是否继续？`, '替换 WebUI')) return
    }
  } finally {
    confirmingInstall.value = false
  }
  if (busy.value) return
  operation.value = `install:${item.filename}`
  try { await changed((await http.installPlugin(item)).message) }
  catch { /* API 模块已提示 */ }
  finally { operation.value = '' }
}
const remove = async item => {
  if (busy.value) return
  const message = String(item.type).toLowerCase() === 'webui'
      ? `卸载「${item.name}」并重启后将恢复内置界面。是否继续？`
      : `卸载「${item.name}」需重启后生效。是否继续？`
  if (!await confirm(message, '卸载插件') || busy.value) return
  operation.value = `delete:${item.filename}`
  try { await changed((await http.deletePlugin(item.filename)).message) }
  catch { /* API 模块已提示 */ }
  finally { operation.value = '' }
}
const updateAll = async () => {
  if (busy.value || !updateCount.value) return
  operation.value = 'all'
  try {
    const res = await http.updateAllPlugins()
    if (Array.isArray(res.data) && res.data.length) await changed(res.message)
    else { ElMessage.info(res.message || '没有需要更新的插件'); await load() }
  } catch { /* API 模块已提示 */ }
  finally { operation.value = '' }
}
const restart = async () => {
  if (busy.value || !await confirm('重启期间页面会短暂断开。立即重启 ANI-RSS？', '重启服务') || busy.value) return
  restarting.value = true
  try {
    await restartService({text: '正在重启 ANI-RSS 以加载插件变更…'})
  } catch { /* API 模块已提示 */ }
  finally { restarting.value = false }
}
watch(() => props.active, active => { if (active) load() }, {immediate: true})
</script>

<style scoped>
.plugin-page { display: flex; flex-direction: column; gap: 12px; }
.toolbar { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
.toolbar :deep(.el-button + .el-button) { margin-left: 0; }
.search { flex: 1; min-width: 160px; }
.filter { width: 130px; }
.identity { margin-bottom: 6px; }
p { font-size: 13px; overflow-wrap: anywhere; }
</style>
