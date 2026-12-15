<template>
  <el-collapse>
    <el-collapse-item title="通知模板">
      <el-input v-model="props.config['notificationTemplate']" :autosize="{ minRows: 2}"
                placeholder="${text}" type="textarea"/>
      <div class="flex notification-template-link">
        <el-link type="primary" href="https://docs.wushuo.top/config/notification" target="_blank">
          通知模版示例
        </el-link>
      </div>
    </el-collapse-item>
  </el-collapse>
  <div class="notification-container">
    <el-text size="small" type="info">拖动左侧手柄调整执行顺序（也可聚焦手柄后按 ↑ / ↓），点击设置页「确定」保存。</el-text>
    <div>
      <div ref="gridRef" class="notification-grid">
        <el-card v-for="(it, index) in props.config['notificationConfigList']" :key="getItemKey(it)"
                 shadow="never" class="notification-card" :data-sort-idx="index"
                 :class="{ 'notification-card-disabled': !it['enable'], 'is-dragging': draggingItem === it }">
          <div class="flex notification-card-content">
            <div class="notification-card-main">
              <div class="notification-card-heading">
                <button type="button" class="notification-drag-handle" :aria-label="`调整 ${resolveCardLabel(it)} 的执行顺序`"
                        @pointerdown="startDrag($event, it)" @keydown.up.prevent="moveItem(index, index - 1)"
                        @keydown.down.prevent="moveItem(index, index + 1)">
                  ⠿
                </button>
                <span class="notification-sort-index">{{ index + 1 }}</span>
                <el-tooltip :content="it['enable'] ? '已启用' : '已禁用'" placement="top">
                  <span class="notification-status" :class="{ 'is-enabled': it['enable'] }"
                        role="img" :aria-label="it['enable'] ? '已启用' : '已禁用'" tabindex="0"/>
                </el-tooltip>
                <el-tooltip :content="resolveCardLabel(it)" placement="top">
                  <p class="notification-card-title">
                    {{ resolveCardLabel(it) }}
                  </p>
                </el-tooltip>
              </div>
              <el-text line-clamp="1" size="small" class="notification-card-text" truncated>
                {{ it['comment'] ? it['comment'] : '无备注' }}
              </el-text>
            </div>
            <div>
              <el-dropdown trigger="click">
                <el-button circle icon="MoreFilled" text class="notification-more-button" aria-label="通知操作"/>
                <template #dropdown>
                  <el-dropdown-menu>
                    <el-dropdown-item @click="toggleNotification(it)">
                      <el-text type="warning" v-if="it['enable']">
                        <el-icon>
                          <SwitchButton/>
                        </el-icon>
                        禁用
                      </el-text>
                      <el-text type="success" v-else>
                        <el-icon>
                          <SwitchButton/>
                        </el-icon>
                        启用
                      </el-text>
                    </el-dropdown-item>
                    <el-dropdown-item @click="notificationConfigRef?.show(it)">
                      <el-text type="primary">
                        <el-icon>
                          <Edit/>
                        </el-icon>
                        编辑
                      </el-text>
                    </el-dropdown-item>
                    <el-dropdown-item @click="del(it)" divided>
                      <el-text type="danger">
                        <el-icon>
                          <Delete/>
                        </el-icon>
                        删除
                      </el-text>
                    </el-dropdown-item>
                  </el-dropdown-menu>
                </template>
              </el-dropdown>
            </div>
          </div>
        </el-card>
      </div>
    </div>
    <el-button
        icon="FolderAdd"
        bg text
        type="primary"
        @click="add"
        class="notification-add-button"
        :loading="addLoading"
    >
      添加通知
    </el-button>
  </div>
  <NotificationConfigView ref="notificationConfigRef" v-model:config="props.config"/>
</template>

<script setup>
import NotificationConfigView from "./NotificationConfigView.vue";
import {onBeforeUnmount, onMounted, ref, shallowRef, watch} from "vue";

import {getLabel} from "@/js/notification-type.js";
import {Delete, Edit, SwitchButton} from "@element-plus/icons-vue";
import {newNotification, notificationPlugins} from "@/js/http.js";

