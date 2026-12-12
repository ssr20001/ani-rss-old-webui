<template>
  <el-card shadow="never" class="jvm-panel">
    <template #header>
      <div class="jvm-toolbar">
        <strong>运行环境与 JVM</strong>
        <div class="jvm-actions">
          <el-button size="small" bg text icon="DocumentCopy" :disabled="!info" @click="copyDiagnosticInfo">
            复制诊断信息
          </el-button>
          <el-button size="small" bg text icon="Refresh" :loading="loading" @click="loadJvmInfo">刷新</el-button>
        </div>
      </div>
    </template>
    <el-alert v-if="error" :title="error" type="warning" :closable="false" show-icon/>
    <el-skeleton v-if="loading && !info" :rows="3" animated/>
    <template v-if="info">
      <dl class="jvm-grid">
        <div v-for="row in metrics" :key="row.label" class="jvm-metric">
          <dt>{{ row.label }}</dt>
          <dd>{{ row.value }}</dd>
          <el-progress v-if="row.percent !== undefined" :percentage="row.percent" :status="heapStatus"
                       :stroke-width="6" aria-label="堆内存使用率"/>
          <dd class="jvm-detail">{{ row.detail }}</dd>
        </div>
      </dl>
      <dl class="jvm-environment">
        <div v-for="row in environment" :key="row.label">
          <dt>{{ row.label }}</dt>
          <dd>{{ row.value }}</dd>
        </div>
      </dl>
      <div v-if="gcEntries.length" class="jvm-gc">
        <strong>GC 收集器</strong>
        <div class="jvm-tags">
          <el-tag v-for="entry in gcEntries" :key="entry" type="info">{{ entry }}</el-tag>
        </div>
      </div>
      <details v-if="info.inputArguments?.length" class="jvm-arguments">
        <summary>JVM 启动参数（{{ info.inputArguments.length }} 项）</summary>
        <ul>
          <li v-for="(arg, index) in info.inputArguments" :key="index"><code>{{ arg }}</code></li>
        </ul>
      </details>
    </template>
  </el-card>
</template>

<script setup>
import {computed, ref, watch} from 'vue'
import {useClipboard} from '@vueuse/core'
import {ElMessage} from 'element-plus'
import {formatSize, formatTime} from '@/js/format.js'
import {jvm} from '@/js/http.js'

const props = defineProps({config: Object, active: {type: Boolean, default: true}})
const info = ref(null)
const loading = ref(false)
const error = ref('')
const {copy} = useClipboard({legacy: true})

const loadJvmInfo = async () => {
  if (loading.value) return
  loading.value = true
  error.value = ''
  try {
    const {data} = await jvm()
    if (!data) throw new Error('未返回 JVM 信息')
    info.value = data
  } catch {
    error.value = '暂时无法读取 JVM 信息，请刷新重试。此功能需要 ANI-RSS 3.3.8 或更高版本。'
  } finally {
    loading.value = false
  }
}

const formatBytes = bytes => Number.isFinite(bytes) && bytes >= 0 ? (bytes === 0 ? '0 B' : formatSize(bytes)) : '—'
const formatCount = value => Number.isFinite(value) && value >= 0 ? value : '—'
const joinValues = (...values) => values.filter(Boolean).join(' · ') || '—'
const formatUptime = ms => {
  if (!Number.isFinite(ms) || ms < 0) return '—'
  let seconds = Math.floor(ms / 1000)
  const parts = []
  for (const [unit, size] of [['天', 86400], ['时', 3600], ['分', 60]]) {
    if (seconds >= size) {
      parts.push(`${Math.floor(seconds / size)} ${unit}`)
      seconds %= size
    }
  }
  parts.push(`${seconds} 秒`)
  return parts.join(' ')
}

