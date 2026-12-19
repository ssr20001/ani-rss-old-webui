<template>
  <div class="flex-center about-container">
    <div class="flex about-header">
      <img alt="icon.svg" height="80" src="/public/icon.svg" width="80"/>
      <div>
        <h1>ANI-RSS</h1>
        <el-tooltip
            :content="buildIdentity" :disabled="!buildIdentity"
            placement="right">
          <el-text class="mx-1 cursor-pointer" size="small">
            &nbsp;v{{ currentVersion }}
          </el-text>
        </el-tooltip>
      </div>
    </div>
    <div class="flex about-buttons">
      <div id="button-list">
        <el-button :icon="Github" bg text type="info" @click="openUrl('https://github.com/wushuo894/ani-rss')">GitHub
        </el-button>
        <el-button :icon="Book" bg text type="info" @click="openUrl('https://docs.wushuo.top')">使用文档</el-button>
        <el-button :icon="Telegram" bg text type="info" @click="openUrl('https://t.me/ani_rss')">TG群</el-button>
      </div>
    </div>
    <div v-loading.fullscreen.lock="actionLoading" class="flex about-actions">
      <el-button type="danger" bg text icon="Back" @click="confirmLogout">退出</el-button>
      <el-button bg text icon="RefreshRight" type="warning" @click="confirmStop(0)">重启</el-button>
      <el-button bg text icon="SwitchButton" type="danger" @click="confirmStop(1)">关闭</el-button>
      <el-badge :hidden="!updateInfo?.update" value="new">
        <el-button :loading="updateChecking" bg icon="Top" text type="success" @click="showUpdate">
          {{ updateInfo?.update ? '发现新版本' : '检查更新' }}
        </el-button>
      </el-badge>
    </div>
    <JvmInfoView :config="{...props.config, ...about}" :active="props.active"/>
  </div>
  <el-dialog v-model="dialogVisible" append-to-body align-center center title="版本更新"
             width="min(560px, calc(100vw - 24px))">
    <el-skeleton v-if="updateChecking" :rows="3" animated/>
    <el-alert v-else-if="!updateInfo" title="暂时无法检查更新，请稍后重试。" type="warning" :closable="false" show-icon/>
    <div v-else-if="updateInfo.update" class="update-body">
      <div class="update-summary">
        <div class="update-versions">
          <el-tag type="info">v{{ currentVersion }}</el-tag>
          <span aria-hidden="true">→</span>
          <el-link type="primary" :href="releaseUrl" target="_blank" rel="noopener noreferrer">v{{ updateInfo.latest }}</el-link>
        </div>
        <el-text size="small" type="info">{{ [updateInfo.date, updateInfo.formatSize].filter(Boolean).join(' · ') }}</el-text>
      </div>
      <section class="update-notes">
        <div class="update-notes-heading">
          <strong>更新内容</strong>
          <el-link type="primary" :href="releaseUrl" target="_blank" rel="noopener noreferrer">GitHub Release</el-link>
        </div>
        <el-scrollbar max-height="min(260px, 36vh)">
          <div class="markdown-body about-markdown" v-html="md.render(updateInfo.markdownBody || '')"/>
        </el-scrollbar>
      </section>
      <el-alert title="更新依赖于 GitHub，需要网络环境支持" type="info" :closable="false" show-icon/>
    </div>
    <el-result v-else icon="success" title="当前已是最新版本" :sub-title="`v${currentVersion}`"/>
    <template #footer>
      <div class="about-dialog-footer">
        <el-button bg text icon="Tickets" type="primary" @click="openUrl('https://docs.wushuo.top/history')">更新历史</el-button>
        <div class="about-dialog-actions">
          <el-button bg text @click="dialogVisible = false">取消</el-button>
          <el-button v-if="!updateInfo" :loading="updateChecking" type="primary" @click="loadUpdateInfo()">重试</el-button>
          <el-button v-else :disabled="updateChecking || !updateInfo.update" :loading="actionLoading" icon="Top" type="success"
                     @click="update">开始更新</el-button>
        </div>
      </div>
    </template>
  </el-dialog>
</template>

<script setup>
import {computed, onMounted, ref} from "vue";
import {ElMessage, ElMessageBox} from "element-plus";
import JvmInfoView from "./JvmInfoView.vue";
import {Book, Github, Telegram} from "@vicons/fa";

import markdownit from 'markdown-it'
import MarkdownItGitHubAlerts from 'markdown-it-github-alerts'
import 'markdown-it-github-alerts/styles/github-colors-light.css'
import 'markdown-it-github-alerts/styles/github-colors-dark-media.css'
import 'markdown-it-github-alerts/styles/github-base.css'

