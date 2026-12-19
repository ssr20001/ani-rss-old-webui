<template>
  <ConfigView ref="configRef"/>
  <AddView ref="addRef"/>
  <LogsView ref="logsRef"/>
  <ManageView ref="manageRef"/>
  <CollectionView ref="collectionRef"/>
  <TorrentsInfosView ref="torrentsInfosRef"/>
  <el-dialog v-model="defaultLoginDialogVisible" append-to-body align-center center title="安全提醒"
             width="min(430px, calc(100vw - 32px))" :close-on-click-modal="false">
    <div class="default-login-body">
      <div class="default-login-hero">
        <span class="default-login-icon" aria-hidden="true">
          <el-icon><Lock/></el-icon>
        </span>
        <div class="default-login-copy">
          <div class="default-login-title">请修改默认登录信息</div>
          <div class="default-login-desc">当前仍在使用默认用户名和密码，存在未授权访问风险。</div>
        </div>
      </div>
      <div class="default-login-tip">
        <span>请及时前往</span>
        <span class="default-login-path">设置 → 登录设置</span>
        <span>修改账号密码并保存设置</span>
      </div>
    </div>
    <template #footer>
      <div class="default-login-footer">
        <el-checkbox v-model="hideDefaultLoginReminder" class="default-login-preference">不再提醒</el-checkbox>
        <div class="default-login-actions">
          <el-button bg text @click="defaultLoginDialogVisible = false">稍后再说</el-button>
          <el-button type="primary" icon="Right" @click="openLoginSettings">立即修改</el-button>
        </div>
      </div>
    </template>
  </el-dialog>
  <div class="content">
    <div id="header">
      <div class="home-filters">
        <el-select v-if="hasOriginalWebUI" model-value="old" class="webui-select"
                   :disabled="webUISwitching" aria-label="切换界面" @change="switchWebUI">
          <el-option :label="webUISwitching ? '切换中…' : '旧版'" value="old"/>
          <el-option label="新版" value="original"/>
        </el-select>
        <el-select v-model="store" class="theme-mode-select" aria-label="外观模式">
          <el-option v-for="mode in themeModes" :key="mode.value" :label="mode.label" :value="mode.value"/>
        </el-select>
        <div class="home-search">
          <el-input
              v-model="title"
              @input="listRef.changeFilterList(title)"
              @clear="listRef.changeFilterList(title)"
              clearable
              placeholder="搜索"
              prefix-icon="Search"/>
        </div>
        <div class="list-filters">
          <div style="flex: 1;">
            <el-select
                v-model="releaseDate"
                clearable
                @change="selectChange"
            >
              <el-option v-for="it in listRef?.releaseDateList"
                         :key="it" :label="it" :value="it"
              />
            </el-select>
          </div>
          <div class="spacer"></div>
          <div style="flex: 1;">
            <el-select v-model:model-value="enable"
                       @change="selectChange">
              <el-option v-for="selectItem in enableSelect"
                         :key="selectItem.label"
                         :label="selectItem.label"
                         :value="selectItem.label"
              >
              </el-option>
            </el-select>
          </div>
        </div>
      </div>
      <div class="add-button">
        <div style="margin: 0 4px;">
          <el-dropdown trigger="click">
            <el-button bg text type="primary" icon="Plus" class="auto-button">
              添加
            </el-button>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item @click="addRef?.show">
                  添加订阅
                </el-dropdown-item>
                <el-dropdown-item @click="collectionRef?.show">
                  添加合集
                </el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
        <div style="margin: 0 4px;">
          <el-button bg text @click="torrentsInfosRef?.show" icon="Download" class="auto-button">
            下载
          </el-button>
        </div>
        <div style="margin: 0 4px;">
          <PopconfirmView title="立即刷新全部订阅?" @confirm="refreshAni">
            <template #reference>
              <el-button bg text icon="Refresh" class="auto-button" :loading="refreshLoading || rssStatus.running"
                         :disabled="refreshLoading || rssStatus.running">
                刷新
              </el-button>
            </template>
          </PopconfirmView>
        </div>
        <div style="margin: 0 4px;">
          <el-button text bg @click="manageRef?.show" icon="Fold" class="auto-button">
            管理
          </el-button>
        </div>
        <div style="margin: 0 4px;">
          <el-badge :is-dot="about.update" class="item">
            <el-button @click="configRef?.show(about.update)" text bg icon="Setting" class="auto-button">
              设置
            </el-button>
          </el-badge>
        </div>
        <div style="margin-left: 4px;">
          <el-button @click="logsRef?.show" text bg icon="Tickets" class="auto-button">
            日志
          </el-button>
        </div>
      </div>
    </div>
    <div v-if="rssStatus.running" class="rss-progress" role="status" aria-live="polite">
      <div class="rss-progress-heading">
        <el-text size="small" truncated>{{ rssStatus.currentTitle || '正在准备刷新 RSS…' }}</el-text>
        <el-text size="small" type="info">{{ rssStatus.completed }} / {{ rssStatus.total }}</el-text>
      </div>
      <el-progress :percentage="rssPercent" :stroke-width="4" :show-text="false"/>
    </div>
    <div style="flex: 1;overflow: hidden;">
      <ListView ref="listRef" v-model:title="title" v-model:filter="filter"/>
    </div>
  </div>
