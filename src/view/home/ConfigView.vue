<template>
  <el-dialog v-model="dialogVisible" center title="设置">
    <div v-loading="loading" class="loading">
      <el-tabs v-model:model-value="activeName" style="margin: 0 15px;">
        <el-tab-pane label="下载设置" name="download" :lazy="true">
          <div style="height: 500px;">
            <el-scrollbar style="padding: 0 12px">
              <DownloadView v-model:config="config"/>
            </el-scrollbar>
          </div>
        </el-tab-pane>
        <el-tab-pane :lazy="true" label="基本设置" name="basic">
          <div style="height: 500px;">
            <el-scrollbar style="padding: 0 12px;">
              <BasicView v-model:config="config"/>
            </el-scrollbar>
          </div>
        </el-tab-pane>
        <el-tab-pane label="全局排除" :lazy="true">
          <ExcludeView v-model:exclude="config.exclude" :show-text="true"/>
        </el-tab-pane>
        <el-tab-pane label="代理设置" :lazy="true">
          <ProxyView v-model:config="config"/>
        </el-tab-pane>
        <el-tab-pane label="登录设置" name="login" :lazy="true">
          <LoginConfigView :config="config"/>
        </el-tab-pane>
        <el-tab-pane label="通知" :lazy="true">
          <div style="height: 500px;">
            <el-scrollbar style="padding: 0 12px;">
              <NotificationView v-model:config="config"/>
            </el-scrollbar>
          </div>
        </el-tab-pane>
        <el-tab-pane label="插件" name="plugins" :lazy="true">
          <el-scrollbar max-height="500px" style="padding: 0 12px;">
            <PluginView :active="dialogVisible && activeName === 'plugins'"/>
          </el-scrollbar>
        </el-tab-pane>
        <el-tab-pane :lazy="true" label="捐赠" name="afdian">
          <AfdianView :config="config"/>
        </el-tab-pane>
        <el-tab-pane label="关于" name="about" :lazy="true">
          <el-scrollbar max-height="min(500px, 55vh)">
            <AboutView :config="config" :active="dialogVisible && activeName === 'about'"/>
          </el-scrollbar>
        </el-tab-pane>
      </el-tabs>
      <div class="action">
        <el-button :loading="configButtonLoading" bg icon="Check" text type="primary" @click="saveConfig">确定
        </el-button>
        <el-button icon="Close" bg text @click="dialogVisible = false">取消</el-button>
      </div>
    </div>
  </el-dialog>
</template>

<script setup>
import {ref, watch} from "vue";
import {ElMessage} from "element-plus";
import {md5} from "js-md5";
import ExcludeView from "@/view/config/ExcludeView.vue";
import NotificationView from "@/view/config/NotificationView.vue";
import ProxyView from "@/view/config/ProxyView.vue";
import DownloadView from "@/view/config/DownloadView.vue";
import BasicView from "@/view/config/BasicView.vue";
import AboutView from "@/view/config/AboutView.vue";
import LoginConfigView from "@/view/config/LoginConfigView.vue";
import AfdianView from "@/view/config/AfdianView.vue";
import PluginView from "@/view/config/PluginView.vue";
import {configData, normalizeConfig} from "@/js/config.js";
import * as http from "@/js/http.js";
import {applyThemeUrl} from "@/js/global.js";

const dialogVisible = ref(false)
const configButtonLoading = ref(false)
const loading = ref(true)

const config = ref(configData)
const savedTheme = ref()

// 主题可即时预览，取消或关闭设置时恢复已保存的样式。
watch(dialogVisible, visible => {
  if (!visible && savedTheme.value) {
    config.value.theme = JSON.parse(JSON.stringify(savedTheme.value))
    applyThemeUrl(savedTheme.value.url, savedTheme.value.t)
  }
})

const activeName = ref('download')

const show = (update, tab = update ? 'about' : 'download') => {
  activeName.value = tab
  dialogVisible.value = true
  loading.value = true
  http.config()
      .then(res => {
        config.value = normalizeConfig(res.data)
        savedTheme.value = JSON.parse(JSON.stringify(config.value.theme))
      })
      .finally(() => {
        loading.value = false
      })
}

const saveConfig = () => {
  if (loading.value || configButtonLoading.value) return
  configButtonLoading.value = true
  let my_config = JSON.parse(JSON.stringify(config.value))

  let username = my_config.login.username.trim()
  let password = my_config.login.password.trim()

  my_config.login.username = username
  if (password) {
    my_config.login.password = md5(password);
  }

  http.setConfig(my_config)
      .then(res => {
        savedTheme.value = JSON.parse(JSON.stringify(my_config.theme))
        ElMessage.success(res.message)
        window.$reLoadList()
        dialogVisible.value = false
      })
      .finally(() => {
        configButtonLoading.value = false
      })
}

defineExpose({
  show
})
</script>
<style scoped>
.action {
  display: flex;
  justify-content: end;
  width: 100%;
  margin-top: 8px;
}
</style>
