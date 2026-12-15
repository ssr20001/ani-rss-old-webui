<template>
  <el-form @submit.prevent label-width="auto"
           class="full-width">
    <el-form-item label="下载工具">
      <el-select v-model:model-value="props.config.downloadToolType">
        <el-option v-if="props.config.downloadToolType && !currentTool" :label="props.config.downloadToolType"
                   :value="props.config.downloadToolType"/>
        <el-option v-for="item in downloadSelect"
                   :key="item.value"
                   :label="item.label"
                   :value="item.value"/>
      </el-select>
    </el-form-item>
    <template v-if="usePluginDynamicFields">
      <el-form-item v-for="field in currentPluginFields" :key="field.key"
                    :label="field.label || field.key" :required="Boolean(field.required)">
        <div class="full-width">
          <el-switch v-if="field.type === 'switch'" v-model="downloadPluginParams[field.key]"/>
          <el-input-number v-else-if="field.type === 'number'" v-model="downloadPluginParams[field.key]"
                           :min="field.min" :max="field.max"/>
          <el-select v-else-if="field.type === 'select'" v-model="downloadPluginParams[field.key]"
                     :placeholder="field.placeholder || '请选择'" class="full-width">
            <el-option v-for="opt in normalizeOptions(field.options)" :key="opt.value"
                       :label="opt.label" :value="opt.value"/>
          </el-select>
          <el-input v-else-if="field.type === 'textarea'" v-model="downloadPluginParams[field.key]"
                    type="textarea" :autosize="{ minRows: 2, maxRows: 6 }" :placeholder="field.placeholder || ''"/>
          <el-input v-else-if="field.type === 'password'" v-model.trim="downloadPluginParams[field.key]"
                    show-password autocomplete="new-password" :placeholder="field.placeholder || ''"/>
          <el-input v-else v-model.trim="downloadPluginParams[field.key]"
                    autocomplete="new-password" :placeholder="field.placeholder || ''"/>
          <el-text v-if="field.desc" size="small" type="info">{{ field.desc }}</el-text>
        </div>
      </el-form-item>
    </template>
    <template v-else>
    <el-form-item v-if="hasParam('host')" label="地址">
      <el-input v-model.trim="props.config.downloadToolHost" placeholder="http://192.168.1.x:8080"/>
    </el-form-item>
    <el-form-item v-if="hasParam('password') && props.config.downloadToolType === 'qBittorrent'" label="ApiKey">
      <el-input v-model.trim="props.config.downloadToolPassword" placeholder="qbt_xxxx" show-password>
        <template #prefix>
          <el-icon class="el-input__icon">
            <Key/>
          </el-icon>
        </template>
      </el-input>
      <div v-if="!(props.config.downloadToolPassword || '').startsWith('qbt_')" class="full-width margin-top-4">
        <el-alert show-icon type="warning" :closable="false">
          <template #title>
            ApiKey 未正确配置
          </template>
        </el-alert>
      </div>
    </el-form-item>
    <el-form-item v-else-if="hasParam('password') && props.config.downloadToolType === 'Aria2'" label="RPC 密钥">
      <el-input v-model.trim="props.config.downloadToolPassword" placeholder="" show-password>
        <template #prefix>
          <el-icon class="el-input__icon">
            <Key/>
          </el-icon>
        </template>
      </el-input>
    </el-form-item>
    <template v-else-if="props.config.downloadToolType === 'OpenList'">
      <el-form-item v-if="hasParam('password')" label="Token">
        <el-input v-model.trim="props.config.downloadToolPassword" placeholder="OpenList-xxxxxx" show-password>
          <template #prefix>
            <el-icon class="el-input__icon">
              <Key/>
            </el-icon>
          </template>
        </el-input>
        <br/>
        <el-text class="mx-1" size="small">
          请设置好 <strong>保存位置</strong> 才能通过测试<br/>
          请在 OpenList -> 设置-> 其他 -> 配置临时目录<br/>
          支持离线下载到 115、PikPak、迅雷云盘
        </el-text>
        <template v-if="props.config.delayedDownload < 1">
          <br/>
          <el-alert show-icon type="warning" :closable="false">
            <template #title>
              未设置 <strong>延迟下载</strong>
            </template>
          </el-alert>
        </template>
      </el-form-item>
      <el-form-item label="Driver">
        <el-select v-model="props.config['provider']" class="width-150">
          <el-option v-for="it in offlineList" :key="it.label" :label="it.label" :value="it.value"/>
        </el-select>
      </el-form-item>
      <el-form-item label="重试次数">
        <div>
          <el-input-number v-model="props.config['openListDownloadRetryNumber']" :min="-1"/>
          <br>
          <el-text class="mx-1" size="small">
            设置为 -1 将一直进行重试
          </el-text>
        </div>
      </el-form-item>
      <el-form-item label="离线超时">
        <el-input-number v-model:model-value="props.config['openListDownloadTimeout']" :min="1">
          <template #suffix>
            <span>分钟</span>
          </template>
        </el-input-number>
      </el-form-item>
    </template>
    <template v-else>
      <el-form-item v-if="hasParam('username')" label="用户名">
        <el-input v-model.trim="props.config.downloadToolUsername" placeholder="username"
                  autocomplete="new-password">
          <template #prefix>
            <el-icon class="el-input__icon">
              <User/>
            </el-icon>
          </template>
        </el-input>
      </el-form-item>
      <el-form-item v-if="hasParam('password')" :label="props.config.downloadToolType === 'Transmission' ? '密码' : '密码 / Token'">
        <el-input v-model.trim="props.config.downloadToolPassword" placeholder="password" show-password
                  autocomplete="new-password">
          <template #prefix>
            <el-icon class="el-input__icon">
              <Key/>
            </el-icon>
          </template>
        </el-input>
      </el-form-item>
    </template>
    </template>
    <el-form-item>
      <div class="download-test-button">
        <el-button @click="downloadLoginTest" bg text :loading="downloadLoginTestLoading" icon="Odometer">测试
        </el-button>
      </div>
    </el-form-item>
    <el-form-item label="保存位置">
      <el-input v-model.trim="props.config['downloadPathTemplate']"/>
      <div class="full-width margin-top-4" v-if="!testPathTemplate(props.config['downloadPathTemplate'])">
        <el-alert
            type="warning"
            show-icon
            :closable="false"
        >
          <template #title>
            你的 保存位置 并未按照模版填写, 可能会遇到下载位置错误
          </template>
        </el-alert>
      </div>
    </el-form-item>
    <el-form-item label="剧场版保存位置">
      <el-input v-model.trim="props.config['ovaDownloadPathTemplate']"/>
      <div class="full-width margin-top-4" v-if="!testPathTemplate(props.config['ovaDownloadPathTemplate'])">
        <el-alert
            type="warning"
            show-icon
            :closable="false"
        >
          <template #title>
            你的 剧场版保存位置 并未按照模版填写, 可能会遇到下载位置错误
          </template>
        </el-alert>
      </div>
    </el-form-item>
    <el-form-item label="自动删除">
      <div>
        <el-switch v-model:model-value="props.config.delete"/>
        <br>
        <el-text class="mx-1" size="small">
          自动删除已完成的任务
          <br>
          如果同时开启了 <strong>备用rss功能</strong> 将会自动删除对应洗版视频, 以实现 <strong>主rss</strong> 的替换
        </el-text>
        <br>
        <el-checkbox v-model:model-value="props.config.awaitStalledUP"
                     :disabled="!props.config.delete"
                     label="等待做种完毕"/>
        <br>
        <el-checkbox v-model:model-value="props.config.deleteStandbyRSSOnly"
                     :disabled="!props.config.delete"
                     label="仅在主RSS更新后删除备用RSS"/>
        <br>
        <el-text class="mx-1" size="small">
          <strong>主RSS</strong> 将 <span class="download-danger-text">不会自动删除</span>，仅在其更新后删除对应备用RSS的任务与文件
        </el-text>
      </div>
    </el-form-item>
    <el-form-item label="失败重试次数">
      <el-input-number v-model:model-value="props.config['downloadRetry']" :max="100" :min="3"/>
    </el-form-item>
    <el-form-item label="同时下载限制">
      <div>
        <el-input-number v-model:model-value="props.config.downloadCount" :min="0"/>
        <div>
          设置为时 0 不做限制
        </div>
      </div>
    </el-form-item>
    <el-form-item label="延迟下载">
      <el-input-number v-model:model-value="props.config.delayedDownload" :min="0">
        <template #suffix>
          <span>分钟</span>
        </template>
      </el-input-number>
    </el-form-item>
    <el-form-item label="优先保留">
      <div class="full-width">
        <el-switch v-model:model-value="props.config.priorityKeywordsEnable"/>
        <div>
          <el-text class="mx-1" size="small">
            启用多文件种子的文件优先保留过滤
          </el-text>
        </div>
        <div v-if="props.config.priorityKeywordsEnable">
          <PrioKeysView
              v-model:keywords="props.config.priorityKeywords"
              :import-global="false"
              :show-text="true"
          />
        </div>
      </div>
    </el-form-item>
    <el-form-item label="自定义标签">
      <CustomTagsView :config="props.config"/>
    </el-form-item>
    <el-collapse v-model="activeName">
      <el-collapse-item name="qBittorrent" title="qBittorrent 设置">
        <q-bittorrent-view v-if="activeName.indexOf('qBittorrent') > -1" :config="props.config"/>
      </el-collapse-item>
    </el-collapse>
  </el-form>
