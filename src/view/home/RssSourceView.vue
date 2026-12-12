<template>
  <el-dialog v-model="batchVisible" append-to-body align-center center title="正在批量添加订阅"
             width="min(500px, calc(100vw - 24px))" :close-on-click-modal="false"
             :close-on-press-escape="false" :show-close="false">
    <el-progress :percentage="batchTotal ? Math.floor(batchNum / batchTotal * 100) : 0"/>
    <div>{{ batchNum }} / {{ batchTotal }}</div>
  </el-dialog>
  <el-dialog v-model="matchVisible" append-to-body align-center center title="选择匹配规则"
             width="min(500px, calc(100vw - 24px))">
    <el-radio-group v-model="match" class="match-list">
      <div v-for="(rules, index) in regexList" :key="index" class="match-item"
           :class="{'is-selected': match === matchValue(rules)}" @click="match = matchValue(rules)">
        <el-radio :value="matchValue(rules)">
          <template v-if="rules.length">
            <el-tag v-for="(rule, idx) in rules" :key="idx" class="tag-margin">{{ rule.label }}</el-tag>
          </template>
          <el-tag v-else type="success">全部</el-tag>
        </el-radio>
      </div>
    </el-radio-group>
    <div class="dialog-footer">
      <el-button bg text icon="Close" @click="matchVisible = false">取消</el-button>
      <el-button bg text icon="Check" type="primary" @click="confirmMatch">确定</el-button>
    </div>
  </el-dialog>
  <el-dialog v-model="dialogVisible" center :title="sourceMeta.title"
             :close-on-click-modal="!batchVisible" :close-on-press-escape="!batchVisible"
             :show-close="!batchVisible" @close="closeCatalog">
    <div class="content-wrapper">
      <div class="search-section">
        <el-radio-group :model-value="currentSource" class="source-selector"
                        :disabled="batchVisible || matchVisible" @change="show($event)">
          <el-radio-button v-for="(meta, code) in SOURCE_META" :key="code" :value="code">
            {{ meta.title }}
          </el-radio-button>
        </el-radio-group>
        <div v-if="sourceMeta.searchable" class="search-header">
          <el-input v-model="text" clearable placeholder="请输入搜索标题" prefix-icon="Search"
                    @clear="search" @keyup.enter="search"/>
          <el-button :loading="loading" bg text icon="Search" @click="search">搜索</el-button>
        </div>
        <div class="season-selector">
          <el-select v-if="data.seasons.length" v-model="season" class="season-select"
                     :disabled="text.length > 0 || loading" @change="changeSeason">
            <el-option v-for="item in data.seasons" :key="item.value" :label="item.label" :value="item.value"/>
          </el-select>
          <el-button :disabled="!selections.length || matchVisible || batchVisible" bg text icon="Plus"
                     @click="batchAddition">批量添加{{ selections.length ? ` (${selections.length})` : '' }}</el-button>
        </div>
      </div>
      <div class="scroll-container">
        <el-skeleton :loading="loading" animated :rows="12">
          <template #default>
            <el-scrollbar>
              <el-collapse v-model="activeName">
                <el-collapse-item v-for="week in data.weeks" :key="week.weekLabel" :name="week.weekLabel">
                  <template #title><span class="week-title">{{ week.weekLabel }}</span></template>
                  <div class="collapse-content">
                    <el-collapse accordion @change="collapseChange">
                      <el-collapse-item v-for="anime in week.items" :key="anime.id" :name="anime.id">
                        <template #title>
                          <div class="collapse-title">
                            <img v-if="anime.cover" :src="proxyImage(anime.cover)" class="cover"
                                 @click.stop="open(anime.url)">
                            <el-text :truncated="false" line-clamp="1" size="small" class="title-text">{{ anime.title }}</el-text>
                            <h4 v-if="anime.score > 0" class="score-color">{{ Number(anime.score).toFixed(1) }}</h4>
                            <el-badge v-if="anime.exists" class="badge-margin" type="primary" value="已订阅"/>
                          </div>
                        </template>
                        <div v-if="selectName === anime.id" class="group-content">
                          <el-skeleton :loading="!!groupLoading[anime.id]" animated :rows="4">
                            <template #default>
                              <el-empty v-if="groups[anime.id]?.length === 0" description="暂无字幕组" :image-size="60"/>
                              <el-collapse accordion>
                                <el-collapse-item v-for="group in groups[anime.id] || []" :key="group.rss">
                                  <template #title>
                                    <div class="group-title-wrapper">
                                      <el-checkbox :model-value="isSelected(group)" class="checkbox-margin"
                                                   :disabled="matchVisible || batchVisible" @click.stop
                                                   @change="toggleGroup($event, group)"/>
                                      <div class="group-label">
                                        <el-text style="max-width: 100px" truncated>{{ group.name }}</el-text>
                                        <el-text size="small">{{ groupUpdateText(group) }}</el-text>
                                      </div>
                                      <div v-if="showTag()">
                                        <el-tag v-for="tag in group.groupRegex?.tags || []" :key="tag" class="tag-margin">{{ tag }}</el-tag>
                                      </div>
                                      <div class="group-action">
                                        <el-button bg icon="Plus" :disabled="matchVisible || batchVisible"
                                                   @click.stop="chooseGroup(group)">添加</el-button>
                                      </div>
                                    </div>
                                  </template>
                                  <div class="group-items">
                                    <el-card v-for="(item, idx) in group.items || []" :key="idx" shadow="never" class="item-margin">
                                      <h5>{{ item.title }}</h5>
                                      <div class="item-footer">
                                        <p>{{ item.formatSize }} {{ item.publishedAt ? formatDate(item.publishedAt) : '' }}</p>
                                        <div>
                                          <el-button :icon="DocumentCopy" bg text @click="copy(item.magnet)"/>
                                          <el-button v-if="item.torrent" :icon="DownloadIcon" bg text @click="open(item.torrent)"/>
                                        </div>
                                      </div>
                                    </el-card>
                                  </div>
                                </el-collapse-item>
                              </el-collapse>
                            </template>
                          </el-skeleton>
                        </div>
                      </el-collapse-item>
                    </el-collapse>
                  </div>
                </el-collapse-item>
              </el-collapse>
              <el-empty v-if="!data.weeks.length" description="暂无番剧"/>
            </el-scrollbar>
          </template>
        </el-skeleton>
      </div>
    </div>
  </el-dialog>
