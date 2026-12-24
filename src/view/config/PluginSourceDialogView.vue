<template>
  <el-dialog v-model="visible" title="管理插件源" append-to-body align-center destroy-on-close
             width="min(620px, calc(100vw - 24px))" :before-close="beforeClose"
             :close-on-click-modal="!saving && !editorVisible" :close-on-press-escape="!saving && !editorVisible"
             :show-close="!saving" @closed="editorVisible = false">
    <div v-loading="loading" class="source-body">
      <el-alert title="第三方插件具有与 ANI-RSS 相同的系统权限，请仅添加可信来源。" type="warning" :closable="false"/>
      <div class="section-head"><b>内置源</b></div>
      <div class="source-card">
        <div class="source-main">
          <b>{{ official.name }}</b> <el-tag size="small" type="success">内置</el-tag>
          <div class="source-url" :title="official.url">{{ official.url || '尚未加载' }}</div>
        </div>
      </div>
      <div class="section-head">
        <b>第三方自定义源（{{ customList.length }}）</b>
        <el-button bg icon="Plus" size="small" :disabled="busy || !loaded" @click="openEditor(-1)">添加源</el-button>
      </div>
      <el-empty v-if="loaded && !customList.length" description="暂无第三方插件源" :image-size="64"/>
      <div class="source-list">
        <div v-for="(item, idx) in customList" :key="item.url" class="source-card" :class="{'is-disabled': !item.enabled}">
          <div class="source-main">
            <b>{{ item.name }}</b>
            <el-tag size="small" :type="item.enabled ? 'success' : 'info'">{{ item.enabled ? '已启用' : '已禁用' }}</el-tag>
            <div class="source-url" :title="item.url">{{ item.url }}</div>
          </div>
          <div class="source-actions">
            <el-button bg icon="Edit" size="small" :disabled="busy" :aria-label="`编辑${item.name}`" @click="openEditor(idx)"/>
            <el-button bg icon="Delete" size="small" type="danger" :disabled="busy" :aria-label="`删除${item.name}`" @click="removeRow(idx)"/>
          </div>
        </div>
      </div>
    </div>
    <template #footer>
      <el-button v-if="!loaded" :loading="loading" @click="load">重新加载</el-button>
      <el-button :disabled="saving || editorVisible || confirming" @click="visible = false">关闭</el-button>
    </template>
  </el-dialog>
  <el-dialog v-model="editorVisible" :title="editingIndex === -1 ? '添加插件源' : '编辑插件源'"
             append-to-body align-center destroy-on-close width="min(460px, calc(100vw - 24px))"
             :close-on-click-modal="!saving" :close-on-press-escape="!saving" :show-close="!saving">
    <el-form label-position="top" @submit.prevent="submitEditor">
      <el-form-item label="源名称">
        <el-input ref="nameInput" v-model.trim="form.name" maxlength="32" show-word-limit :disabled="saving" placeholder="例如：社区插件源"/>
      </el-form-item>
      <el-form-item label="源地址">
        <el-input v-model.trim="form.url" :disabled="saving" placeholder="https://example.com/plugins.json" @keyup.enter="submitEditor"/>
      </el-form-item>
      <el-form-item label="启用该插件源">
        <el-switch v-model="form.enabled" :disabled="saving"/>
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button :disabled="saving" @click="editorVisible = false">取消</el-button>
      <el-button type="primary" :loading="saving" @click="submitEditor">保存并刷新</el-button>
    </template>
  </el-dialog>
</template>

<script setup>
import {computed, nextTick, ref, watch} from 'vue'
import {ElMessage, ElMessageBox} from 'element-plus'
import * as http from '@/js/http.js'

const visible = defineModel({type: Boolean, default: false})
const emit = defineEmits(['saved'])
const loading = ref(false)
const saving = ref(false)
const confirming = ref(false)
const loaded = ref(false)
const official = ref({name: '官方源', url: ''})
const customList = ref([])
const editorVisible = ref(false)
const editingIndex = ref(-1)
const nameInput = ref(null)
const form = ref({name: '', url: '', enabled: true})
const busy = computed(() => loading.value || saving.value || confirming.value || editorVisible.value)
const cloneSources = list => list.map(item => ({name: item.name, url: item.url, enabled: item.enabled !== false}))