const heapPercent = computed(() => {
  const {heapUsed, heapMax} = info.value || {}
  if (!Number.isFinite(heapUsed) || heapUsed < 0 || !(heapMax > 0)) return undefined
  return Math.min(100, Math.round(heapUsed / heapMax * 100))
})
const heapStatus = computed(() => heapPercent.value >= 85 ? 'exception' : heapPercent.value >= 70 ? 'warning' : undefined)
const metrics = computed(() => {
  const data = info.value
  if (!data) return []
  return [
    {label: '堆内存', value: `${formatBytes(data.heapUsed)} / ${formatBytes(data.heapMax)}`,
      detail: `已提交 ${formatBytes(data.heapCommitted)}`, percent: heapPercent.value},
    {label: '非堆内存', value: formatBytes(data.nonHeapUsed),
      detail: joinValues(`已提交 ${formatBytes(data.nonHeapCommitted)}`, data.nonHeapMax >= 0 && `上限 ${formatBytes(data.nonHeapMax)}`)},
    {label: '活动线程', value: formatCount(data.threadCount),
      detail: `峰值 ${formatCount(data.peakThreadCount)} · 守护 ${formatCount(data.daemonThreadCount)}`},
    {label: '运行时长', value: formatUptime(data.uptime),
      detail: data.startTime > 0 ? `启动于 ${formatTime(data.startTime)}` : '启动时间未知'}
  ]
})
const environment = computed(() => {
  const data = info.value
  if (!data) return []
  return [
    {label: 'JDK 版本', value: joinValues(data.javaVersion, data.javaVendor)},
    {label: 'JVM 实现', value: joinValues(data.vmName, data.vmVersion)},
    {label: '操作系统', value: joinValues(data.osName, data.osVersion, data.osArch, data.availableProcessors && `${data.availableProcessors} 核`)},
    {label: '时区与编码', value: joinValues(data.timezone, data.fileEncoding)}
  ]
})
const gcEntries = computed(() => (info.value?.gcList || []).map(gc =>
  `${gc.name}：${formatCount(gc.collectionCount)} 次 / ${formatCount(gc.collectionTime)} ms`
))

const copyDiagnosticInfo = async () => {
  if (!info.value) return
  const gitInfo = props.config?.gitInfo
  const lines = [
    `- **ANI-RSS**：${joinValues(props.config?.version && `v${props.config.version}`, gitInfo?.branch, gitInfo?.shortCommitId)}`,
    ...environment.value.map(row => `- **${row.label}**：${row.value}`),
    ...metrics.value.map(row => `- **${row.label}**：${row.value}（${row.detail}）`),
    ...(gcEntries.value.length ? [`- **GC**：${gcEntries.value.join('；')}`] : [])
  ]
  try {
    // 启动参数只供查看，不随诊断摘要复制。
    await copy(lines.join('\n'))
    ElMessage.success('已复制诊断信息')
  } catch {
    ElMessage.error('无法复制诊断信息，请检查剪贴板权限')
  }
}

watch(() => props.active, active => {
  if (active) loadJvmInfo()
}, {immediate: true})
</script>

<style scoped>
.jvm-panel {
  width: 100%;
  margin-top: 8px;
}

.jvm-toolbar, .jvm-actions, .jvm-tags {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.jvm-toolbar {
  justify-content: space-between;
}

.jvm-actions .el-button + .el-button {
  margin-left: 0;
}

.jvm-grid, .jvm-environment {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(160px, 100%), 1fr));
  gap: 8px;
}

.jvm-metric, .jvm-arguments {
  padding: 10px 12px;
  border-radius: var(--el-border-radius-small);
  background: var(--el-fill-color-lighter);
}

.jvm-environment, .jvm-gc, .jvm-arguments, .jvm-panel .el-alert + .jvm-grid {
  margin-top: 12px;
}

.jvm-panel dt, .jvm-detail {
  color: var(--el-text-color-secondary);
  font-size: 12px;
}

.jvm-panel dd {
  margin: 4px 0 0;
  overflow-wrap: anywhere;
}

.jvm-metric dd:first-of-type {
  font-weight: 600;
  margin-bottom: 6px;
}

.jvm-tags, .jvm-arguments ul {
  margin-top: 6px;
}

.jvm-arguments summary {
  cursor: pointer;
}

.jvm-arguments ul {
  padding-left: 16px;
  overflow-wrap: anywhere;
}

.jvm-arguments code {
  font: 12px Consolas, monospace;
}
</style>
