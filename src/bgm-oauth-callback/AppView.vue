<template>
  <main class="oauth-page">
    <el-card shadow="never" class="oauth-card">
      <div class="oauth-heading">
        <span class="oauth-icon" :class="`is-${loading ? 'loading' : type}`" aria-hidden="true">
          <el-icon v-if="loading" class="is-loading"><Loading/></el-icon>
          <el-icon v-else-if="type === 'success'"><CircleCheckFilled/></el-icon>
          <el-icon v-else><CircleCloseFilled/></el-icon>
        </span>
        <div role="status">
          <h1>{{ loading ? '正在验证 Bangumi 授权…' : type === 'success' ? 'Bangumi 授权成功' : 'Bangumi 授权失败' }}</h1>
          <p>{{ loading ? '请稍候，正在同步账号信息' : text }}</p>
        </div>
      </div>
      <section v-if="me" class="oauth-profile">
        <div class="profile-heading">
          <el-avatar :size="58" :src="me.avatar?.large">
            {{ String(me.nickname || me.username || me.id || 'B').slice(0, 1).toUpperCase() }}
          </el-avatar>
          <div class="profile-identity">
            <strong>{{ me.nickname || me.username || me.id }}</strong>
            <small v-if="me.nickname && me.username">@{{ me.username }}</small>
            <p>{{ me.sign || '暂无个性签名' }}</p>
          </div>
          <el-tag :type="me.expiresDays > 3 ? 'success' : 'danger'">剩余 {{ me.expiresDays }} 天</el-tag>
        </div>
        <dl>
          <div v-if="me.url"><dt>个人主页</dt><dd><el-link :href="me.url" target="_blank" rel="noopener noreferrer">{{ me.url }}</el-link></dd></div>
          <div v-if="me.email"><dt>绑定邮箱</dt><dd>{{ me.email }}</dd></div>
          <div v-if="me.regTime"><dt>注册日期</dt><dd>{{ me.regTime }}</dd></div>
        </dl>
      </section>
      <template #footer>
        <div class="oauth-footer">
          <el-text size="small" type="info">ANI-RSS · Bangumi OAuth</el-text>
          <div>
            <el-button v-if="me?.url" bg text @click="openProfile">访问主页</el-button>
            <el-button type="primary" @click="close">关闭窗口</el-button>
          </div>
        </div>
      </template>
    </el-card>
  </main>
</template>

<script setup>
import {onMounted, ref} from 'vue'
import {init} from '@/js/global.js'
import api from '@/js/api.js'
import {meBgm} from '@/js/http.js'

const type = ref('error')
const text = ref('')
const loading = ref(false)
const me = ref(null)
const close = () => window.close()
const openProfile = () => window.open(me.value.url, '_blank', 'noopener,noreferrer')

const load = async code => {
  loading.value = true
  try {
    const result = await api.post(`api/bgm/oauth/callback?code=${encodeURIComponent(code)}`)
    const {data} = await meBgm()
    me.value = data
    type.value = 'success'
    text.value = result.message || '授权已完成，现在可以关闭此窗口'
  } catch (error) {
    type.value = 'error'
    text.value = error?.message || '请求授权回调失败，请返回设置页重新发起授权'
  } finally {
    loading.value = false
  }
}
onMounted(() => {
  const code = new URL(location.href).searchParams.get('code')
  if (!code) {
    text.value = '缺少授权参数 code，请从设置页重新发起授权'
    return
  }
  load(code)
})
init()
</script>

<style scoped>
.oauth-page {
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 24px 16px;
}
.oauth-card {
  width: min(520px, 100%);
  border-radius: 18px;
}
.oauth-heading, .profile-heading, .oauth-footer {
  display: flex;
  align-items: center;
  gap: 14px;
}
.oauth-heading h1 {
  font-size: 18px;
  line-height: 1.3;
}
.oauth-heading p, .profile-identity p {
  margin-top: 4px;
  color: var(--el-text-color-secondary);
  font-size: 13px;
  overflow-wrap: anywhere;
}
.oauth-icon {
  flex-shrink: 0;
  display: grid;
  place-items: center;
  width: 46px;
  height: 46px;
  border-radius: 14px;
  font-size: 24px;
  background: color-mix(in srgb, currentColor 14%, transparent);
}
.oauth-icon.is-success { color: var(--el-color-success); }
.oauth-icon.is-error { color: var(--el-color-danger); }
.oauth-icon.is-loading { color: var(--el-color-primary); }
.oauth-profile {
  margin-top: 18px;
  padding: 16px;
  border-radius: 14px;
  border: 1px solid var(--el-border-color-light);
  background: var(--el-fill-color-lighter);
}
.profile-heading { flex-wrap: wrap; }
.profile-identity { flex: 1; min-width: 100px; }
.profile-identity small { display: block; color: var(--el-text-color-secondary); }
.oauth-profile dl { margin-top: 12px; display: grid; gap: 10px; }
.oauth-profile dt { color: var(--el-text-color-secondary); font-size: 12px; }
.oauth-profile dd { margin-top: 4px; overflow-wrap: anywhere; }
.oauth-footer { justify-content: space-between; flex-wrap: wrap; }
@media (max-width: 520px) {
  .oauth-footer { flex-direction: column-reverse; align-items: stretch; }
  .oauth-footer > div { text-align: right; }
}
</style>