</template>

<script setup>
import {onBeforeUnmount, onMounted, ref} from "vue";
import {Lock} from "@element-plus/icons-vue";
import ConfigView from "./ConfigView.vue";
import ListView from "./ListView.vue";
import AddView from "./AddView.vue";
import LogsView from "./LogsView.vue";
import {ElMessage} from "element-plus";
import PopconfirmView from "@/view/custom/PopconfirmView.vue";
import ManageView from "./ManageView.vue";
import {useLocalStorage} from "@vueuse/core";
import CollectionView from "./CollectionView.vue";
import TorrentsInfosView from "./TorrentsInfosView.vue";
import {initLayout, store} from "@/js/global.js";
import * as http from "@/js/http.js";
import {webUIRequests} from '@/js/webui-requests.js'
import {rssStatus, rssPercent, startRssStatusPolling, stopRssStatusPolling, notifyRssRefreshStarted} from '@/js/rss-status.js'

const listRef = ref()
const configRef = ref()
const addRef = ref()
const logsRef = ref()
const manageRef = ref()
const collectionRef = ref()
const torrentsInfosRef = ref()

const title = ref('')
const enable = useLocalStorage('select-enable', '已启用')
const enableSelect = ref([
  {
    label: '全部',
    fun: () => true
  },
  {
    label: '已启用',
    fun: item => item.enable
  },
  {
    label: '未启用',
    fun: item => !item.enable
  }
])
const filter = ref(() => true)
const releaseDate = ref('')

const themeModes = [
  {value: 'auto', label: '自动'},
  {value: 'light', label: '浅色'},
  {value: 'dark', label: '深色'}
]

const defaultLoginDialogVisible = ref(false)
const hideDefaultLoginReminder = useLocalStorage('hide-default-login-reminder', false)
const checkDefaultLogin = async () => {
  if (hideDefaultLoginReminder.value) return
  try {
    const {data} = await http.config({silent: true})
    defaultLoginDialogVisible.value = !hideDefaultLoginReminder.value && data?.login?.isDefault === true
  } catch {
    // 旧后端或请求失败时不影响首页使用。
  }
}
const openLoginSettings = () => {
  defaultLoginDialogVisible.value = false
  configRef.value?.show(false, 'login')
}

const hasOriginalWebUI = import.meta.env.PROD
const webUISwitching = ref(false)
const switchWebUI = async value => {
  if (value !== 'original' || webUISwitching.value) return
  webUISwitching.value = true
  try {
    if (await webUIRequests.navigate('original.html') === false) {
      ElMessage.warning('仍有请求未完成，请稍后再切换界面')
    }
  } catch {
    ElMessage.error('无法切换界面，请重试')
  } finally {
    webUISwitching.value = false
  }
}