</template>

<script setup>
import {computed, ref} from 'vue'
import {ElMessage} from 'element-plus'
import {DocumentCopy, Download as DownloadIcon} from '@element-plus/icons-vue'
import {proxyImage} from '@/js/global.js'
import {formatDate, fromNow} from '@/js/format.js'
import * as http from '@/js/http.js'
import {
  SOURCE_META, normalizeSource, rssSourceList, rssSourceGroups, extractMikanSearchText,
  groupBgmUrl, groupSelections, makeRssRequest
} from '@/js/rss-source.js'

const emit = defineEmits(['callback'])
const currentSource = ref('mikan')
const sourceMeta = computed(() => SOURCE_META[currentSource.value])
const dialogVisible = ref(false)
const loading = ref(false)
const data = ref({seasons: [], weeks: []})
const text = ref('')
const season = ref('')
const activeName = ref('')
const selectName = ref('')
const groups = ref({})
const groupLoading = ref({})
const selections = ref([])
let session = 0
let listRequest = 0

// Shared entry; legacy wrappers retain show(ani) / show(bgmUrl).
const show = (source = 'mikan', payload = '') => {
  if (batchVisible.value) return
  session++
  currentSource.value = normalizeSource(source)
  data.value = {seasons: [], weeks: []}
  groups.value = {}
  groupLoading.value = {}
  selections.value = []
  season.value = ''
  activeName.value = ''
  selectName.value = ''
  pendingGroup.value = null
  matchVisible.value = false
  text.value = currentSource.value === 'mikan' ? extractMikanSearchText(payload) : ''
  dialogVisible.value = true
  const bgmUrl = currentSource.value === 'mikan' ? '' :
      (typeof payload === 'string' ? payload : payload?.bgmUrl || '')
  return fetchList({text: text.value, bgmUrl})
}

