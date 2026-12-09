<template>
  <el-dialog v-model="downloadPathDialogVisible" append-to-body align-center center title="移动文件"
             width="min(440px, calc(100vw - 24px))" :close-on-click-modal="false" :before-close="cancelMove">
    <div class="move-heading">
      <span class="move-icon"><el-icon><FolderOpened/></el-icon></span>
      <div>
        <strong>下载位置已发生改动</strong>
        <p>是否将已下载的文件移动到新的保存路径？</p>
      </div>
    </div>
    <div class="move-path">
      <el-text size="small" type="info">新下载位置</el-text>
      <code>{{ downloadPath }}</code>
    </div>
    <template #footer>
      <el-button bg text @click="confirmMove(false)">不移动</el-button>
      <el-button type="danger" icon="Check" @click="confirmMove(true)">移动文件</el-button>
    </template>
  </el-dialog>
  <el-dialog v-model="dialogVisible" title="修改订阅" center v-if="dialogVisible">
    <AniView v-model:ani="ani" @callback="editChange"/>
  </el-dialog>
</template>

<script setup>

import {ref} from "vue";
import {ElMessage, ElMessageBox} from "element-plus";
import {FolderOpened} from "@element-plus/icons-vue";
import AniView from "./AniView.vue";
import {aniData} from "@/js/ani.js";
import * as http from '@/js/http.js'


const dialogVisible = ref(false)
const downloadPathDialogVisible = ref(false)

const ani = ref(aniData)

const downloadPath = ref('')
let finishEdit
let saving = false

const finish = () => {
  const callback = finishEdit
  finishEdit = undefined
  callback?.()
}

const cancelMove = done => {
  done()
  finish()
}

const confirmMove = async shouldMove => {
  if (saving || !finishEdit) return
  saving = true
  downloadPathDialogVisible.value = false
  try {
    if (shouldMove) {
      await ElMessageBox.confirm('将会移动整个文件夹，确定继续吗？', '移动确认', {
        confirmButtonText: '确认移动', confirmButtonClass: 'el-button--danger', cancelButtonText: '取消', type: 'warning'
      })
    }
    const res = await http.setAni(shouldMove, ani.value)
    ElMessage.success(res.message)
    window.$reLoadList()
    dialogVisible.value = false
  } catch {
    // 取消确认不提交；接口错误由请求层展示。
  } finally {
    saving = false
    finish()
  }
}

const editChange = async callback => {
  if (finishEdit) return
  finishEdit = callback
  try {
    const {data} = await http.downloadPath(ani.value)
    downloadPath.value = data.downloadPath
    if (data.change) {
      downloadPathDialogVisible.value = true
    } else {
      await confirmMove(false)
    }
  } catch {
    finish()
  }
}

const show = (item) => {
  ani.value = JSON.parse(JSON.stringify(item))
  ani.value.showDownlaod = true
  dialogVisible.value = true
}

defineExpose({
  show
})
</script>

<style scoped>
.move-heading {
  display: flex;
  align-items: center;
  gap: 12px;
  text-align: left;
}

.move-icon {
  flex-shrink: 0;
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: var(--el-border-radius-small);
  color: var(--el-color-warning);
  background: var(--el-color-warning-light-9);
  font-size: 20px;
}

.move-heading p {
  margin-top: 4px;
  color: var(--el-text-color-secondary);
}

.move-path {
  margin-top: 12px;
  padding: 10px 12px;
  border-radius: var(--el-border-radius-small);
  border: 1px solid var(--el-border-color-light);
  background: var(--el-fill-color-lighter);
  text-align: left;
}

.move-path code {
  display: block;
  margin-top: 4px;
  overflow-wrap: anywhere;
  font: 12px/1.5 Consolas, monospace;
}
</style>