import {authorization} from "@/js/global.js";
import * as http from "@/js/http.js";
import {restartService, runAndWaitForRestart} from '@/js/restart.js'

let md = markdownit({
  html: true,
  linkify: true
})

md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
  const token = tokens[idx]
  token.attrSet('target', '_blank') // 强制添加属性
  token.attrSet('rel', 'noopener noreferrer')
  return self.renderToken(tokens, idx, options)
}

md.use(MarkdownItGitHubAlerts)

const actionLoading = ref(false)

const stop = async status => {
  if (actionLoading.value) return
  actionLoading.value = true
  try {
    if (status === 0) {
      await restartService()
    } else {
      const res = await http.shutdown()
      ElMessage.success(res.message || '正在关闭服务')
    }
  } finally {
    actionLoading.value = false
  }
}

const update = async () => {
  if (actionLoading.value || updateChecking.value || !updateInfo.value?.update) return
  actionLoading.value = true
  try {
    await runAndWaitForRestart(http.update, {
      text: '正在更新 ANI-RSS，等待服务恢复…',
      shouldWait: res => !res?.message?.startsWith('更新失败')
    })
  } catch {
    // 请求失败由 API 模块处理，不进入重启等待。
  } finally {
    actionLoading.value = false
  }
}

const about = ref({})
const updateInfo = ref(null)
const updateChecking = ref(false)
const currentVersion = computed(() => about.value.version || props.config?.version || '—')
const buildIdentity = computed(() => {
  const git = about.value.gitInfo || props.config?.gitInfo
  return [git?.branch, git?.shortCommitId].filter(Boolean).join(' ')
})
const releaseUrl = computed(() => `https://github.com/wushuo894/ani-rss/releases/tag/v${updateInfo.value?.latest || ''}`)

const loadUpdateInfo = async (silent = false) => {
  if (updateChecking.value) return
  updateChecking.value = true
  try {
    updateInfo.value = (await http.checkUpdate(silent)).data || null
  } catch {
    updateInfo.value = null
  } finally {
    updateChecking.value = false
  }
}

const showUpdate = () => {
  dialogVisible.value = true
  loadUpdateInfo()
}

const confirmStop = async status => {
  const restart = status === 0
  try {
    await ElMessageBox.confirm(
        restart ? '重启期间服务将短暂中断，是否继续？' : '关闭后需要手动重新启动服务，是否继续？',
        restart ? '重启服务' : '关闭服务',
        {type: restart ? 'warning' : 'error', confirmButtonText: restart ? '确认重启' : '确认关闭',
          confirmButtonClass: restart ? 'el-button--warning' : 'el-button--danger', cancelButtonText: '取消'}
    )
    await stop(status)
  } catch {
    // 取消确认时不调用服务接口。
  }
}

const confirmLogout = async () => {
  try {
    await ElMessageBox.confirm('退出后需要重新登录，是否继续？', '退出登录',
        {type: 'info', confirmButtonText: '确认退出', cancelButtonText: '取消'})
    logout()
  } catch {
    // 取消确认时保留登录状态。
  }
}

onMounted(() => {
  http.about().then(res => { about.value = res.data || {} }).catch(() => {})
  loadUpdateInfo(true)
})

let logout = () => {
  authorization.value = ''
  location.reload()
}

let openUrl = url => window.open(url, '_blank', 'noopener,noreferrer')

let dialogVisible = ref(false)
let props = defineProps({config: Object, active: {type: Boolean, default: true}})

</script>

<style scoped>
.about-container {
  width: 100%;
  flex-flow: column;
}

.about-header {
  margin-bottom: 12px;
  align-items: end;
}

.cursor-pointer {
  cursor: pointer;
}

.about-buttons {
  margin-bottom: 12px;
  align-items: center;
}

.about-actions, .about-dialog-footer, .about-dialog-actions, .update-versions, .update-notes-heading {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.about-actions {
  justify-content: center;
  margin-bottom: 8px;
}

.about-actions .el-button, .about-dialog-actions .el-button {
  margin-left: 0;
}

.about-dialog-footer, .update-notes-heading {
  justify-content: space-between;
}

.update-body {
  display: grid;
  gap: 12px;
  text-align: left;
}

.update-summary, .update-notes {
  min-width: 0;
  padding: 12px;
  border: 1px solid var(--el-border-color-light);
  border-radius: var(--el-border-radius-small);
  background: var(--el-fill-color-lighter);
}

.update-versions, .update-notes-heading {
  margin-bottom: 8px;
}

.about-markdown {
  overflow-wrap: anywhere;
}

#button-list > button {
  margin-top: 12px;
  margin-left: 0;
}

#button-list > button {
  margin-right: 12px;
}

#button-list > button:last-child {
  margin-right: 0;
}

</style>