const selectChange = () => {
  filter.value = (it) => {
    if (!enableSelect.value.filter(it => it.label === enable.value)[0].fun(it)) {
      return false
    }
    if (!releaseDate.value) {
      return true
    }

    // 仅对比年月
    return releaseDate.value === it.releaseDate.replace(/-\d{2}$/, '');
  }
  listRef.value.changeFilterList(title.value)
}

const about = ref({
  'version': '',
  'latest': '',
  'update': false,
  'markdownBody': ''
})

const refreshLoading = ref(false)
const refreshAni = async () => {
  if (refreshLoading.value || rssStatus.value.running) return
  refreshLoading.value = true
  try {
    const res = await http.refreshAll()
    ElMessage.success(res.message)
    notifyRssRefreshStarted()
  } catch {
    // 请求失败由 API 模块处理。
  } finally {
    refreshLoading.value = false
  }
}

onMounted(() => {
  initLayout()
  selectChange()

  http.checkUpdate(true)
      .then(res => {
        about.value = res.data
      })
      .catch(() => {})
  startRssStatusPolling()
  checkDefaultLogin()
})
onBeforeUnmount(stopRssStatusPolling)
</script>

<style scoped>
.content {
  height: 100%;
  display: flex;
  flex-direction: column;
}

#header {
  flex-wrap: wrap;
}

.home-filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
  margin: 10px;
}

.webui-select, .theme-mode-select {
  width: 132px;
}

.home-search {
  width: 210px;
  max-width: 100%;
}

.list-filters {
  display: flex;
  width: 300px;
  max-width: 100%;
}

.add-button {
  margin: 10px 10px 10px auto;
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.rss-progress {
  margin: 0 10px 10px;
  padding: 10px 12px;
  border: 1px solid var(--el-border-color-light);
  border-radius: var(--el-border-radius-base);
  background: var(--el-fill-color-lighter);
}

.rss-progress-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 6px;
}

.rss-progress-heading .el-text:first-child {
  min-width: 0;
  flex: 1;
}

.rss-progress-heading .el-text:last-child {
  flex-shrink: 0;
}
.default-login-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-top: 2px;
  text-align: left;
}

.default-login-hero {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

.default-login-icon {
  width: 40px;
  height: 40px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 11px;
  font-size: 19px;
  color: #f59e0b;
  background: rgba(245, 158, 11, 0.14);
  border: 1px solid rgba(245, 158, 11, 0.28);
}

.default-login-copy {
  min-width: 0;
}

.default-login-title {
  font-size: 14.5px;
  font-weight: 650;
  color: var(--el-text-color-primary);
  line-height: 1.35;
}

.default-login-desc {
  margin-top: 4px;
  font-size: 12.5px;
  line-height: 1.55;
  color: var(--el-text-color-secondary);
}

.default-login-tip {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid var(--app-border, var(--el-border-color-light));
  background: var(--el-fill-color-lighter);
  font-size: 12px;
  color: var(--el-text-color-regular);
}

.default-login-path {
  display: inline-flex;
  align-items: center;
  height: 21px;
  padding: 0 8px;
  border-radius: 6px;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--el-color-primary);
  background: color-mix(in srgb, var(--el-color-primary) 13%, transparent);
  border: 1px solid color-mix(in srgb, var(--el-color-primary) 26%, transparent);
}

.default-login-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  padding-top: 10px;
  border-top: 1px solid var(--app-border, var(--el-border-color-light));
}

.default-login-preference {
  margin: 0;
}

.default-login-actions {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.default-login-actions .el-button {
  margin-left: 0;
}

@media (max-width: 600px) {
  .webui-select, .theme-mode-select {
    flex: 1 1 calc((100% - 8px) / 2);
    min-width: 0;
  }

  .home-search, .list-filters {
    width: 100%;
  }
}
</style>

