<template>
  <div class="passkey-view">
    <div class="passkey-actions">
      <el-button text bg :loading="operation === 'register'" :disabled="busy || !!unsupportedTip || !backendAvailable"
                 @click="register">添加通行密钥</el-button>
      <el-button text bg :loading="operation === 'refresh'" :disabled="busy"
                 @click="refresh(true)">刷新</el-button>
    </div>
    <el-text size="small">使用指纹、面容、Windows Hello 或安全密钥免密登录；管理操作立即生效，无需保存设置。</el-text>
    <el-alert v-if="unsupportedTip" :title="unsupportedTip" type="info" :closable="false" show-icon/>
    <el-alert v-if="listError" :title="listError" type="warning" :closable="false" show-icon/>
    <div v-loading="listLoading" class="passkey-list">
      <el-text v-if="!items.length && !listLoading && !listError" size="small">暂无通行密钥</el-text>
      <div v-for="item in items" :key="item.id" class="passkey-item">
        <div class="passkey-info">
          <div>{{ item.name || '通行密钥' }}
            <el-tag v-if="item.backupState" size="small" type="info">已同步</el-tag>
          </div>
          <el-text size="small" type="info">
            域名：{{ item.rpId }} · 创建：{{ formatTime(item.createdAt) }}
            · 最近使用：{{ formatTime(item.lastUsedAt) }}
          </el-text>
        </div>
        <div class="passkey-actions">
          <el-button size="small" text bg :disabled="busy" @click="rename(item)">重命名</el-button>
          <el-button size="small" text bg type="danger" :disabled="busy" @click="remove(item)">删除</el-button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import {computed, onMounted, ref} from "vue";
import {ElMessage, ElMessageBox} from "element-plus";
import * as api from "@/js/passkey-api.js";
import {formatPasskeyError, getPasskeyUnsupportedReason, isPasskeyCancellation,
  startPasskeyRegistration} from "@/js/passkey.js";

const items = ref([])
const operation = ref('')
const busy = computed(() => !!operation.value)
const listLoading = ref(false)
const listError = ref('')
const backendAvailable = ref(false)
const statusChecked = ref(false)
const environmentTip = getPasskeyUnsupportedReason()
const unsupportedTip = computed(() => environmentTip || (statusChecked.value && !backendAvailable.value
    ? '当前服务端或访问域名暂不支持 Passkey 注册；仍可刷新、重命名和删除已有通行密钥。' : ''))

const formatTime = value => {
  if (!value) return '未使用'
  const date = new Date(Number(value))
  return Number.isNaN(date.getTime()) ? '-' : date.toLocaleString()
}

// 所有操作（包括确认对话框、浏览器验证及刷新）共用锁。
const run = async (name, action) => {
  if (busy.value) return
  operation.value = name
  try {
    await action()
  } catch (error) {
    if (!isPasskeyCancellation(error)) ElMessage.error(formatPasskeyError(error))
  } finally {
    operation.value = ''
  }
}

const loadList = async () => {
  listLoading.value = true
  try {
    const res = await api.passkeyList()
    items.value = Array.isArray(res.data) ? res.data : []
    listError.value = ''
  } catch (error) {
    listError.value = `通行密钥列表加载失败：${formatPasskeyError(error)}`
    throw new Error(listError.value)
  } finally {
    listLoading.value = false
  }
}

const refresh = (notify = false) => run('refresh', async () => {
  // 即使在非安全环境或 status 不可用时，也必须查询列表以允许删除。
  const [status, list] = await Promise.allSettled([api.passkeyStatus(), loadList()])
  backendAvailable.value = status.status === 'fulfilled' && status.value?.data?.available === true
  statusChecked.value = true
  if (notify && list.status === 'rejected') throw list.reason
})

const nameValidator = (value, required) => {
  const name = (value || '').trim()
  if (required && !name) return '名称不能为空'
  return name.length <= 64 || '名称不能超过64个字符'
}

const register = () => {
  if (unsupportedTip.value || !backendAvailable.value) return
  return run('register', async () => {
    const {value} = await ElMessageBox.prompt('设置备注名，留空将按当前设备自动命名', '添加通行密钥', {
      confirmButtonText: '继续验证', cancelButtonText: '取消',
      inputPlaceholder: '例如：手机 / Windows Hello',
      inputValidator: value => nameValidator(value, false)
    })
    const res = await api.passkeyRegisterOptions()
    const {challengeId, publicKey} = res.data || {}
    const credential = await startPasskeyRegistration(publicKey)
    const verified = await api.passkeyRegisterVerify({
      challengeId, name: (value || '').trim(), ...credential
    })
    ElMessage.success(verified.message || '通行密钥绑定成功')
    await loadList()
  })
}

const rename = item => run('rename', async () => {
  const {value} = await ElMessageBox.prompt('请输入新的通行密钥名称', '重命名通行密钥', {
    confirmButtonText: '确定', cancelButtonText: '取消', inputValue: item.name,
    inputValidator: value => nameValidator(value, true)
  })
  const res = await api.passkeyRename(item.id, value.trim())
  ElMessage.success(res.message || '重命名成功')
  await loadList()
})

const remove = item => run('delete', async () => {
  await ElMessageBox.confirm(
      `确定删除通行密钥「${item.name}」吗？删除后无法再使用此密钥登录，请确保仍可通过密码或其他通行密钥登录。`,
      '删除通行密钥', {confirmButtonText: '删除', cancelButtonText: '取消', type: 'warning'}
  )
  const res = await api.passkeyDelete(item.id)
  ElMessage.success(res.message || '删除成功')
  await loadList()
})

onMounted(() => refresh())
</script>

<style scoped>
.passkey-view {
  width: 100%;
}

.passkey-actions {
  display: flex;
  align-items: center;
  flex-shrink: 0;
}

.passkey-view > .el-alert,
.passkey-list {
  margin-top: 8px;
}

.passkey-list {
  min-height: 32px;
}

.passkey-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 0;
  border-bottom: 1px solid var(--el-border-color-lighter);
}

.passkey-info {
  min-width: 0;
  overflow-wrap: anywhere;
}

@media (max-width: 600px) {
  .passkey-item {
    align-items: flex-start;
    flex-direction: column;
  }
}
</style>
