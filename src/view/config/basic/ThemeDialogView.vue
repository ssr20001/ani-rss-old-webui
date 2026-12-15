<template>
  <el-dialog v-model="dialogVisible" append-to-body align-center center destroy-on-close
             title="在线主题" width="min(780px, calc(100vw - 24px))">
    <div class="theme-toolbar">
      <el-input v-model="keyword" clearable placeholder="搜索主题名称、作者、描述或标签" prefix-icon="Search"/>
      <el-select v-model="sortMode" class="theme-sort-select" aria-label="主题排序方式">
        <el-option label="默认排序" value="default"/>
        <el-option label="名称排序" value="name"/>
      </el-select>
      <el-button :loading="loading" icon="Refresh" @click="loadThemes(true)">刷新列表</el-button>
    </div>
    <el-radio-group v-if="tags.length" v-model="selectedTag" class="theme-tags">
      <el-radio-button label="全部" value=""/>
      <el-radio-button v-for="tag in tags" :key="tag" :label="tag" :value="tag"/>
    </el-radio-group>
    <el-alert v-if="loadError" :title="loadError" type="error" :closable="false" show-icon/>
    <el-scrollbar max-height="50vh" v-loading="loading">
      <div class="theme-grid">
        <el-card v-for="item in filteredThemes" :key="item.url || '__default__'" shadow="never"
                 :class="{ 'theme-selected': isSelected(item) }">
          <div class="theme-heading">
            <el-text tag="strong">{{ item.name }}</el-text>
            <el-tag v-if="isSelected(item)" type="success" size="small">当前使用</el-tag>
          </div>
          <p class="theme-description">{{ item.description || '暂无描述' }}</p>
          <div class="theme-meta">
            <el-tag v-for="tag in item.tags" :key="tag" size="small">{{ tag }}</el-tag>
            <el-link v-if="item.author" :href="`https://github.com/${encodeURIComponent(item.author)}`"
                     target="_blank" rel="noopener noreferrer">@{{ item.author }}</el-link>
          </div>
          <el-button class="theme-select" bg text type="primary" :disabled="isSelected(item)"
                     @click="selectTheme(item)">使用此主题</el-button>
        </el-card>
      </div>
      <el-empty v-if="!loading && !filteredThemes.length" description="没有找到匹配的主题"/>
    </el-scrollbar>
    <template #footer>
      <div class="theme-footer">
        <el-link type="primary" href="https://github.com/wushuo894/ani-rss-css"
                 target="_blank" rel="noopener noreferrer">社区主题仓库</el-link>
        <el-text size="small">选择后立即预览，关闭此弹窗后点击设置页「确定」保存。</el-text>
        <el-button type="primary" @click="dialogVisible = false">完成</el-button>
      </div>
    </template>
  </el-dialog>
</template>

<script setup>
import {computed, ref, watch} from 'vue'
import {configData} from '@/js/config.js'
import {themes} from '@/js/http.js'

const props = defineProps({
  modelValue: {type: Object, default: () => ({...configData.theme, tags: []})}
})
const emit = defineEmits(['update:modelValue'])
const dialogVisible = ref(false)
const loading = ref(false)
const loaded = ref(false)
const loadError = ref('')
const keyword = ref('')
const selectedTag = ref('')
const THEME_SORT_KEY = 'ani-rss-theme-sort'
const sortMode = ref('default')
try { if (localStorage.getItem(THEME_SORT_KEY) === 'name') sortMode.value = 'name' } catch {}
watch(sortMode, value => { try { localStorage.setItem(THEME_SORT_KEY, value) } catch {} })
const tags = ref([])
const themeList = ref([])
const defaultTheme = {...configData.theme, description: '使用 ANI-RSS 原生内置样式', tags: []}
const isSelected = item => (item.url || '') === (props.modelValue?.url || '')

const filteredThemes = computed(() => {
  const query = keyword.value.trim().toLowerCase()
  const result = [defaultTheme, ...themeList.value].filter(item => {
    if (selectedTag.value && item.url && !item.tags.includes(selectedTag.value)) return false
    return [item.name, item.author, item.description, ...item.tags].join(' ').toLowerCase().includes(query)
  })
  if (sortMode.value !== 'name') return result
  return result.sort((a, b) => {
    if (Boolean(a.url) !== Boolean(b.url)) return a.url ? 1 : -1
    return String(a.name || '').localeCompare(String(b.name || ''), 'zh-CN', {
      numeric: true, sensitivity: 'base'
    })
  })
})

const loadThemes = async (refresh = false) => {
  if (loading.value) return
  loading.value = true
  loadError.value = ''
  try {
    const {data} = await themes(refresh)
    themeList.value = (Array.isArray(data?.themes) ? data.themes : [])
        .filter(item => item && typeof item.url === 'string' && item.url)
        .map(item => ({...item, tags: Array.isArray(item.tags) ? item.tags : []}))
    tags.value = Array.isArray(data?.tags) ? data.tags : []
    if (!tags.value.includes(selectedTag.value)) selectedTag.value = ''
    loaded.value = true
  } catch (error) {
    loadError.value = error.message || '无法获取主题列表，请稍后刷新重试'
  } finally {
    loading.value = false
  }
}

const selectTheme = item => {
  emit('update:modelValue', {
    name: item.name || '默认',
    author: item.url ? (item.author || '') : '',
    description: item.url ? (item.description || '') : '',
    url: item.url || '',
    tags: [...item.tags],
    t: item.url ? Date.now() : 0
  })
}

const show = () => {
  dialogVisible.value = true
  if (!loaded.value) loadThemes()
}
defineExpose({show})
</script>

<style scoped>
.theme-toolbar, .theme-heading, .theme-meta, .theme-footer {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.theme-toolbar .el-input {
  flex: 1;
  min-width: 180px;
}
.theme-sort-select {
  width: 130px;
  flex-shrink: 0;
}
.theme-tags {
  margin: 12px 0;
}
.theme-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(230px, 100%), 1fr));
  gap: 8px;
  padding: 4px;
}
.theme-selected {
  border-color: var(--el-color-primary);
}
.theme-heading {
  justify-content: space-between;
}
.theme-description {
  font-size: 13px;
  color: var(--el-text-color-secondary);
  overflow-wrap: anywhere;
}
.theme-meta {
  min-height: 24px;
}
.theme-select {
  margin-top: 12px;
}
.theme-footer {
  justify-content: space-between;
}
</style>