</template>

<script setup>
import {computed, onMounted, ref, watch} from "vue";
import {ElMessage, ElText} from "element-plus";
import {Key, User} from "@element-plus/icons-vue";
import qBittorrentView from "@/view/config/download/qBittorrentView.vue";
import PrioKeysView from "@/view/config/PrioKeysView.vue";
import CustomTagsView from "@/view/config/CustomTagsView.vue";
import * as http from "@/js/http.js";

const props = defineProps(['config'])
const builtInTools = ['qBittorrent', 'Transmission', 'Aria2', 'OpenList']
const downloadPluginMap = ref({})
const normalizeTool = tool => {
  if (typeof tool === 'string') return {value: tool, label: tool}
  return {...tool, value: tool.id || tool.value || tool.name, label: tool.name || tool.label || tool.id || tool.value}
}
const downloadToolList = ref(builtInTools.map(normalizeTool))
const downloadSelect = computed(() => downloadToolList.value.map(tool => ({
  ...tool, label: downloadPluginMap.value[tool.value]?.name || tool.label
})))
const currentTool = computed(() => downloadSelect.value.find(tool => tool.value === props.config.downloadToolType))
const currentDownloadPlugin = computed(() => builtInTools.includes(props.config.downloadToolType)
    ? null : downloadPluginMap.value[props.config.downloadToolType])