const fetchList = async (query = {}) => {
  const request = ++listRequest
  const opened = session
  loading.value = true
  selectName.value = ''
  groups.value = {}
  groupLoading.value = {}
  try {
    const res = await rssSourceList({source: currentSource.value, text: '', season: '', bgmUrl: '', ...query})
    if (request !== listRequest || opened !== session) return
    const catalog = res.data || {}
    if (catalog.seasons?.length) data.value.seasons = catalog.seasons
    data.value.weeks = catalog.weeks || []
    activeName.value = data.value.weeks[0]?.weekLabel || ''
    season.value = catalog.currentSeason || season.value || data.value.seasons.find(item => item.selected)?.value || ''
    if (catalog.totalItem === 0 || !data.value.weeks.length) ElMessage.warning('搜索结果为空')
  } catch (error) {
    if (request === listRequest && opened === session) ElMessage.error(error?.message || '番剧列表加载失败')
  } finally {
    if (request === listRequest && opened === session) loading.value = false
  }
}

const search = () => {
  if (currentSource.value === 'mikan' && text.value.length === 1) {
    ElMessage.error('搜索最少需要两个字符')
    return
  }
  return fetchList({text: text.value, season: season.value})
}
const changeSeason = value => fetchList({season: value})
const collapseChange = async id => {
  selectName.value = id || ''
  if (!id || groups.value[id] || groupLoading.value[id]) return
  const opened = session
  const catalogRequest = listRequest
  groupLoading.value[id] = true
  try {
    const res = await rssSourceGroups(currentSource.value, id)
    if (opened === session && catalogRequest === listRequest) groups.value[id] = res.data || []
  } catch (error) {
    if (opened === session && catalogRequest === listRequest) ElMessage.error(error?.message || '字幕组加载失败')
  } finally {
    if (opened === session && catalogRequest === listRequest) groupLoading.value[id] = false
  }
}
const closeCatalog = () => {
  session++
  loading.value = false
  matchVisible.value = false
}
const groupUpdateText = group => group.updateDay ||
    (group.lastUpdatedAt ? fromNow(group.lastUpdatedAt, 'MM/DD/YYYY') : '')

const matchVisible = ref(false)
const match = ref('[]')
const regexList = ref([])
const pendingGroup = ref(null)
const batchMatch = ref(false)
const matchValue = rules => JSON.stringify(rules.map(rule => rule.regex))
const isSelected = group => selections.value.some(item => item.rss === group.rss)
const chooseGroup = (group, batch = false) => {
  pendingGroup.value = group
  batchMatch.value = batch
  match.value = JSON.stringify(selections.value.find(item => item.rss === group.rss)?.match || [])
  regexList.value = [...(group.groupRegex?.regexList || []).filter(rules => rules.length), []]
  matchVisible.value = true
}
const toggleGroup = (checked, group) => {
  if (!checked) selections.value = selections.value.filter(item => item.rss !== group.rss)
  else chooseGroup(group, true)
}
const confirmMatch = () => {
  const group = pendingGroup.value
  if (!group) return
  if (batchMatch.value) {
    selections.value = selections.value.filter(item => item.rss !== group.rss)
    selections.value.push({...group, match: JSON.parse(match.value)})
  } else {
    emit('callback', {url: group.rss, bgmUrl: groupBgmUrl(group), subgroup: group.name,
      match: match.value, type: sourceMeta.value.rssType, source: currentSource.value})
    dialogVisible.value = false
  }
  matchVisible.value = false
}