const props = defineProps(['config'])
const gridRef = ref()
const draggingItem = shallowRef(null)
const itemKeys = new WeakMap()
let nextKey = 1
const getItemKey = item => {
  if (!itemKeys.has(item)) itemKeys.set(item, nextKey++)
  return itemKeys.get(item)
}
const syncSortOrder = () => {
  props.config.notificationConfigList?.forEach((item, index) => { item.sort = index + 1 })
}
const moveItem = (from, to) => {
  const list = props.config.notificationConfigList
  if (!Array.isArray(list) || from < 0 || to < 0 || from >= list.length || to >= list.length || from === to) return
  const [item] = list.splice(from, 1)
  list.splice(to, 0, item)
  syncSortOrder()
}
let pointerId = null
let captureElement = null
let lastMove = 0
const handlePointerMove = event => {
  if (event.pointerId !== pointerId || !draggingItem.value) return
  event.preventDefault()
  if (event.clientY < 64) window.scrollBy(0, -10)
  else if (event.clientY > window.innerHeight - 64) window.scrollBy(0, 10)
  if (performance.now() - lastMove < 140) return
  const cards = gridRef.value?.querySelectorAll('.notification-card') || []
  for (const card of cards) {
    const rect = card.getBoundingClientRect()
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) continue
    const from = props.config.notificationConfigList.indexOf(draggingItem.value)
    const to = Number(card.dataset.sortIdx)
    if (from !== to) {
      moveItem(from, to)
      lastMove = performance.now()
    }
    break
  }
}
function endDrag(event) {
  if (event && event.pointerId !== pointerId) return
  if (captureElement && pointerId !== null) {
    try { captureElement.releasePointerCapture(pointerId) } catch {}
  }
  pointerId = null
  captureElement = null
  draggingItem.value = null
  window.removeEventListener('pointermove', handlePointerMove)
  window.removeEventListener('pointerup', endDrag)
  window.removeEventListener('pointercancel', endDrag)
}
const startDrag = (event, item) => {
  if (pointerId !== null || (event.pointerType === 'mouse' && event.button !== 0)) return
  event.preventDefault()
  pointerId = event.pointerId
  captureElement = event.currentTarget
  draggingItem.value = item
  lastMove = 0
  try { captureElement.setPointerCapture(pointerId) } catch {}
  window.addEventListener('pointermove', handlePointerMove, {passive: false})
  window.addEventListener('pointerup', endDrag)
  window.addEventListener('pointercancel', endDrag)
}
onBeforeUnmount(() => endDrag())
// 对齐旧配置的执行顺序，显示顺序与后端保持一致。
watch(() => props.config.notificationConfigList, list => {
  endDrag()
  if (Array.isArray(list)) list.sort((a, b) => Number(a?.sort ?? 10) - Number(b?.sort ?? 10))
}, {immediate: true})

const pluginList = ref([])
const resolveCardLabel = item => {
  if (item?.notificationType === 'PLUGIN') {
    return pluginList.value.find(plugin => plugin.id === item.pluginName)?.name || item.pluginName || '插件通知'
  }
  return getLabel(item?.notificationType)
}
onMounted(() => {
  notificationPlugins()
      .then(res => { if (Array.isArray(res.data)) pluginList.value = res.data.filter(plugin => plugin?.id) })
      .catch(() => {})
})

let addLoading = ref(false)

let add = () => {
  addLoading.value = true
  newNotification()
      .then((res) => {
        props.config['notificationConfigList'].push(res.data)
        syncSortOrder()
        notificationConfigRef.value?.show(res.data)
      })
      .finally(() => {
        addLoading.value = false
      })
}

// 与编辑弹窗共用配置，切换后沿用设置页的保存流程。
const toggleNotification = (notification) => {
  notification.enable = !notification.enable
}

let del = (it) => {
  props.config['notificationConfigList'] = props.config['notificationConfigList'].filter(item => item !== it)
  syncSortOrder()
}

let notificationConfigRef = ref()

</script>

<style scoped>
.notification-template-link {
  width: 100%;
  justify-content: end;
}

.notification-container {
  margin-top: 8px;
  padding: 0 4px;
}

.notification-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(210px, 100%), 1fr));
  gap: 8px;
  margin-top: 8px;
}

.notification-card {
  min-width: 0;
  height: 88px;
}

.notification-card.is-dragging {
  opacity: 0.5;
  border-color: var(--el-color-primary);
}

.notification-drag-handle {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--el-text-color-secondary);
  font-size: 22px;
  cursor: grab;
  touch-action: none;
  user-select: none;
}

.notification-drag-handle:active {
  cursor: grabbing;
}

.notification-sort-index {
  color: var(--el-color-primary);
  font-size: 12px;
}

.notification-card :deep(.el-card__body) {
  height: 100%;
  box-sizing: border-box;
  padding: 16px;
}

.notification-card-content {
  height: 100%;
  align-items: center;
  justify-content: space-between;
}

.notification-card-main {
  min-width: 0;
  flex: 1;
}

.notification-card-heading {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}

.notification-status {
  flex: 0 0 8px;
  width: 8px;
  height: 8px;
  box-sizing: border-box;
  border: 1px solid var(--el-text-color-placeholder);
  border-radius: 50%;
}

.notification-status.is-enabled {
  border-color: var(--el-color-success);
  background: var(--el-color-success);
  box-shadow: 0 0 0 3px var(--el-color-success-light-9);
}

.notification-card-title {
  height: 22px;
  min-width: 0;
  margin: 0;
  overflow: hidden;
  line-height: 22px;
  font-weight: 500;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.notification-card-text {
  display: block;
  margin-left: 16px;
  color: var(--el-text-color-secondary);
}

.notification-card-disabled .notification-card-title {
  color: var(--el-text-color-secondary);
}

.notification-more-button {
  margin-left: 4px;
  color: var(--el-text-color-secondary);
}

.notification-add-button {
  margin-top: 12px;
}
</style>

<style>
/* 通知组件通用样式 - 非scoped以便子组件使用 */
.notification-input-width {
  width: 160px !important;
}

.notification-flex-between {
  justify-content: space-between;
  width: 100%;
}

.notification-margin-top-right {
  margin-top: 4px;
  margin-right: 4px;
}

.notification-margin-top-center {
  margin-top: 4px;
  align-items: center;
}

.notification-margin-left {
  margin-left: 4px;
}

.notification-flex-end {
  display: flex;
  justify-content: end;
}
</style>