const load = async () => {
  if (loading.value || saving.value) return
  loading.value = true
  loaded.value = false
  try {
    const {data} = await http.pluginSources()
    official.value = data?.official || {name: '官方源', url: ''}
    customList.value = cloneSources(Array.isArray(data?.custom) ? data.custom : [])
    loaded.value = true
  } catch (error) {
    ElMessage.error(error?.message || '加载插件源失败，请重试')
  } finally {
    loading.value = false
  }
}

const beforeClose = done => {
  if (!saving.value && !editorVisible.value && !confirming.value) done()
}

const openEditor = idx => {
  if (busy.value || !loaded.value) return
  editingIndex.value = idx
  form.value = idx === -1 ? {name: '', url: '', enabled: true} : {...customList.value[idx]}
  editorVisible.value = true
  nextTick(() => nameInput.value?.focus())
}

const persist = async nextList => {
  if (saving.value) return false
  saving.value = true
  try {
    const res = await http.savePluginSources(nextList)
    customList.value = cloneSources(Array.isArray(res.data) ? res.data : nextList)
    ElMessage.success(res.message || '插件源保存成功')
    // 每次成功保存立即刷新父页面，不依赖弹窗关闭时机。
    emit('saved')
    return true
  } catch (error) {
    ElMessage.error(error?.message || '保存插件源失败，请重试')
    return false
  } finally {
    saving.value = false
  }
}

const submitEditor = async () => {
  if (saving.value || !editorVisible.value || !loaded.value) return
  const name = form.value.name.trim()
  const url = form.value.url.trim()
  if (!name) {
    ElMessage.warning('源名称不能为空')
    return
  }
  try {
    const parsed = new URL(url)
    if (!['http:', 'https:'].includes(parsed.protocol) || !parsed.hostname) throw new Error()
  } catch {
    ElMessage.warning('源地址必须为合法的 http/https 地址')
    return
  }
  const lowerUrl = url.toLowerCase()
  if (lowerUrl === (official.value.url || '').trim().toLowerCase()) {
    ElMessage.warning('第三方插件源不能与官方源地址重复')
    return
  }
  if (customList.value.some((item, idx) => idx !== editingIndex.value && item.url.trim().toLowerCase() === lowerUrl)) {
    ElMessage.warning('该插件源地址已存在')
    return
  }
  const nextList = cloneSources(customList.value)
  const record = {name, url, enabled: form.value.enabled}
  if (editingIndex.value === -1) nextList.push(record)
  else nextList[editingIndex.value] = record
  if (await persist(nextList)) editorVisible.value = false
}

const removeRow = async idx => {
  if (busy.value || !loaded.value) return
  const target = customList.value[idx]
  confirming.value = true
  try {
    await ElMessageBox.confirm(`确定删除第三方插件源「${target.name}」吗？`, '删除插件源', {
      confirmButtonText: '确认删除', cancelButtonText: '取消', type: 'warning'
    })
    await persist(customList.value.filter(item => item !== target))
  } catch {
    // 用户取消，不修改列表。
  } finally {
    confirming.value = false
  }
}

watch(visible, open => {
  if (open) {
    official.value = {name: '官方源', url: ''}
    customList.value = []
    editorVisible.value = false
    load()
  }
})
</script>

<style scoped>
.source-body { display: flex; flex-direction: column; gap: 12px; }
.section-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.source-list { display: flex; flex-direction: column; gap: 8px; max-height: 320px; overflow-y: auto; }
.source-card { display: flex; align-items: center; gap: 12px; padding: 10px; border: 1px solid var(--el-border-color); border-radius: 6px; }
.source-main { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.source-main .el-tag { margin-left: 6px; }
.source-url { font-size: 12px; color: var(--el-text-color-secondary); margin-top: 4px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.source-actions { display: flex; gap: 8px; flex-shrink: 0; }
.source-actions :deep(.el-button + .el-button) { margin-left: 0; }
.is-disabled { opacity: 0.65; }
@media (max-width: 450px) {
  .source-card { flex-direction: column; align-items: stretch; }
  .source-actions { justify-content: flex-end; }
}
</style>