const batchVisible = ref(false)
const batchNum = ref(0)
const batchTotal = ref(0)
const batchAddition = async () => {
  if (batchVisible.value || !selections.value.length) return
  const source = currentSource.value
  const tasks = groupSelections(selections.value)
  batchTotal.value = tasks.reduce((sum, items) => sum + items.length, 0)
  batchNum.value = 0
  batchVisible.value = true
  try {
    for (const items of tasks) {
      const request = makeRssRequest(source, items)
      const ani = (await http.rssToAni(request)).data
      // Parsing must not overwrite the selected rules (including standby groups).
      ani.match = request.match
      ani.standbyRssList = request.standbyRssList
      if (!await http.addAni(ani)) break
      batchNum.value += items.length
      const added = new Set(items.map(item => item.rss))
      selections.value = selections.value.filter(item => !added.has(item.rss))
    }
    if (batchNum.value === batchTotal.value) ElMessage.success('添加成功')
  } catch (error) {
    ElMessage.error(error?.message || '添加订阅失败')
  } finally {
    batchVisible.value = false
    if (batchNum.value) window.$reLoadList?.()
  }
}
const showTag = () => window.innerWidth > 900
const open = url => { if (url) window.open(url) }
const copy = value => {
  const input = document.createElement('input')
  input.value = value || ''
  document.body.appendChild(input)
  input.select()
  document.execCommand('copy')
  document.body.removeChild(input)
  ElMessage.success('已复制')
}
defineExpose({show})
</script>

<style scoped>
.el-collapse { --el-collapse-header-height: 55px; }
.content-wrapper { min-height: 300px; }
.search-section { margin: 4px; }
.source-selector { display: flex; flex-wrap: wrap; margin-bottom: 8px; }
.search-header { display: flex; justify-content: space-between; gap: 4px; }
.season-selector { display: flex; margin-top: 4px; justify-content: space-between; gap: 4px; }
.season-select { max-width: 140px; }
.scroll-container { margin: 8px 0 4px; height: min(600px, 65vh); }
.scroll-container > .el-skeleton { height: 100%; }
.week-title { margin-left: 4px; font-weight: bold; }
.collapse-content, .group-content, .group-items { margin-left: 15px; }
.group-content { min-height: 50px; }
.collapse-title { display: flex; align-items: center; min-width: 0; }
.title-text { margin-left: 6px; line-height: 1.6; font-weight: bold; }
.score-color { color: #E800A4; margin-left: 4px; }
.badge-margin { margin-left: 4px; }
.cover { border-radius: var(--el-border-radius-base); cursor: pointer; width: 45px; height: 45px; object-fit: cover; flex-shrink: 0; }
.group-title-wrapper { width: 100%; display: flex; align-items: center; justify-content: space-between; min-width: 0; }
.checkbox-margin { margin-right: 8px; }
.group-label { display: flex; align-items: center; flex: 1; text-align: start; gap: 4px; min-width: 0; }
.group-action { display: flex; align-items: center; margin-right: 14px; margin-left: 4px; }
.tag-margin { margin-right: 4px; }
.item-margin { margin-bottom: 4px; }
.item-footer { width: 100%; display: flex; justify-content: space-between; align-items: center; gap: 4px; }
.item-footer p { overflow-wrap: anywhere; }
.dialog-footer { display: flex; width: 100%; justify-content: flex-end; margin-top: 8px; }
.match-list { display: flex; flex-direction: column; width: 100%; gap: 8px; }
.match-item { width: 100%; border: 1px solid var(--el-border-color); border-radius: var(--el-border-radius-base); cursor: pointer; padding: 8px; box-sizing: border-box; }
.match-item:hover { border-color: var(--el-color-primary); }
.match-item.is-selected { border-color: var(--el-color-primary); background: var(--el-color-primary-light-9); }
.match-item .el-radio { width: 100%; height: auto; margin-right: 0; white-space: normal; }
.match-item :deep(.el-radio__label) { white-space: normal; line-height: 1.8; }
</style>