const currentPluginFields = computed(() => {
  const fields = currentDownloadPlugin.value?.params?.fields
  return Array.isArray(fields) ? fields.filter(field => field?.key) : []
})
const usePluginDynamicFields = computed(() => currentPluginFields.value.length > 0)
const downloadPluginParams = computed(() => {
  if (!props.config.downloadPluginParams || typeof props.config.downloadPluginParams !== 'object'
      || Array.isArray(props.config.downloadPluginParams)) {
    props.config.downloadPluginParams = {}
  }
  return props.config.downloadPluginParams
})
const normalizeOptions = options => !Array.isArray(options) ? [] : options.map(opt =>
    opt !== null && typeof opt === 'object'
        ? {label: opt.label ?? String(opt.value ?? ''), value: opt.value}
        : {label: String(opt), value: opt})
watch(() => [props.config.downloadToolType, currentPluginFields.value, props.config.downloadPluginParams], () => {
  if (!usePluginDynamicFields.value) return
  const params = downloadPluginParams.value
  for (const field of currentPluginFields.value) {
    if (params[field.key] === undefined && field.default !== undefined) params[field.key] = field.default
  }
}, {immediate: true})
const hasParam = name => {
  const params = currentTool.value?.params
  if (!params) return name !== 'username' || !['qBittorrent', 'Aria2', 'OpenList'].includes(props.config.downloadToolType)
  if (Array.isArray(params)) return params.includes(name) || params.includes(`downloadTool${name[0].toUpperCase()}${name.slice(1)}`)
  return params[name] !== false
}

onMounted(() => {
  http.downloadTools()
      .then(res => {
        if (Array.isArray(res.data) && res.data.length) downloadToolList.value = res.data.filter(tool => tool && (typeof tool === 'string' || typeof tool === 'object')).map(normalizeTool).filter(tool => tool.value)
      })
      .catch(() => {})
  http.downloadPlugins()
      .then(res => {
        if (Array.isArray(res.data)) {
          downloadPluginMap.value = Object.fromEntries(res.data.filter(plugin => plugin?.id).map(plugin => [plugin.id, plugin]))
        }
      })
      .catch(() => {})
})

const offlineList = ref([
  {
    label: '115 开放平台',
    value: '115 Open'
  },
  {
    label: '115 网盘',
    value: '115 Cloud'
  },
  {
    label: '123 开放平台',
    value: '123 Open'
  },
  {
    label: '123 网盘',
    value: '123Pan'
  },
  {
    label: '迅雷',
    value: 'Thunder'
  },
  {
    label: 'PikPak',
    value: 'PikPak'
  }
])

const downloadLoginTestLoading = ref(false)
const downloadLoginTest = () => {
  downloadLoginTestLoading.value = true
  http.downloadLoginTest(props.config)
      .then(res => {
        ElMessage.success(res.message)
      })
      .finally(() => {
        downloadLoginTestLoading.value = false
      })
}

let testPathTemplate = (path) => {
  return new RegExp('\\$\{[A-z]+\}').test(path);
}

let activeName = ref([])

</script>

<style scoped>
.download-test-button {
  display: flex;
  width: 100%;
  justify-content: end;
}

.download-danger-text {
  color: red;
}
</style>
