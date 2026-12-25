<template>
  <el-dialog v-model="dialogVisible" :title="detail.title || ani.title" append-to-body align-center center
             width="min(920px, calc(100vw - 24px))" class="play-list-dialog" @close="onClose">
    <div v-loading="listLoading" class="play-dialog-content" element-loading-text="正在加载视频列表…">
      <template v-if="list.length">
        <div class="play-dialog-heading">
          <div>
            <div class="play-dialog-subtitle">已下载 {{ list.length }} 集</div>
            <div v-if="detail.seasonTitle || detail.plot" class="play-dialog-description">
              {{ detail.seasonTitle || `第 ${detail.season || ani.season || 1} 季` }}
              <span v-if="detail.plot"> · {{ detail.plot }}</span>
            </div>
          </div>
          <el-button size="small" text bg @click="closePlayer">收起播放器</el-button>
        </div>

        <el-scrollbar max-height="250px" class="episode-scrollbar">
          <div class="episode-grid">
            <button v-for="(item, index) in list" :key="item.filename || index" type="button"
                    class="episode-card" :class="{'is-selected': selectedItem === item}"
                    @click="selectEpisode(item)">
              <span class="episode-card-copy">
                <strong>{{ episodeTitle(item, index) }}</strong>
                <small>{{ item.formatSize || '未知大小' }} · {{ item.lastModifyFormat || '未知时间' }}</small>
              </span>
              <el-icon class="episode-card-icon"><VideoPlay/></el-icon>
            </button>
          </div>
        </el-scrollbar>

        <section v-if="selectedItem" class="inline-player-section">
          <div class="inline-player-heading">
            <div class="inline-player-title" :title="selectedItem.name || selectedItem.title">
              <span class="playing-dot"/>{{ episodeTitle(selectedItem, list.indexOf(selectedItem)) }}
            </div>
            <span class="inline-player-meta">{{ selectedItem.formatSize || '' }}</span>
          </div>
          <div v-loading="playerLoading" class="inline-player-body" element-loading-text="正在加载播放器…">
            <component :is="playerComponent" v-if="playerComponent && !playerLoading"
                       :key="playerKey" :play-item="selectedItem"/>
            <div v-else class="player-placeholder">选择剧集后加载播放器</div>
          </div>
        </section>

        <div class="play-dialog-footer">
          <span>共 {{ list.length }} 项</span>
          <span v-if="selectedItem?.overview" class="selected-overview">{{ selectedItem.overview }}</span>
        </div>
      </template>
      <div v-else-if="!listLoading" class="empty-content">
        <el-text type="danger">未下载集数或 docker 映射存在问题</el-text>
      </div>
    </div>
  </el-dialog>
</template>

<script setup>
import {nextTick, ref} from 'vue'
import {VideoPlay} from '@element-plus/icons-vue'
import {fromNow} from '@/js/format.js'
import {toApiFile} from '@/js/global.js'
import * as http from '@/js/http.js'

const dialogVisible = ref(false)
const listLoading = ref(false)
const playerLoading = ref(false)
const list = ref([])
const ani = ref({})
const detail = ref({})
const selectedItem = ref(null)
const playerComponent = ref(null)
const playerKey = ref(0)
let requestId = 0

const episodeTitle = (item, index) => {
  const episode = Number.isFinite(Number(item.episode)) ? `第 ${Number(item.episode)} 集` : `第 ${index + 1} 集`
  return item.episodeTitle ? `${episode} · ${item.episodeTitle}` : (item.title || item.name || episode)
}

const normalizeItems = items => items.map(item => ({
  ...item,
  src: item.src || (item.filename ? toApiFile(item.filename) : ''),
  lastModifyFormat: fromNow(item.lastModify)
}))

const loadPlayer = async item => {
  const currentRequest = ++requestId
  playerLoading.value = true
  selectedItem.value = item
  playerComponent.value = null
  try {
    await nextTick()
    const component = (await import('./MoviPlayerView.vue')).default
    if (currentRequest !== requestId || !dialogVisible.value) return
    playerComponent.value = component
    playerKey.value++
  } catch {
    playerComponent.value = null
  } finally {
    if (currentRequest === requestId) playerLoading.value = false
  }
}

