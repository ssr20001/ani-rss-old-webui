<template>
  <el-dialog v-model="dialogVisible" center title="修改通知">
    <el-scrollbar :always="true" class="notification-config-scrollbar">
      <el-form @submit.prevent label-width="auto">
        <el-form-item label="通知类型">
          <el-select v-model="selectedChannel">
            <el-option v-if="notificationConfig['notificationType'] === 'SYSTEM'"
                       label="系统通知（已移除）" value="SYSTEM" disabled/>
            <el-option v-for="it in channelOptions"
                       :key="it.value"
                       :label="it.label"
                       :value="it.value"
            />
          </el-select>
        </el-form-item>
        <el-alert v-if="notificationConfig['notificationType'] === 'SYSTEM'"
                  title="系统通知已不受支持，请切换通知类型或删除此配置。"
                  type="warning" :closable="false" show-icon/>
        <el-alert v-if="notificationConfig.notificationType === 'PLUGIN' && !currentPlugin"
                  title="通知插件未安装或无法获取，请安装插件或切换通知类型；原配置将保留。"
                  type="warning" :closable="false" show-icon/>
        <el-form-item label="备注">
          <el-input v-model="notificationConfig['comment']" placeholder="无备注"/>
        </el-form-item>
        <el-form-item label="通知状态">
          <el-checkbox-group v-model:model-value="notificationConfig['statusList']">
            <el-checkbox label="开始下载" value="DOWNLOAD_START"/>
            <el-checkbox label="下载完成" value="DOWNLOAD_END"/>
            <el-checkbox label="缺集" value="OMIT"/>
            <el-checkbox label="错误" value="ERROR"/>
            <el-checkbox label="订阅完结" value="COMPLETED"/>
            <el-checkbox label="摸鱼检测" value="PROCRASTINATING"/>
          </el-checkbox-group>
        </el-form-item>
        <EmbyRefreshNotificationView v-model:notification-config="notificationConfig" v-model:config="props.config"/>
        <MailNotificationView v-model:notification-config="notificationConfig" v-model:config="props.config"/>
        <ServerChanNotificationView v-model:notification-config="notificationConfig" v-model:config="props.config"/>
        <BarkNotificationView v-model:config="props.config" v-model:notification-config="notificationConfig"/>
        <TelegramNotificationView v-model:notification-config="notificationConfig" v-model:config="props.config"/>
        <WebhookNotificationView v-model:notification-config="notificationConfig" v-model:config="props.config"/>
        <AstrBotNotificationView v-model:notification-config="notificationConfig"/>
        <ShellNotificationView v-model:notification-config="notificationConfig" v-model:config="props.config"/>
        <FileMoveNotificationView v-model:notification-config="notificationConfig" v-model:config="props.config"/>
        <OpenListUploadNotificationView v-model:config="props.config" v-model:notification-config="notificationConfig"/>
        <PluginNotificationView :notification-config="notificationConfig" :plugin="currentPlugin"/>
        <el-form-item label="顺序">
          <div>
            <el-input-number
                v-model="notificationConfig['sort']"
                class="notification-input-width"
            />
          </div>
        </el-form-item>
        <el-form-item label="重试">
          <el-input-number
              :min="0"
              :max="100"
              v-model="notificationConfig['retry']"
              class="notification-input-width"
          />
        </el-form-item>
        <el-form-item label="开启">
          <el-switch v-model="notificationConfig['enable']"/>
        </el-form-item>
      </el-form>
    </el-scrollbar>
    <div class="flex notification-config-footer">
      <el-button bg text @click="messageTest" icon="Odometer" :loading="messageTestLoading"
                 :disabled="notificationConfig['notificationType'] === 'SYSTEM'">测试
      </el-button>
      <el-button @click="dialogVisible = false" text bg icon="Check" type="primary">确定
      </el-button>
    </div>
  </el-dialog>
</template>

