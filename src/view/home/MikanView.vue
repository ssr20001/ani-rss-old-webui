<template>
  <RssSourceView ref="sourceRef" @callback="emit('callback', $event)"/>
</template>

<script setup>
import {ref} from 'vue'
import RssSourceView from './RssSourceView.vue'

const sourceRef = ref()
const emit = defineEmits(['callback'])
const show = ani => sourceRef.value?.show('mikan', ani)
defineExpose({show})
</script>
