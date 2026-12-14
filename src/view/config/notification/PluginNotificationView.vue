<template>
  <template v-if="notificationConfig.notificationType === 'PLUGIN'">
    <el-form-item v-if="showTemplate" label="通知模版">
      <el-input v-model="notificationConfig.notificationTemplate" type="textarea"
                :autosize="{ minRows: 2, maxRows: 6 }" placeholder="${notification}"/>
    </el-form-item>
    <el-form-item v-for="field in fields" :key="field.key" :label="field.label || field.key"
                  :required="Boolean(field.required)">
      <el-switch v-if="field.type === 'switch'" v-model="pluginParams[field.key]"/>
      <el-input-number v-else-if="field.type === 'number'" v-model="pluginParams[field.key]"
                       :min="field.min" :max="field.max" class="notification-input-width"/>
      <el-select v-else-if="field.type === 'select'" v-model="pluginParams[field.key]"
                 :placeholder="field.placeholder || '请选择'" class="full-width">
        <el-option v-for="option in normalizeOptions(field.options)" :key="option.value"
                   :label="option.label" :value="option.value"/>
      </el-select>
      <el-input v-else-if="field.type === 'textarea'" v-model="pluginParams[field.key]" type="textarea"
                :autosize="{ minRows: 2, maxRows: 6 }" :placeholder="field.placeholder || ''"/>
      <el-input v-else-if="field.type === 'password'" v-model.trim="pluginParams[field.key]"
                show-password autocomplete="new-password" :placeholder="field.placeholder || ''"/>
      <el-input v-else v-model.trim="pluginParams[field.key]" :placeholder="field.placeholder || ''"/>
      <div v-if="field.desc" class="plugin-field-desc">{{ field.desc }}</div>
    </el-form-item>
    <el-alert v-if="plugin && !fields.length && !showTemplate" type="info" show-icon :closable="false"
              title="该通知插件未声明额外表单参数，可直接保存并测试通知"/>
  </template>
</template>

<script setup>
import {computed, watch} from 'vue'

const props = defineProps(['notificationConfig', 'plugin'])
const fields = computed(() => Array.isArray(props.plugin?.params?.fields)
    ? props.plugin.params.fields.filter(field => field?.key) : [])
// 4.0.1 的纯动作插件可显式关闭模板；未知插件不改动已有参数。
const showTemplate = computed(() => props.plugin?.params?.template !== false)
const pluginParams = computed(() => {
  const params = props.notificationConfig.pluginParams
  if (!params || typeof params !== 'object' || Array.isArray(params)) {
    props.notificationConfig.pluginParams = {}
  }
  return props.notificationConfig.pluginParams
})
const normalizeOptions = options => Array.isArray(options) ? options.map(option =>
    option !== null && typeof option === 'object'
        ? {label: option.label ?? String(option.value ?? ''), value: option.value}
        : {label: String(option), value: option}) : []
watch(() => [props.notificationConfig.notificationType, props.notificationConfig.pluginName, fields.value], () => {
  if (props.notificationConfig.notificationType !== 'PLUGIN' || !props.plugin) return
  const config = pluginParams.value
  for (const field of fields.value) {
    if (config[field.key] === undefined && field.default !== undefined) {
      config[field.key] = JSON.parse(JSON.stringify(field.default))
    }
  }
}, {immediate: true})
</script>

<style scoped>
.plugin-field-desc {
  width: 100%;
  margin-top: 4px;
  font-size: 11px;
  line-height: 1.45;
  color: var(--el-text-color-secondary);
}
</style>
