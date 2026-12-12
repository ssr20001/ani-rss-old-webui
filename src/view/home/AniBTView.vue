<template>
  <RssSourceView ref="sourceRef" @callback="emit('callback', $event)"/>
</template>

<script setup>
import {ref} from 'vue'
import RssSourceView from './RssSourceView.vue'

const sourceRef = ref()
const emit = defineEmits(['callback'])
const show = (bgmUrl = '') => sourceRef.value?.show('anibt', bgmUrl)
defineExpose({show})
</script>
