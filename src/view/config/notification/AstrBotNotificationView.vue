<template>
  <template v-if="notificationConfig['notificationType'] === 'ASTRBOT'">
    <el-form-item label="通知模版">
      <el-input v-model="notificationConfig['notificationTemplate']" :autosize="{ minRows: 2 }"
                placeholder="${notification}" type="textarea"/>
    </el-form-item>
    <el-form-item label="服务地址">
      <el-input v-model.trim="notificationConfig['astrBotHost']" placeholder="http://astrbot:6185"/>
    </el-form-item>
    <el-form-item label="API Key">
      <el-input v-model.trim="notificationConfig['astrBotApiKey']" placeholder="abk_xxx（需要 im 权限，发送图片还需 file 权限）"
                type="password" show-password/>
    </el-form-item>
    <el-form-item label="目标 UMO">
      <el-input v-model.trim="notificationConfig['astrBotUmo']" placeholder="在目标会话发送 /sid 获取"/>
    </el-form-item>
    <el-form-item label="发送图片">
      <el-switch v-model="notificationConfig['astrBotImage']"/>
    </el-form-item>
  </template>
</template>

<script setup>
defineProps(['notificationConfig'])
</script>