<script setup>
import {computed, onMounted, ref} from "vue";
import EmbyRefreshNotificationView from "./notification/EmbyRefreshNotificationView.vue";
import MailNotificationView from "./notification/MailNotificationView.vue";
import ServerChanNotificationView from "./notification/ServerChanNotificationView.vue";
import TelegramNotificationView from "./notification/TelegramNotificationView.vue";
import WebhookNotificationView from "./notification/WebhookNotificationView.vue";
import ShellNotificationView from "./notification/ShellNotificationView.vue";
import {notificationTypeList} from "@/js/notification-type.js";
import {ElMessage} from "element-plus";
import FileMoveNotificationView from "./notification/FileMoveNotificationView.vue";
import OpenListUploadNotificationView from "./notification/OpenListUploadNotificationView.vue";
import {notificationPlugins, testNotification} from "@/js/http.js";
import BarkNotificationView from "./notification/BarkNotificationView.vue";
import AstrBotNotificationView from "./notification/AstrBotNotificationView.vue";
import PluginNotificationView from "./notification/PluginNotificationView.vue";


let notificationConfig = ref({
  "comment": "无备注",
  "notificationTemplate": "${notification}",
  "notificationType": "TELEGRAM",
  "pluginName": "",
  "pluginParams": {},
  "mailSMTPHost": "smtp.qq.com",
  "mailSMTPPort": 465,
  "mailFrom": "",
  "mailPassword": "",
  "mailSSLEnable": true,
  "mailTLSEnable": false,
  "mailAddressee": "",
  "mailImage": true,
  "serverChanType": "SERVER_CHAN",
  "serverChanSendKey": "",
  "serverChan3ApiUrl": "",
  "serverChanTitleAction": true,
  "telegramBotToken": "",
  "telegramChatId": "",
  "telegramTopicId": -1,
  "telegramApiHost": "https://api.telegram.org",
  "telegramImage": true,
  "telegramFormat": "",
  "webHookMethod": "POST",
  "webHookUrl": "",
  "webHookBody": "",
  "astrBotHost": "http://127.0.0.1:6185",
  "astrBotApiKey": "",
  "astrBotUmo": "",
  "astrBotImage": true,
  "embyRefresh": false,
  "embyApiKey": "",
  "embyRefreshViewIds": [],
  "embyDelayed": 0,
  "statusList": [
    "DOWNLOAD_START",
    "OMIT",
    "ERROR"
  ]
})

const pluginList = ref([])
const currentPlugin = computed(() => notificationConfig.value.notificationType === 'PLUGIN'
    ? pluginList.value.find(plugin => plugin.id === notificationConfig.value.pluginName) || null : null)
const channelOptions = computed(() => {
  const builtIn = notificationTypeList.filter(it => it.name !== 'PLUGIN').map(it => ({label: it.label, value: it.name}))
  const plugins = pluginList.value.map(plugin => ({label: `${plugin.name || plugin.id}（插件）`, value: `PLUGIN:${plugin.id}`}))
  if (notificationConfig.value.notificationType === 'PLUGIN' && !currentPlugin.value) {
    plugins.push({label: `${notificationConfig.value.pluginName || '未知插件'}（插件不可用）`, value: `PLUGIN:${notificationConfig.value.pluginName || ''}`})
  }
  return [...builtIn, ...plugins]
})
const selectedChannel = computed({
  get: () => notificationConfig.value.notificationType === 'PLUGIN'
      ? `PLUGIN:${notificationConfig.value.pluginName || ''}` : notificationConfig.value.notificationType,
  set: value => {
    if (typeof value === 'string' && value.startsWith('PLUGIN:')) {
      const pluginName = value.slice(7)
      notificationConfig.value.notificationType = 'PLUGIN'
      notificationConfig.value.pluginName = pluginName
      return
    }
    notificationConfig.value.notificationType = value
  }
})
onMounted(() => {
  notificationPlugins()
      .then(res => { if (Array.isArray(res.data)) pluginList.value = res.data.filter(plugin => plugin?.id) })
      .catch(() => {})
})

const messageTestLoading = ref(false)

const messageTest = () => {
  if (notificationConfig.value.notificationType === 'SYSTEM') return
  messageTestLoading.value = true

  let config = JSON.parse(JSON.stringify(notificationConfig.value))
  config.embyDelayed = 0

  testNotification(config)
      .then(res => {
        ElMessage.success(res.message)
      })
      .finally(() => {
        messageTestLoading.value = false
      })
}

let dialogVisible = ref(false)

let props = defineProps(['config'])

let show = (newNotificationConfig) => {
  notificationConfig.value = newNotificationConfig
  dialogVisible.value = true
}

defineExpose({
  show
})

</script>

<style scoped>
.notification-config-scrollbar {
  height: 530px;
  padding: 15px;
}

.notification-config-footer {
  justify-content: space-between;
  width: 100%;
  margin-top: 8px;
}
</style>
