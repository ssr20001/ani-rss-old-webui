<template>
  <el-dialog v-model="dialogVisible" append-to-body align-center center title="查看授权状态"
             width="min(520px, calc(100vw - 32px))">
    <el-skeleton v-if="loading" :rows="5" animated/>
    <el-alert v-else-if="errorMessage" :title="errorMessage" type="error" :closable="false" show-icon/>
    <template v-else-if="me">
      <div class="bgm-profile">
        <el-avatar :src="me.avatar?.large" :size="64"/>
        <div>
          <strong>{{ me.nickname || me.username || me.id }}</strong>
          <p v-if="me.nickname && me.username" class="bgm-secondary">@{{ me.username }}</p>
          <p class="bgm-secondary">{{ me.sign || '暂无签名' }}</p>
        </div>
        <el-tag :type="me.expiresDays > 3 ? 'success' : 'danger'">剩余 {{ me.expiresDays }} 天</el-tag>
      </div>
      <el-descriptions :column="1" border>
        <el-descriptions-item v-if="me.url" label="主页">
          <el-link :href="me.url" target="_blank" rel="noopener noreferrer">{{ me.url }}</el-link>
        </el-descriptions-item>
        <el-descriptions-item label="邮箱">{{ me.email || '—' }}</el-descriptions-item>
        <el-descriptions-item label="注册日期">{{ me.regTime || '—' }}</el-descriptions-item>
      </el-descriptions>
    </template>
    <template #footer>
      <el-button v-if="me?.url && !loading && !errorMessage" bg text @click="openHome">访问主页</el-button>
      <el-button bg text @click="dialogVisible = false">关闭</el-button>
    </template>
  </el-dialog>
</template>

<script setup>
import {ref} from 'vue'
import {meBgm} from '@/js/http.js'

const me = ref(null)
const errorMessage = ref('')
const dialogVisible = ref(false)
const loading = ref(false)
const openHome = () => window.open(me.value.url, '_blank', 'noopener,noreferrer')
const show = async () => {
  dialogVisible.value = true
  if (loading.value) return
  loading.value = true
  errorMessage.value = ''
  me.value = null
  try {
    const {data} = await meBgm()
    if (!data || !(data.username || data.id)) throw new Error('暂无授权账号信息')
    me.value = data
  } catch (error) {
    errorMessage.value = error.message || '加载授权信息失败'
  } finally {
    loading.value = false
  }
}
defineExpose({show})
</script>

<style scoped>
.bgm-profile {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 16px;
}
.bgm-profile > div {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}
.bgm-secondary {
  margin-top: 4px;
  color: var(--el-text-color-secondary);
  font-size: 12px;
}
</style>