const selectEpisode = item => loadPlayer(item)
const closePlayer = () => {
  requestId++
  selectedItem.value = null
  playerComponent.value = null
  playerLoading.value = false
}

const onClose = () => {
  requestId++
  listLoading.value = false
  closePlayer()
}

const show = async it => {
  const currentRequest = ++requestId
  ani.value = it
  detail.value = {}
  list.value = []
  selectedItem.value = null
  playerComponent.value = null
  listLoading.value = true
  dialogVisible.value = true
  try {
    const response = await http.playDetail(it)
    if (currentRequest !== requestId || !dialogVisible.value) return
    detail.value = response.data || {}
    list.value = normalizeItems(Array.isArray(detail.value.items) ? detail.value.items : [])
  } catch {
    try {
      const response = await http.playList(it)
      if (currentRequest !== requestId || !dialogVisible.value) return
      list.value = normalizeItems(Array.isArray(response.data) ? response.data : [])
    } catch {
      list.value = []
    }
  } finally {
    if (currentRequest === requestId) listLoading.value = false
  }
}

defineExpose({show})
</script>

<style scoped>
.play-dialog-content{min-height:210px}.play-dialog-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;margin-bottom:12px}.play-dialog-subtitle{color:var(--el-text-color-primary);font-size:14px;font-weight:600}.play-dialog-description{max-width:690px;margin-top:5px;color:var(--el-text-color-secondary);font-size:12px;line-height:1.6;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.episode-scrollbar{padding:2px 4px 4px}.episode-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.episode-card{display:flex;align-items:center;justify-content:space-between;gap:10px;min-width:0;padding:10px 11px;border:1px solid var(--el-border-color-light);border-radius:8px;background:var(--el-fill-color-blank);color:var(--el-text-color-primary);text-align:left;transition:border-color .18s ease,background .18s ease,box-shadow .18s ease}.episode-card:hover,.episode-card.is-selected{border-color:var(--el-color-primary-light-5);background:var(--el-color-primary-light-9)}.episode-card.is-selected{box-shadow:0 0 0 1px color-mix(in srgb,var(--el-color-primary) 20%,transparent)}.episode-card-copy{min-width:0}.episode-card-copy strong,.episode-card-copy small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.episode-card-copy strong{font-size:12px;font-weight:500}.episode-card-copy small{margin-top:5px;color:var(--el-text-color-secondary);font-size:11px}.episode-card-icon{flex:none;color:var(--el-color-primary);font-size:18px}.inline-player-section{margin-top:13px;overflow:hidden;border:1px solid var(--el-border-color-light);border-radius:10px;background:var(--el-fill-color-lighter)}.inline-player-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 12px;border-bottom:1px solid var(--el-border-color-lighter)}.inline-player-title{min-width:0;overflow:hidden;color:var(--el-text-color-primary);font-size:12px;text-overflow:ellipsis;white-space:nowrap}.playing-dot{display:inline-block;width:7px;height:7px;margin-right:6px;border-radius:50%;background:var(--el-color-primary);vertical-align:1px}.inline-player-meta{flex:none;color:var(--el-text-color-secondary);font-size:11px}.inline-player-body{min-height:220px;padding:10px;background:#101820}.player-placeholder{display:grid;min-height:200px;place-items:center;color:#9fb0c2;font-size:12px}.play-dialog-footer{display:flex;align-items:center;gap:12px;min-width:0;padding:10px 4px 0;color:var(--el-text-color-secondary);font-size:11px}.selected-overview{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.empty-content{display:flex;min-height:200px;align-items:center;justify-content:center}@media(max-width:620px){.episode-grid{grid-template-columns:1fr}.play-dialog-heading{align-items:stretch;flex-direction:column;gap:8px}.play-dialog-heading .el-button{align-self:flex-end}.inline-player-heading{align-items:flex-start;flex-direction:column;gap:4px}}
</style>
