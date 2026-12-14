<template>
  <el-dialog v-model="dialogVisible" :title="playItem.name" append-to-body align-center center
             width="min(880px, calc(100vw - 24px))" @close="onClose">
    <div class="content" v-loading="loading" element-loading-text="正在加载播放器…">
      <component :is="playerComponent" :key="playerKey" :play-item="playItem"
                 v-if="dialogVisible && !loading && playerComponent"/>
    </div>
  </el-dialog>
</template>

<script setup>
import {nextTick, onBeforeUnmount, ref, shallowRef} from 'vue'
import {ElMessage} from 'element-plus'
import {toApiFile} from '@/js/global.js'

const loading = ref(false)
const dialogVisible = ref(false)
const playItem = ref({})
const playerComponent = shallowRef()
const playerKey = ref(0)
let requestId = 0

const show = async item => {
  if (typeof item?.filename !== 'string' || !item.filename.trim()) {
    ElMessage.error('视频文件路径无效，请刷新列表后重试')
    return
  }
  const currentRequest = ++requestId
  loading.value = true
  playItem.value = {...item, src: toApiFile(item.filename)}
  dialogVisible.value = true
  try {
    // Unmount the previous player before opening another file, even from a cached component.
    await nextTick()
    const component = playerComponent.value || (await import('./MoviPlayerView.vue')).default
    if (currentRequest !== requestId || !dialogVisible.value) return
    playerComponent.value = component
    playerKey.value++
  } catch {
    if (currentRequest !== requestId) return
    ElMessage.error('播放器加载失败，请刷新页面后重试')
    dialogVisible.value = false
  } finally {
    if (currentRequest === requestId) loading.value = false
  }
}

const onClose = () => {
  requestId++
  dialogVisible.value = false
  loading.value = false
  playItem.value = {}
}

onBeforeUnmount(onClose)
defineExpose({show})
</script>

<style scoped>
.content {
  width: 100%;
  min-height: 260px;
}
</style>
