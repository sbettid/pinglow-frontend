<template>
  <span class="llama" :style="{ width: `${Math.round(size * 0.72)}px`, height: `${size}px` }" aria-hidden="true" v-html="svg" />
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { llamaSvg } from '@/utils/llama'

const props = withDefaults(defineProps<{ size?: number; sunglasses?: boolean; worried?: boolean }>(), { size: 48, sunglasses: false, worried: false })
const svg = computed(() => llamaSvg({ sunglasses: props.sunglasses, worried: props.worried }))
</script>

<style scoped>
.llama { display: inline-block; flex: 0 0 auto; line-height: 0; }
.llama :deep(svg) { width: 100%; height: 100%; overflow: visible; }
</style>
