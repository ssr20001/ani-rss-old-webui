<template>
  <el-dialog v-model="dialogVisible" align-center center width="min(390px, calc(100vw - 32px))" title="评分">
    <el-skeleton v-if="loading" :rows="3" animated/>
    <div v-else>
      <div class="flex bgm-rate-rate-container">
        <el-rate v-model="ani.score"
                 :max="10"
                 :min="0" :disabled="saving"/>
      </div>
      <div class="bgm-rate-text-container">
        <p v-if="ani.score > 0" class="bgm-rate-text">{{ texts[ani.score - 1] }}</p>
      </div>
      <div class="flex bgm-rate-button-container">
        <el-button :icon="Ban" bg text :loading="saving" :disabled="!ani.score" @click="clearRate">清空评分</el-button>
        <el-button :icon="Save" bg text :loading="saving" @click="setRate(ani)">保存评分</el-button>
      </div>
    </div>
  </el-dialog>
</template>


<script setup>

import {ref} from "vue";
import {Ban, Save} from "@vicons/fa";
import {ElMessage} from "element-plus";
import * as http from "@/js/http.js";

let texts = ref([
  '不忍直视 1 (请谨慎评价)', '很差 2', '差 3', '较差 4', '不过不失 5',
  '还行 6', '推荐 7', '力荐 8', '神作 9', '超神作 10 (请谨慎评价)'
])

let dialogVisible = ref(false)

let ani = ref({
  score: 0
})

let loading = ref(false);
const saving = ref(false)

let show = (v) => {
  ani.value = JSON.parse(JSON.stringify(v))

  let tmpAni = JSON.parse(JSON.stringify(ani.value))
  tmpAni.score = null

  rate(tmpAni)

  dialogVisible.value = true
}

let clearRate = async () => {
  if (saving.value || loading.value) return
  saving.value = true
  try {
    const {data} = await http.rate({...ani.value, score: 0})
    ani.value.score = data
  } catch {
    // 请求层统一提示错误。
  } finally {
    saving.value = false
  }
}

let rate = (v) => {
  loading.value = true
  http.rate(v)
      .then(res => {
        ani.value.score = res.data
      })
      .catch(() => {})
      .finally(() => {
        loading.value = false
      })
}

let setRate = (v) => {
  if (saving.value || loading.value) return
  saving.value = true
  http.setRate(v)
      .then(res => {
        ani.value.score = res.data

        let message = res.message
        if (message) {
          ElMessage.success(message)
        }
      })
      .catch(() => {})
      .finally(() => {
        saving.value = false
      })
}

defineExpose({show})
</script>

<style scoped>
.bgm-rate-rate-container {
  justify-content: center;
  width: 100%;
}

.bgm-rate-text-container {
  height: 12px;
}

.bgm-rate-text {
  text-align: center;
}

.bgm-rate-button-container {
  width: 100%;
  justify-content: space-between;
  margin-top: 14px;
}
</style>
