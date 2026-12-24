<template>
  <div
      class="flex-center content">
    <div id="login-page" class="flex-center">
      <div id="form">
        <div style="text-align: center;">
          <img src="/public/icon.svg" height="80" width="80" alt="icon.svg"/>
        </div>
        <h2 class="title-h2">ANI-RSS</h2>
        <el-form @submit.prevent
                 @keyup.enter="login">
          <el-form-item>
            <el-input v-model.trim="user.username"
                      placeholder="用户名" autocomplete="username">
              <template #prefix>
                <el-icon class="el-input__icon">
                  <User/>
                </el-icon>
              </template>
            </el-input>
          </el-form-item>
          <el-form-item>
            <el-input v-model.trim="user.password" show-password
                      placeholder="密码" autocomplete="current-password">
              <template #prefix>
                <el-icon class="el-input__icon">
                  <Key/>
                </el-icon>
              </template>
            </el-input>
          </el-form-item>
          <div class="flex-center action">
            <el-checkbox v-model:model-value="rememberThePassword.remember">记住密码</el-checkbox>
            <el-button @click="login" :loading="loading" :disabled="passkeyLoading" text bg icon="Right">登录</el-button>
          </div>
          <el-button v-if="passkeyAvailable" class="passkey-button" text bg
                     :loading="passkeyLoading" :disabled="loading" @click="loginWithPasskey" @keyup.enter.stop>
            通行密钥登录
          </el-button>
        </el-form>
      </div>
    </div>
    <div class="footer">
      <el-link type="default"
               href="https://docs.wushuo.top"
               target="_blank">
        ani-rss
      </el-link>
      &nbsp;
      <el-link type="default"
               href="https://github.com/wushuo894/ani-rss"
               target="_blank">
        github
      </el-link>
    </div>
  </div>
</template>

<script setup>
import {onMounted, ref} from "vue";
import * as http from "@/js/http.js";
import {Key} from "@element-plus/icons-vue";
import {ElMessage} from "element-plus";
import {authorization, rememberThePassword} from "@/js/global.js";
import * as passkeyApi from "@/js/passkey-api.js";
import {formatPasskeyError, getPasskeyUnsupportedReason, isPasskeyCancellation,
  startPasskeyAuthentication} from "@/js/passkey.js";

let loading = ref(false)
let passkeyLoading = ref(false)
let passkeyAvailable = ref(false)

let user = ref({
  username: '',
  password: ''
})

/**
 * 登录
 */
let login = () => {
  if (loading.value || passkeyLoading.value) return
  let {username, password} = user.value;

  if (!password || !username) {
    ElMessage.error('请输入账号与密码')
    return
  }

  loading.value = true

  http.login(user.value)
      .then(res => {
        // 记住密码
        if (rememberThePassword.value.remember) {
          rememberThePassword.value.username = username
          rememberThePassword.value.password = password
        } else {
          rememberThePassword.value.username = ''
          rememberThePassword.value.password = ''
        }

        authorization.value = res.data
      })
      .catch(() => {}) // api.js 已提示密码登录错误，消费拒绝避免未处理异常
      .finally(() => {
        loading.value = false
      })
}

/**
 * 测试是否处于白名单
 */
let test = () => {
  if (authorization.value) {
    return
  }
  http.testIpWhitelist()
      .then(res => {
        if (authorization.value || loading.value || passkeyLoading.value) return
        if (res.code === 200) {
          authorization.value = new Date().getTime() + '';
          return
        }
        authorization.value = ''
      })
      .catch(() => {}) // 白名单探测失败保持登录页，不在挂载时提示
}

let checkPasskeyStatus = async () => {
  if (getPasskeyUnsupportedReason()) return
  try {
    const res = await passkeyApi.passkeyStatus()
    passkeyAvailable.value = res?.data?.available === true && res?.data?.hasPasskey === true
  } catch {
    passkeyAvailable.value = false // 旧后端或网络异常不在挂载时弹出提示
  }
}

let loginWithPasskey = async () => {
  if (loading.value || passkeyLoading.value || !passkeyAvailable.value) return
  passkeyLoading.value = true
  try {
    const res = await passkeyApi.passkeyLoginOptions()
    const {challengeId, publicKey} = res.data || {}
    const assertion = await startPasskeyAuthentication(publicKey)
    const verified = await passkeyApi.passkeyLoginVerify({challengeId, ...assertion})
    authorization.value = verified.data
  } catch (error) {
    if (!isPasskeyCancellation(error)) ElMessage.error(formatPasskeyError(error))
  } finally {
    passkeyLoading.value = false
  }
}

onMounted(() => {
  test()
  checkPasskeyStatus()
  let {remember, username, password} = rememberThePassword.value;
  if (remember && username && password) {
    user.value.username = username
    user.value.password = password
  }
})

</script>

<style scoped>
.content {
  width: 100%;
  height: 100%;
  flex-flow: column;
  justify-content: space-between;
}

#form {
  max-width: 200px;
}

.title-h2 {
  text-align: center;
  margin-bottom: 32px;
}

el-input {
  width: 200px;
}

.action {
  width: 100%;
  justify-content: space-between;
}

.footer {
  margin-bottom: 16px;
}

.passkey-button {
  width: 100%;
  margin-top: 12px;
}

@media (max-width: 450px) {
  #form {
    width: 80%;
  }
}

#login-page {
  flex: 1;
  width: 100%;
}
</style>
